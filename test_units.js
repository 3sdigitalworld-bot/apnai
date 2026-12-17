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

console.log('\n🎉 ALL UNIT & INTEGRITY TESTS PASSED SUCCESSFULLY!');
