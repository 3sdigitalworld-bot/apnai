const assert = require('assert');
const fs = require('fs');
const path = require('path');

const config = require('./src/config');
const db = require('./src/db');
const googleAuth = require('./src/googleAuth');
const mockData = require('./src/mockData');
const gmbApi = require('./src/gmbApi');

console.log('🧪 Starting Unit & Functional Tests...\n');

// 1. Config Test
console.log('1. Testing Config & Scopes...');
assert.strictEqual(typeof config.PORT, 'number');
assert.strictEqual(config.ENABLE_DEMO_MODE, true);
assert(config.OAUTH_SCOPES.includes('https://www.googleapis.com/auth/business.manage'));
assert(config.OAUTH_SCOPES.includes('email'));
console.log('   ✅ Config loaded successfully with proper Google Business Profile scopes.');

// 2. Google OAuth URL Generator Test
console.log('2. Testing Google OAuth URL Generator...');
// Temporarily set a dummy client ID for testing url generation
config.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
const authUrl = googleAuth.getAuthUrl('test-state-xyz');
assert(authUrl.startsWith('https://accounts.google.com/o/oauth2/v2/auth'));
assert(authUrl.includes('test-client-id.apps.googleusercontent.com'));
assert(authUrl.includes('access_type=offline'));
assert(authUrl.includes('prompt=consent'));
assert(authUrl.includes(encodeURIComponent('https://www.googleapis.com/auth/business.manage')));
assert.strictEqual(
  googleAuth.getRedirectUri('https://apna-business-ai.vercel.app/api/auth/google/callback'),
  'https://apna-business-ai.vercel.app/api/auth/google/callback'
);
console.log('   ✅ Google OAuth 2.0 Auth URL conforms to Google specifications.');

// 3. Database Persistence Test
console.log('3. Testing Database (db.js)...');
const testUser = db.saveUser('test_user_001', {
  id: 'test_user_001',
  email: 'client@example.com',
  name: 'Client Business Owner',
  isDemo: true
});
assert.strictEqual(testUser.id, 'test_user_001');

const fetchedUser = db.getUser('test_user_001');
assert.strictEqual(fetchedUser.email, 'client@example.com');

const testSession = db.createSession('session_test_999', 'test_user_001');
assert.strictEqual(testSession.userId, 'test_user_001');

const fetchedSession = db.getSession('session_test_999');
assert.strictEqual(fetchedSession.userId, 'test_user_001');

// Test Manager Delegation DB operations
const deleg = db.saveDelegation('loc_982741982', {
  granted: true,
  role: 'MANAGER',
  managerEmail: 'vandanatewari83@gmail.com',
  grantedAt: new Date().toISOString()
});
assert.strictEqual(deleg.granted, true);
assert.strictEqual(deleg.role, 'MANAGER');

const fetchedDeleg = db.getDelegation('loc_982741982');
assert.strictEqual(fetchedDeleg.role, 'MANAGER');
console.log('   ✅ Database read/write, sessions, and delegation tracking verified.');

// 4. Mock Data & Performance Calculations Test
console.log('4. Testing Mock Data & Performance Calculation Engine...');
assert(mockData.MOCK_BUSINESSES.length >= 2);
const biz1 = mockData.MOCK_BUSINESSES[0];
assert(biz1.locationId);
assert(biz1.keywords.length > 5);

const perf30 = mockData.generateDailyTimeSeries(biz1.locationId, 30);
assert.strictEqual(perf30.timeSeries.length, 30);
assert(typeof perf30.totals.calls.value === 'number');
assert(typeof perf30.totals.directions.value === 'number');
assert(typeof perf30.totals.websiteClicks.value === 'number');
assert(typeof perf30.totals.bookings.value === 'number');
assert(perf30.totals.calls.growth.includes('%'));
console.log(`   ✅ 30-Day Performance calculated: Calls=${perf30.totals.calls.value} (${perf30.totals.calls.growth}), Directions=${perf30.totals.directions.value} (${perf30.totals.directions.growth})`);

// 5. Frontend Files Integrity Test
console.log('5. Verifying Frontend HTML, CSS, and JS Assets...');
const indexHtml = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
assert(indexHtml.includes('btn-google-login'));
assert(indexHtml.includes('btn-demo-login'));
assert(indexHtml.includes('Apna Business AI'));

