const crypto = require('crypto');
const config = require('./config');
const cryptoUtil = require('./cryptoUtil');

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';

const SHEET_TABS = {
  USERS: 'Users',
  SOCIAL: 'SocialConnections',
  DELEGATIONS: 'Delegations',
  POSTS: 'Posts'
};

const TAB_HEADERS = {
  [SHEET_TABS.USERS]: ['userId', 'email', 'name', 'picture', 'isDemo', 'encryptedTokens', 'updatedAt'],
  [SHEET_TABS.SOCIAL]: [
    'connectionKey',
    'userId',
    'platform',
    'connected',
    'accountId',
    'accountName',
    'username',
    'profilePicture',
    'followersCount',
    'locationId',
    'encryptedTokens',
    'metaJson',
    'updatedAt'
  ],
  [SHEET_TABS.DELEGATIONS]: ['locationId', 'granted', 'role', 'managerEmail', 'grantedAt', 'metaJson', 'updatedAt'],
  [SHEET_TABS.POSTS]: [
    'postId',
    'locationId',
    'platform',
    'topicType',
    'summary',
    'mediaUrl',
    'actionType',
    'url',
    'couponCode',
    'externalPostId',
    'status',
    'createTime',
    'metaJson'
  ]
};

let cachedAccessToken = null;
let cachedTokenExpiry = 0;
let initializedSheetId = null;

function isWebhookConfigured() {
  return Boolean(config.GOOGLE_SHEETS_WEBHOOK_URL);
}

function isServiceAccountConfigured() {
  return Boolean(
    config.GOOGLE_SHEET_ID &&
    config.GOOGLE_SERVICE_ACCOUNT_EMAIL &&
    config.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY
  );
}

function isConfigured() {
  return isWebhookConfigured() || isServiceAccountConfigured();
}

function getMode() {
  if (isWebhookConfigured()) return 'webhook';
  if (isServiceAccountConfigured()) return 'service_account';
  return 'local_file';
}

async function callWebhook(action, payload = {}) {
  if (!isWebhookConfigured()) {
    throw new Error('GOOGLE_SHEETS_WEBHOOK_URL is not configured');
  }
  const res = await fetch(config.GOOGLE_SHEETS_WEBHOOK_URL, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action,
      secret: config.GOOGLE_SHEETS_WEBHOOK_SECRET || config.SESSION_SECRET || '',
      ...payload
    })
  });

  const text = await res.text();
  let json = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch (e) {
    throw new Error(`Invalid response from Google Sheets Webhook (${res.status}): ${text.slice(0, 160)}`);
  }

  if (!res.ok || json.error) {
    throw new Error(`Google Sheets Webhook Error: ${json.error || res.statusText}`);
  }
  return json;
}

/**
 * Generates a Google Service Account OAuth2 access token using RS256 JWT (zero dependencies)
 */
async function getServiceAccountToken() {
  if (!isConfigured()) {
    throw new Error('Google Sheets database credentials are not configured');
  }

  if (cachedAccessToken && Date.now() < cachedTokenExpiry - 60000) {
    return cachedAccessToken;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const header = cryptoUtil.base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claimSet = cryptoUtil.base64UrlEncode(JSON.stringify({
    iss: config.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    scope: 'https://www.googleapis.com/auth/spreadsheets',
    aud: GOOGLE_TOKEN_URL,
    exp: nowSec + 3600,
    iat: nowSec
  }));

  const signingInput = `${header}.${claimSet}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  const signature = cryptoUtil.base64UrlEncode(signer.sign(config.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY));
  const jwt = `${signingInput}.${signature}`;

  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion: jwt
  });

  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString()
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(`Google Service Account Auth Error: ${data.error_description || data.error || res.statusText}`);
  }

  cachedAccessToken = data.access_token;
  cachedTokenExpiry = Date.now() + ((data.expires_in || 3600) * 1000);
  return cachedAccessToken;
}

async function sheetsFetch(pathSuffix, options = {}) {
  const token = await getServiceAccountToken();
  const url = `${SHEETS_API_BASE}/${encodeURIComponent(config.GOOGLE_SHEET_ID)}${pathSuffix}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });

  const text = await res.text();
  let json = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch (e) {
    json = { raw: text };
  }

  if (!res.ok) {
    const msg = json.error?.message || res.statusText;
    throw new Error(`Google Sheets API Error (${res.status}): ${msg}`);
  }
  return json;
}

