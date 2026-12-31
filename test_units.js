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
assert(indexHtml.includes('360° Local SEO Growth'));
assert(indexHtml.includes('Local Directory Listings'));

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
assert(indexHtml.includes('3,999'));
assert(indexHtml.includes('3 Month Plan'));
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

// 9. Test Crypto, Google Sheets Schema & Plans Engine
console.log('9. Testing Encryption, Google Sheets Schema & Plans Engine...');
const cryptoUtil = require('./src/cryptoUtil');
const sheetsDb = require('./src/googleSheetsDb');
const plansUtil = require('./src/plans');

// Encryption round-trip
const secretPayload = { accessToken: 'google_secret_123', refreshToken: 'google_refresh_456' };
const encrypted = cryptoUtil.encryptJson(secretPayload);
assert(encrypted.startsWith('enc:v1:'));
assert(!encrypted.includes('google_secret_123'));
const decrypted = cryptoUtil.decryptJson(encrypted);
assert.strictEqual(decrypted.accessToken, 'google_secret_123');
assert.strictEqual(decrypted.refreshToken, 'google_refresh_456');

// Signed token round-trip
const signed = cryptoUtil.signToken({ userId: 'google_123', email: 'owner@example.com' }, 60);
const verified = cryptoUtil.verifyToken(signed);
assert.strictEqual(verified.userId, 'google_123');
assert.strictEqual(verified.email, 'owner@example.com');
assert.strictEqual(cryptoUtil.verifyToken(signed + 'tampered'), null);

// Google Sheets schema tabs & webhook mode check
assert(sheetsDb.TAB_HEADERS[sheetsDb.SHEET_TABS.USERS].includes('encryptedTokens'));
assert(sheetsDb.TAB_HEADERS[sheetsDb.SHEET_TABS.SUBSCRIPTIONS].includes('activatedAt'));
assert(sheetsDb.TAB_HEADERS[sheetsDb.SHEET_TABS.SUBSCRIPTIONS].includes('expiresAt'));
assert(sheetsDb.TAB_HEADERS[sheetsDb.SHEET_TABS.POSTS].includes('externalPostId'));
assert.strictEqual(sheetsDb.getMode(), 'local_file');
config.GOOGLE_SHEETS_WEBHOOK_URL = 'https://script.google.com/macros/s/test-script/exec';
assert.strictEqual(sheetsDb.getMode(), 'webhook');
assert.strictEqual(sheetsDb.isConfigured(), true);
config.GOOGLE_SHEETS_WEBHOOK_URL = '';

// Plans catalog & date math checks
assert.strictEqual(plansUtil.getAllPlans().length, 4);
assert.strictEqual(plansUtil.getAllPlans().some(p => p.id === 'starter_1m'), false);
assert.strictEqual(plansUtil.getAllPlans().some(p => p.id === 'growth_3m' && p.priceInr === 3999), true);
assert(plansUtil.getPlanById('starter_1m')); // legacy lookup preserved for existing records
const trialPlan = plansUtil.getPlanById('trial_7d');
const startJan = new Date('2026-01-31T00:00:00.000Z');
const trialDates = plansUtil.calculatePlanDates(trialPlan, startJan);
assert.strictEqual(
  new Date(trialDates.expiresAt).getTime() - new Date(trialDates.activatedAt).getTime(),
  7 * 86400000
);
const quarterlyDates = plansUtil.calculatePlanDates(plansUtil.getPlanById('growth_3m'), startJan);
assert.strictEqual(new Date(quarterlyDates.expiresAt).getUTCMonth(), 3); // Apr (Jan 31 + 3 mo -> Apr 30)

const pendingSub = plansUtil.computeSubscriptionStatus({
  planId: 'growth_6m',
  planName: '6 Month Plan',
  status: 'PENDING',
  activatedAt: '',
  expiresAt: ''
});
assert.strictEqual(pendingSub.status, 'PENDING');
assert.strictEqual(pendingSub.isPending, true);
assert.strictEqual(pendingSub.isActive, false);
assert.strictEqual(pendingSub.activatedAt, '');
assert.strictEqual(pendingSub.expiresAt, '');
assert.strictEqual(pendingSub.daysRemaining, null);

