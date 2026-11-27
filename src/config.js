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

module.exports = {
  PORT: parseInt(process.env.PORT || '3000', 10),
  BASE_URL: (process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/+$/, ''),
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || '',
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || '',
  AGENCY_MANAGER_EMAIL: process.env.AGENCY_MANAGER_EMAIL || 'vandanatewari83@gmail.com',
  AGENCY_ACCOUNT_ID: process.env.AGENCY_ACCOUNT_ID || '',
  SESSION_SECRET: process.env.SESSION_SECRET || 'gmb-secret-salt-2026',
  ENABLE_DEMO_MODE: process.env.ENABLE_DEMO_MODE !== 'false',
  
  // Google OAuth Scopes
  OAUTH_SCOPES: [
    'openid',
    'email',
    'profile',
    'https://www.googleapis.com/auth/business.manage'
  ]
};
