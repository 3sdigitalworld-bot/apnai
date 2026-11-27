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

const resolvedBaseUrl = getEnv(BASE_URL_ALIASES, defaultBaseUrl).replace(/\/+$/, '');
const resolvedClientId = getEnv(CLIENT_ID_ALIASES, '');
const resolvedClientSecret = getEnv(CLIENT_SECRET_ALIASES, '');
const resolvedRedirectUri = getEnv(['GOOGLE_REDIRECT_URI', 'REDIRECT_URI', 'AUTH_REDIRECT_URI'], '');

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
  SESSION_SECRET: getEnv(['SESSION_SECRET'], 'gmb-secret-salt-2026'),
  ENABLE_DEMO_MODE: process.env.ENABLE_DEMO_MODE !== 'false',
  
  // Google OAuth Scopes
  OAUTH_SCOPES: [
    'openid',
    'email',
    'profile',
    'https://www.googleapis.com/auth/business.manage'
  ]
};