const dashboardHtml = fs.readFileSync(path.join(__dirname, 'public', 'dashboard.html'), 'utf8');
assert(dashboardHtml.includes('kpi-calls-val'));
assert(dashboardHtml.includes('kpi-directions-val'));
assert(dashboardHtml.includes('performance-chart'));
assert(dashboardHtml.includes('keywords-tbody'));
assert(dashboardHtml.includes('btn-grant-manager'));
assert(dashboardHtml.includes('posts-grid'));

const css = fs.readFileSync(path.join(__dirname, 'public', 'css', 'styles.css'), 'utf8');
assert(css.includes('.dashboard-layout'));
assert(css.includes('.kpi-card'));
assert(css.includes('.chart-container'));
assert(css.includes('.posts-grid'));
assert(css.includes('.app-footer'));
assert(css.includes('.faq-section'));
assert(css.includes('.btn-whatsapp'));

// 5b. Footer, FAQ, Legal & Contact Details Verification
assert(indexHtml.includes('app-footer'));
assert(indexHtml.includes('+91-6389084862'));
assert(indexHtml.includes('Susuhant Golf City Lucknow , Uttar Pradesh 226030'));
assert(indexHtml.includes('faq-section'));
assert(indexHtml.includes('legal-modal'));
assert(indexHtml.includes('privacy-modal'));
assert(indexHtml.includes('footer-whatsapp-btn'));
assert(indexHtml.includes('btn-open-legal-terms'));
assert(indexHtml.includes('btn-open-privacy-policy'));

assert(dashboardHtml.includes('app-footer'));
assert(dashboardHtml.includes('+91-6389084862'));
assert(dashboardHtml.includes('Susuhant Golf City Lucknow , Uttar Pradesh 226030'));
assert(dashboardHtml.includes('legal-modal'));
assert(dashboardHtml.includes('privacy-modal'));

// 5c. Image Assets & Visual Enhancements Verification
assert(fs.existsSync(path.join(__dirname, 'public', 'images', 'hero-seo-growth-dashboard.png')));
assert(fs.existsSync(path.join(__dirname, 'public', 'images', 'feature-gmb-posts.png')));
assert(fs.existsSync(path.join(__dirname, 'public', 'images', 'feature-social-media.png')));
assert(fs.existsSync(path.join(__dirname, 'public', 'images', 'feature-profile-optimization.png')));
assert(fs.existsSync(path.join(__dirname, 'public', 'images', 'feature-competitor-research.png')));
assert(fs.existsSync(path.join(__dirname, 'public', 'images', 'logo_light_background.png')));
assert(fs.existsSync(path.join(__dirname, 'public', 'images', 'logo_dark_background.png')));
assert(indexHtml.includes('logo_light_background.png'));
assert(indexHtml.includes('logo_dark_background.png'));
assert(dashboardHtml.includes('logo_light_background.png'));
assert(dashboardHtml.includes('logo_dark_background.png'));
assert(css.includes('.brand-logo-img'));
assert(indexHtml.includes('hero-seo-growth-dashboard.png'));
assert(indexHtml.includes('feature-social-media.png'));
assert(indexHtml.includes('feature-gmb-posts.png'));
assert(indexHtml.includes('feature-profile-optimization.png'));
assert(indexHtml.includes('feature-competitor-research.png'));
assert(indexHtml.includes('hero-showcase-container'));
assert(dashboardHtml.includes('hero-seo-growth-dashboard.png'));
assert(css.includes('.hero-showcase-container'));
assert(css.includes('.growth-card.with-media'));

const js = fs.readFileSync(path.join(__dirname, 'public', 'js', 'app.js'), 'utf8');
assert(js.includes('renderChart'));
assert(js.includes('refreshMetricsAndKeywords'));
assert(js.includes('renderDelegationCard'));
assert(js.includes('renderPosts'));
console.log('   ✅ All frontend assets, templates, and scripts verified.');

