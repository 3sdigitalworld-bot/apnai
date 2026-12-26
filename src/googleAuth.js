const config = require('./config');

/**
 * Returns the resolved OAuth redirect URI
 */
function getRedirectUri(customBaseUrl = null) {
  if (config.GOOGLE_REDIRECT_URI) {
    return config.GOOGLE_REDIRECT_URI.replace(/\/+$/, '');
  }
  const rawBase = customBaseUrl || config.BASE_URL || 'http://localhost:3000';
  const base = rawBase
    .replace(/\/api\/auth\/google\/callback\/?$/i, '')
    .replace(/\/+$/, '');
  return `${base}/api/auth/google/callback`;
}

/**
 * Generates the Google OAuth 2.0 Authorization URL
 */
function getAuthUrl(state = 'gmb-auth-flow', customBaseUrl = null) {
  if (!config.GOOGLE_CLIENT_ID) {
    throw new Error('GOOGLE_CLIENT_ID is not configured in .env or Vercel environment variables');
  }

  const redirectUri = getRedirectUri(customBaseUrl);
  const scopes = config.OAUTH_SCOPES.join(' ');

  const params = new URLSearchParams({
    client_id: config.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: scopes,
    access_type: 'offline', // Crucial: gives long-term refresh token for agency management!
    prompt: 'consent',      // Forces Google consent screen so refresh token is always returned
    include_granted_scopes: 'true',
    state: state
  });

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

/**
 * Exchanges authorization code for access and refresh tokens
 */
async function exchangeCodeForTokens(code, customBaseUrl = null) {
  const redirectUri = getRedirectUri(customBaseUrl);

  const body = new URLSearchParams({
    code: code,
    client_id: config.GOOGLE_CLIENT_ID,
    client_secret: config.GOOGLE_CLIENT_SECRET,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code'
  });

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: body.toString()
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Google OAuth Token Error: ${data.error_description || data.error || res.statusText}`);
  }

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresIn: data.expires_in,
    scope: data.scope,
    idToken: data.id_token
  };
}

/**
 * Refreshes an expired access token using the stored refresh token
 */
async function refreshAccessToken(refreshToken) {
  const body = new URLSearchParams({
    client_id: config.GOOGLE_CLIENT_ID,
    client_secret: config.GOOGLE_CLIENT_SECRET,
    refresh_token: refreshToken,
    grant_type: 'refresh_token'
  });

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: body.toString()
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Google Token Refresh Error: ${data.error_description || data.error || res.statusText}`);
  }

  return {
    accessToken: data.access_token,
    expiresIn: data.expires_in
  };
}

/**
 * Fetches user profile using access token
 */
async function getUserInfo(accessToken) {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: {
      Authorization: `Bearer ${accessToken}`
    }
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch user info: ${res.statusText}`);
  }

  return await res.json();
}

module.exports = {
  getRedirectUri,
  getAuthUrl,
  exchangeCodeForTokens,
  refreshAccessToken,
  getUserInfo
};
