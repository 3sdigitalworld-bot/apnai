const config = require('./config');

function fbGraphBase() {
  const version = config.META_GRAPH_VERSION || 'v21.0';
  return `https://graph.facebook.com/${version}`;
}

function igGraphBase(apiMode = 'instagram_direct') {
  if (apiMode === 'facebook_linked') {
    return fbGraphBase();
  }
  return 'https://graph.instagram.com';
}

async function graphRequest(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    const msg = data.error?.message || data.error_message || res.statusText;
    throw new Error(`Meta Graph API Error (${res.status}): ${msg}`);
  }
  return data;
}

// ==========================================
// FACEBOOK PAGE APIs
// ==========================================

/**
 * Fetches Facebook Pages managed by the user along with non-expiring Page Access Tokens
 */
async function fetchFacebookPages(userAccessToken) {
  const fields = 'id,name,category,fan_count,followers_count,picture{url},access_token,instagram_business_account{id,username,name,profile_picture_url,followers_count,media_count}';
  const url = `${fbGraphBase()}/me/accounts?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(userAccessToken)}`;
  const data = await graphRequest(url);
  return (data.data || []).map(p => ({
    id: p.id,
    name: p.name,
    category: p.category || 'Business Page',
    followersCount: p.followers_count || p.fan_count || 0,
    pictureUrl: p.picture?.data?.url || '',
    accessToken: p.access_token || '',
    instagramBusinessAccount: p.instagram_business_account
      ? {
          id: p.instagram_business_account.id,
          username: p.instagram_business_account.username,
          name: p.instagram_business_account.name || p.instagram_business_account.username,
          profilePictureUrl: p.instagram_business_account.profile_picture_url || '',
          followersCount: p.instagram_business_account.followers_count || 0,
          mediaCount: p.instagram_business_account.media_count || 0
        }
      : null
  }));
}

/**
 * Fetches Facebook Page Insights (impressions, engagements, page views, followers)
 */
async function fetchFacebookPageInsights(pageId, pageAccessToken, days = 30) {
  const until = Math.floor(Date.now() / 1000);
  const since = until - Math.max(1, days) * 86400;

  let followersCount = 0;
  try {
    const pageMeta = await graphRequest(
      `${fbGraphBase()}/${encodeURIComponent(pageId)}?fields=followers_count,fan_count,name&access_token=${encodeURIComponent(pageAccessToken)}`
    );
    followersCount = pageMeta.followers_count || pageMeta.fan_count || 0;
  } catch (e) {
    // Ignore metadata fallback
  }

  let impressions = 0;
  let engagements = 0;
  let pageViews = 0;

  try {
    const metrics = 'page_impressions,page_post_engagements,page_views_total';
    const insightsUrl = `${fbGraphBase()}/${encodeURIComponent(pageId)}/insights?metric=${metrics}&period=day&since=${since}&until=${until}&access_token=${encodeURIComponent(pageAccessToken)}`;
    const res = await graphRequest(insightsUrl);
    for (const metricObj of res.data || []) {
      const sum = (metricObj.values || []).reduce((acc, v) => acc + (Number(v.value) || 0), 0);
      if (metricObj.name === 'page_impressions') impressions = sum;
      if (metricObj.name === 'page_post_engagements') engagements = sum;
      if (metricObj.name === 'page_views_total') pageViews = sum;
    }
  } catch (e) {
    // Some smaller/new Pages may not have all insight metrics available yet
  }

  return {
    platform: 'facebook',
    followersCount,
    reach: impressions,
    engagements,
    profileViews: pageViews,
    periodDays: days
  };
}

/**
 * Fetches recent posts from a Facebook Page
 */