// 6. Test Local Posts & Database Sync
console.log('6. Verifying Local Posts module and DB sync...');
assert(Array.isArray(biz1.posts));
assert(biz1.posts.length >= 1);
assert.strictEqual(typeof gmbApi.fetchLocalPosts, 'function');
assert.strictEqual(typeof gmbApi.createLocalPost, 'function');

// Test DB Post Persistence
const testPost = {
  summary: 'Special Festival Offer: 20% off all consultations this week!',
  topicType: 'OFFER',
  actionType: 'BOOK',
  url: 'https://example.com/book',
  couponCode: 'FESTIVE20'
};
const addedPosts = db.addLocationPost('loc_test_posts', testPost);
assert(addedPosts.length >= 1);
assert.strictEqual(addedPosts[0].couponCode, 'FESTIVE20');

const fetchedLocPosts = db.getLocationPosts('loc_test_posts');
assert.strictEqual(fetchedLocPosts.length, addedPosts.length);
assert.strictEqual(fetchedLocPosts[0].topicType, 'OFFER');
console.log('   ✅ Local posts data structure, createLocalPost API, and DB sync verified.');

// 7. Test Google Reviews & Velocity Analytics
console.log('7. Verifying Google Reviews & Velocity module...');
assert.strictEqual(typeof gmbApi.fetchLocationReviews, 'function');
assert(Array.isArray(biz1.reviews));
assert(biz1.reviews.length >= 5);
assert(biz1.reviews[0].reply && biz1.reviews[0].reply.comment);
assert(dashboardHtml.includes('reviews-section'));
assert(dashboardHtml.includes('review-velocity-grid'));
assert(dashboardHtml.includes('reviews-list'));
assert(js.includes('renderReviews'));
assert(css.includes('.review-velocity-grid'));
assert(css.includes('.review-card'));
console.log('   ✅ Reviews module, 5 latest reviews with replies, and velocity grid verified.');

// 8. Test Package Glimpse, 3-Tier Pricing & Comparison Matrix
console.log('8. Verifying Package Glimpse & 3-Tier Pricing Matrix...');
assert(indexHtml.includes('package-glimpse-section'));
assert(indexHtml.includes('href="#pricing-section"'));
assert(indexHtml.includes('package-comparison'));
assert(indexHtml.includes('799'));
assert(indexHtml.includes('7,200'));
assert(indexHtml.includes('14,000'));
assert(indexHtml.includes('6 Month Plan'));
assert(indexHtml.includes('1 Year Plan'));
assert(indexHtml.includes('10x Growth'));
assert(indexHtml.includes('Website creation included'));
assert(css.includes('.package-glimpse-section'));
assert(css.includes('.comparison-table'));
assert(css.includes('.promo-announcement-bar'));
assert(css.includes('#FF6B00'));
assert(indexHtml.includes('promo-whatsapp-banner'));
assert(dashboardHtml.includes('promo-whatsapp-banner'));
assert(indexHtml.includes('https://wa.me/916389084862?text='));
assert(dashboardHtml.includes('https://wa.me/916389084862?text='));
const gmbApiSource = fs.readFileSync(path.join(__dirname, 'src', 'gmbApi.js'), 'utf8');
assert(gmbApiSource.includes('${GBP_ACCOUNT_MGT_BASE}/locations/${cleanLocId}/admins'));
assert(!gmbApiSource.includes('${GBP_INFO_BASE}/locations/${cleanLocId}/admins'));
console.log('   ✅ Package glimpse, 3-plan grid, comparison table, WhatsApp announcement bar, and Account Management API admin endpoint verified.');

// 9. Test Crypto, Google Sheets Schema, Meta OAuth & Social Connections
console.log('9. Testing Encryption, Google Sheets Schema, Meta OAuth & Social DB...');
const cryptoUtil = require('./src/cryptoUtil');
const sheetsDb = require('./src/googleSheetsDb');
const metaAuth = require('./src/metaAuth');

// Encryption round-trip
const secretPayload = { accessToken: 'fb_page_secret_123', refreshToken: 'ig_secret_456' };
const encrypted = cryptoUtil.encryptJson(secretPayload);
assert(encrypted.startsWith('enc:v1:'));
assert(!encrypted.includes('fb_page_secret_123'));
const decrypted = cryptoUtil.decryptJson(encrypted);
assert.strictEqual(decrypted.accessToken, 'fb_page_secret_123');
assert.strictEqual(decrypted.refreshToken, 'ig_secret_456');