const activeSub = plansUtil.computeSubscriptionStatus({
  planId: 'growth_6m',
  planName: '6 Month Plan',
  activatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
  expiresAt: new Date(Date.now() + 10 * 86400000).toISOString(),
  status: 'ACTIVE'
});
assert.strictEqual(activeSub.status, 'ACTIVE');
assert.strictEqual(activeSub.isActive, true);
assert.strictEqual(activeSub.isPending, false);
assert.strictEqual(activeSub.isExpired, false);
assert(activeSub.daysRemaining >= 9 && activeSub.daysRemaining <= 11);

const expiredSub = plansUtil.computeSubscriptionStatus({
  planId: 'trial_7d',
  planName: '7-Day Free Trial',
  activatedAt: new Date(Date.now() - 10 * 86400000).toISOString(),
  expiresAt: new Date(Date.now() - 1 * 86400000).toISOString(),
  status: 'ACTIVE'
});
assert.strictEqual(expiredSub.status, 'EXPIRED');
assert.strictEqual(expiredSub.isExpired, true);
assert.strictEqual(expiredSub.daysRemaining, 0);

// Dashboard plan UI integrity (Client-only: no agency activation button in UI)
assert(dashboardHtml.includes('plan-section'));
assert(dashboardHtml.includes('active-plan-start'));
assert(dashboardHtml.includes('active-plan-end'));
assert(dashboardHtml.includes('plan-selector-grid'));
assert(!dashboardHtml.includes('btn-approve-plan'));
assert(js.includes('selectAndActivatePlan'));
assert(js.includes('renderPlanSection'));
assert(!js.includes('activatePendingPlanAsAgency'));
assert(css.includes('.plan-selector-grid'));
assert(css.includes('.active-plan-summary'));
console.log('   ✅ Encryption, Google Sheets Subscriptions schema, plan date math, and UI verified.');

