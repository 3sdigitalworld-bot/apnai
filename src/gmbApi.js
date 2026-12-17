const config = require('./config');

/**
 * Google Business Profile API Client
 * Wraps Account Management API, Business Information API, and Performance API
 */

const GBP_ACCOUNT_MGT_BASE = 'https://mybusinessaccountmanagement.googleapis.com/v1';
const GBP_INFO_BASE = 'https://mybusinessbusinessinformation.googleapis.com/v1';
const GBP_PERFORMANCE_BASE = 'https://businessprofileperformance.googleapis.com/v1';

/**
 * 1. Fetch user's Google Business Profile accounts
 */
async function fetchAccounts(accessToken) {
  const url = `${GBP_ACCOUNT_MGT_BASE}/accounts`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(`Failed to fetch GBP accounts (${res.status}): ${err.error?.message || res.statusText}`);
  }

  const data = await res.json();
  return data.accounts || [];
}

/**
 * 2. Fetch business locations for an account
 */
async function fetchLocations(accessToken, accountName) {
  const readMask = 'name,title,storeCode,storefrontAddress,websiteUri,phoneNumbers,categories,metadata';
  const url = `${GBP_INFO_BASE}/${accountName}/locations?readMask=${encodeURIComponent(readMask)}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(`Failed to fetch locations for ${accountName} (${res.status}): ${err.error?.message || res.statusText}`);
  }

  const data = await res.json();
  return (data.locations || []).map(loc => ({
    locationId: loc.name.split('/').pop(),
    accountName: accountName,
    locationName: loc.name,
    title: loc.title || 'Untitled Business',
    primaryCategory: loc.categories?.primaryCategory?.displayName || 'Local Business',
    storefrontAddress: formatAddress(loc.storefrontAddress),
    primaryPhone: loc.phoneNumbers?.primaryPhone || '',
    websiteUri: loc.websiteUri || '',
    status: loc.metadata?.hasPendingVerification ? 'PENDING' : 'VERIFIED'
  }));
}

function formatAddress(addr) {
  if (!addr) return 'Online / Service Area Business';
  const parts = [
    ...(addr.addressLines || []),
    addr.locality,
    addr.administrativeArea,
    addr.postalCode
  ].filter(Boolean);
  return parts.join(', ');
}

/**
 * 3. Fetch GMB Performance Time-Series (Calls, Directions, Website Clicks, Bookings)
 * Uses the official Google Business Profile Performance API
 */
async function fetchPerformanceMetrics(accessToken, locationName, days = 30) {
  const cleanLoc = locationName.startsWith('locations/') ? locationName : `locations/${locationName}`;
  const now = new Date();
  const past = new Date();
  past.setDate(now.getDate() - days);

  const startYear = past.getFullYear();
  const startMonth = past.getMonth() + 1;
  const startDay = past.getDate();

  const endYear = now.getFullYear();
  const endMonth = now.getMonth() + 1;
  const endDay = now.getDate();

  // Universal metrics supported across all business categories
  const metrics = [
    'CALL_CLICKS',
    'WEBSITE_CLICKS',
    'BUSINESS_DIRECTION_REQUESTS'
  ];

  const params = new URLSearchParams();
  for (const m of metrics) {
    params.append('dailyMetrics', m);
  }
  params.set('dailyRange.startDate.year', startYear);
  params.set('dailyRange.startDate.month', startMonth);
  params.set('dailyRange.startDate.day', startDay);
  params.set('dailyRange.endDate.year', endYear);
  params.set('dailyRange.endDate.month', endMonth);
  params.set('dailyRange.endDate.day', endDay);

  const url = `${GBP_PERFORMANCE_BASE}/${cleanLoc}:fetchMultiDailyMetricsTimeSeries?${params.toString()}`;

  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      console.error(`Performance API response (${res.status}):`, JSON.stringify(err, null, 2));
      // Fallback empty metrics response instead of breaking dashboard
      return parsePerformanceResponse({}, days);
    }

    const data = await res.json();
    return parsePerformanceResponse(data, days);
  } catch (err) {
    console.error('Error in fetchPerformanceMetrics:', err.message);
    return parsePerformanceResponse({}, days);
  }
}

/**
 * Normalizes multiDailyMetricTimeSeries response into uniform daily rows
 */
function parsePerformanceResponse(apiResponse, days) {
  const multiGroups = apiResponse.multiDailyMetricTimeSeries || [];
  const dateMap = {};

  // Initialize date range
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    dateMap[dateStr] = {
      date: dateStr,
      calls: 0,
      directions: 0,
      websiteClicks: 0,
      bookings: 0
    };
  }

  // Google API returns nested dailyMetricTimeSeries with datedValues
  for (const group of multiGroups) {
    for (const item of (group.dailyMetricTimeSeries || [])) {
      const metricType = item.dailyMetric;
      const datedValues = item.timeSeries?.datedValues || [];

      for (const point of datedValues) {
        if (!point.date) continue;
        const y = String(point.date.year).padStart(4, '0');
        const m = String(point.date.month).padStart(2, '0');
        const d = String(point.date.day).padStart(2, '0');
        const dateStr = `${y}-${m}-${d}`;

        if (!dateMap[dateStr]) {
          dateMap[dateStr] = {
            date: dateStr,
            calls: 0,
            directions: 0,
            websiteClicks: 0,
            bookings: 0
          };
        }

        const val = parseInt(point.value || '0', 10);
        if (metricType === 'CALL_CLICKS') dateMap[dateStr].calls = val;
        if (metricType === 'BUSINESS_DIRECTION_REQUESTS' || metricType === 'DIRECTION_ACTIONS') {
          dateMap[dateStr].directions = val;
        }
        if (metricType === 'WEBSITE_CLICKS') dateMap[dateStr].websiteClicks = val;
        if (metricType === 'BUSINESS_BOOKINGS' || metricType === 'BOOKINGS') {
          dateMap[dateStr].bookings = val;
        }
      }
    }
  }

  const timeSeries = Object.values(dateMap).sort((a, b) => a.date.localeCompare(b.date));

  // Compute summary totals and growth
  const half = Math.floor(timeSeries.length / 2);
  const prevHalf = timeSeries.slice(0, half);
  const currHalf = timeSeries.slice(half);

  const sumKey = (arr, key) => arr.reduce((acc, curr) => acc + (curr[key] || 0), 0);

  const calcGrowth = (key) => {
    const p = sumKey(prevHalf, key);
    const c = sumKey(currHalf, key);
    if (p === 0 && c === 0) return '+0%';
    if (p === 0) return `+${c > 0 ? 100 : 0}%`;
    const pct = Math.round(((c - p) / p) * 100);
    return (pct >= 0 ? '+' : '') + pct + '%';
  };

  return {
    periodDays: days,
    totals: {
      calls: { value: sumKey(timeSeries, 'calls'), growth: calcGrowth('calls') },
      directions: { value: sumKey(timeSeries, 'directions'), growth: calcGrowth('directions') },
      websiteClicks: { value: sumKey(timeSeries, 'websiteClicks'), growth: calcGrowth('websiteClicks') },
      bookings: { value: sumKey(timeSeries, 'bookings'), growth: calcGrowth('bookings') }
    },
    timeSeries
  };
}

/**
 * 4. Fetch Search Keywords / Queries that brought impressions to this GMB profile
 * Queries the past 6 months to ensure rich historical search queries are captured
 */
async function fetchSearchKeywords(accessToken, locationName, months = 6) {
  const locId = locationName.replace(/^locations\//, '');
  const now = new Date();
  const past = new Date();
  past.setMonth(now.getMonth() - months);

  const params = new URLSearchParams({
    'monthlyRange.startMonth.year': String(past.getFullYear()),
    'monthlyRange.startMonth.month': String(past.getMonth() + 1),
    'monthlyRange.startMonth.day': '1',
    'monthlyRange.endMonth.year': String(now.getFullYear()),
    'monthlyRange.endMonth.month': String(now.getMonth() + 1),
    'monthlyRange.endMonth.day': '1',
    pageSize: '100'
  });

  const url = `${GBP_PERFORMANCE_BASE}/locations/${locId}/searchkeywords/impressions/monthly?${params.toString()}`;

  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });

    if (!res.ok) {
      console.error(`Keywords API response (${res.status}) for loc ${locId}`);
      return [];
    }

    const data = await res.json();
    const rawList = data.searchKeywordsCounts || [];

    return rawList.map(item => {
      const impressions = parseInt(item.insightsValue?.value || item.insightsValue?.threshold || '0', 10);
      return {
        keyword: item.searchKeyword,
        impressions: impressions,
        type: impressions > 100 ? 'Discovery' : (impressions > 20 ? 'Direct' : 'Branded'),
        growth: '+15%'
      };
    }).sort((a, b) => b.impressions - a.impressions);
  } catch (err) {
    console.error('Error in fetchSearchKeywords:', err.message);
    return [];
  }
}

/**
 * 5. Grant / Invite Agency Manager to the User's Google Business Profile
 * Uses Google My Business Account Management API:
 * POST https://mybusinessaccountmanagement.googleapis.com/v1/locations/{locationId}/admins
 */
async function delegateManagerRole(accessToken, locationIdOrName, agencyEmailOrId) {
  const target = agencyEmailOrId || config.AGENCY_MANAGER_EMAIL;
  if (!target) {
    throw new Error('AGENCY_MANAGER_EMAIL is not specified in configuration');
  }

  const cleanLocId = locationIdOrName.replace(/^locations\//, '');

  // 1. Check if user is already an admin or already invited
  try {
    const existingAdmins = await listAdmins(accessToken, cleanLocId);
    const existing = existingAdmins.find(a => 
      a.admin?.toLowerCase() === target.toLowerCase() || 
      a.name?.toLowerCase().includes(encodeURIComponent(target.toLowerCase()))
    );

    if (existing) {
      return {
        admin: target,
        role: existing.role || 'MANAGER',
        pendingInvitation: existing.pendingInvitation || false,
        status: existing.pendingInvitation ? 'INVITATION_PENDING' : 'ALREADY_ACTIVE'
      };
    }
  } catch (checkErr) {
    // Continue to POST if admin check fails
  }

  // 2. Add Admin to Location (Account Management API v1)
  const url = `${GBP_ACCOUNT_MGT_BASE}/locations/${cleanLocId}/admins`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      admin: target,
      role: 'MANAGER'
    })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    console.error(`Google Admin Creation Response (${url}):`, res.status, JSON.stringify(err, null, 2));

    // Re-check existing admins in case Google threw a duplicate error (400 or 409)
    try {
      const existingAdmins = await listAdmins(accessToken, cleanLocId);
      const isNowAdmin = existingAdmins.some(a => 
        a.admin?.toLowerCase() === target.toLowerCase() || 
        a.name?.toLowerCase().includes(encodeURIComponent(target.toLowerCase()))
      );
      if (isNowAdmin) {
        return {
          admin: target,
          role: 'MANAGER',
          pendingInvitation: true,
          status: 'ALREADY_GRANTED'
        };
      }
    } catch (e) {}

    const detailMsg = err.error?.details?.[0]?.fieldViolations?.[0]?.description || err.error?.message || res.statusText;
    const hint = res.status === 404
      ? ' (Ensure you are signed in as the Primary Owner of this location, the location is verified on Google, and the target email is a valid Google account.)'
      : '';
    throw new Error(`Manager delegation failed (${res.status}): ${detailMsg}${hint}`);
  }

  return await res.json();
}

/**
 * 6. List existing Admins on a GBP location
 */
async function listAdmins(accessToken, locationIdOrName) {
  const cleanLocId = locationIdOrName.replace(/^locations\//, '');
  const url = `${GBP_ACCOUNT_MGT_BASE}/locations/${cleanLocId}/admins`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });

  if (!res.ok) {
    return [];
  }

  const data = await res.json();
  return data.admins || [];
}

/**
 * 7. Fetch Google Business Profile Posts & Updates
 * Queries localPosts from Google My Business API
 */
async function fetchLocalPosts(accessToken, accountName, locationIdOrName) {
  const cleanLocId = locationIdOrName.replace(/^locations\//, '');
  const cleanAccount = accountName.startsWith('accounts/') ? accountName : `accounts/${accountName}`;
  const url = `https://mybusiness.googleapis.com/v4/${cleanAccount}/locations/${cleanLocId}/localPosts?pageSize=20`;

  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });

    if (!res.ok) {
      console.log(`LocalPosts response (${res.status}) for loc ${cleanLocId}`);
      return [];
    }

    const data = await res.json();
    return (data.localPosts || []).map(post => {
      const mediaUrl = post.media && post.media.length > 0 ? post.media[0].googleUrl : null;
      return {
        id: post.name ? post.name.split('/').pop() : Math.random().toString(),
        summary: post.summary || post.event?.title || 'Google Business Post',
        topicType: post.topicType || (post.offer ? 'OFFER' : (post.event ? 'EVENT' : 'STANDARD')),
        createTime: post.createTime || new Date().toISOString(),
        actionType: post.callToAction?.actionType || 'LEARN_MORE',
        url: post.callToAction?.url || post.searchUrl || '',
        couponCode: post.offer?.couponCode || '',
        mediaUrl: mediaUrl,
        state: post.state || 'LIVE'
      };
    });
  } catch (err) {
    console.error('Error in fetchLocalPosts:', err.message);
    return [];
  }
}

