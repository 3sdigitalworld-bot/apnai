const fs = require('fs');
const path = require('path');

const DB_PATH = process.env.VERCEL
  ? path.resolve('/tmp', 'db.json')
  : path.resolve(__dirname, '..', 'data', 'db.json');

// In-memory fallback for serverless or read-only environments
let memoryDb = {
  users: {},
  sessions: {},
  delegations: {},
  locationPosts: {}
};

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
  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      memoryDb = { ...memoryDb, ...parsed };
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
  } catch (err) {
    // Write failed, memoryDb still has latest state
  }
}

module.exports = {
  getUser(userId) {
    const db = readDb();
    return db.users[userId] || null;
  },

  saveUser(userId, userData) {
    const db = readDb();
    db.users[userId] = {
      ...db.users[userId],
      ...userData,
      updatedAt: new Date().toISOString()
    };
    writeDb(db);
    return db.users[userId];
  },

  createSession(sessionId, userId) {
    const db = readDb();
    db.sessions[sessionId] = {
      userId,
      createdAt: new Date().toISOString()
    };
    writeDb(db);
    return db.sessions[sessionId];
  },

  getSession(sessionId) {
    const db = readDb();
    return db.sessions[sessionId] || null;
  },

  deleteSession(sessionId) {
    const db = readDb();
    if (db.sessions[sessionId]) {
      delete db.sessions[sessionId];
      writeDb(db);
    }
  },

  saveDelegation(locationId, delegationData) {
    const db = readDb();
    db.delegations[locationId] = {
      ...db.delegations[locationId],
      ...delegationData,
      updatedAt: new Date().toISOString()
    };
    writeDb(db);
    return db.delegations[locationId];
  },

  getDelegation(locationId) {
    const db = readDb();
    return db.delegations[locationId] || null;
  },

  getLocationPosts(locationId) {
    const db = readDb();
    return (db.locationPosts && db.locationPosts[locationId]) || [];
  },

  saveLocationPosts(locationId, posts) {
    const db = readDb();
    if (!db.locationPosts) db.locationPosts = {};
    db.locationPosts[locationId] = Array.isArray(posts) ? posts : [];
    writeDb(db);
    return db.locationPosts[locationId];
  },

  addLocationPost(locationId, post) {
    const db = readDb();
    if (!db.locationPosts) db.locationPosts = {};
    if (!Array.isArray(db.locationPosts[locationId])) {
      db.locationPosts[locationId] = [];
    }
    // Prepend so latest post appears first
    db.locationPosts[locationId].unshift({
      ...post,
      id: post.id || `post_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      createTime: post.createTime || new Date().toISOString()
    });
    writeDb(db);
    return db.locationPosts[locationId];
  }
};