// Signed token round-trip
const signed = cryptoUtil.signToken({ userId: 'google_123', email: 'owner@example.com' }, 60);
const verified = cryptoUtil.verifyToken(signed);
assert.strictEqual(verified.userId, 'google_123');
assert.strictEqual(verified.email, 'owner@example.com');
assert.strictEqual(cryptoUtil.verifyToken(signed + 'tampered'), null);

// Google Sheets schema tabs & webhook mode check
assert(sheetsDb.TAB_HEADERS[sheetsDb.SHEET_TABS.USERS].includes('encryptedTokens'));
assert(sheetsDb.TAB_HEADERS[sheetsDb.SHEET_TABS.SOCIAL].includes('platform'));
assert(sheetsDb.TAB_HEADERS[sheetsDb.SHEET_TABS.POSTS].includes('externalPostId'));
assert.strictEqual(sheetsDb.getMode(), 'local_file');
config.GOOGLE_SHEETS_WEBHOOK_URL = 'https://script.google.com/macros/s/test-script/exec';
assert.strictEqual(sheetsDb.getMode(), 'webhook');
assert.strictEqual(sheetsDb.isConfigured(), true);
config.GOOGLE_SHEETS_WEBHOOK_URL = '';

// Separate Facebook & Instagram OAuth URLs
config.META_APP_ID = 'meta-app-123';
config.META_APP_SECRET = 'meta-secret-456';
config.INSTAGRAM_APP_ID = 'ig-app-789';
config.INSTAGRAM_APP_SECRET = 'ig-secret-999';

const fbState = metaAuth.createSignedOAuthState({ userId: 'google_123', platform: 'facebook' });
const fbUrl = metaAuth.getFacebookAuthUrl(fbState, 'https://apna-business-ai.vercel.app');
assert(fbUrl.startsWith('https://www.facebook.com/'));
assert(fbUrl.includes('pages_manage_posts'));
assert(fbUrl.includes(encodeURIComponent('https://apna-business-ai.vercel.app/api/auth/facebook/callback')));

const igState = metaAuth.createSignedOAuthState({ userId: 'google_123', platform: 'instagram' });
const igUrl = metaAuth.getInstagramAuthUrl(igState, 'https://apna-business-ai.vercel.app');
assert(igUrl.startsWith('https://www.instagram.com/oauth/authorize'));
assert(igUrl.includes('instagram_business_content_publish'));
assert(igUrl.includes(encodeURIComponent('https://apna-business-ai.vercel.app/api/auth/instagram/callback')));

// Social DB independent connect / disconnect
db.deleteSocialConnection('test_user_social', 'facebook');
db.deleteSocialConnection('test_user_social', 'instagram');

db.saveSocialConnection('test_user_social', 'facebook', {
  connected: true,
  accountId: 'page_1',
  accountName: 'Test Page'
});
let socialState = db.getSocialConnections('test_user_social');
assert.strictEqual(socialState.facebook.connected, true);
assert.strictEqual(socialState.instagram, null);

db.saveSocialConnection('test_user_social', 'instagram', {
  connected: true,
  accountId: 'ig_1',
  username: 'test_ig'
});
socialState = db.getSocialConnections('test_user_social');
assert.strictEqual(socialState.facebook.connected, true);
assert.strictEqual(socialState.instagram.connected, true);

db.deleteSocialConnection('test_user_social', 'facebook');
socialState = db.getSocialConnections('test_user_social');
assert.strictEqual(socialState.facebook, null);
assert.strictEqual(socialState.instagram.connected, true);
db.deleteSocialConnection('test_user_social', 'instagram');

