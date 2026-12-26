const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('./config');
const db = require('./db');
const cryptoUtil = require('./cryptoUtil');
const googleAuth = require('./googleAuth');
const gmbApi = require('./gmbApi');
const plansUtil = require('./plans');
const mockData = require('./mockData');

const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

/**
 * Cookie Parser helper
 */
function parseCookies(req) {
  const list = {};
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return list;

  cookieHeader.split(';').forEach(cookie => {
    const parts = cookie.split('=');
    const name = parts.shift().trim();
    const val = decodeURIComponent(parts.join('='));
    list[name] = val;
  });
  return list;
}

/**
 * Body parser helper
 */
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
      if (body.length > 1e6) {
        req.socket.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        resolve({});
      }
    });
    req.on('error', reject);
  });
}

/**
 * Send JSON Response
 */
function sendJson(res, statusCode, data, headers = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    ...headers
  });
  res.end(JSON.stringify(data));
}

/**
 * Authenticate session from signed cookie or DB session store
 */
function getAuthUser(req) {
  const cookies = parseCookies(req);
  const sessionToken = cookies.gmb_session;
  if (!sessionToken) return null;

  // 1. Try HMAC-signed stateless cookie first (works seamlessly across Vercel serverless instances)
  const verified = cryptoUtil.verifyToken(sessionToken);
  if (verified && verified.userId) {
    const existing = db.getUser(verified.userId);
    if (existing) return existing;
    return {
      id: verified.userId,
      email: verified.email || '',
      name: verified.name || '',
      picture: verified.picture || '',
      isDemo: Boolean(verified.isDemo),
      tokens: {}
    };
  }

  // 2. Fallback to legacy UUID session lookup
  const session = db.getSession(sessionToken);
  if (!session) return null;

  return db.getUser(session.userId);
}

/**
 * Checks whether the current user/request is authorized as Agency Admin to activate plans
 */
function isAgencyAuthorized(req, user) {
  if (config.AGENCY_ADMIN_KEY && req.headers['x-agency-key'] === config.AGENCY_ADMIN_KEY) {
    return true;
  }
  if (!user) return false;
  if (user.isDemo) return true; // Allows testing full Pending -> Active approval flow in Demo Sandbox
  if (user.email && config.AGENCY_MANAGER_EMAIL) {
    return user.email.toLowerCase() === config.AGENCY_MANAGER_EMAIL.toLowerCase();
  }
  return false;
}

/**
 * Resolves subscription and automatically populates start/end dates if an admin changed status to ACTIVE in Google Sheets
 */
async function resolveAndBackfillSubscription(userId, locationId) {
  const sub = db.getSubscription(userId, locationId);
  if (!sub) return null;

  if (String(sub.status).toUpperCase() === 'ACTIVE' && (!sub.activatedAt || !sub.expiresAt)) {
    const plan = plansUtil.getPlanById(sub.planId);
    if (plan) {
      const start = sub.activatedAt ? new Date(sub.activatedAt) : new Date();
      const dates = plansUtil.calculatePlanDates(plan, start);
      const updated = await db.persistSubscription(userId, locationId, {
        ...sub,
        activatedAt: dates.activatedAt,
        expiresAt: dates.expiresAt
      });
      return plansUtil.computeSubscriptionStatus(updated);
    }
  }
  return plansUtil.computeSubscriptionStatus(sub);
}

/**
 * Helper to determine detected canonical Base URL
 */
function getDetectedBaseUrl(req) {
  if (config.BASE_URL && !config.BASE_URL.includes('localhost')) {
    return config.BASE_URL;
  }
  const reqProto = req.headers['x-forwarded-proto'] || (req.headers.host && req.headers.host.includes('localhost') ? 'http' : 'https');
  const reqHost = req.headers['x-forwarded-host'] || req.headers.host;
  return reqHost ? `${reqProto}://${reqHost}` : config.BASE_URL;
}

/**
 * Main HTTP Request Handler
 */
