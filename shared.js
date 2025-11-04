// shared.js
// Common utilities and helpers used across all modules

const admin = require("firebase-admin");
const cors = require("cors");
const { logError, logWarning, logInfo } = require('./errorTracking');

// Initialize Firebase Admin once
function ensureAdmin() {
  if (!admin.apps.length) {
    admin.initializeApp();
  }
}
ensureAdmin();

// CORS configuration - whitelist specific domains
const ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:5173',
  'https://journey-4070e.web.app',
  'https://journey-4070e.firebaseapp.com',
  // Add your production domains here
];

const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (mobile apps, Postman, etc)
    if (!origin) return callback(null, true);
    
    if (ALLOWED_ORIGINS.indexOf(origin) !== -1 || origin.endsWith('.journey.app')) {
      callback(null, true);
    } else {
      logWarning('CORS blocked request', { origin });
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
};

const corsHandler = cors(corsOptions);

// Global cache for colleges (persists for lifetime of function instance)
let collegesCache = {
  data: null,
  timestamp: null,
  CACHE_TTL: 60 * 60 * 1000 // 1 hour in milliseconds
};

/**
 * Get colleges with in-memory caching
 */
async function getColleges(query = {}) {
  // Check if cache is valid (exists and not expired)
  const now = Date.now();
  const cacheValid = collegesCache.data && 
                     collegesCache.timestamp && 
                     (now - collegesCache.timestamp) < collegesCache.CACHE_TTL;
  
  // If cache is valid and query is for all colleges, return cached data
  if (cacheValid && !query.limit && !query.ownership && !query.state && !query.minAdmissionRate) {
    console.log(`[Cache] Returning ${collegesCache.data.length} colleges from cache`);
    return collegesCache.data;
  }
  
  console.log('[Cache] Fetching colleges from Firestore (cache miss or specific query)');
  
  let firestoreQuery = admin.firestore().collection("colleges");
  
  // Get more colleges and filter in memory to avoid complex index requirements
  // If limit is explicitly set to a number, use it; otherwise default to 10000 (all colleges)
  const limit = query.limit !== undefined ? query.limit : 10000;
  
  // Only use simple filters that don't require composite indexes
  if (query.ownership) {
    firestoreQuery = firestoreQuery.where("ownership", "==", query.ownership);
  }
  
  // Always order by name for consistency
  firestoreQuery = firestoreQuery.orderBy("name", "asc");
  firestoreQuery = firestoreQuery.limit(limit);
  
  const snap = await firestoreQuery.get();
  let colleges = snap.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  }));
  
  // Apply remaining filters in memory
  if (query.minAdmissionRate) {
    colleges = colleges.filter(college => 
      (college.admissionRate || 0) >= query.minAdmissionRate
    );
  }
  if (query.state) {
    colleges = colleges.filter(college => 
      college.state === query.state
    );
  }
  
  // Cache the full result if this was a query for all colleges
  if (!query.limit && !query.ownership && !query.state && !query.minAdmissionRate) {
    collegesCache.data = colleges;
    collegesCache.timestamp = now;
    console.log(`[Cache] Cached ${colleges.length} colleges (TTL: 1 hour)`);
  }
  
  // Apply final limit
  return colleges.slice(0, limit);
}

/**
 * Rate limiting helper
 */
async function checkRateLimit(uid, districtId, limits = { user: 10, district: 500 }) {
  const now = new Date();
  const windowKey = `${now.getUTCFullYear()}${now.getUTCMonth() + 1}${now.getUTCDate()}${now.getUTCHours()}${now.getUTCMinutes()}`;
  const rateLimits = admin.firestore().collection("rate_limits");
  const userKey = rateLimits.doc(`u_${uid}_${windowKey}`);
  const distKey = rateLimits.doc(`d_${districtId}_${windowKey}`);

  return admin.firestore().runTransaction(async (tx) => {
    const [uSnap, dSnap] = await Promise.all([tx.get(userKey), tx.get(distKey)]);
    const uCount = (uSnap.exists ? (uSnap.data().count || 0) : 0) + 1;
    const dCount = (dSnap.exists ? (dSnap.data().count || 0) : 0) + 1;

    if (uCount > limits.user) {
      throw new Error("RATE_LIMIT_USER");
    }
    if (dCount > limits.district) {
      throw new Error("RATE_LIMIT_DISTRICT");
    }

    const expiry = admin.firestore.Timestamp.fromDate(new Date(now.getTime() + 70_000));

    tx.set(userKey, { type: "user", count: uCount, expiresAt: expiry }, { merge: true });
    tx.set(distKey, { type: "district", districtId, count: dCount, expiresAt: expiry }, { merge: true });
    
    return { userCount: uCount, districtCount: dCount };
  });
}

/**
 * Verify Firebase ID token and return user
 */
async function verifyAuth(req) {
  const authHeader = req.headers.authorization || "";
  const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  
  if (!idToken) {
    throw new Error("Missing authentication token");
  }

  const decoded = await admin.auth().verifyIdToken(idToken);
  const uid = decoded.uid;
  
  // Get user doc for additional info
  const userDoc = await admin.firestore().collection("users").doc(uid).get();
  const userData = userDoc.exists ? (userDoc.data() || {}) : {};
  
  return {
    uid,
    decoded,
    userData,
    districtId: userData.district_id || "unknown",
    role: decoded.role || userData.role,
    collegeId: decoded.collegeId || userData.collegeId
  };
}

/**
 * Check if user is admin
 */
async function isAdmin(uid) {
  const adminDoc = await admin.firestore().collection("admins").doc(uid).get();
  return adminDoc.exists;
}

/**
 * Extract domain from email
 */
function extractDomain(email) {
  const match = email.match(/@([^@]+)$/);
  return match ? match[1].toLowerCase() : null;
}

/**
 * Extract hostname from URL
 */
function extractHostname(url) {
  try {
    const u = new URL(url);
    return u.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
}

/**
 * Build candidate domains for college matching
 */
function buildCandidateDomains(url) {
  const host = extractHostname(url);
  if (!host) return [];
  const parts = host.split('.');
  const candidates = [];
  for (let i = 0; i < parts.length - 1; i++) {
    candidates.push(parts.slice(i).join('.'));
  }
  return candidates;
}

/**
 * Find college by domain
 */
async function findCollegeByDomain(domain) {
  const colleges = await getColleges({});
  
  for (const college of colleges) {
    if (!college.website) continue;
    const candidates = buildCandidateDomains(college.website);
    if (candidates.includes(domain)) {
      return { id: college.id, name: college.name };
    }
  }
  
  return null;
}

/**
 * Sleep helper
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = {
  admin,
  ensureAdmin,
  corsHandler,
  corsOptions,
  ALLOWED_ORIGINS,
  getColleges,
  checkRateLimit,
  verifyAuth,
  isAdmin,
  extractDomain,
  extractHostname,
  buildCandidateDomains,
  findCollegeByDomain,
  sleep
};