// Frontend social & agency UI integrity
assert(dashboardHtml.includes('btn-connect-facebook'));
assert(dashboardHtml.includes('btn-connect-instagram'));
assert(dashboardHtml.includes('fb-status-badge'));
assert(dashboardHtml.includes('ig-status-badge'));
assert(dashboardHtml.includes('agency-publisher-modal'));
assert(fs.existsSync(path.join(__dirname, 'public', 'privacy.html')));
assert(js.includes('startSocialConnect'));
assert(js.includes('renderSocialConnectionCards'));
assert(js.includes('submitAgencyPublish'));
assert(css.includes('.social-connect-grid'));
assert(css.includes('.btn-facebook'));
assert(css.includes('.btn-instagram'));
console.log('   ✅ Encryption, Sheets schema, separate FB/IG OAuth URLs, social DB, and UI verified.');

// 10. End-to-End HTTP Route Integration Test (Demo Login -> Connect FB -> Connect IG -> Agency Publish)
console.log('10. Running HTTP integration tests against server.requestHandler...');
const http = require('http');
const server = require('./src/server');

function httpRequest(port, method, reqPath, body = null, cookie = '') {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const headers = {};
    if (payload) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(payload);
    }
    if (cookie) headers['Cookie'] = cookie;

    const req = http.request({ hostname: '127.0.0.1', port, path: reqPath, method, headers }, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(data); } catch (e) {}
        resolve({ status: res.statusCode, headers: res.headers, json, raw: data });
      });
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  try {
    // 1. Demo login
    const loginRes = await httpRequest(port, 'POST', '/api/auth/demo-login');
    assert.strictEqual(loginRes.status, 200);
    const setCookie = loginRes.headers['set-cookie']?.[0] || '';
    const cookieVal = setCookie.split(';')[0];
    assert(cookieVal.startsWith('gmb_session='));

    // 2. Clean initial social state
    await httpRequest(port, 'POST', '/api/social/disconnect', { platform: 'facebook' }, cookieVal);
    await httpRequest(port, 'POST', '/api/social/disconnect', { platform: 'instagram' }, cookieVal);

    let stRes = await httpRequest(port, 'GET', '/api/social/status', null, cookieVal);
    assert.strictEqual(stRes.status, 200);
    assert.strictEqual(stRes.json.facebook.connected, false);
    assert.strictEqual(stRes.json.instagram.connected, false);

    // 3. Connect ONLY Facebook
    const fbUrlRes = await httpRequest(port, 'GET', '/api/auth/facebook/url', null, cookieVal);
    assert.strictEqual(fbUrlRes.json.demoMode, true);
    const fbConnRes = await httpRequest(port, 'POST', '/api/social/demo-connect', { platform: 'facebook' }, cookieVal);
    assert.strictEqual(fbConnRes.status, 200);

    stRes = await httpRequest(port, 'GET', '/api/social/status', null, cookieVal);
    assert.strictEqual(stRes.json.facebook.connected, true);
    assert.strictEqual(stRes.json.instagram.connected, false);

    // 4. Connect Instagram too
    const igConnRes = await httpRequest(port, 'POST', '/api/social/demo-connect', { platform: 'instagram' }, cookieVal);
    assert.strictEqual(igConnRes.status, 200);
    stRes = await httpRequest(port, 'GET', '/api/social/status', null, cookieVal);
    assert.strictEqual(stRes.json.facebook.connected, true);
    assert.strictEqual(stRes.json.instagram.connected, true);

    // 5. Agency publish across Google + Facebook + Instagram
    const pubRes = await httpRequest(port, 'POST', '/api/agency/publish', {
      targetUserId: 'demo_user_apex_health',
      locationId: 'loc_982741982',
      platforms: ['google', 'facebook', 'instagram'],
      summary: 'Automated Agency Multi-Platform Test Post',
      imageUrl: 'https://images.unsplash.com/photo-1588776814546-1ffcf47267a5?w=600'
    }, cookieVal);
    assert.strictEqual(pubRes.status, 201);
    assert.strictEqual(pubRes.json.results.google.success, true);
    assert.strictEqual(pubRes.json.results.facebook.success, true);
    assert.strictEqual(pubRes.json.results.instagram.success, true);

    console.log('   ✅ HTTP integration tests (Demo Login -> FB only -> FB+IG -> Agency Publish) passed.');
    console.log('\n🎉 ALL UNIT & INTEGRITY TESTS PASSED SUCCESSFULLY!');
  } finally {
    server.close();
  }
})().catch(err => {
  console.error('Integration test failed:', err);
  server.close();
  process.exit(1);
});
