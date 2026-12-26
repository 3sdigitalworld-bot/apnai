const crypto = require('crypto');
const config = require('./config');
const cryptoUtil = require('./cryptoUtil');

function normalizeBaseUrl(customBaseUrl = null) {
  const rawBase = customBaseUrl || config.BASE_URL || 'http://localhost:3000';
  return rawBase
    .replace(/\/api\/auth\/(google|facebook|instagram)\/callback\/?$/i, '')
    .replace(/\/+$/, '');
}

function getFacebookRedirectUri(customBaseUrl = null) {
  if (config.META_REDIRECT_URI) {
    return config.META_REDIRECT_URI.replace(/\/+$/, '');
  }
  return `${normalizeBaseUrl(customBaseUrl)}/api/auth/facebook/callback`;
}

function getInstagramRedirectUri(customBaseUrl = null) {
  if (config.INSTAGRAM_REDIRECT_URI) {
    return config.INSTAGRAM_REDIRECT_URI.replace(/\/+$/, '');
  }
  return `${normalizeBaseUrl(customBaseUrl)}/api/auth/instagram/callback`;
}

function isFacebookConfigured() {
  return Boolean(config.META_APP_ID && config.META_APP_SECRET);
}

function isInstagramDirectConfigured() {
  return Boolean(config.INSTAGRAM_APP_ID && config.INSTAGRAM_APP_SECRET);
}

function isInstagramConfigured() {
  return isInstagramDirectConfigured() || isFacebookConfigured();
}

function createSignedOAuthState(payload) {
  return cryptoUtil.signToken(
    {
      ...payload,
      nonce: crypto.randomBytes(8).toString('hex')
    },
    600 // 10 minutes
  );
}

function verifySignedOAuthState(stateToken) {
  return cryptoUtil.verifyToken(stateToken);
}

/**
 * Generates separate Facebook Login OAuth URL (for Page publishing & insights)
 */
function getFacebookAuthUrl(state, customBaseUrl = null) {
  if (!isFacebookConfigured()) {
    throw new Error('META_APP_ID and META_APP_SECRET are not configured');
  }
  const version = config.META_GRAPH_VERSION || 'v21.0';
  const redirectUri = getFacebookRedirectUri(customBaseUrl);
  const params = new URLSearchParams({
    client_id: config.META_APP_ID,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: config.FACEBOOK_OAUTH_SCOPES.join(','),
    state
  });
  return `https://www.facebook.com/${version}/dialog/oauth?${params.toString()}`;
}

/**
 * Generates separate Instagram OAuth URL.
 * Prefers Direct Instagram Login (INSTAGRAM_APP_ID), or falls back to Facebook Login for IG Business accounts.
 */
function getInstagramAuthUrl(state, customBaseUrl = null) {
  const redirectUri = getInstagramRedirectUri(customBaseUrl);

  if (isInstagramDirectConfigured()) {
    const params = new URLSearchParams({
      enable_fb_login: '0',
      force_authentication: '1',
      client_id: config.INSTAGRAM_APP_ID,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: config.INSTAGRAM_OAUTH_SCOPES.join(','),
      state
    });
    return `https://www.instagram.com/oauth/authorize?${params.toString()}`;
  }

  if (isFacebookConfigured()) {
    const version = config.META_GRAPH_VERSION || 'v21.0';
    const params = new URLSearchParams({
      client_id: config.META_APP_ID,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: config.INSTAGRAM_VIA_FB_SCOPES.join(','),
      state
    });
    return `https://www.facebook.com/${version}/dialog/oauth?${params.toString()}`;
  }

  throw new Error('INSTAGRAM_APP_ID (or META_APP_ID fallback) is not configured');
}

/**
 * Exchanges Facebook OAuth code for short-lived token, then upgrades to 60-day long-lived token
 */
async function exchangeFacebookCode(code, customBaseUrl = null) {
  const version = config.META_GRAPH_VERSION || 'v21.0';
  const redirectUri = getFacebookRedirectUri(customBaseUrl);

  const tokenParams = new URLSearchParams({
    client_id: config.META_APP_ID,
    client_secret: config.META_APP_SECRET,
    redirect_uri: redirectUri,
    code
  });

  const res = await fetch(`https://graph.facebook.com/${version}/oauth/access_token?${tokenParams.toString()}`);
  const data = await res.json();
  if (!res.ok || data.error || !data.access_token) {
    throw new Error(`Facebook OAuth Error: ${data.error?.message || res.statusText}`);
  }

  // Exchange for 60-day long-lived User Token (so Page tokens retrieved from /me/accounts never expire!)
  const longParams = new URLSearchParams({
    grant_type: 'fb_exchange_token',
    client_id: config.META_APP_ID,
    client_secret: config.META_APP_SECRET,
    fb_exchange_token: data.access_token
  });

  const longRes = await fetch(`https://graph.facebook.com/${version}/oauth/access_token?${longParams.toString()}`);
  const longData = await longRes.json();
  if (longRes.ok && longData.access_token) {
    return {
      accessToken: longData.access_token,
      expiresIn: longData.expires_in || 5184000,
      tokenType: longData.token_type || 'bearer'
    };
  }

  return {
    accessToken: data.access_token,
    expiresIn: data.expires_in || 3600,
    tokenType: data.token_type || 'bearer'
  };
}

