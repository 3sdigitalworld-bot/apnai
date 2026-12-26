const fs = require('fs');
const path = require('path');

// Simple native .env loader without external dependency
function loadEnv() {
  const envPath = path.resolve(__dirname, '..', '.env');
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf8');
    const lines = content.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx !== -1) {
        const key = trimmed.slice(0, eqIdx).trim();
        const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    }
  }
}

loadEnv();

/**
 * Case-insensitive & alias-aware environment variable resolver
 * Ensures variables configured in Vercel, Docker, or .env are cleanly recognized
 */
function getEnv(aliases, fallback = '') {
  for (const name of aliases) {
    if (process.env[name]) {
      const val = String(process.env[name]).trim().replace(/^["']|["']$/g, '');
      if (val) return val;
    }
  }
  const allKeys = Object.keys(process.env);
  for (const target of aliases) {
    const targetNorm = target.toUpperCase().replace(/[^A-Z0-9]/g, '');
    for (const key of allKeys) {
      const keyNorm = key.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (keyNorm === targetNorm) {
        const val = String(process.env[key]).trim().replace(/^["']|["']$/g, '');
        if (val) return val;
      }
    }
  }
  return fallback;
}

function getMatchedKey(aliases) {
  for (const name of aliases) {
    if (process.env[name]) return name;
  }
  const allKeys = Object.keys(process.env);
  for (const target of aliases) {
    const targetNorm = target.toUpperCase().replace(/[^A-Z0-9]/g, '');
    for (const key of allKeys) {
      const keyNorm = key.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (keyNorm === targetNorm) return key;
    }
  }
  return null;
}

const CLIENT_ID_ALIASES = [
  'GOOGLE_CLIENT_ID',
  'GOOGLE_OAUTH_CLIENT_ID',
  'GOOGLE_AUTH_CLIENT_ID',
  'OAUTH_CLIENT_ID',
  'CLIENT_ID',
  'GOOGLE_CLIENT',
  'GOOGLE_ID',
  'NEXT_PUBLIC_GOOGLE_CLIENT_ID',
  'VITE_GOOGLE_CLIENT_ID'
];

const CLIENT_SECRET_ALIASES = [
  'GOOGLE_CLIENT_SECRET',
  'GOOGLE_OAUTH_CLIENT_SECRET',
  'GOOGLE_AUTH_CLIENT_SECRET',
  'OAUTH_CLIENT_SECRET',
  'CLIENT_SECRET',
  'GOOGLE_SECRET',
  'GOOGLE_APP_SECRET',
  'GOOGLE_CLIENT_SECREAT',
  'GOOGLE_SECREAT'
];

const BASE_URL_ALIASES = [
  'BASE_URL',
  'NEXT_PUBLIC_BASE_URL',
  'APP_URL',
  'URL'
];

// Determine default base URL (detects Vercel deployment automatically)
let defaultBaseUrl = `http://localhost:${process.env.PORT || 3000}`;
if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
  defaultBaseUrl = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
} else if (process.env.VERCEL_URL) {
  defaultBaseUrl = `https://${process.env.VERCEL_URL}`;
}

const resolvedBaseUrl = getEnv(BASE_URL_ALIASES, defaultBaseUrl)
  .replace(/\/api\/auth\/google\/callback\/?$/i, '')
  .replace(/\/+$/, '');
const resolvedClientId = getEnv(CLIENT_ID_ALIASES, '');
const resolvedClientSecret = getEnv(CLIENT_SECRET_ALIASES, '');
const resolvedRedirectUri = getEnv(['GOOGLE_REDIRECT_URI', 'REDIRECT_URI', 'AUTH_REDIRECT_URI'], '');

const rawPrivateKey = getEnv(['GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY', 'GOOGLE_SHEETS_PRIVATE_KEY'], '');

module.exports = {
  PORT: parseInt(process.env.PORT || '3000', 10),
  BASE_URL: resolvedBaseUrl,
  GOOGLE_REDIRECT_URI: resolvedRedirectUri,
  GOOGLE_CLIENT_ID: resolvedClientId,
  GOOGLE_CLIENT_SECRET: resolvedClientSecret,
  MATCHED_ID_KEY: getMatchedKey(CLIENT_ID_ALIASES),
  MATCHED_SECRET_KEY: getMatchedKey(CLIENT_SECRET_ALIASES),
  AGENCY_MANAGER_EMAIL: getEnv(['AGENCY_MANAGER_EMAIL', 'AGENCY_EMAIL'], 'vandanatewari83@gmail.com'),
  AGENCY_ACCOUNT_ID: getEnv(['AGENCY_ACCOUNT_ID'], ''),
  AGENCY_ADMIN_KEY: getEnv(['AGENCY_ADMIN_KEY'], ''),
  SESSION_SECRET: getEnv(['SESSION_SECRET'], 'gmb-secret-salt-2026'),
  ENABLE_DEMO_MODE: process.env.ENABLE_DEMO_MODE !== 'false',

  // Meta / Facebook & Instagram OAuth
  META_APP_ID: getEnv(['META_APP_ID', 'FACEBOOK_APP_ID', 'FB_APP_ID'], ''),
  META_APP_SECRET: getEnv(['META_APP_SECRET', 'FACEBOOK_APP_SECRET', 'FB_APP_SECRET'], ''),
  META_REDIRECT_URI: getEnv(['META_REDIRECT_URI', 'FACEBOOK_REDIRECT_URI'], ''),
  META_GRAPH_VERSION: getEnv(['META_GRAPH_VERSION'], 'v21.0'),
  INSTAGRAM_APP_ID: getEnv(['INSTAGRAM_APP_ID', 'IG_APP_ID'], ''),
  INSTAGRAM_APP_SECRET: getEnv(['INSTAGRAM_APP_SECRET', 'IG_APP_SECRET'], ''),
  INSTAGRAM_REDIRECT_URI: getEnv(['INSTAGRAM_REDIRECT_URI', 'IG_REDIRECT_URI'], ''),

  // Google Sheets Database Config (Webhook URL OR Service Account)
  GOOGLE_SHEETS_WEBHOOK_URL: getEnv(['GOOGLE_SHEETS_WEBHOOK_URL', 'SHEETS_WEBHOOK_URL'], ''),
  GOOGLE_SHEETS_WEBHOOK_SECRET: getEnv(['GOOGLE_SHEETS_WEBHOOK_SECRET', 'SHEETS_WEBHOOK_SECRET'], ''),
  GOOGLE_SHEET_ID: getEnv(['GOOGLE_SHEET_ID', 'GOOGLE_SHEETS_ID', 'SPREADSHEET_ID'], ''),
  GOOGLE_SERVICE_ACCOUNT_EMAIL: getEnv(['GOOGLE_SERVICE_ACCOUNT_EMAIL', 'GOOGLE_SHEETS_CLIENT_EMAIL'], ''),
  GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY: rawPrivateKey.replace(/\\n/g, '\n'),

  // Google OAuth Scopes
  OAUTH_SCOPES: [
    'openid',
    'email',
    'profile',
    'https://www.googleapis.com/auth/business.manage'
  ],

  // Facebook OAuth Scopes (Page posting + insights)
  FACEBOOK_OAUTH_SCOPES: [
    'pages_show_list',
    'pages_read_engagement',
    'pages_manage_posts',
    'read_insights'
  ],

  // Direct Instagram Login Scopes (IG posting + insights)
  INSTAGRAM_OAUTH_SCOPES: [
    'instagram_business_basic',
    'instagram_business_content_publish',
    'instagram_business_manage_insights'
  ],

  // Fallback Instagram via Facebook Login Scopes (if INSTAGRAM_APP_ID is omitted)
  INSTAGRAM_VIA_FB_SCOPES: [
    'pages_show_list',
    'pages_read_engagement',
    'instagram_basic',
    'instagram_content_publish',
    'instagram_manage_insights'
  ]
};