async function fetchFacebookPagePosts(pageId, pageAccessToken, limit = 10) {
  const fields = 'id,message,created_time,full_picture,permalink_url,shares,likes.summary(true),comments.summary(true)';
  const url = `${fbGraphBase()}/${encodeURIComponent(pageId)}/posts?fields=${encodeURIComponent(fields)}&limit=${limit}&access_token=${encodeURIComponent(pageAccessToken)}`;
  const data = await graphRequest(url);
  return (data.data || []).map(p => ({
    id: p.id,
    platform: 'facebook',
    summary: p.message || 'Facebook Page Update',
    mediaUrl: p.full_picture || '',
    url: p.permalink_url || '',
    createTime: p.created_time || new Date().toISOString(),
    likesCount: p.likes?.summary?.total_count || 0,
    commentsCount: p.comments?.summary?.total_count || 0,
    sharesCount: p.shares?.count || 0,
    state: 'LIVE'
  }));
}

/**
 * Publishes a post (text/link or photo with caption) to a Facebook Page
 */
async function publishFacebookPost(pageId, pageAccessToken, { message, imageUrl, link }) {
  if (!pageId || !pageAccessToken) {
    throw new Error('Facebook Page ID and Page Access Token are required');
  }

  if (imageUrl) {
    const body = new URLSearchParams({
      url: imageUrl,
      caption: message || '',
      access_token: pageAccessToken
    });
    const res = await graphRequest(`${fbGraphBase()}/${encodeURIComponent(pageId)}/photos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString()
    });
    return {
      externalPostId: res.post_id || res.id,
      platform: 'facebook'
    };
  }

  const body = new URLSearchParams({
    message: message || '',
    access_token: pageAccessToken
  });
  if (link) body.set('link', link);

  const res = await graphRequest(`${fbGraphBase()}/${encodeURIComponent(pageId)}/feed`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString()
  });
  return {
    externalPostId: res.id,
    platform: 'facebook'
  };
}

// ==========================================
// INSTAGRAM PROFESSIONAL APIs
// ==========================================

/**
 * Fetches Instagram Business/Creator profile details
 */
async function fetchInstagramProfile(accessToken, apiMode = 'instagram_direct', igUserId = '') {
  if (apiMode === 'facebook_linked') {
    if (!igUserId) {
      const pages = await fetchFacebookPages(accessToken);
      const linked = pages.find(p => p.instagramBusinessAccount);
      if (!linked) {
        throw new Error('No Instagram Business/Creator account is linked to your Facebook Pages.');
      }
      return {
        ...linked.instagramBusinessAccount,
        linkedPageId: linked.id,
        linkedPageName: linked.name
      };
    }
    const fields = 'id,username,name,profile_picture_url,followers_count,media_count';
    const data = await graphRequest(
      `${fbGraphBase()}/${encodeURIComponent(igUserId)}?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(accessToken)}`
    );
    return {
      id: data.id,
      username: data.username,
      name: data.name || data.username,
      profilePictureUrl: data.profile_picture_url || '',
      followersCount: data.followers_count || 0,
      mediaCount: data.media_count || 0
    };
  }

  // Direct Instagram Login
  const fields = 'user_id,username,name,account_type,profile_picture_url,followers_count,media_count';
  const data = await graphRequest(
    `${igGraphBase('instagram_direct')}/me?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(accessToken)}`
  );
  return {
    id: String(data.user_id || data.id || igUserId),
    username: data.username || '',
    name: data.name || data.username || 'Instagram Business',
    accountType: data.account_type || 'BUSINESS',
    profilePictureUrl: data.profile_picture_url || '',
    followersCount: data.followers_count || 0,
    mediaCount: data.media_count || 0
  };
}

/**
 * Fetches Instagram Insights (reach, profile views, followers, engagement)
 */
async function fetchInstagramInsights(igUserId, accessToken, apiMode = 'instagram_direct', days = 30) {
  const base = igGraphBase(apiMode);
  const until = Math.floor(Date.now() / 1000);
  const since = until - Math.min(30, Math.max(1, days)) * 86400; // IG insights max window is 30 days per query

  let followersCount = 0;
  let mediaCount = 0;
  try {
    const prof = await fetchInstagramProfile(accessToken, apiMode, igUserId);
    followersCount = prof.followersCount || 0;
    mediaCount = prof.mediaCount || 0;
  } catch (e) {
    // Ignore profile fallback
  }

  let reach = 0;
  let profileViews = 0;
  let engagements = 0;

  try {
    const url = `${base}/${encodeURIComponent(igUserId)}/insights?metric=reach,profile_views,accounts_engaged&metric_type=total_value&period=day&since=${since}&until=${until}&access_token=${encodeURIComponent(accessToken)}`;
    const res = await graphRequest(url);
    for (const item of res.data || []) {
      const val = item.total_value?.value ?? (item.values || []).reduce((acc, v) => acc + (Number(v.value) || 0), 0);
      if (item.name === 'reach') reach = Number(val) || 0;
      if (item.name === 'profile_views') profileViews = Number(val) || 0;
      if (item.name === 'accounts_engaged') engagements = Number(val) || 0;
    }
  } catch (e) {
    // Fallback to reach only if profile_views/accounts_engaged not supported for this account size
    try {
      const url = `${base}/${encodeURIComponent(igUserId)}/insights?metric=reach&period=day&since=${since}&until=${until}&access_token=${encodeURIComponent(accessToken)}`;
      const res = await graphRequest(url);
      for (const item of res.data || []) {
        reach = (item.values || []).reduce((acc, v) => acc + (Number(v.value) || 0), 0);
      }
    } catch (e2) {
      // Ignore
    }
  }

  return {
    platform: 'instagram',
    followersCount,
    mediaCount,
    reach,
    engagements,
    profileViews,
    periodDays: days
  };
}

/**
 * Fetches recent Instagram media posts
 */
async function fetchInstagramMedia(igUserId, accessToken, apiMode = 'instagram_direct', limit = 10) {
  const base = igGraphBase(apiMode);
  const fields = 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count';
  const url = `${base}/${encodeURIComponent(igUserId)}/media?fields=${encodeURIComponent(fields)}&limit=${limit}&access_token=${encodeURIComponent(accessToken)}`;
  const data = await graphRequest(url);

  return (data.data || []).map(m => ({
    id: m.id,
    platform: 'instagram',
    summary: m.caption || 'Instagram Post',
    mediaUrl: m.media_url || m.thumbnail_url || '',
    url: m.permalink || '',
    createTime: m.timestamp || new Date().toISOString(),
    likesCount: m.like_count || 0,
    commentsCount: m.comments_count || 0,
    mediaType: m.media_type || 'IMAGE',
    state: 'LIVE'
  }));
}

/**
 * Publishes an image post to Instagram (2-step container + media_publish)
 * Note: Instagram Graph API requires a publicly reachable HTTPS imageUrl.
 */
async function publishInstagramPost(igUserId, accessToken, apiMode = 'instagram_direct', { caption, imageUrl }) {
  if (!igUserId || !accessToken) {
    throw new Error('Instagram User ID and Access Token are required');
  }
  if (!imageUrl) {
    throw new Error('Instagram publishing requires a public HTTPS image URL.');
  }

  const base = igGraphBase(apiMode);

  // Step 1: Create media container
  const createBody = new URLSearchParams({
    image_url: imageUrl,
    caption: caption || '',
    access_token: accessToken
  });
  const container = await graphRequest(`${base}/${encodeURIComponent(igUserId)}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: createBody.toString()
  });

  if (!container.id) {
    throw new Error('Failed to create Instagram media container');
  }

  // Step 2: Publish container
  const publishBody = new URLSearchParams({
    creation_id: container.id,
    access_token: accessToken
  });
  const published = await graphRequest(`${base}/${encodeURIComponent(igUserId)}/media_publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: publishBody.toString()
  });

  return {
    externalPostId: published.id || container.id,
    platform: 'instagram'
  };
}

module.exports = {
  fetchFacebookPages,
  fetchFacebookPageInsights,
  fetchFacebookPagePosts,
  publishFacebookPost,
  fetchInstagramProfile,
  fetchInstagramInsights,
  fetchInstagramMedia,
  publishInstagramPost
};