/**
 * Ensures the required tabs and header rows exist in the Google Spreadsheet
 */
async function ensureSchema() {
  if (!isConfigured()) return false;
  if (isWebhookConfigured()) {
    await callWebhook('ensureSchema', { headers: TAB_HEADERS });
    return true;
  }
  if (initializedSheetId === config.GOOGLE_SHEET_ID) return true;

  const meta = await sheetsFetch('?fields=sheets.properties.title');
  const existingTitles = new Set((meta.sheets || []).map(s => s.properties?.title));
  const missingTabs = Object.values(SHEET_TABS).filter(t => !existingTitles.has(t));

  if (missingTabs.length > 0) {
    await sheetsFetch(':batchUpdate', {
      method: 'POST',
      body: JSON.stringify({
        requests: missingTabs.map(title => ({
          addSheet: { properties: { title } }
        }))
      })
    });
  }

  // Ensure headers exist on each tab
  const ranges = Object.values(SHEET_TABS).map(t => encodeURIComponent(`${t}!A1:Z1`));
  const headerRes = await sheetsFetch(`:batchGet?ranges=${ranges.join('&ranges=')}`);
  const valueRanges = headerRes.valueRanges || [];

  const headerUpdates = [];
  Object.values(SHEET_TABS).forEach((tab, idx) => {
    const row = valueRanges[idx]?.values?.[0] || [];
    if (row.length === 0) {
      headerUpdates.push({
        range: `${tab}!A1`,
        values: [TAB_HEADERS[tab]]
      });
    }
  });

  if (headerUpdates.length > 0) {
    await sheetsFetch('/values:batchUpdate', {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: headerUpdates
      })
    });
  }

  initializedSheetId = config.GOOGLE_SHEET_ID;
  return true;
}

/**
 * Parses raw row arrays from all 4 tabs into the in-memory db structure
 */
function parseTableRows(userRows = [], socialRows = [], delegRows = [], postRows = []) {
  const users = {};
  const socialConnections = {};
  const delegations = {};
  const locationPosts = {};

  // 1. Users
  for (const r of userRows) {
    const [userId, email, name, picture, isDemoStr, encTokens, updatedAt] = r;
    if (!userId) continue;
    users[userId] = {
      id: userId,
      email: email || '',
      name: name || '',
      picture: picture || '',
      isDemo: isDemoStr === true || String(isDemoStr) === 'true',
      tokens: cryptoUtil.decryptJson(encTokens, {}),
      updatedAt: updatedAt || new Date().toISOString()
    };
  }

  // 2. SocialConnections
  for (const r of socialRows) {
    const [
      connectionKey,
      userId,
      platform,
      connectedStr,
      accountId,
      accountName,
      username,
      profilePicture,
      followersStr,
      locationId,
      encTokens,
      metaJson,
      updatedAt
    ] = r;
    if (!userId || !platform) continue;
    if (!socialConnections[userId]) socialConnections[userId] = {};
    let meta = {};
    try {
      meta = metaJson ? JSON.parse(metaJson) : {};
    } catch (e) {
      meta = {};
    }
    const tokens = cryptoUtil.decryptJson(encTokens, {});
    socialConnections[userId][platform] = {
      connectionKey: connectionKey || `${userId}::${platform}`,
      userId,
      platform,
      connected: connectedStr === true || String(connectedStr) === 'true',
      accountId: accountId || '',
      accountName: accountName || '',
      username: username || '',
      profilePicture: profilePicture || '',
      followersCount: parseInt(followersStr || '0', 10) || 0,
      locationId: locationId || '',
      tokens,
      ...meta,
      updatedAt: updatedAt || new Date().toISOString()
    };
  }

  // 3. Delegations
  for (const r of delegRows) {
    const [locationId, grantedStr, role, managerEmail, grantedAt, metaJson, updatedAt] = r;
    if (!locationId) continue;
    let meta = {};
    try {
      meta = metaJson ? JSON.parse(metaJson) : {};
    } catch (e) {
      meta = {};
    }
    delegations[locationId] = {
      granted: grantedStr === true || String(grantedStr) === 'true',
      role: role || 'NONE',
      managerEmail: managerEmail || '',
      grantedAt: grantedAt || null,
      ...meta,
      updatedAt: updatedAt || new Date().toISOString()
    };
  }

  // 4. Posts
  for (const r of postRows) {
    const [
      postId,
      locationId,
      platform,
      topicType,
      summary,
      mediaUrl,
      actionType,
      url,
      couponCode,
      externalPostId,
      status,
      createTime,
      metaJson
    ] = r;
    if (!postId || !locationId) continue;
    let meta = {};
    try {
      meta = metaJson ? JSON.parse(metaJson) : {};
    } catch (e) {
      meta = {};
    }
    if (!locationPosts[locationId]) locationPosts[locationId] = [];
    locationPosts[locationId].push({
      id: postId,
      locationId,
      platform: platform || 'google',
      topicType: topicType || 'STANDARD',
      summary: summary || '',
      mediaUrl: mediaUrl || '',
      actionType: actionType || 'LEARN_MORE',
      url: url || '',
      couponCode: couponCode || '',
      externalPostId: externalPostId || '',
      state: status || 'LIVE',
      createTime: createTime || new Date().toISOString(),
      ...meta
    });
  }

  for (const locId of Object.keys(locationPosts)) {
    locationPosts[locId].sort((a, b) => new Date(b.createTime || 0) - new Date(a.createTime || 0));
  }

  return { users, socialConnections, delegations, locationPosts };
}