// 10. End-to-End HTTP Route Integration Test (Demo Login -> Manager Delegation -> Plan Activation & Dates)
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
    const loginRes = await httpRequest(port, 'POST', '/api/auth/demo-login');
    assert.strictEqual(loginRes.status, 200);
    const setCookie = loginRes.headers['set-cookie']?.[0] || '';
    const cookieVal = setCookie.split(';')[0];
    assert(cookieVal.startsWith('gmb_session='));

    const meRes = await httpRequest(port, 'GET', '/api/user/me', null, cookieVal);
    assert.strictEqual(meRes.status, 200);
    assert.strictEqual(meRes.json.isDemo, true);

    const delegRes = await httpRequest(port, 'POST', '/api/gmb/delegate-manager', {
      locationId: 'loc_982741982'
    }, cookieVal);
    assert.strictEqual(delegRes.status, 200);
    assert.strictEqual(delegRes.json.delegation.granted, true);

    const plansRes = await httpRequest(port, 'GET', '/api/plans?locationId=loc_982741982', null, cookieVal);
    assert.strictEqual(plansRes.status, 200);
    assert.strictEqual(plansRes.json.plans.length, 4);

    // 1. User selects a plan -> becomes PENDING with empty start/end dates
    const selRes = await httpRequest(port, 'POST', '/api/plans/select', {
      planId: 'growth_6m',
      locationId: 'loc_982741982',
      locationTitle: 'SmileCraft Dental & Implant Center'
    }, cookieVal);
    assert.strictEqual(selRes.status, 200);
    assert.strictEqual(selRes.json.success, true);
    assert.strictEqual(selRes.json.subscription.planId, 'growth_6m');
    assert.strictEqual(selRes.json.subscription.status, 'PENDING');
    assert.strictEqual(selRes.json.subscription.isPending, true);
    assert.strictEqual(selRes.json.subscription.activatedAt, '');
    assert.strictEqual(selRes.json.subscription.expiresAt, '');
    assert.strictEqual(selRes.json.subscription.daysRemaining, null);

    // 2. Agency activates the pending plan -> becomes ACTIVE and populates dates
    const actRes = await httpRequest(port, 'POST', '/api/plans/activate', {
      targetUserId: 'demo_user_apex_health',
      locationId: 'loc_982741982',
      planId: 'growth_6m'
    }, cookieVal);
    assert.strictEqual(actRes.status, 200);
    assert.strictEqual(actRes.json.success, true);
    assert.strictEqual(actRes.json.subscription.status, 'ACTIVE');
    assert.strictEqual(actRes.json.subscription.isActive, true);
    assert.strictEqual(actRes.json.subscription.managerGranted, true);
    assert(actRes.json.subscription.activatedAt);
    assert(actRes.json.subscription.expiresAt);
    assert(actRes.json.subscription.daysRemaining >= 175);

    // 3. Simulate editing status directly in Google Sheets from PENDING to ACTIVE (without typing dates)
    db.saveSubscription('demo_user_apex_health', 'loc_718293041', {
      planId: 'growth_3m',
      planName: '3 Month Plan',
      priceInr: 3999,
      durationLabel: '3 Months',
      status: 'ACTIVE',
      activatedAt: '',
      expiresAt: ''
    });
    const backfillRes = await httpRequest(port, 'GET', '/api/plans?locationId=loc_718293041', null, cookieVal);
    assert.strictEqual(backfillRes.status, 200);
    assert.strictEqual(backfillRes.json.subscription.status, 'ACTIVE');
    assert(backfillRes.json.subscription.activatedAt);
    assert(backfillRes.json.subscription.expiresAt);

    const locRes = await httpRequest(port, 'GET', '/api/gmb/locations', null, cookieVal);
    assert.strictEqual(locRes.status, 200);
    const loc1 = locRes.json.locations.find(l => l.locationId === 'loc_982741982');
    assert.strictEqual(loc1.activePlan.planId, 'growth_6m');
    assert.strictEqual(loc1.activePlan.status, 'ACTIVE');

    const postRes = await httpRequest(port, 'POST', '/api/gmb/posts', {
      locationId: 'loc_982741982',
      summary: 'Google Business Profile integration test post'
    }, cookieVal);
    assert.strictEqual(postRes.status, 201);
    assert.strictEqual(postRes.json.success, true);

    // 4. Simulate deleting subscription row from Google Sheets -> ensureSynced(true) clears cached plan
    const origLoadAll = sheetsDb.loadAllData;
    const origWebhookUrl = config.GOOGLE_SHEETS_WEBHOOK_URL;
    config.GOOGLE_SHEETS_WEBHOOK_URL = 'https://script.google.com/macros/s/mock/exec';
    sheetsDb.loadAllData = async () => ({
      users: { demo_user_apex_health: db.getUser('demo_user_apex_health') },
      delegations: {},
      subscriptions: {},
      locationPosts: {}
    });
    const afterDeleteRes = await httpRequest(port, 'GET', '/api/plans?locationId=loc_982741982', null, cookieVal);
    assert.strictEqual(afterDeleteRes.status, 200);
    assert.strictEqual(afterDeleteRes.json.subscription, null);
    sheetsDb.loadAllData = origLoadAll;
    config.GOOGLE_SHEETS_WEBHOOK_URL = origWebhookUrl;

    console.log('   ✅ HTTP integration tests (Demo Login -> Manager Delegation -> Plan Selection & Dates -> Sheet Deletion Sync -> GMB Post) passed.');
    console.log('\n🎉 ALL UNIT & INTEGRITY TESTS PASSED SUCCESSFULLY!');
  } finally {
    server.close();
  }
})().catch(err => {
  console.error('Integration test failed:', err);
  server.close();
  process.exit(1);
});
