const fs = require('fs');
const path = require('path');
const sheetsDb = require('./googleSheetsDb');

const DB_PATH = process.env.VERCEL
  ? path.resolve('/tmp', 'db.json')
  : path.resolve(__dirname, '..', 'data', 'db.json');

// In-memory store / cache
let memoryDb = {
  users: {},
  sessions: {},
  delegations: {},
  subscriptions: {},
  locationPosts: {}
};

let lastSheetsSyncAt = 0;
let pendingSyncPromise = null;
let diskWriteFailed = false;

// Ensure database file exists
function initDb() {
  try {
    const dir = path.dirname(DB_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(DB_PATH)) {
      fs.writeFileSync(DB_PATH, JSON.stringify(memoryDb, null, 2), 'utf8');
    }
  } catch (err) {
    // If filesystem is read-only, use in-memory store
  }
}

function readDb() {
  initDb();
  if (diskWriteFailed) {
    return memoryDb;
  }
  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      memoryDb = {
        users: {},
        sessions: {},
        delegations: {},
        subscriptions: {},
        locationPosts: {},
        ...parsed
      };
      return memoryDb;
    }
  } catch (err) {
    // Return memory store on read error
  }
  return memoryDb;
}

function writeDb(data) {
  memoryDb = data;
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf8');
    diskWriteFailed = false;
  } catch (err) {
    // Write failed, memoryDb still has latest state
    diskWriteFailed = true;
  }
}

function isSheetsEnabled() {
  return sheetsDb.isConfigured();
}

function getSheetsMode() {
  return sheetsDb.getMode();
}

/**
 * Hydrates in-memory DB from Google Sheets (authoritative source of truth when configured)
 */
async function ensureSynced(force = false) {
  if (!isSheetsEnabled()) return readDb();
  const now = Date.now();
  if (!force && lastSheetsSyncAt > 0 && now - lastSheetsSyncAt < 2000) {
    return memoryDb;
  }
  if (pendingSyncPromise) {
    return pendingSyncPromise;
  }

  pendingSyncPromise = (async () => {
    try {
      const remote = await sheetsDb.loadAllData();
      if (remote) {
        const local = readDb();
        // Google Sheets is the source of truth: replace cached collections so row deletions in Sheets take effect immediately
        memoryDb = {
          sessions: local.sessions || {},
          users: remote.users || {},
          delegations: remote.delegations || {},
          subscriptions: remote.subscriptions || {},
          locationPosts: remote.locationPosts || {}
        };
        writeDb(memoryDb);
        lastSheetsSyncAt = Date.now();
      }
    } catch (err) {
      console.error('Google Sheets sync warning:', err.message);
    } finally {
      pendingSyncPromise = null;
    }
    return memoryDb;
  })();

  return pendingSyncPromise;
}

function getUser(userId) {
  const db = readDb();
  return db.users[userId] || null;
}

function getAllUsers() {
  const db = readDb();
  return Object.values(db.users || {});
}

function saveUser(userId, userData) {
  const db = readDb();
  db.users[userId] = {
    ...db.users[userId],
    ...userData,
    updatedAt: new Date().toISOString()
  };
  writeDb(db);
  return db.users[userId];
}

async function persistUser(userId, userData) {
  const saved = saveUser(userId, userData);
  if (isSheetsEnabled()) {
    await sheetsDb.saveUserRow(saved);
    lastSheetsSyncAt = Date.now();
  }
  return saved;
}

function createSession(sessionId, userId) {
  const db = readDb();
  db.sessions[sessionId] = {
    userId,
    createdAt: new Date().toISOString()
  };
  writeDb(db);
  return db.sessions[sessionId];
}

function getSession(sessionId) {
  const db = readDb();
  return db.sessions[sessionId] || null;
}

function deleteSession(sessionId) {
  const db = readDb();
  if (db.sessions[sessionId]) {
    delete db.sessions[sessionId];
    writeDb(db);
  }
}

function saveDelegation(locationId, delegationData) {
  const db = readDb();
  db.delegations[locationId] = {
    ...db.delegations[locationId],
    ...delegationData,
    updatedAt: new Date().toISOString()
  };
  writeDb(db);
  return db.delegations[locationId];
}

async function persistDelegation(locationId, delegationData) {
  const saved = saveDelegation(locationId, delegationData);
  if (isSheetsEnabled()) {
    await sheetsDb.saveDelegationRow(locationId, saved);
    lastSheetsSyncAt = Date.now();
  }
  return saved;
}

function getDelegation(locationId) {
  const db = readDb();
  return db.delegations[locationId] || null;
}

function getLocationPosts(locationId) {
  const db = readDb();
  return (db.locationPosts && db.locationPosts[locationId]) || [];
}

function saveLocationPosts(locationId, posts) {
  const db = readDb();
  if (!db.locationPosts) db.locationPosts = {};
  db.locationPosts[locationId] = Array.isArray(posts) ? posts : [];
  writeDb(db);
  return db.locationPosts[locationId];
}

function addLocationPost(locationId, post) {
  const db = readDb();
  if (!db.locationPosts) db.locationPosts = {};
  if (!Array.isArray(db.locationPosts[locationId])) {
    db.locationPosts[locationId] = [];
  }
  const entry = {
    ...post,
    id: post.id || `post_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
    createTime: post.createTime || new Date().toISOString()
  };
  // Prepend so latest post appears first
  db.locationPosts[locationId].unshift(entry);
  writeDb(db);
  return db.locationPosts[locationId];
}

async function persistLocationPost(locationId, post) {
  const posts = addLocationPost(locationId, post);
  const savedPost = posts[0];
  if (isSheetsEnabled()) {
    await sheetsDb.savePostRow(locationId, savedPost);
    lastSheetsSyncAt = Date.now();
  }
  return posts;
}

// ==========================================
// Client Subscriptions (Per User + GMB Location)
// ==========================================
function getSubscription(userId, locationId) {
  const db = readDb();
  const key = `${userId}::${locationId}`;
  return (db.subscriptions && db.subscriptions[key]) || null;
}

function saveSubscription(userId, locationId, subData) {
  const db = readDb();
  if (!db.subscriptions) db.subscriptions = {};
  const key = `${userId}::${locationId}`;
  const record = {
    ...(db.subscriptions[key] || {}),
    ...subData,
    subscriptionKey: key,
    userId,
    locationId,
    updatedAt: new Date().toISOString()
  };
  db.subscriptions[key] = record;
  writeDb(db);
  return record;
}

async function persistSubscription(userId, locationId, subData) {
  const saved = saveSubscription(userId, locationId, subData);
  if (isSheetsEnabled()) {
    await sheetsDb.saveSubscriptionRow(saved);
    lastSheetsSyncAt = Date.now();
  }
  return saved;
}

module.exports = {
  isSheetsEnabled,
  getSheetsMode,
  ensureSynced,
  getUser,
  getAllUsers,
  saveUser,
  persistUser,
  createSession,
  getSession,
  deleteSession,
  saveDelegation,
  persistDelegation,
  getDelegation,
  getLocationPosts,
  saveLocationPosts,
  addLocationPost,
  persistLocationPost,
  getSubscription,
  saveSubscription,
  persistSubscription
};