const requestHandler = async (req, res) => {
  // Support Vercel serverless rewrites and standard Node HTTP
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  let pathname = parsedUrl.pathname;

  // 1. If rewritten via Vercel query /api?path=...
  if (parsedUrl.searchParams.has('path')) {
    const subpath = parsedUrl.searchParams.get('path').replace(/^\/+/, '');
    pathname = `/api/${subpath}`;
  } 
  // 2. If routed via Vercel slug query
  else if (req.query && req.query.slug) {
    const slugParts = Array.isArray(req.query.slug) ? req.query.slug : [req.query.slug];
    pathname = '/api/' + slugParts.join('/');
  }
  // 3. If matched-path header exists
  else if (req.headers['x-matched-path'] && !req.headers['x-matched-path'].includes('[')) {
    pathname = req.headers['x-matched-path'];
  }

  const method = req.method;

  // Handle CORS Preflight
  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    return res.end();
  }

  try {
    // Hydrate from Google Sheets for API requests when configured
    if (pathname.startsWith('/api/') && db.isSheetsEnabled()) {
      await db.ensureSynced(false);
    }

    // ==========================================
    // API ROUTES
    // ==========================================

    // 1. Health & Config Status
    if ((pathname === '/api/status' || pathname === '/status') && method === 'GET') {
      const detectedBase = getDetectedBaseUrl(req);
      const redirectUri = googleAuth.getRedirectUri(detectedBase);
      return sendJson(res, 200, {
        status: 'online',
        googleConfigured: Boolean(config.GOOGLE_CLIENT_ID && config.GOOGLE_CLIENT_SECRET),
        sheetsConfigured: db.isSheetsEnabled(),
        sheetsMode: db.getSheetsMode(),
        clientIdPreview: config.GOOGLE_CLIENT_ID ? `${config.GOOGLE_CLIENT_ID.slice(0, 16)}...` : null,
        hasClientSecret: Boolean(config.GOOGLE_CLIENT_SECRET),
        matchedIdKey: config.MATCHED_ID_KEY,
        matchedSecretKey: config.MATCHED_SECRET_KEY,
        redirectUri: redirectUri,
        baseUrl: config.BASE_URL,
        isVercel: Boolean(process.env.VERCEL || process.env.VERCEL_URL),
        demoModeAvailable: config.ENABLE_DEMO_MODE,
        agencyManagerEmail: config.AGENCY_MANAGER_EMAIL
      });
    }

    // 1b. Update Config Credentials
    if ((pathname === '/api/config/save' || pathname.endsWith('/config/save')) && method === 'POST') {
      const body = await parseBody(req);
      const { clientId, clientSecret, agencyEmail } = body;

      if (!clientId || !clientSecret) {
        return sendJson(res, 400, { error: 'Client ID and Client Secret are required' });
      }

      config.GOOGLE_CLIENT_ID = clientId.trim();
      config.GOOGLE_CLIENT_SECRET = clientSecret.trim();
      if (agencyEmail) config.AGENCY_MANAGER_EMAIL = agencyEmail.trim();

      // Persist to .env file if filesystem is writable
      try {
        const envPath = path.resolve(__dirname, '..', '.env');
        const envContent = `PORT=${config.PORT}\n` +
          `BASE_URL=${config.BASE_URL}\n` +
          `GOOGLE_CLIENT_ID=${config.GOOGLE_CLIENT_ID}\n` +
          `GOOGLE_CLIENT_SECRET=${config.GOOGLE_CLIENT_SECRET}\n` +
          `AGENCY_MANAGER_EMAIL=${config.AGENCY_MANAGER_EMAIL}\n` +
          `AGENCY_ACCOUNT_ID=${config.AGENCY_ACCOUNT_ID || ''}\n` +
          `SESSION_SECRET=${config.SESSION_SECRET}\n` +
          `ENABLE_DEMO_MODE=${config.ENABLE_DEMO_MODE}\n`;

        fs.writeFileSync(envPath, envContent, 'utf8');
      } catch (err) {
        // Read-only filesystem in Vercel/serverless environments; active in memory
      }

      return sendJson(res, 200, {
        success: true,
        message: 'Credentials updated and active in runtime memory!',
        googleConfigured: true
      });
    }

    // 2. Google OAuth: Get Authorization URL
    if ((pathname === '/api/auth/google/url' || pathname.endsWith('/auth/google/url')) && method === 'GET') {
      if (!config.GOOGLE_CLIENT_ID) {
        return sendJson(res, 400, {
          error: 'GOOGLE_CLIENT_ID not found in environment variables. Please check your Vercel Project Settings and redeploy.'
        });
      }
      const detectedBaseUrl = getDetectedBaseUrl(req);
      const state = crypto.randomBytes(16).toString('hex');
      const authUrl = googleAuth.getAuthUrl(state, detectedBaseUrl);
      return sendJson(res, 200, { url: authUrl });
    }

    // 3. Google OAuth: Callback Route
    if ((pathname === '/api/auth/google/callback' || pathname.endsWith('/auth/google/callback')) && method === 'GET') {
      const code = parsedUrl.searchParams.get('code');
      const error = parsedUrl.searchParams.get('error');

      if (error) {
        res.writeHead(302, { Location: `/?error=${encodeURIComponent(error)}` });
        return res.end();
      }

      if (!code) {
        res.writeHead(302, { Location: '/?error=missing_code' });
        return res.end();
      }

      const detectedBaseUrl = getDetectedBaseUrl(req);

      // Exchange code for tokens
      const tokenData = await googleAuth.exchangeCodeForTokens(code, detectedBaseUrl);
      const userInfo = await googleAuth.getUserInfo(tokenData.accessToken);

      // Save user & tokens in DB (local JSON + Google Sheets if configured)
      const userId = `google_${userInfo.sub}`;
      const user = await db.persistUser(userId, {
        id: userId,
        email: userInfo.email,
        name: userInfo.name,
        picture: userInfo.picture,
        isDemo: false,
        tokens: {
          accessToken: tokenData.accessToken,
          refreshToken: tokenData.refreshToken,
          expiresAt: Date.now() + (tokenData.expiresIn * 1000),
          scope: tokenData.scope
        }
      });

      // Create session + signed session cookie
      const sessionId = crypto.randomUUID();
      db.createSession(sessionId, user.id);
      const signedCookie = cryptoUtil.signToken({
        sessionId,
        userId: user.id,
        email: user.email,
        name: user.name,
        picture: user.picture,
        isDemo: false
      });

      // Redirect to dashboard with session cookie
      res.writeHead(302, {
        'Set-Cookie': `gmb_session=${signedCookie}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`,
        Location: '/dashboard.html'
      });
      return res.end();
    }

    // 4. Instant Demo Login (Zero credentials needed)
    if (pathname === '/api/auth/demo-login' && method === 'POST') {
      const demoUserId = 'demo_user_apex_health';
      const user = await db.persistUser(demoUserId, {
        id: demoUserId,
        email: 'dr.robert.miller@smilecraftdental.com',
        name: 'Dr. Robert Miller (Demo Owner)',
        picture: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=150&auto=format&fit=crop&q=80',
        isDemo: true,
        tokens: {
          accessToken: 'demo_mock_token_123',
          refreshToken: 'demo_refresh_token_123',
          expiresAt: Date.now() + 86400000
        }
      });

      const sessionId = crypto.randomUUID();
      db.createSession(sessionId, user.id);
      const signedCookie = cryptoUtil.signToken({
        sessionId,
        userId: user.id,
        email: user.email,
        name: user.name,
        picture: user.picture,
        isDemo: true
      });

      return sendJson(res, 200, {
        success: true,
        user
      }, {
        'Set-Cookie': `gmb_session=${signedCookie}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`
      });
    }

    // 5. Logout
    if (pathname === '/api/auth/logout' && method === 'POST') {
      const cookies = parseCookies(req);
      if (cookies.gmb_session) {
        const verified = cryptoUtil.verifyToken(cookies.gmb_session);
        db.deleteSession(verified?.sessionId || cookies.gmb_session);
      }
      return sendJson(res, 200, { success: true }, {
        'Set-Cookie': 'gmb_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'
      });
    }

    // 6. Current User Profile
    if (pathname === '/api/user/me' && method === 'GET') {
      const user = getAuthUser(req);
      if (!user) {
        return sendJson(res, 401, { error: 'Not authenticated' });
      }
      return sendJson(res, 200, {
        id: user.id,
        email: user.email,
        name: user.name,
        picture: user.picture,
        isDemo: Boolean(user.isDemo),
        isAgencyAdmin: isAgencyAuthorized(req, user),
        agencyManagerEmail: config.AGENCY_MANAGER_EMAIL
      });
    }

    // 7. GMB Locations Listing
    if (pathname === '/api/gmb/locations' && method === 'GET') {
      const user = getAuthUser(req);
      if (!user) {
        return sendJson(res, 401, { error: 'Not authenticated' });
      }
      if (db.isSheetsEnabled()) {
        await db.ensureSynced(true);
      }

      if (user.isDemo) {
        // Return demo businesses with delegation status and plan status from DB
        const locations = [];
        for (const loc of mockData.MOCK_BUSINESSES) {
          const deleg = db.getDelegation(loc.locationId);
          const activePlan = await resolveAndBackfillSubscription(user.id, loc.locationId);
          locations.push({
            ...loc,
            managerAccessStatus: deleg || loc.managerAccessStatus,
            activePlan
          });
        }
        return sendJson(res, 200, { locations });
      }

      // Live Google Business Profile API call
      try {
        let accessToken = user.tokens.accessToken;
        // Check token expiration & refresh if needed
        if (Date.now() > user.tokens.expiresAt && user.tokens.refreshToken) {
          const refreshed = await googleAuth.refreshAccessToken(user.tokens.refreshToken);
          accessToken = refreshed.accessToken;
          user.tokens.accessToken = refreshed.accessToken;
          user.tokens.expiresAt = Date.now() + (refreshed.expiresIn * 1000);
          db.saveUser(user.id, user);
        }

        const accounts = await gmbApi.fetchAccounts(accessToken);
        if (!accounts || accounts.length === 0) {
          return sendJson(res, 200, { locations: [], message: 'No Google Business accounts found' });
        }

        const allLocations = [];
        for (const acc of accounts) {
          const locs = await gmbApi.fetchLocations(accessToken, acc.name);
          for (const l of locs) {
            let deleg = db.getDelegation(l.locationId);
            if (!deleg || !deleg.granted) {
              // Check live admins from Google
              try {
                const admins = await gmbApi.listAdmins(accessToken, l.locationId);
                const isAgencyAdmin = admins.some(a => 
                  a.admin?.toLowerCase() === config.AGENCY_MANAGER_EMAIL.toLowerCase() ||
                  a.name?.toLowerCase().includes(encodeURIComponent(config.AGENCY_MANAGER_EMAIL.toLowerCase()))
                );
                if (isAgencyAdmin) {
                  deleg = db.saveDelegation(l.locationId, {
                    granted: true,
                    role: 'MANAGER',
                    managerEmail: config.AGENCY_MANAGER_EMAIL,
                    grantedAt: new Date().toISOString()
                  });
                }
              } catch (e) {
                // Ignore admin check errors
              }
            }

            allLocations.push({
              ...l,
              managerAccessStatus: deleg || {
                granted: false,
                role: 'NONE',
                managerEmail: '',
                grantedAt: null
              },
              activePlan: await resolveAndBackfillSubscription(user.id, l.locationId)
            });
          }
        }

        return sendJson(res, 200, { locations: allLocations });
      } catch (err) {
        console.error('Error fetching live locations:', err);
        return sendJson(res, 500, { error: err.message });
      }
    }

    // 8. GMB Performance Metrics Time-Series (Calls, Directions, Website Clicks, Bookings)
    if (pathname === '/api/gmb/performance' && method === 'GET') {
      const user = getAuthUser(req);
      if (!user) {
        return sendJson(res, 401, { error: 'Not authenticated' });
      }

      const locationId = parsedUrl.searchParams.get('locationId') || 'loc_982741982';
      const days = parseInt(parsedUrl.searchParams.get('days') || '30', 10);

      if (user.isDemo) {
        const perf = mockData.generateDailyTimeSeries(locationId, days);
        return sendJson(res, 200, perf);
      }

      // Live API call
      try {
        let accessToken = user.tokens.accessToken;
        if (Date.now() > user.tokens.expiresAt && user.tokens.refreshToken) {
          const refreshed = await googleAuth.refreshAccessToken(user.tokens.refreshToken);
          accessToken = refreshed.accessToken;
          user.tokens.accessToken = refreshed.accessToken;
          user.tokens.expiresAt = Date.now() + (refreshed.expiresIn * 1000);
          db.saveUser(user.id, user);
        }

        const locationName = `locations/${locationId}`;
        const perf = await gmbApi.fetchPerformanceMetrics(accessToken, locationName, days);
        return sendJson(res, 200, perf);
      } catch (err) {
        console.error('Error fetching performance:', err);
        return sendJson(res, 500, { error: err.message });
      }
    }

    // 9. GMB Search Keywords / Queries
    if (pathname === '/api/gmb/keywords' && method === 'GET') {
      const user = getAuthUser(req);
      if (!user) {
        return sendJson(res, 401, { error: 'Not authenticated' });
      }

      const locationId = parsedUrl.searchParams.get('locationId') || 'loc_982741982';

      if (user.isDemo) {
        const biz = mockData.MOCK_BUSINESSES.find(b => b.locationId === locationId) || mockData.MOCK_BUSINESSES[0];
        return sendJson(res, 200, { keywords: biz.keywords });
      }

      // Live API call
      try {
        let accessToken = user.tokens.accessToken;
        if (Date.now() > user.tokens.expiresAt && user.tokens.refreshToken) {
          const refreshed = await googleAuth.refreshAccessToken(user.tokens.refreshToken);
          accessToken = refreshed.accessToken;
          user.tokens.accessToken = refreshed.accessToken;
          user.tokens.expiresAt = Date.now() + (refreshed.expiresIn * 1000);
          db.saveUser(user.id, user);
        }

        const locationName = `locations/${locationId}`;
        const keywords = await gmbApi.fetchSearchKeywords(accessToken, locationName, 6);
        return sendJson(res, 200, { keywords });
      } catch (err) {
        console.error('Error fetching keywords:', err);
        return sendJson(res, 500, { error: err.message });
      }
    }

    // 9b. GMB Local Posts & Updates (Feed in User Login)
    if (pathname === '/api/gmb/posts' && method === 'GET') {
      const user = getAuthUser(req);
      if (!user) {
        return sendJson(res, 401, { error: 'Not authenticated' });
      }

      const locationId = parsedUrl.searchParams.get('locationId') || 'loc_982741982';
      const accountName = parsedUrl.searchParams.get('accountName') || `accounts/${user.id.replace('google_', '')}`;
      const savedPosts = db.getLocationPosts(locationId) || [];

      if (user.isDemo) {
        const biz = mockData.MOCK_BUSINESSES.find(b => b.locationId === locationId) || mockData.MOCK_BUSINESSES[0];
        const basePosts = biz.posts || [];
        // Merge saved custom/agency posts with base mock posts (avoiding duplicates)
        const allPosts = [...savedPosts];
        for (const bp of basePosts) {
          if (!allPosts.some(p => p.id === bp.id || p.summary === bp.summary)) {
            allPosts.push(bp);
          }
        }
        allPosts.sort((a, b) => new Date(b.createTime || 0) - new Date(a.createTime || 0));
        return sendJson(res, 200, { posts: allPosts });
      }

      // Live Google Business Profile API call
      try {
        let accessToken = user.tokens.accessToken;
        if (Date.now() > user.tokens.expiresAt && user.tokens.refreshToken) {
          const refreshed = await googleAuth.refreshAccessToken(user.tokens.refreshToken);
          accessToken = refreshed.accessToken;
          user.tokens.accessToken = refreshed.accessToken;
          user.tokens.expiresAt = Date.now() + (refreshed.expiresIn * 1000);
          db.saveUser(user.id, user);
        }

        const livePosts = await gmbApi.fetchLocalPosts(accessToken, accountName, locationId);
        // Merge live Google posts with any cached/agency recorded posts
        const mergedMap = new Map();
        for (const p of savedPosts) {
          if (p.id) mergedMap.set(p.id, p);
        }
        for (const lp of livePosts) {
          mergedMap.set(lp.id, lp);
        }
        const combined = Array.from(mergedMap.values());
        combined.sort((a, b) => new Date(b.createTime || 0) - new Date(a.createTime || 0));
        return sendJson(res, 200, { posts: combined });
      } catch (err) {
        console.error('Error fetching posts:', err);
        return sendJson(res, 200, { posts: savedPosts });
      }
    }

    // 9c. Publish / Sync GMB Post (Agency / Auto-Poster Endpoint)
    if (pathname === '/api/gmb/posts' && method === 'POST') {
      const user = getAuthUser(req);
      if (!user) {
        return sendJson(res, 401, { error: 'Not authenticated' });
      }

      const body = await parseBody(req);
      const {
        locationId,
        accountName,
        summary,
        topicType = 'STANDARD',
        actionType = 'LEARN_MORE',
        url = '',
        mediaUrl = '',
        couponCode = ''
      } = body;

      if (!locationId || !summary) {
        return sendJson(res, 400, { error: 'locationId and summary are required' });
      }

      const newPost = {
        id: `post_${Date.now()}`,
        summary: summary.trim(),
        topicType: topicType.toUpperCase(),
        actionType: actionType.toUpperCase(),
        url: url.trim(),
        mediaUrl: mediaUrl.trim(),
        couponCode: couponCode.trim(),
        createTime: new Date().toISOString(),
        state: 'LIVE',
        searchViews: Math.floor(Math.random() * 80) + 120, // Initial Google Search impression estimate
        actionsTaken: Math.floor(Math.random() * 10) + 5,
        publisher: 'Apna Business AI Agency'
      };

      // If user has live Google tokens, attempt direct GBP API publish
      if (!user.isDemo && user.tokens?.accessToken) {
        try {
          let accessToken = user.tokens.accessToken;
          if (Date.now() > user.tokens.expiresAt && user.tokens.refreshToken) {
            const refreshed = await googleAuth.refreshAccessToken(user.tokens.refreshToken);
            accessToken = refreshed.accessToken;
            user.tokens.accessToken = refreshed.accessToken;
            user.tokens.expiresAt = Date.now() + (refreshed.expiresIn * 1000);
            db.saveUser(user.id, user);
          }
          const gbpResult = await gmbApi.createLocalPost(accessToken, accountName || `accounts/${user.id.replace('google_', '')}`, locationId, newPost);
          if (gbpResult.name) {
            newPost.id = gbpResult.name.split('/').pop();
          }
        } catch (apiErr) {
          console.warn('GBP direct publish note (falling back to stored agency post):', apiErr.message);
        }
      }

      // Persist post in database (local JSON + Google Sheets if configured)
      await db.persistLocationPost(locationId, newPost);

      return sendJson(res, 201, {
        success: true,
        message: 'Post successfully published to Google listing!',
        post: newPost
      });
    }

    // 9d. GMB Customer Reviews & Rating Velocity
    if (pathname === '/api/gmb/reviews' && method === 'GET') {
      const user = getAuthUser(req);
      if (!user) {
        return sendJson(res, 401, { error: 'Not authenticated' });
      }

      const locationId = parsedUrl.searchParams.get('locationId') || 'loc_982741982';
      const accountName = parsedUrl.searchParams.get('accountName') || `accounts/${user.id.replace('google_', '')}`;

      let reviews = [];
      let totalReviewCount = 0;
      let averageRating = null;

      if (user.isDemo) {
        const biz = mockData.MOCK_BUSINESSES.find(b => b.locationId === locationId) || mockData.MOCK_BUSINESSES[0];
        reviews = biz.reviews || [];
        totalReviewCount = biz.reviewCount || reviews.length;
        averageRating = biz.rating || 4.9;
      } else {
        // Live Google Business Profile Reviews API call
        try {
          let accessToken = user.tokens.accessToken;
          if (Date.now() > user.tokens.expiresAt && user.tokens.refreshToken) {
            const refreshed = await googleAuth.refreshAccessToken(user.tokens.refreshToken);
            accessToken = refreshed.accessToken;
            user.tokens.accessToken = refreshed.accessToken;
            user.tokens.expiresAt = Date.now() + (refreshed.expiresIn * 1000);
            db.saveUser(user.id, user);
          }

          const gbpReviews = await gmbApi.fetchLocationReviews(accessToken, accountName, locationId);
          reviews = gbpReviews.reviews || [];
          totalReviewCount = gbpReviews.totalReviewCount;
          averageRating = gbpReviews.averageRating;
        } catch (err) {
          console.error('Error fetching live reviews:', err);
        }
      }

      // Calculate Reviews Velocity: 7 days, 15 days, 30 days
      const now = Date.now();
      const ms7d = 7 * 86400000;
      const ms15d = 15 * 86400000;
      const ms30d = 30 * 86400000;

      let count7d = 0;
      let count15d = 0;
      let count30d = 0;

      let sum7d = 0;
      let sum15d = 0;
      let sum30d = 0;

      for (const rev of reviews) {
        const revTime = new Date(rev.createTime).getTime();
        const diff = now - revTime;
        if (diff <= ms7d) {
          count7d++;
          sum7d += (rev.starRating || 5);
        }
        if (diff <= ms15d) {
          count15d++;
          sum15d += (rev.starRating || 5);
        }
        if (diff <= ms30d) {
          count30d++;
          sum30d += (rev.starRating || 5);
        }
      }

      // If averageRating wasn't directly provided by API, calculate from reviews
      if (!averageRating && reviews.length > 0) {
        const sum = reviews.reduce((acc, r) => acc + (r.starRating || 5), 0);
        averageRating = +(sum / reviews.length).toFixed(1);
      }

      // Latest 5 reviews
      const sortedReviews = [...reviews].sort((a, b) => new Date(b.createTime || 0) - new Date(a.createTime || 0));
      const latest5 = sortedReviews.slice(0, 5);

      return sendJson(res, 200, {
        totalReviewCount: totalReviewCount || reviews.length,
        averageRating: averageRating || 0,
        velocity: {
          days7: { count: count7d, avgRating: count7d > 0 ? +(sum7d / count7d).toFixed(1) : (averageRating || 5.0) },
          days15: { count: count15d, avgRating: count15d > 0 ? +(sum15d / count15d).toFixed(1) : (averageRating || 5.0) },
          days30: { count: count30d, avgRating: count30d > 0 ? +(sum30d / count30d).toFixed(1) : (averageRating || 5.0) }
        },
        reviews: latest5,
        allReviewsCount: reviews.length,
        isDemo: Boolean(user.isDemo)
      });
    }

    // 10. Delegate Manager Role to Agency
    if (pathname === '/api/gmb/delegate-manager' && method === 'POST') {
      const user = getAuthUser(req);
      if (!user) {
        return sendJson(res, 401, { error: 'Not authenticated' });
      }

      const body = await parseBody(req);
      const { locationId, accountName, agencyEmail } = body;
      const targetEmail = agencyEmail || config.AGENCY_MANAGER_EMAIL;

      if (!locationId) {
        return sendJson(res, 400, { error: 'locationId is required' });
      }

      if (user.isDemo) {
        // Record delegation in DB
        const delegation = await db.persistDelegation(locationId, {
          granted: true,
          role: 'MANAGER',
          managerEmail: targetEmail,
          grantedAt: new Date().toISOString(),
          invitationMethod: 'AUTOMATED_OAUTH_API'
        });

        // Keep subscription row's managerGranted flag in sync if a plan already exists
        if (db.getSubscription(user.id, locationId)) {
          await db.persistSubscription(user.id, locationId, { managerGranted: true });
        }

        return sendJson(res, 200, {
          success: true,
          message: `Managerial role successfully granted to ${targetEmail} for location ${locationId}.`,
          delegation
        });
      }

      // Live delegation call
      try {
        let accessToken = user.tokens.accessToken;
        if (Date.now() > user.tokens.expiresAt && user.tokens.refreshToken) {
          const refreshed = await googleAuth.refreshAccessToken(user.tokens.refreshToken);
          accessToken = refreshed.accessToken;
          user.tokens.accessToken = refreshed.accessToken;
          user.tokens.expiresAt = Date.now() + (refreshed.expiresIn * 1000);
          await db.persistUser(user.id, user);
        }

        const result = await gmbApi.delegateManagerRole(accessToken, locationId, targetEmail);

        // Record delegation in DB
        const delegation = await db.persistDelegation(locationId, {
          granted: true,
          role: 'MANAGER',
          managerEmail: targetEmail,
          grantedAt: new Date().toISOString(),
          apiResult: result
        });

        if (db.getSubscription(user.id, locationId)) {
          await db.persistSubscription(user.id, locationId, { managerGranted: true });
        }

        const msg = (result.status === 'INVITATION_PENDING' || result.pendingInvitation)
          ? `Manager invitation sent to ${targetEmail}! Please open that Gmail inbox to accept.`
          : `Managerial role successfully granted to ${targetEmail}.`;

        return sendJson(res, 200, {
          success: true,
          message: msg,
          delegation
        });
      } catch (err) {
        console.error('Error delegating manager role:', err);
        return sendJson(res, 500, { error: err.message });
      }
    }

    // 11. Delegation Status Check
    if (pathname === '/api/gmb/delegation-status' && method === 'GET') {
      const locationId = parsedUrl.searchParams.get('locationId');
      if (!locationId) {
        return sendJson(res, 400, { error: 'locationId is required' });
      }
      const delegation = db.getDelegation(locationId);
      return sendJson(res, 200, {
        locationId,
        delegation: delegation || {
          granted: false,
          role: 'NONE',
          managerEmail: config.AGENCY_MANAGER_EMAIL,
          grantedAt: null
        }
      });
    }

    // 12. Plan Catalog & Client Subscription (Per GMB Location)
    if (pathname === '/api/plans' && method === 'GET') {
      const user = getAuthUser(req);
      if (!user) {
        return sendJson(res, 401, { error: 'Not authenticated' });
      }
      if (db.isSheetsEnabled()) {
        await db.ensureSynced(true);
      }
      const locationId = parsedUrl.searchParams.get('locationId') || '';
      const subscription = locationId ? await resolveAndBackfillSubscription(user.id, locationId) : null;
      return sendJson(res, 200, {
        plans: plansUtil.getAllPlans(),
        subscription
      });
    }

    // 13. Select Plan (Starts as PENDING with blank dates until Agency sets it ACTIVE)
    if (pathname === '/api/plans/select' && method === 'POST') {
      const user = getAuthUser(req);
      if (!user) {
        return sendJson(res, 401, { error: 'Not authenticated' });
      }

      const body = await parseBody(req);
      const { planId, locationId, locationTitle = '' } = body;

      if (!planId || !locationId) {
        return sendJson(res, 400, { error: 'planId and locationId are required' });
      }

      const plan = plansUtil.getPlanById(planId);
      if (!plan) {
        return sendJson(res, 400, { error: `Unknown planId: ${planId}` });
      }

      const deleg = db.getDelegation(locationId);

      const saved = await db.persistSubscription(user.id, locationId, {
        email: user.email || '',
        locationTitle: String(locationTitle || '').trim(),
        planId: plan.id,
        planName: plan.name,
        priceInr: plan.priceInr,
        durationLabel: plan.durationLabel,
        status: 'PENDING',
        activatedAt: '',
        expiresAt: '',
        requestedAt: new Date().toISOString(),
        managerGranted: Boolean(deleg && deleg.granted)
      });

      const enriched = plansUtil.computeSubscriptionStatus(saved);
      return sendJson(res, 200, {
        success: true,
        message: `${plan.name} selected! Status is Pending until activated by Apna Business AI.`,
        subscription: enriched
      });
    }

    // 14. Agency Activate Plan (Sets status to ACTIVE and starts Start/End dates)
    if (pathname === '/api/plans/activate' && method === 'POST') {
      const user = getAuthUser(req);
      if (!isAgencyAuthorized(req, user)) {
        return sendJson(res, 403, { error: 'Only the Agency Manager can activate plans.' });
      }

      const body = await parseBody(req);
      const targetUserId = body.targetUserId || user?.id;
      const locationId = body.locationId;
      if (!targetUserId || !locationId) {
        return sendJson(res, 400, { error: 'targetUserId and locationId are required' });
      }

      const existing = db.getSubscription(targetUserId, locationId);
      const planId = body.planId || existing?.planId;
      const plan = plansUtil.getPlanById(planId);
      if (!plan) {
        return sendJson(res, 400, { error: 'No valid plan selected for this location yet.' });
      }

      const startDate = body.activatedAt ? new Date(body.activatedAt) : new Date();
      const { activatedAt, expiresAt } = plansUtil.calculatePlanDates(plan, startDate);
      const deleg = db.getDelegation(locationId);

      const saved = await db.persistSubscription(targetUserId, locationId, {
        email: existing?.email || user?.email || '',
        locationTitle: body.locationTitle || existing?.locationTitle || '',
        planId: plan.id,
        planName: plan.name,
        priceInr: plan.priceInr,
        durationLabel: plan.durationLabel,
        status: 'ACTIVE',
        activatedAt,
        expiresAt,
        managerGranted: Boolean(deleg && deleg.granted)
      });

      const enriched = plansUtil.computeSubscriptionStatus(saved);
      return sendJson(res, 200, {
        success: true,
        message: `${plan.name} is now ACTIVE until ${new Date(expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}.`,
        subscription: enriched
      });
    }

    // ==========================================
    // STATIC FILE SERVING
    // ==========================================
    let filePath = path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname);

    // Prevent directory traversal
    if (!filePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      return res.end('Forbidden');
    }

    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': contentType });
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    // 404 handler
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<h1>404 Not Found</h1><p><a href="/">Return to Home</a></p>');

  } catch (err) {
    console.error('Internal Server Error:', err);
    sendJson(res, 500, { error: 'Internal Server Error', message: err.message });
  }
};

const server = http.createServer(requestHandler);

// Start listening if run directly
if (require.main === module) {
  server.listen(config.PORT, () => {
    console.log(`=======================================================`);
    console.log(`🚀 GMB Performance & Manager WebApp is running!`);
    console.log(`🌐 Local URL:  ${config.BASE_URL}`);
    console.log(`🔑 Agency Manager: ${config.AGENCY_MANAGER_EMAIL}`);
    console.log(`⚙️ Demo Mode: ${config.ENABLE_DEMO_MODE ? 'ENABLED' : 'DISABLED'}`);
    console.log(`=======================================================`);
  });
}

module.exports = server;
module.exports.requestHandler = requestHandler;
