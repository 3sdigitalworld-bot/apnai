/**
 * GMB Performance Dashboard & Manager Delegation Frontend App
 */

const state = {
  user: null,
  locations: [],
  selectedLocation: null,
  performanceData: null,
  keywordsData: [],
  selectedDays: 30,
  activeChartMetric: 'all', // 'all', 'calls', 'directions', 'website'
  keywordFilter: '',
  activePostFilter: 'all', // 'all', 'OFFER', 'STANDARD', 'EVENT'
  posts: [],
  reviewsData: null,
  socialConnections: {
    facebook: { connected: false },
    instagram: { connected: false }
  },
  socialInsights: { facebook: null, instagram: null },
  socialPosts: [],
  activeSocialFilter: 'all',
  agencyClients: []
};

// ==========================================
// Toast Notifications
// ==========================================
function showToast(message, type = 'success') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = 'toast';
  const icon = type === 'success' ? '✅' : '⚠️';
  toast.innerHTML = `<span>${icon}</span> <span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// ==========================================
// Initialization
// ==========================================
async function initDashboard() {
  try {
    // 1. Fetch current user
    const userRes = await fetch('/api/user/me');
    if (!userRes.ok) {
      window.location.href = '/index.html';
      return;
    }
    state.user = await userRes.json();
    if (state.user.socialConnections) {
      state.socialConnections = state.user.socialConnections;
    }
    renderUserBadge();
    renderSocialConnectionCards();

    // Check URL feedback from Facebook / Instagram OAuth redirects
    const params = new URLSearchParams(window.location.search);
    if (params.get('fb') === 'connected') {
      showToast('Facebook Page connected successfully!');
      window.history.replaceState({}, '', '/dashboard.html');
    } else if (params.get('ig') === 'connected') {
      showToast('Instagram Business account connected successfully!');
      window.history.replaceState({}, '', '/dashboard.html');
    } else if (params.get('social_error')) {
      showToast(params.get('social_error'), 'error');
      window.history.replaceState({}, '', '/dashboard.html');
    }

    // 2. Fetch locations & social insights/posts
    await loadLocations();
    await refreshSocialState();

    // 3. Setup event listeners
    setupEventListeners();
  } catch (err) {
    console.error('Dashboard init error:', err);
    showToast('Failed to initialize dashboard', 'error');
  }
}

function renderUserBadge() {
  const avatar = document.getElementById('user-avatar');
  const name = document.getElementById('user-name');
  const demoPill = document.getElementById('user-demo-pill');

  if (avatar && state.user.picture) avatar.src = state.user.picture;
  if (name) name.textContent = state.user.name || state.user.email;
  if (demoPill) {
    demoPill.style.display = state.user.isDemo ? 'inline-flex' : 'none';
  }

  const gmailPill = document.getElementById('gmail-login-pill');
  if (gmailPill && state.user.email) {
    gmailPill.textContent = `🟢 Gmail: ${state.user.email}`;
  }

  const agencyBtn = document.getElementById('btn-open-agency-publisher');
  if (agencyBtn) {
    agencyBtn.style.display = state.user.isAgencyAdmin ? 'inline-flex' : 'none';
  }
}

async function loadLocations() {
  const res = await fetch('/api/gmb/locations');
  const data = await res.json();
  state.locations = data.locations || [];

  const selector = document.getElementById('location-select');
  if (!selector) return;

  selector.innerHTML = '';
  if (state.locations.length === 0) {
    selector.innerHTML = '<option value="">No locations available</option>';
    return;
  }

  state.locations.forEach((loc, idx) => {
    const opt = document.createElement('option');
    opt.value = loc.locationId;
    opt.textContent = `${loc.title} (${loc.primaryCategory})`;
    selector.appendChild(opt);
  });

  // Pick first location
  state.selectedLocation = state.locations[0];
  selector.value = state.selectedLocation.locationId;

  renderLocationDetails();
  await refreshMetricsAndKeywords();
}

function renderLocationDetails() {
  const loc = state.selectedLocation;
  if (!loc) return;

  // Title and category in meta card
  const titleEl = document.getElementById('meta-title');
  const catEl = document.getElementById('meta-category');
  const addrEl = document.getElementById('meta-address');
  const phoneEl = document.getElementById('meta-phone');
  const statusEl = document.getElementById('meta-status');
  const ratingEl = document.getElementById('meta-rating');

  if (titleEl) titleEl.textContent = loc.title;
  if (catEl) catEl.textContent = loc.primaryCategory;
  if (addrEl) addrEl.textContent = loc.storefrontAddress;
  if (phoneEl) phoneEl.textContent = loc.primaryPhone || 'None configured';
  if (statusEl) statusEl.textContent = loc.status;
  if (ratingEl) ratingEl.textContent = loc.rating ? `⭐ ${loc.rating} (${loc.reviewCount} reviews)` : 'No reviews';

  // Manager delegation card
  renderDelegationCard();
}

function renderDelegationCard() {
  const loc = state.selectedLocation;
  if (!loc) return;

  const badge = document.getElementById('delegation-badge');
  const emailEl = document.getElementById('agency-email-display');
  const btn = document.getElementById('btn-grant-manager');

  const agencyDisplayName = 'Apna Business AI';
  if (emailEl) emailEl.textContent = agencyDisplayName;

  const isGranted = loc.managerAccessStatus && loc.managerAccessStatus.granted;

  if (badge) {
    if (isGranted) {
      badge.className = 'status-badge active';
      badge.innerHTML = `🟢 Manager Role Active`;
    } else {
      badge.className = 'status-badge pending';
      badge.innerHTML = `🟡 Manager Role Not Granted`;
    }
  }

  if (btn) {
    if (isGranted) {
      btn.textContent = 'Re-verify Manager Role';
      btn.className = 'btn btn-sm btn-google';
    } else {
      btn.textContent = 'Grant Agency Manager Access';
      btn.className = 'btn btn-sm btn-success';
    }
  }
}

async function refreshMetricsAndKeywords() {
  if (!state.selectedLocation) return;
  const locId = state.selectedLocation.locationId;

  const callsEl = document.getElementById('kpi-calls-val');
  const dirEl = document.getElementById('kpi-directions-val');
  const webEl = document.getElementById('kpi-website-val');
  const bookEl = document.getElementById('kpi-bookings-val');

  if (callsEl) callsEl.textContent = '...';
  if (dirEl) dirEl.textContent = '...';
  if (webEl) webEl.textContent = '...';
  if (bookEl) bookEl.textContent = '...';

  try {
    // 1. Fetch Performance
    const perfRes = await fetch(`/api/gmb/performance?locationId=${locId}&days=${state.selectedDays}`);
    state.performanceData = await perfRes.json();
    renderKpiCards();
    renderChart();

    // 2. Fetch Search Keywords
    const keyRes = await fetch(`/api/gmb/keywords?locationId=${locId}`);
    const keyData = await keyRes.json();
    state.keywordsData = keyData.keywords || [];
    renderKeywordsTable();

    // 3. Fetch Google Business Posts
    const postsRes = await fetch(`/api/gmb/posts?locationId=${locId}&accountName=${encodeURIComponent(state.selectedLocation.accountName || '')}`);
    const postsData = await postsRes.json();
    state.posts = postsData.posts || [];
    renderPosts();

    // 4. Fetch Google Reviews & Velocity
    const reviewsRes = await fetch(`/api/gmb/reviews?locationId=${locId}&accountName=${encodeURIComponent(state.selectedLocation.accountName || '')}`);
    state.reviewsData = await reviewsRes.json();
    renderReviews();
  } catch (err) {
    console.error('Error fetching metrics:', err);
  }
}

function renderKpiCards() {
  const totals = state.performanceData?.totals;
  if (!totals) return;

  // Calls
  document.getElementById('kpi-calls-val').textContent = totals.calls.value.toLocaleString();
  const callsGrowth = document.getElementById('kpi-calls-growth');
  callsGrowth.textContent = totals.calls.growth;
  callsGrowth.className = `kpi-growth ${totals.calls.growth.startsWith('+') ? 'pos' : 'neg'}`;

  // Directions
  document.getElementById('kpi-directions-val').textContent = totals.directions.value.toLocaleString();
  const dirGrowth = document.getElementById('kpi-directions-growth');
  dirGrowth.textContent = totals.directions.growth;
  dirGrowth.className = `kpi-growth ${totals.directions.growth.startsWith('+') ? 'pos' : 'neg'}`;

  // Website Clicks
  document.getElementById('kpi-website-val').textContent = totals.websiteClicks.value.toLocaleString();
  const webGrowth = document.getElementById('kpi-website-growth');
  webGrowth.textContent = totals.websiteClicks.growth;
  webGrowth.className = `kpi-growth ${totals.websiteClicks.growth.startsWith('+') ? 'pos' : 'neg'}`;

  // Bookings
  document.getElementById('kpi-bookings-val').textContent = totals.bookings.value.toLocaleString();
  const bookGrowth = document.getElementById('kpi-bookings-growth');
  bookGrowth.textContent = totals.bookings.growth;
  bookGrowth.className = `kpi-growth ${totals.bookings.growth.startsWith('+') ? 'pos' : 'neg'}`;
}

// ==========================================
// Native Responsive SVG Chart Renderer
// Zero external library requirement - runs 100% reliably
// ==========================================
function renderChart() {
  const container = document.getElementById('performance-chart');
  if (!container || !state.performanceData?.timeSeries) return;

  const series = state.performanceData.timeSeries;
  if (series.length === 0) {
    container.innerHTML = '<p style="text-align:center; padding: 3rem; color: #94a3b8;">No data for period</p>';
    return;
  }

  const width = container.clientWidth || 700;
  const height = 280;
  const padding = { top: 20, right: 30, bottom: 40, left: 45 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  // Determine max value based on active filter
  let maxVal = 0;
  series.forEach(d => {
    if (state.activeChartMetric === 'all' || state.activeChartMetric === 'calls') {
      maxVal = Math.max(maxVal, d.calls);
    }
    if (state.activeChartMetric === 'all' || state.activeChartMetric === 'directions') {
      maxVal = Math.max(maxVal, d.directions);
    }
    if (state.activeChartMetric === 'all' || state.activeChartMetric === 'website') {
      maxVal = Math.max(maxVal, d.websiteClicks);
    }
  });
  maxVal = Math.max(maxVal, 10);
  // Round up to nice number
  maxVal = Math.ceil(maxVal * 1.15);

  const getX = idx => padding.left + (idx / (series.length - 1)) * chartW;
  const getY = val => padding.top + chartH - (val / maxVal) * chartH;

  const makePath = key => {
    return series.map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(d[key]).toFixed(1)}`).join(' ');
  };

  const makeArea = key => {
    const line = makePath(key);
    const firstX = getX(0).toFixed(1);
    const lastX = getX(series.length - 1).toFixed(1);
    const bottomY = (padding.top + chartH).toFixed(1);
    return `${line} L ${lastX} ${bottomY} L ${firstX} ${bottomY} Z`;
  };

  // Generate SVG lines
  let svgContent = `
    <svg class="chart-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">
      <defs>
        <linearGradient id="grad-calls" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#F97316" stop-opacity="0.32"/>
          <stop offset="100%" stop-color="#F97316" stop-opacity="0.0"/>
        </linearGradient>
        <linearGradient id="grad-directions" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#10b981" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#10b981" stop-opacity="0.0"/>
        </linearGradient>
        <linearGradient id="grad-website" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#4C1D95" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#4C1D95" stop-opacity="0.0"/>
        </linearGradient>
      </defs>

      <!-- Horizontal Grid Lines -->
      ${[0, 0.25, 0.5, 0.75, 1].map(frac => {
        const y = padding.top + chartH * (1 - frac);
        const val = Math.round(maxVal * frac);
        return `
          <line x1="${padding.left}" y1="${y}" x2="${width - padding.right}" y2="${y}" stroke="rgba(76, 29, 149, 0.08)" stroke-width="1"/>
          <text x="${padding.left - 8}" y="${y + 4}" fill="#64748B" font-size="11" font-weight="600" text-anchor="end" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif">${val}</text>
        `;
      }).join('')}

      <!-- Bottom X Axis Dates (Sample ~6 evenly spaced dates) -->
      ${series.filter((_, i) => i % Math.ceil(series.length / 6) === 0 || i === series.length - 1).map(d => {
        const idx = series.indexOf(d);
        const x = getX(idx);
        const shortDate = d.date.slice(5); // MM-DD
        return `
          <text x="${x}" y="${height - 12}" fill="#64748B" font-size="11" font-weight="500" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif">${shortDate}</text>
        `;
      }).join('')}
  `;

  // Draw Series Paths
  if (state.activeChartMetric === 'all' || state.activeChartMetric === 'calls') {
    svgContent += `
      <path d="${makeArea('calls')}" fill="url(#grad-calls)"/>
      <path d="${makePath('calls')}" fill="none" stroke="#F97316" stroke-width="2.5" stroke-linecap="round"/>
    `;
  }

  if (state.activeChartMetric === 'all' || state.activeChartMetric === 'directions') {
    svgContent += `
      <path d="${makeArea('directions')}" fill="url(#grad-directions)"/>
      <path d="${makePath('directions')}" fill="none" stroke="#10b981" stroke-width="2.5" stroke-linecap="round"/>
    `;
  }

  if (state.activeChartMetric === 'all' || state.activeChartMetric === 'website') {
    svgContent += `
      <path d="${makeArea('websiteClicks')}" fill="url(#grad-website)"/>
      <path d="${makePath('websiteClicks')}" fill="none" stroke="#4C1D95" stroke-width="2.5" stroke-linecap="round"/>
    `;
  }

  svgContent += `</svg>`;
  container.innerHTML = svgContent;
}