/**
 * Loads all persisted tables from Google Sheets into an object matching db.js shape
 */
async function loadAllData() {
  if (!isConfigured()) return null;

  if (isWebhookConfigured()) {
    const res = await callWebhook('loadAll', { headers: TAB_HEADERS });
    const tables = res.tables || {};
    return parseTableRows(
      tables[SHEET_TABS.USERS] || [],
      tables[SHEET_TABS.SOCIAL] || [],
      tables[SHEET_TABS.DELEGATIONS] || [],
      tables[SHEET_TABS.POSTS] || []
    );
  }

  await ensureSchema();

  const tabs = Object.values(SHEET_TABS);
  const ranges = tabs.map(t => encodeURIComponent(`${t}!A2:Z1000`));
  const data = await sheetsFetch(`:batchGet?ranges=${ranges.join('&ranges=')}`);
  const vr = data.valueRanges || [];

  return parseTableRows(
    vr[0]?.values || [],
    vr[1]?.values || [],
    vr[2]?.values || [],
    vr[3]?.values || []
  );
}

/**
 * Finds the 1-based sheet row index matching keyValue in column A, or -1 if missing
 */
async function findRowNumber(tabName, keyValue) {
  const range = encodeURIComponent(`${tabName}!A:A`);
  const data = await sheetsFetch(`/values/${range}`);
  const rows = data.values || [];
  for (let i = 1; i < rows.length; i++) {
    if (rows[i] && rows[i][0] === keyValue) {
      return i + 1; // 1-based Sheets row number
    }
  }
  return -1;
}