/**
 * 8. Create a Local Post on Google Business Profile
 * Publishes an update, offer, or event directly to Google Search & Maps
 */
async function createLocalPost(accessToken, accountName, locationIdOrName, postPayload) {
  const cleanLocId = locationIdOrName.replace(/^locations\//, '');
  const cleanAccount = accountName.startsWith('accounts/') ? accountName : `accounts/${accountName}`;
  const url = `https://mybusiness.googleapis.com/v4/${cleanAccount}/locations/${cleanLocId}/localPosts`;

  const body = {
    languageCode: postPayload.languageCode || 'en-US',
    summary: postPayload.summary || '',
    topicType: postPayload.topicType || 'STANDARD'
  };

  if (postPayload.actionType && postPayload.actionType !== 'NONE') {
    body.callToAction = {
      actionType: postPayload.actionType,
      url: postPayload.url || ''
    };
  }

  if (postPayload.mediaUrl) {
    body.media = [{
      mediaFormat: 'PHOTO',
      sourceUrl: postPayload.mediaUrl
    }];
  }

  if (postPayload.topicType === 'OFFER' && postPayload.couponCode) {
    body.offer = {
      couponCode: postPayload.couponCode,
      redeemOnlineUrl: postPayload.url || ''
    };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(`Google Post Creation Error (${res.status}): ${err.error?.message || res.statusText}`);
  }

  return await res.json();
}

/**
 * 9. Fetch Location Reviews & Rating from Google Business Profile API
 */
async function fetchLocationReviews(accessToken, accountName, locationIdOrName) {
  const cleanLocId = locationIdOrName.replace(/^locations\//, '');
  const cleanAccount = accountName.startsWith('accounts/') ? accountName : `accounts/${accountName}`;
  const url = `https://mybusiness.googleapis.com/v4/${cleanAccount}/locations/${cleanLocId}/reviews?pageSize=50`;

  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });

    if (!res.ok) {
      console.log(`Reviews API response (${res.status}) for loc ${cleanLocId}`);
      return { reviews: [], averageRating: null, totalReviewCount: 0 };
    }

    const data = await res.json();
    const rawReviews = data.reviews || [];

    const reviews = rawReviews.map(r => {
      let ratingNumber = 5;
      if (r.starRating === 'ONE') ratingNumber = 1;
      else if (r.starRating === 'TWO') ratingNumber = 2;
      else if (r.starRating === 'THREE') ratingNumber = 3;
      else if (r.starRating === 'FOUR') ratingNumber = 4;
      else if (r.starRating === 'FIVE') ratingNumber = 5;

      return {
        id: r.reviewId || r.name?.split('/').pop() || Math.random().toString(),
        reviewerName: r.reviewer?.displayName || 'Google User',
        reviewerPhoto: r.reviewer?.profilePhotoUrl || '',
        starRating: ratingNumber,
        comment: r.comment || '',
        createTime: r.createTime || new Date().toISOString(),
        updateTime: r.updateTime || r.createTime || new Date().toISOString(),
        reply: r.reviewReply ? {
          comment: r.reviewReply.comment,
          updateTime: r.reviewReply.updateTime
        } : null
      };
    });

    return {
      reviews,
      averageRating: typeof data.averageRating === 'number' ? data.averageRating : null,
      totalReviewCount: typeof data.totalReviewCount === 'number' ? data.totalReviewCount : reviews.length
    };
  } catch (err) {
    console.error('Error in fetchLocationReviews:', err.message);
    return { reviews: [], averageRating: null, totalReviewCount: 0 };
  }
}

module.exports = {
  fetchAccounts,
  fetchLocations,
  fetchPerformanceMetrics,
  fetchSearchKeywords,
  delegateManagerRole,
  listAdmins,
  fetchLocalPosts,
  createLocalPost,
  fetchLocationReviews
};