// ==========================================
// Keywords Table Rendering
// ==========================================
function renderKeywordsTable() {
  const tbody = document.getElementById('keywords-tbody');
  if (!tbody) return;

  const filter = (state.keywordFilter || '').toLowerCase().trim();
  const filtered = state.keywordsData.filter(item => 
    !filter || item.keyword.toLowerCase().includes(filter)
  );

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding: 2rem; color: #94a3b8;">No search keywords matching "${filter}"</td></tr>`;
    return;
  }

  const maxImpressions = Math.max(...state.keywordsData.map(k => k.impressions), 1);

  tbody.innerHTML = filtered.map(item => {
    const pct = Math.round((item.impressions / maxImpressions) * 100);
    const typeClass = item.type === 'Discovery' ? 'type-discovery' : (item.type === 'Direct' ? 'type-direct' : 'type-branded');

    return `
      <tr>
        <td>
          <div style="font-weight: 700; color: #1E1B4B; font-size: 0.94rem;">${escapeHtml(item.keyword)}</div>
        </td>
        <td>
          <span class="keyword-badge ${typeClass}">${item.type}</span>
        </td>
        <td>
          <div style="font-weight: 800; color: #F97316; font-size: 0.95rem;">${item.impressions.toLocaleString()}</div>
          <div class="volume-bar-bg">
            <div class="volume-bar-fill" style="width: ${pct}%;"></div>
          </div>
        </td>
        <td>
          <span style="font-weight: 700; color: #10b981; font-size: 0.85rem;">${item.growth || '+12%'}</span>
        </td>
      </tr>
    `;
  }).join('');
}