/**
 * Exchanges Instagram OAuth code (Direct Instagram Login OR Facebook-linked fallback)
 */
async function exchangeInstagramCode(code, customBaseUrl = null) {
  const redirectUri = getInstagramRedirectUri(customBaseUrl);

  if (isInstagramDirectConfigured()) {
    const body = new URLSearchParams({
      client_id: config.INSTAGRAM_APP_ID,
      client_secret: config.INSTAGRAM_APP_SECRET,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
      code
    });

    const res = await fetch('https://api.instagram.com/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString()
    });
    const data = await res.json();
    if (!res.ok || data.error_message || !data.access_token) {
      throw new Error(`Instagram OAuth Error: ${data.error_message || data.error_type || res.statusText}`);
    }

    // Upgrade to 60-day long-lived Instagram token
    const longParams = new URLSearchParams({
      grant_type: 'ig_exchange_token',
      client_secret: config.INSTAGRAM_APP_SECRET,
      access_token: data.access_token
    });
    const longRes = await fetch(`https://graph.instagram.com/access_token?${longParams.toString()}`);
    const longData = await longRes.json();

    if (longRes.ok && longData.access_token) {
      return {
        apiMode: 'instagram_direct',
        accessToken: longData.access_token,
        expiresIn: longData.expires_in || 5184000,
        igUserId: data.user_id ? String(data.user_id) : ''
      };
    }

    return {
      apiMode: 'instagram_direct',
      accessToken: data.access_token,
      expiresIn: 3600,
      igUserId: data.user_id ? String(data.user_id) : ''
    };
  }

  // Fallback via Facebook Login
  const version = config.META_GRAPH_VERSION || 'v21.0';
  const tokenParams = new URLSearchParams({
    client_id: config.META_APP_ID,
    client_secret: config.META_APP_SECRET,
    redirect_uri: redirectUri,
    code
  });
  const res = await fetch(`https://graph.facebook.com/${version}/oauth/access_token?${tokenParams.toString()}`);
  const data = await res.json();
  if (!res.ok || data.error || !data.access_token) {
    throw new Error(`Instagram-via-Facebook OAuth Error: ${data.error?.message || res.statusText}`);
  }

  const longParams = new URLSearchParams({
    grant_type: 'fb_exchange_token',
    client_id: config.META_APP_ID,
    client_secret: config.META_APP_SECRET,
    fb_exchange_token: data.access_token
  });
  const longRes = await fetch(`https://graph.facebook.com/${version}/oauth/access_token?${longParams.toString()}`);
  const longData = await longRes.json();

  return {
    apiMode: 'facebook_linked',
    accessToken: (longRes.ok && longData.access_token) ? longData.access_token : data.access_token,
    expiresIn: (longRes.ok && longData.expires_in) ? longData.expires_in : (data.expires_in || 3600),
    igUserId: ''
  };
}

/**
 * Refreshes a 60-day Direct Instagram Login token before expiration
 */
async function refreshInstagramToken(accessToken) {
  const params = new URLSearchParams({
    grant_type: 'ig_refresh_token',
    access_token: accessToken
  });
  const res = await fetch(`https://graph.instagram.com/refresh_access_token?${params.toString()}`);
  const data = await res.json();
  if (!res.ok || data.error || !data.access_token) {
    throw new Error(`Instagram Token Refresh Error: ${data.error?.message || res.statusText}`);
  }
  return {
    accessToken: data.access_token,
    expiresIn: data.expires_in || 5184000
  };
}

/**
 * Parses and verifies Meta's signed_request payload for Data Deletion Callback
 */
function parseSignedRequest(signedRequest, appSecret) {
  if (!signedRequest || !signedRequest.includes('.')) {
    throw new Error('Invalid signed_request format');
  }
  const [encodedSig, payload] = signedRequest.split('.', 2);
  const sig = cryptoUtil.base64UrlDecode(encodedSig);
  const data = JSON.parse(cryptoUtil.base64UrlDecode(payload).toString('utf8'));

  if (appSecret) {
    const expectedSig = crypto
      .createHmac('sha256', appSecret)
      .update(payload)
      .digest();
    if (sig.length !== expectedSig.length || !crypto.timingSafeEqual(sig, expectedSig)) {
      throw new Error('Invalid signed_request signature');
    }
  }
  return data;
}

module.exports = {
  getFacebookRedirectUri,
  getInstagramRedirectUri,
  isFacebookConfigured,
  isInstagramDirectConfigured,
  isInstagramConfigured,
  createSignedOAuthState,
  verifySignedOAuthState,
  getFacebookAuthUrl,
  getInstagramAuthUrl,
  exchangeFacebookCode,
  exchangeInstagramCode,
  refreshInstagramToken,
  parseSignedRequest
};