async function upsertRow(tabName, keyValue, rowValues) {
  if (!isConfigured()) return;
  if (isWebhookConfigured()) {
    await callWebhook('upsert', {
      tabName,
      keyValue,
      rowValues,
      headers: TAB_HEADERS[tabName]
    });
    return;
  }
  await ensureSchema();
  const rowNumber = await findRowNumber(tabName, keyValue);

  if (rowNumber > 0) {
    const range = encodeURIComponent(`${tabName}!A${rowNumber}`);
    await sheetsFetch(`/values/${range}?valueInputOption=RAW`, {
      method: 'PUT',
      body: JSON.stringify({ values: [rowValues] })
    });
  } else {
    const range = encodeURIComponent(`${tabName}!A1`);
    await sheetsFetch(`/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
      method: 'POST',
      body: JSON.stringify({ values: [rowValues] })
    });
  }
}

async function deleteRowByKey(tabName, keyValue) {
  if (!isConfigured()) return;
  if (isWebhookConfigured()) {
    await callWebhook('delete', { tabName, keyValue });
    return;
  }
  await ensureSchema();
  const rowNumber = await findRowNumber(tabName, keyValue);
  if (rowNumber <= 1) return;

  const meta = await sheetsFetch('?fields=sheets.properties');
  const sheet = (meta.sheets || []).find(s => s.properties?.title === tabName);
  if (!sheet) return;

  await sheetsFetch(':batchUpdate', {
    method: 'POST',
    body: JSON.stringify({
      requests: [{
        deleteDimension: {
          range: {
            sheetId: sheet.properties.sheetId,
            dimension: 'ROWS',
            startIndex: rowNumber - 1,
            endIndex: rowNumber
          }
        }
      }]
    })
  });
}

async function saveUserRow(user) {
  if (!isConfigured() || !user?.id) return;
  const row = [
    user.id,
    user.email || '',
    user.name || '',
    user.picture || '',
    String(Boolean(user.isDemo)),
    cryptoUtil.encryptJson(user.tokens || {}),
    user.updatedAt || new Date().toISOString()
  ];
  await upsertRow(SHEET_TABS.USERS, user.id, row);
}

async function saveSocialConnectionRow(userId, platform, conn) {
  if (!isConfigured() || !userId || !platform) return;
  const connectionKey = `${userId}::${platform}`;
  const {
    tokens,
    connectionKey: _ck,
    userId: _uid,
    platform: _plat,
    connected,
    accountId,
    accountName,
    username,
    profilePicture,
    followersCount,
    locationId,
    updatedAt,
    ...restMeta
  } = conn || {};

  // Strip any accessToken inside pages list before putting into plain metaJson
  const safeMeta = { ...restMeta };
  if (Array.isArray(safeMeta.pages)) {
    safeMeta.pages = safeMeta.pages.map(p => ({
      id: p.id,
      name: p.name,
      category: p.category || '',
      followersCount: p.followersCount || 0,
      pictureUrl: p.pictureUrl || '',
      hasInstagram: Boolean(p.instagramBusinessAccount),
      instagramBusinessAccount: p.instagramBusinessAccount || null
    }));
  }

  const row = [
    connectionKey,
    userId,
    platform,
    String(Boolean(connected)),
    accountId || '',
    accountName || '',
    username || '',
    profilePicture || '',
    String(followersCount || 0),
    locationId || '',
    cryptoUtil.encryptJson(tokens || {}),
    JSON.stringify(safeMeta),
    updatedAt || new Date().toISOString()
  ];
  await upsertRow(SHEET_TABS.SOCIAL, connectionKey, row);
}

async function deleteSocialConnectionRow(userId, platform) {
  if (!isConfigured() || !userId || !platform) return;
  await deleteRowByKey(SHEET_TABS.SOCIAL, `${userId}::${platform}`);
}

async function saveDelegationRow(locationId, deleg) {
  if (!isConfigured() || !locationId) return;
  const { granted, role, managerEmail, grantedAt, updatedAt, ...restMeta } = deleg || {};
  const row = [
    locationId,
    String(Boolean(granted)),
    role || 'NONE',
    managerEmail || '',
    grantedAt || '',
    JSON.stringify(restMeta),
    updatedAt || new Date().toISOString()
  ];
  await upsertRow(SHEET_TABS.DELEGATIONS, locationId, row);
}

async function savePostRow(locationId, post) {
  if (!isConfigured() || !locationId || !post?.id) return;
  const {
    id,
    platform,
    topicType,
    summary,
    mediaUrl,
    actionType,
    url,
    couponCode,
    externalPostId,
    state,
    createTime,
    locationId: _loc,
    ...restMeta
  } = post;
  const row = [
    id,
    locationId,
    platform || 'google',
    topicType || 'STANDARD',
    summary || '',
    mediaUrl || '',
    actionType || 'LEARN_MORE',
    url || '',
    couponCode || '',
    externalPostId || '',
    state || 'LIVE',
    createTime || new Date().toISOString(),
    JSON.stringify(restMeta)
  ];
  await upsertRow(SHEET_TABS.POSTS, id, row);
}

module.exports = {
  SHEET_TABS,
  TAB_HEADERS,
  isWebhookConfigured,
  isServiceAccountConfigured,
  isConfigured,
  getMode,
  ensureSchema,
  loadAllData,
  saveUserRow,
  saveSocialConnectionRow,
  deleteSocialConnectionRow,
  saveDelegationRow,
  savePostRow
};