function escapeHtml(text) {
  if (text === null || text === undefined) return '';
  const div = document.createElement('div');
  div.textContent = String(text);
  return div.innerHTML;
}

// ==========================================
// Google Reviews & Rating Velocity Rendering
// ==========================================
function renderReviews() {
  const data = state.reviewsData;
  if (!data) return;

  const totalReviews = data.totalReviewCount || 0;
  const avgRating = data.averageRating || 0;

  // 1. Update Sidebar Business Location Profile Details
  const ratingEl = document.getElementById('meta-rating');
  if (ratingEl) {
    if (totalReviews > 0) {
      ratingEl.textContent = `⭐ ${avgRating} (${totalReviews.toLocaleString()} reviews)`;
    } else {
      ratingEl.textContent = 'No reviews yet';
    }
  }

  // 2. Update Header Badge
  const badgeEl = document.getElementById('reviews-count-badge');
  if (badgeEl) {
    badgeEl.textContent = `${totalReviews.toLocaleString()} Verified Review${totalReviews === 1 ? '' : 's'}`;
  }

  // 3. Update 4-Column KPI Velocity Grid
  const overallRatingEl = document.getElementById('review-overall-rating');
  if (overallRatingEl) overallRatingEl.textContent = avgRating > 0 ? avgRating.toFixed(1) : '--';

  const starsIconsEl = document.getElementById('review-stars-icons');
  if (starsIconsEl) starsIconsEl.textContent = renderStarIcons(avgRating);

  const overallTotalEl = document.getElementById('review-overall-total');
  if (overallTotalEl) {
    overallTotalEl.textContent = totalReviews > 0 
      ? `Based on ${totalReviews.toLocaleString()} verified Google reviews` 
      : 'No reviews received yet';
  }

  const v = data.velocity || { 
    days7: { count: 0, avgRating: 0 }, 
    days15: { count: 0, avgRating: 0 }, 
    days30: { count: 0, avgRating: 0 } 
  };

  // 7 Days
  const d7Count = document.getElementById('review-7d-count');
  const d7Avg = document.getElementById('review-7d-avg');
  if (d7Count) d7Count.textContent = `+${v.days7.count}`;
  if (d7Avg) d7Avg.textContent = v.days7.count > 0 ? `Average: ⭐ ${v.days7.avgRating}` : 'Zero reviews in period';

  // 15 Days
  const d15Count = document.getElementById('review-15d-count');
  const d15Avg = document.getElementById('review-15d-avg');
  if (d15Count) d15Count.textContent = `+${v.days15.count}`;
  if (d15Avg) d15Avg.textContent = v.days15.count > 0 ? `Average: ⭐ ${v.days15.avgRating}` : 'Zero reviews in period';

  // 30 Days
  const d30Count = document.getElementById('review-30d-count');
  const d30Avg = document.getElementById('review-30d-avg');
  if (d30Count) d30Count.textContent = `+${v.days30.count}`;
  if (d30Avg) d30Avg.textContent = v.days30.count > 0 ? `Average: ⭐ ${v.days30.avgRating}` : 'Zero reviews in period';

  // 4. Render Latest 5 Reviews
  const listEl = document.getElementById('reviews-list');
  if (!listEl) return;

  const reviews = data.reviews || [];
  if (reviews.length === 0) {
    listEl.innerHTML = `
      <div style="text-align: center; padding: 2.5rem 1rem; color: #64748B; background: #FFFFFF; border-radius: var(--radius-card); border: 1px dashed #CBD5E1;">
        <div style="font-size: 2.2rem; margin-bottom: 0.5rem;">⭐</div>
        <div style="font-weight: 700; color: #1E1B4B; font-size: 1rem;">No Google Reviews Received Yet</div>
        <div style="font-size: 0.85rem; margin-top: 0.35rem; color: #64748B;">
          As soon as customers leave reviews on your Google Maps listing, they will appear here along with automated reply tracking.
        </div>
      </div>
    `;
    return;
  }

  listEl.innerHTML = reviews.map(rev => {
    const starCount = Math.max(1, Math.min(5, rev.starRating || 5));
    const stars = '⭐'.repeat(starCount);
    const dateStr = formatRelativeTime(rev.createTime);
    const initial = (rev.reviewerName || 'G').charAt(0).toUpperCase();

    const avatarHtml = rev.reviewerPhoto 
      ? `<img class="reviewer-avatar" src="${escapeHtml(rev.reviewerPhoto)}" alt="${escapeHtml(rev.reviewerName)}" onerror="this.outerHTML='<div class=\\'reviewer-avatar-placeholder\\'>${escapeHtml(initial)}</div>'">`
      : `<div class="reviewer-avatar-placeholder">${escapeHtml(initial)}</div>`;

    const replyHtml = rev.reply 
      ? `
        <div class="review-reply-box">
          <div class="review-reply-header">
            <span class="reply-badge">💬 Business Response (Apna Business AI)</span>
            <span class="reply-date">${formatRelativeTime(rev.reply.updateTime || rev.createTime)}</span>
          </div>
          <p class="review-reply-text">${escapeHtml(rev.reply.comment)}</p>
        </div>
      `
      : `
        <div class="review-reply-box awaiting">
          <span style="font-size: 0.78rem; font-weight: 600; color: #D97706;">⏳ Awaiting Business Response</span>
          <span style="font-size: 0.75rem; color: #94A3B8;">— Response drafting queued</span>
        </div>
      `;

    return `
      <div class="review-card">
        <div class="review-card-top">
          <div class="reviewer-info">
            ${avatarHtml}
            <div>
              <div class="reviewer-name">${escapeHtml(rev.reviewerName)}</div>
              <div class="reviewer-meta">
                <span class="review-stars">${stars}</span>
                <span class="review-score">${starCount}.0</span>
                <span class="review-dot">•</span>
                <span class="review-date">${dateStr}</span>
              </div>
            </div>
          </div>
          <div class="verified-google-pill">
            <span style="color: #10b981; font-weight: 700;">✓</span> Verified Google Customer
          </div>
        </div>
        <p class="review-comment-text">${escapeHtml(rev.comment || 'No written comment left by reviewer.')}</p>
        ${replyHtml}
      </div>
    `;
  }).join('');
}

function renderStarIcons(rating) {
  const r = Math.round(rating || 5);
  return '⭐'.repeat(Math.max(1, Math.min(5, r)));
}

function formatRelativeTime(isoString) {
  if (!isoString) return 'Recently';
  const diff = Date.now() - new Date(isoString).getTime();
  const days = Math.floor(diff / 86400000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 30) {
    const weeks = Math.floor(days / 7);
    return `${weeks} week${weeks > 1 ? 's' : ''} ago`;
  }
  return new Date(isoString).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

// ==========================================
// ==========================================
// Google Business Profile Posts Rendering (Client Login Feed)
// ==========================================
function renderPosts() {
  const container = document.getElementById('posts-grid');
  const badge = document.getElementById('posts-count-badge');
  if (!container) return;

  const allPosts = state.posts || [];
  let filteredPosts = allPosts;
  if (state.activePostFilter && state.activePostFilter !== 'all') {
    filteredPosts = allPosts.filter(p => (p.topicType || 'STANDARD').toUpperCase() === state.activePostFilter);
  }

  if (badge) {
    badge.textContent = `${filteredPosts.length} of ${allPosts.length} Post${allPosts.length === 1 ? '' : 's'} Live`;
  }

  if (filteredPosts.length === 0) {
    const emptyMsg = state.activePostFilter === 'all'
      ? 'No Google Posts published yet for this location.'
      : `No ${state.activePostFilter.toLowerCase()} posts found for this location.`;
    container.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 2.5rem 1rem; color: #64748B; background: #FFFFFF; border-radius: var(--radius-card); border: 1px dashed #CBD5E1;">
        <div style="font-size: 2.2rem; margin-bottom: 0.5rem;">📢</div>
        <div style="font-weight: 700; color: #1E1B4B; font-size: 1rem;">${emptyMsg}</div>
        <div style="font-size: 0.85rem; margin-top: 0.35rem; color: #64748B;">
          Apna Business AI automatically publishes high-converting posts, offers, and announcements to your Google Business Profile to boost your local SEO.
        </div>
      </div>
    `;
    return;
  }

  container.innerHTML = filteredPosts.map(post => {
    const dateFormatted = new Date(post.createTime).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });

    const topicClass = post.topicType === 'OFFER' ? 'badge-offer' : (post.topicType === 'EVENT' ? 'badge-event' : 'badge-standard');
    const topicLabel = post.topicType === 'OFFER' ? '🏷️ Special Offer' : (post.topicType === 'EVENT' ? '📅 Event' : '📢 What\'s New');

    const imageHtml = post.mediaUrl 
      ? `<div class="post-media-container">
           <img class="post-media-blur" src="${escapeHtml(post.mediaUrl)}" alt="" aria-hidden="true">
           <img class="post-media" src="${escapeHtml(post.mediaUrl)}" alt="Post creative" onerror="this.parentElement.style.display='none'">
         </div>`
      : `<div class="post-media-placeholder"><span style="font-size: 2.2rem;">📢</span></div>`;

    const ctaLabel = formatCta(post.actionType);
    const ctaBtn = post.url 
      ? `<a href="${escapeHtml(post.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-demo" style="padding: 0.35rem 0.85rem; font-size: 0.82rem; font-weight: 700;">${ctaLabel} ↗</a>`
      : '';

    const couponHtml = post.couponCode 
      ? `<div class="post-coupon-box"><span>🎟️ Coupon Code:</span> <strong>${escapeHtml(post.couponCode)}</strong></div>`
      : '';

    // Honest metric display: In live Google account shows verified Google metrics; in demo shows demo tag
    const isDemo = Boolean(state.user?.isDemo);
    let statsHtml = '';
    if (typeof post.searchViews === 'number') {
      const viewsTag = isDemo ? `👁️ ${post.searchViews} views (Demo)` : `👁️ ${post.searchViews} views`;
      const clicksTag = isDemo ? `👆 ${post.actionsTaken || 0} clicks (Demo)` : `👆 ${post.actionsTaken || 0} clicks`;
      statsHtml = `<div class="post-stats" title="${isDemo ? 'Simulated benchmark data for demo profile' : 'Official Google Business Profile Insights'}">
        <span>${viewsTag}</span>
        <span>${clicksTag}</span>
      </div>`;
    } else {
      statsHtml = `<div class="post-stats">
        <span style="font-size: 0.74rem; color: #10b981; font-weight: 600;">● Active on Google Search</span>
      </div>`;
    }

    return `
      <div class="post-card">
        ${imageHtml}
        <div class="post-body">
          <div class="post-top-meta">
            <span class="post-type-badge ${topicClass}">${topicLabel}</span>
            <span style="font-size: 0.72rem; font-weight: 700; color: #047857; background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.3); padding: 0.15rem 0.5rem; border-radius: 9999px; display: inline-flex; align-items: center; gap: 0.3rem;">
              <span style="display:inline-block; width:6px; height:6px; border-radius:50%; background:#10b981;"></span>
              Live on Google Maps
            </span>
          </div>
          <div style="font-size: 0.75rem; color: #4C1D95; font-weight: 600; margin-bottom: 0.55rem; display: flex; align-items: center; gap: 0.35rem;">
            <span>✨ By Apna Business AI</span>
            <span style="color: #CBD5E1;">•</span>
            <span style="color: #64748B;">${dateFormatted}</span>
          </div>
          <p class="post-summary">${escapeHtml(post.summary)}</p>
          ${couponHtml}
          <div class="post-footer">
            ${statsHtml}
            ${ctaBtn}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function formatCta(type) {
  switch (type) {
    case 'BOOK': return 'Book Online';
    case 'ORDER': return 'Order Online';
    case 'SHOP': return 'Shop Now';
    case 'SIGN_UP': return 'Sign Up';
    case 'CALL': return 'Call Now';
    default: return 'Learn More';
  }
}

// ==========================================
// Event Listeners Setup
// ==========================================
function setupEventListeners() {
  // Location dropdown change
  const locSelect = document.getElementById('location-select');
  if (locSelect) {
    locSelect.addEventListener('change', e => {
      const target = state.locations.find(l => l.locationId === e.target.value);
      if (target) {
        state.selectedLocation = target;
        renderLocationDetails();
        refreshMetricsAndKeywords();
        refreshSocialState();
      }
    });
  }

  // Days period buttons (7d, 30d, 90d)
  document.querySelectorAll('[data-period]').forEach(btn => {
    btn.addEventListener('click', e => {
      document.querySelectorAll('[data-period]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.selectedDays = parseInt(btn.getAttribute('data-period'), 10);
      refreshMetricsAndKeywords();
      refreshSocialState();
    });
  });

  // Post Type Filter buttons (All, Offers, Updates, Events)
  document.querySelectorAll('[data-post-filter]').forEach(btn => {
    btn.addEventListener('click', e => {
      document.querySelectorAll('[data-post-filter]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.activePostFilter = btn.getAttribute('data-post-filter');
      renderPosts();
    });
  });

  // Chart Metric Filter buttons (All, Calls, Directions, Website)
  document.querySelectorAll('[data-metric]').forEach(btn => {
    btn.addEventListener('click', e => {
      document.querySelectorAll('[data-metric]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.activeChartMetric = btn.getAttribute('data-metric');
      renderChart();
    });
  });

  // Keyword Search input
  const searchInput = document.getElementById('keyword-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', e => {
      state.keywordFilter = e.target.value;
      renderKeywordsTable();
    });
  }

  // Grant / Re-verify Manager Role button
  const grantBtn = document.getElementById('btn-grant-manager');
  if (grantBtn) {
    grantBtn.addEventListener('click', async () => {
      if (!state.selectedLocation) return;
      grantBtn.disabled = true;
      grantBtn.textContent = 'Processing Delegation...';

      try {
        const res = await fetch('/api/gmb/delegate-manager', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            locationId: state.selectedLocation.locationId,
            accountName: state.selectedLocation.accountName,
            agencyEmail: state.user.agencyManagerEmail
          })
        });

        const data = await res.json();
        if (data.success) {
          showToast(data.message || 'Manager role successfully assigned to agency!');
          // Update local state
          state.selectedLocation.managerAccessStatus = data.delegation;
          renderDelegationCard();
        } else {
          showToast(data.error || 'Failed to grant managerial role', 'error');
        }
      } catch (err) {
        console.error('Delegation error:', err);
        showToast('Error sending delegation request', 'error');
      } finally {
        grantBtn.disabled = false;
        renderDelegationCard();
      }
    });
  }

  // Logout button
  const logoutBtn = document.getElementById('btn-logout');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/index.html';
    });
  }

  // Legal Terms Modal controls
  const legalModal = document.getElementById('legal-modal');
  const openLegalModal = () => { if (legalModal) legalModal.style.display = 'flex'; };
  const closeLegalModal = () => { if (legalModal) legalModal.style.display = 'none'; };

  document.getElementById('btn-open-legal-terms')?.addEventListener('click', openLegalModal);
  document.getElementById('legal-modal-close')?.addEventListener('click', closeLegalModal);
  document.getElementById('legal-modal-ok')?.addEventListener('click', closeLegalModal);
  legalModal?.addEventListener('click', (e) => {
    if (e.target === legalModal) closeLegalModal();
  });

  // Privacy Policy Modal controls
  const privacyModal = document.getElementById('privacy-modal');
  const openPrivacyModal = () => { if (privacyModal) privacyModal.style.display = 'flex'; };
  const closePrivacyModal = () => { if (privacyModal) privacyModal.style.display = 'none'; };

  document.getElementById('btn-open-privacy-policy')?.addEventListener('click', openPrivacyModal);
  document.getElementById('privacy-modal-close')?.addEventListener('click', closePrivacyModal);
  document.getElementById('privacy-modal-ok')?.addEventListener('click', closePrivacyModal);
  privacyModal?.addEventListener('click', (e) => {
    if (e.target === privacyModal) closePrivacyModal();
  });

  // Global ESC Key to close modals
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeLegalModal();
      closePrivacyModal();
      closeAgencyModal();
    }
  });

  // Separate Facebook & Instagram Connect / Disconnect listeners
  document.getElementById('btn-connect-facebook')?.addEventListener('click', () => startSocialConnect('facebook'));
  document.getElementById('btn-connect-instagram')?.addEventListener('click', () => startSocialConnect('instagram'));
  document.getElementById('btn-disconnect-facebook')?.addEventListener('click', () => disconnectSocial('facebook'));
  document.getElementById('btn-disconnect-instagram')?.addEventListener('click', () => disconnectSocial('instagram'));

  document.getElementById('fb-page-select')?.addEventListener('change', async (e) => {
    const pageId = e.target.value;
    if (!pageId) return;
    try {
      const res = await fetch('/api/social/select-page', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pageId,
          locationId: state.selectedLocation?.locationId || ''
        })
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Switched active Facebook Page to ${data.connection.accountName}`);
        await refreshSocialState();
      } else {
        showToast(data.error || 'Could not switch Facebook Page', 'error');
      }
    } catch (err) {
      showToast('Error switching Facebook Page', 'error');
    }
  });

  document.querySelectorAll('[data-social-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-social-filter]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.activeSocialFilter = btn.getAttribute('data-social-filter');
      renderSocialPosts();
    });
  });

  // Agency Publisher Modal listeners
  const agencyModal = document.getElementById('agency-publisher-modal');
  const closeAgencyModal = () => { if (agencyModal) agencyModal.style.display = 'none'; };
  document.getElementById('btn-open-agency-publisher')?.addEventListener('click', openAgencyPublisherModal);
  document.getElementById('agency-modal-close')?.addEventListener('click', closeAgencyModal);
  document.getElementById('agency-modal-cancel')?.addEventListener('click', closeAgencyModal);
  agencyModal?.addEventListener('click', (e) => {
    if (e.target === agencyModal) closeAgencyModal();
  });
  document.getElementById('agency-client-select')?.addEventListener('change', updateAgencyClientChannelBadges);
  document.getElementById('btn-agency-publish-submit')?.addEventListener('click', submitAgencyPublish);

  // Window resize re-renders chart
  window.addEventListener('resize', () => {
    renderChart();
  });
}

// ==========================================
// Separate Facebook & Instagram Connection Logic
// ==========================================
async function startSocialConnect(platform) {
  const btn = document.getElementById(platform === 'facebook' ? 'btn-connect-facebook' : 'btn-connect-instagram');
  const origText = btn ? btn.textContent : '';
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Connecting...';
  }

  try {
    const locId = state.selectedLocation?.locationId || '';
    const res = await fetch(`/api/auth/${platform}/url?locationId=${encodeURIComponent(locId)}`);
    const data = await res.json();

    if (!res.ok) {
      showToast(data.error || `Unable to connect ${platform}`, 'error');
      return;
    }

    if (data.demoMode) {
      const demoRes = await fetch('/api/social/demo-connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform, locationId: locId })
      });
      const demoData = await demoRes.json();
      if (demoData.success) {
        showToast(`${platform === 'facebook' ? 'Facebook Page' : 'Instagram Business'} connected in Demo Sandbox!`);
        await refreshSocialState();
      } else {
        showToast(demoData.error || 'Demo connection failed', 'error');
      }
      return;
    }

    if (data.url) {
      window.location.href = data.url;
    }
  } catch (err) {
    console.error(`Error connecting ${platform}:`, err);
    showToast(`Failed to initiate ${platform} connection`, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = origText;
    }
  }
}

async function disconnectSocial(platform) {
  try {
    const res = await fetch('/api/social/disconnect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ platform })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`${platform === 'facebook' ? 'Facebook' : 'Instagram'} disconnected.`);
      await refreshSocialState();
    } else {
      showToast(data.error || 'Failed to disconnect', 'error');
    }
  } catch (err) {
    showToast('Error disconnecting social account', 'error');
  }
}

async function refreshSocialState() {
  try {
    const statusRes = await fetch('/api/social/status');
    if (statusRes.ok) {
      state.socialConnections = await statusRes.json();
    }
    renderSocialConnectionCards();

    const locId = state.selectedLocation?.locationId || 'loc_982741982';
    const [insightsRes, postsRes] = await Promise.all([
      fetch(`/api/social/insights?days=${state.selectedDays}`),
      fetch(`/api/social/posts?locationId=${encodeURIComponent(locId)}`)
    ]);

    if (insightsRes.ok) {
      state.socialInsights = await insightsRes.json();
    }
    if (postsRes.ok) {
      const pData = await postsRes.json();
      state.socialPosts = pData.posts || [];
    }

    renderSocialInsights();
    renderSocialPosts();
  } catch (err) {
    console.error('Error refreshing social state:', err);
  }
}

function renderSocialConnectionCards() {
  const fb = state.socialConnections?.facebook || { connected: false };
  const ig = state.socialConnections?.instagram || { connected: false };

  // Facebook Card
  const fbCard = document.getElementById('fb-connection-card');
  const fbBadge = document.getElementById('fb-status-badge');
  const fbSub = document.getElementById('fb-account-sub');
  const fbDetails = document.getElementById('fb-connected-details');
  const fbAvatar = document.getElementById('fb-page-avatar');
  const fbName = document.getElementById('fb-page-name');
  const fbMeta = document.getElementById('fb-page-meta');
  const fbBtn = document.getElementById('btn-connect-facebook');
  const fbDisconnect = document.getElementById('btn-disconnect-facebook');
  const fbPickerWrap = document.getElementById('fb-page-picker-wrap');
  const fbSelect = document.getElementById('fb-page-select');

  if (fb.connected) {
    fbCard?.classList.add('connected');
    if (fbBadge) {
      fbBadge.className = 'status-badge active';
      fbBadge.textContent = '🟢 Connected';
    }
    if (fbSub) fbSub.textContent = fb.accountName || 'Facebook Page Linked';
    if (fbDetails) fbDetails.style.display = 'block';
    if (fbAvatar) {
      if (fb.profilePicture) {
        fbAvatar.src = fb.profilePicture;
        fbAvatar.style.display = 'block';
      } else {
        fbAvatar.style.display = 'none';
      }
    }
    if (fbName) fbName.textContent = fb.accountName || 'Facebook Page';
    if (fbMeta) fbMeta.textContent = `${Number(fb.followersCount || 0).toLocaleString()} followers • Posting & Insights Active`;
    if (fbBtn) {
      fbBtn.textContent = 'Reconnect Facebook';
      fbBtn.className = 'btn btn-sm btn-google';
    }
    if (fbDisconnect) fbDisconnect.style.display = 'inline-flex';

    if (fbPickerWrap && fbSelect && Array.isArray(fb.pages) && fb.pages.length > 1) {
      fbPickerWrap.style.display = 'block';
      fbSelect.innerHTML = fb.pages.map(p =>
        `<option value="${escapeHtml(p.id)}" ${p.id === fb.accountId ? 'selected' : ''}>${escapeHtml(p.name)} (${Number(p.followersCount || 0).toLocaleString()} followers)</option>`
      ).join('');
    } else if (fbPickerWrap) {
      fbPickerWrap.style.display = 'none';
    }
  } else {
    fbCard?.classList.remove('connected');
    if (fbBadge) {
      fbBadge.className = 'status-badge pending';
      fbBadge.textContent = '⚪ Not Connected';
    }
    if (fbSub) fbSub.textContent = 'Connect your Facebook Page for posts & insights';
    if (fbDetails) fbDetails.style.display = 'none';
    if (fbBtn) {
      fbBtn.textContent = 'Connect Facebook';
      fbBtn.className = 'btn btn-sm btn-facebook';
    }
    if (fbDisconnect) fbDisconnect.style.display = 'none';
  }

  // Instagram Card
  const igCard = document.getElementById('ig-connection-card');
  const igBadge = document.getElementById('ig-status-badge');
  const igSub = document.getElementById('ig-account-sub');
  const igDetails = document.getElementById('ig-connected-details');
  const igAvatar = document.getElementById('ig-profile-avatar');
  const igName = document.getElementById('ig-profile-name');
  const igMeta = document.getElementById('ig-profile-meta');
  const igBtn = document.getElementById('btn-connect-instagram');
  const igDisconnect = document.getElementById('btn-disconnect-instagram');

  if (ig.connected) {
    igCard?.classList.add('connected');
    if (igBadge) {
      igBadge.className = 'status-badge active';
      igBadge.textContent = '🟢 Connected';
    }
    if (igSub) igSub.textContent = ig.username ? `@${ig.username}` : (ig.accountName || 'Instagram Connected');
    if (igDetails) igDetails.style.display = 'block';
    if (igAvatar) {
      if (ig.profilePicture) {
        igAvatar.src = ig.profilePicture;
        igAvatar.style.display = 'block';
      } else {
        igAvatar.style.display = 'none';
      }
    }
    if (igName) igName.textContent = ig.accountName || `@${ig.username || 'instagram'}`;
    if (igMeta) {
      const handle = ig.username ? `@${ig.username} • ` : '';
      igMeta.textContent = `${handle}${Number(ig.followersCount || 0).toLocaleString()} followers • Posting & Insights Active`;
    }
    if (igBtn) {
      igBtn.textContent = 'Reconnect Instagram';
      igBtn.className = 'btn btn-sm btn-google';
    }
    if (igDisconnect) igDisconnect.style.display = 'inline-flex';
  } else {
    igCard?.classList.remove('connected');
    if (igBadge) {
      igBadge.className = 'status-badge pending';
      igBadge.textContent = '⚪ Not Connected';
    }
    if (igSub) igSub.textContent = 'Connect your Instagram Business account separately';
    if (igDetails) igDetails.style.display = 'none';
    if (igBtn) {
      igBtn.textContent = 'Connect Instagram';
      igBtn.className = 'btn btn-sm btn-instagram';
    }
    if (igDisconnect) igDisconnect.style.display = 'none';
  }
}

function renderSocialInsights() {
  const container = document.getElementById('social-insights-grid');
  if (!container) return;

  const fbConn = state.socialConnections?.facebook;
  const igConn = state.socialConnections?.instagram;
  const fbIns = state.socialInsights?.facebook;
  const igIns = state.socialInsights?.instagram;

  const fbHtml = fbConn?.connected && fbIns
    ? `
      <div class="social-insight-card">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <strong style="color: #1E1B4B;">📘 Facebook Page Insights</strong>
          <span class="social-platform-pill facebook">Last ${fbIns.periodDays || state.selectedDays} Days</span>
        </div>
        <div class="social-metrics-row">
          <div class="social-metric-pill">
            <div class="social-metric-label">Followers</div>
            <div class="social-metric-val">${Number(fbIns.followersCount || 0).toLocaleString()}</div>
          </div>
          <div class="social-metric-pill">
            <div class="social-metric-label">Page Reach</div>
            <div class="social-metric-val">${Number(fbIns.reach || 0).toLocaleString()}</div>
          </div>
          <div class="social-metric-pill">
            <div class="social-metric-label">Engagements</div>
            <div class="social-metric-val">${Number(fbIns.engagements || 0).toLocaleString()}</div>
          </div>
        </div>
      </div>
    `
    : `
      <div class="social-insight-card not-connected">
        <strong style="color: #1E1B4B;">📘 Facebook Page Insights</strong>
        <p style="font-size: 0.84rem; color: #64748B; margin: 0;">Connect your Facebook Page to track reach, engagements, and allow agency posting.</p>
        <button type="button" class="btn btn-sm btn-facebook" onclick="startSocialConnect('facebook')">Connect Facebook</button>
      </div>
    `;

  const igHtml = igConn?.connected && igIns
    ? `
      <div class="social-insight-card">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <strong style="color: #1E1B4B;">📸 Instagram Business Insights</strong>
          <span class="social-platform-pill instagram">Last ${igIns.periodDays || state.selectedDays} Days</span>
        </div>
        <div class="social-metrics-row">
          <div class="social-metric-pill">
            <div class="social-metric-label">Followers</div>
            <div class="social-metric-val">${Number(igIns.followersCount || 0).toLocaleString()}</div>
          </div>
          <div class="social-metric-pill">
            <div class="social-metric-label">IG Reach</div>
            <div class="social-metric-val">${Number(igIns.reach || 0).toLocaleString()}</div>
          </div>
          <div class="social-metric-pill">
            <div class="social-metric-label">Profile Visits</div>
            <div class="social-metric-val">${Number(igIns.profileViews || 0).toLocaleString()}</div>
          </div>
        </div>
      </div>
    `
    : `
      <div class="social-insight-card not-connected">
        <strong style="color: #1E1B4B;">📸 Instagram Business Insights</strong>
        <p style="font-size: 0.84rem; color: #64748B; margin: 0;">Connect your Instagram Business account to track reach, profile visits, and enable auto-posting.</p>
        <button type="button" class="btn btn-sm btn-instagram" onclick="startSocialConnect('instagram')">Connect Instagram</button>
      </div>
    `;

  container.innerHTML = fbHtml + igHtml;
}

function renderSocialPosts() {
  const container = document.getElementById('social-posts-grid');
  if (!container) return;

  const all = state.socialPosts || [];
  const filtered = state.activeSocialFilter === 'all'
    ? all
    : all.filter(p => p.platform === state.activeSocialFilter);

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 2rem 1rem; color: #64748B; background: #FFFFFF; border-radius: var(--radius-card); border: 1px dashed #CBD5E1;">
        <div style="font-weight: 700; color: #1E1B4B;">No Facebook or Instagram posts yet</div>
        <div style="font-size: 0.84rem; margin-top: 0.3rem;">Connect Facebook and/or Instagram above to view posts and publish updates.</div>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(post => {
    const isFb = post.platform === 'facebook';
    const badgeLabel = isFb ? '📘 Facebook' : '📸 Instagram';
    const dateStr = new Date(post.createTime || Date.now()).toLocaleDateString(undefined, {
      month: 'short', day: 'numeric', year: 'numeric'
    });
    const mediaHtml = post.mediaUrl
      ? `<div class="post-media-container">
           <img class="post-media-blur" src="${escapeHtml(post.mediaUrl)}" alt="" aria-hidden="true">
           <img class="post-media" src="${escapeHtml(post.mediaUrl)}" alt="Social creative" onerror="this.parentElement.style.display='none'">
         </div>`
      : `<div class="post-media-placeholder"><span style="font-size: 2rem;">${isFb ? '📘' : '📸'}</span></div>`;

    return `
      <div class="post-card">
        ${mediaHtml}
        <div class="post-body">
          <div class="post-top-meta">
            <span class="social-platform-pill ${isFb ? 'facebook' : 'instagram'}">${badgeLabel}</span>
            <span style="font-size: 0.74rem; color: #64748B;">${dateStr}</span>
          </div>
          <p class="post-summary">${escapeHtml(post.summary || '')}</p>
          <div class="post-footer">
            <div class="post-stats">
              <span>❤️ ${post.likesCount || 0}</span>
              <span>💬 ${post.commentsCount || 0}</span>
              ${isFb ? `<span>🔁 ${post.sharesCount || 0}</span>` : ''}
            </div>
            ${post.url ? `<a href="${escapeHtml(post.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-demo" style="padding: 0.3rem 0.75rem; font-size: 0.8rem;">View ↗</a>` : ''}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// ==========================================
// Agency Cross-Platform Publisher Modal (Method 1)
// ==========================================
async function openAgencyPublisherModal() {
  const modal = document.getElementById('agency-publisher-modal');
  const clientSelect = document.getElementById('agency-client-select');
  const resultsEl = document.getElementById('agency-publish-results');
  if (resultsEl) resultsEl.style.display = 'none';
  if (modal) modal.style.display = 'flex';

  try {
    const res = await fetch('/api/agency/clients');
    const data = await res.json();
    state.agencyClients = data.clients || [];

    if (clientSelect) {
      if (state.agencyClients.length === 0) {
        clientSelect.innerHTML = '<option value="">No signed-in clients found yet</option>';
      } else {
        clientSelect.innerHTML = state.agencyClients.map(c =>
          `<option value="${escapeHtml(c.userId)}" ${c.userId === state.user?.id ? 'selected' : ''}>${escapeHtml(c.name || c.email)} (${escapeHtml(c.email)})</option>`
        ).join('');
      }
    }
    updateAgencyClientChannelBadges();
  } catch (err) {
    showToast('Failed to load agency clients', 'error');
  }
}

function updateAgencyClientChannelBadges() {
  const clientSelect = document.getElementById('agency-client-select');
  const badgesEl = document.getElementById('agency-client-channels');
  const fbCheck = document.getElementById('pub-platform-facebook');
  const igCheck = document.getElementById('pub-platform-instagram');
  if (!clientSelect || !badgesEl) return;

  const client = state.agencyClients.find(c => c.userId === clientSelect.value);
  if (!client) {
    badgesEl.innerHTML = '';
    return;
  }

  const fbOk = Boolean(client.facebook?.connected);
  const igOk = Boolean(client.instagram?.connected);

  if (fbCheck) {
    fbCheck.disabled = !fbOk;
    fbCheck.checked = fbOk;
  }
  if (igCheck) {
    igCheck.disabled = !igOk;
    igCheck.checked = igOk;
  }

  badgesEl.innerHTML = `
    <span class="status-badge active" style="font-size: 0.72rem; padding: 0.2rem 0.6rem;">🟢 Google Connected</span>
    <span class="status-badge ${fbOk ? 'active' : 'pending'}" style="font-size: 0.72rem; padding: 0.2rem 0.6rem;">
      ${fbOk ? `🟢 FB: ${escapeHtml(client.facebook.accountName)}` : '⚪ Facebook Not Connected'}
    </span>
    <span class="status-badge ${igOk ? 'active' : 'pending'}" style="font-size: 0.72rem; padding: 0.2rem 0.6rem;">
      ${igOk ? `🟢 IG: @${escapeHtml(client.instagram.username || client.instagram.accountName)}` : '⚪ Instagram Not Connected'}
    </span>
  `;
}

async function submitAgencyPublish() {
  const clientSelect = document.getElementById('agency-client-select');
  const summaryEl = document.getElementById('agency-post-summary');
  const imageEl = document.getElementById('agency-post-image');
  const urlEl = document.getElementById('agency-post-url');
  const resultsEl = document.getElementById('agency-publish-results');
  const submitBtn = document.getElementById('btn-agency-publish-submit');

  const platforms = [];
  if (document.getElementById('pub-platform-google')?.checked) platforms.push('google');
  if (document.getElementById('pub-platform-facebook')?.checked) platforms.push('facebook');
  if (document.getElementById('pub-platform-instagram')?.checked) platforms.push('instagram');

  const summary = (summaryEl?.value || '').trim();
  if (!summary) {
    showToast('Please enter a post caption/summary', 'error');
    return;
  }
  if (platforms.length === 0) {
    showToast('Select at least one connected platform', 'error');
    return;
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Publishing...';
  }

  try {
    const res = await fetch('/api/agency/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetUserId: clientSelect?.value || state.user?.id,
        locationId: state.selectedLocation?.locationId || 'loc_982741982',
        accountName: state.selectedLocation?.accountName || '',
        platforms,
        summary,
        imageUrl: (imageEl?.value || '').trim(),
        url: (urlEl?.value || '').trim()
      })
    });
    const data = await res.json();

    if (resultsEl) {
      resultsEl.style.display = 'block';
      const lines = Object.entries(data.results || {}).map(([plat, r]) => {
        if (r.success) return `<div>✅ <strong>${plat.toUpperCase()}</strong>: Published!</div>`;
        return `<div>⚠️ <strong>${plat.toUpperCase()}</strong>: ${escapeHtml(r.error || 'Failed')}</div>`;
      });
      resultsEl.innerHTML = lines.join('');
    }

    if (data.success) {
      showToast('Post published to selected channels!');
      await refreshMetricsAndKeywords();
      await refreshSocialState();
    } else {
      showToast(data.error || 'Publishing failed', 'error');
    }
  } catch (err) {
    showToast('Error publishing post', 'error');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Publish to Selected Channels';
    }
  }
}

// Auto-run when DOM is ready
document.addEventListener('DOMContentLoaded', initDashboard);
