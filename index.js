// index.js (Cloud Functions Gen2 - CommonJS)
// Main entry point - imports and exports all Cloud Functions

const functions = require("firebase-functions/v2/https");
const firestoreFunctions = require("firebase-functions/v2/firestore");
const { randomUUID } = require("crypto");

// Import shared utilities
const { 
  admin, 
  corsHandler, 
  getColleges, 
  verifyAuth, 
  isAdmin,
  extractDomain,
  findCollegeByDomain 
} = require('./shared');

// Import modules
const { logError, logInfo, PerformanceTracker } = require('./errorTracking');
const { applyRateLimit } = require('./rateLimiting');
const { getAlgoliaClient } = require('./algoliaConfig');
const schoolAPI = require('./schoolAPI');
const { searchSingleProgram } = require('./programsService');

// Re-export health check endpoints
const { health, systemStats } = require('./healthCheck');
exports.health = health;
exports.systemStats = systemStats;

// Constants
const OPENAI_API_URL = "https://api.openai.com/v1/chat/completions";
const MODEL = "gpt-4o-mini";

const ALLOWED_CATEGORIES = new Set(["academic", "extracurricular", "skill", "test", "application"]);
const ALLOWED_RES_TYPES = new Set(["online", "book", "video", "course", "tool"]);

// ==================== AI GUIDANCE ====================

exports.guidance = functions.onRequest(
  {
    cors: true,
    secrets: ["OPENAI_API_KEY"],
    region: "us-central1",
    maxInstances: 5
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

        // Auth and rate limiting
        const user = await verifyAuth(req);
        await applyRateLimit(user.uid, user.districtId, 'ai');

        // Input validation
        const body = req.body || {};
        if (!body.prompt || typeof body.prompt !== 'string') {
          return res.status(400).json({ error: "prompt (string) is required" });
        }
        if (body.prompt.length < 3 || body.prompt.length > 5000) {
          return res.status(400).json({ error: "prompt must be 3-5000 characters" });
        }
        const { prompt } = body;

        // Call OpenAI
        const apiKey = process.env.OPENAI_API_KEY;
        const resp = await fetch(OPENAI_API_URL, {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: MODEL,
            response_format: { type: "json_object" },
            messages: [
              {
                role: "system",
                content:
                  "You are an expert college guidance counselor AI assistant. Reply with a strict JSON object only, no prose, using schema: {\"recommendations\":[{\"title\":\"string\",\"description\":\"string\",\"gradeLevel\":number,\"category\":\"academic|extracurricular|skill|test|application\",\"dueDate\":\"YYYY-MM-DD?\",\"resources\":[{\"title\":\"string\",\"description\":\"string\",\"url\":\"string\",\"type\":\"online|book|video|course|tool\"}]}]}"
              },
              { role: "user", content: prompt }
            ]
          })
        });

        if (!resp.ok) {
          const txt = await resp.text();
          console.error("OpenAI error:", txt);
          return res.status(502).json({ error: "ai_error" });
        }

        const data = await resp.json();
        let obj;
        try {
          obj = JSON.parse(data.choices[0].message.content);
        } catch {
          return res.status(502).json({ error: "ai_parse_error" });
        }

        // Validate and clean
        const recommendations = (obj.recommendations || [])
          .filter(r => r.title && r.description && r.category)
          .filter(r => ALLOWED_CATEGORIES.has(r.category))
          .map(r => ({
            title: r.title,
            description: r.description,
            gradeLevel: r.gradeLevel || 11,
            category: r.category,
            dueDate: r.dueDate || null,
            resources: (r.resources || [])
              .filter(res => res.title && res.url && ALLOWED_RES_TYPES.has(res.type))
              .map(res => ({
                title: res.title,
                description: res.description || "",
                url: res.url,
                type: res.type
              }))
          }));

        return res.status(200).json({ recommendations });

      } catch (e) {
        if (e.statusCode === 429) {
          return res.status(429).json(e);
        }
        logError(e, { endpoint: 'guidance' });
        return res.status(500).json({ error: "internal_error", detail: e?.message || String(e) });
      }
    });
  }
);

// ==================== COLLEGES ====================

exports.colleges = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 10
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        if (req.method !== "GET") {
          return res.status(405).json({ error: "Method not allowed" });
        }

        // Rate limiting (public endpoint, lower limits)
        const user = await verifyAuth(req).catch(() => ({ uid: 'anonymous', districtId: 'public' }));
        await applyRateLimit(user.uid, user.districtId, 'read');

        const limit = parseInt(req.query.limit) || 100;
        const ownership = req.query.ownership;
        const state = req.query.state;
        const minAdmissionRate = parseFloat(req.query.minAdmissionRate);

        const query = {};
        if (limit) query.limit = Math.min(limit, 1000);
        if (ownership) query.ownership = ownership;
        if (state) query.state = state;
        if (minAdmissionRate) query.minAdmissionRate = minAdmissionRate;

        const colleges = await getColleges(query);

        return res.status(200).json({
          colleges: colleges.slice(0, limit),
          total: colleges.length,
          filters: { ownership, state, minAdmissionRate, limit }
        });

      } catch (error) {
        if (error.statusCode === 429) return res.status(429).json(error);
        logError(error, { endpoint: 'colleges' });
        return res.status(500).json({ error: "internal_error", detail: error?.message || String(error) });
      }
    });
  }
);

exports.recommendedColleges = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 5,
    timeoutSeconds: 30
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      const perf = new PerformanceTracker('recommendedColleges');
      
      try {
        if (req.method !== "GET") {
          return res.status(405).json({ error: "Method not allowed" });
        }

        // Auth and rate limiting
        const user = await verifyAuth(req);
        await applyRateLimit(user.uid, user.districtId, 'ai');
        perf.checkpoint('auth');

        // Get user profile
        const careerGoal = (
          user.userData?.careerGoal ||
          user.userData?.career?.goal ||
          "General Education"
        ).trim();
        
        logInfo(`Rule-based recommendations request`, { uid: user.uid, careerGoal });

        // Get ALL colleges from Firestore (no limit)
        const colleges = await getColleges({});
        perf.checkpoint('load_colleges');

        const userProfile = {
          careerGoal,
          gradeLevel: user.userData?.gradeLevel || "12th",
          location: user.userData?.location || "Any",
          gpa: user.userData?.gpa,
          preferences: user.userData?.preferences || {}
        };

        // Use rule-based recommendations
        const { getRecommendedColleges } = require('./collegeRecommendations');
        const result = await getRecommendedColleges(userProfile, colleges);
        perf.checkpoint('generate_recommendations');

        const totalTime = perf.end();
        logInfo(`Recommendations generated successfully`, {
          uid: user.uid,
          careerGoal,
          totalResults: result.total,
          totalTime: `${totalTime}ms`
        });

        return res.status(200).json(result);

      } catch (error) {
        perf.end();
        if (error.statusCode === 429) return res.status(429).json(error);
        logError(error, { endpoint: 'recommendedColleges', uid: req.body?.uid });
        
        return res.status(500).json({ 
          error: "internal_error", 
          detail: error?.message || String(error) 
        });
      }
    });
  }
);

exports.getCollegeCount = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 1
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
        
        const colleges = await getColleges({});
        return res.status(200).json({ count: colleges.length });
      } catch (e) {
        return res.status(500).json({ error: "internal_error", detail: e?.message || String(e) });
      }
    });
  }
);

exports.searchColleges = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 10,
    secrets: ["ALGOLIA_APP_ID", "ALGOLIA_WRITE_API_KEY"]
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        if (req.method !== "GET") {
          return res.status(405).json({ error: "Method not allowed" });
        }

        // Rate limiting
        const user = await verifyAuth(req).catch(() => ({ uid: 'anonymous', districtId: 'public' }));
        await applyRateLimit(user.uid, user.districtId, 'search');

        const q = (req.query.q || "").toString().trim();
        if (!q) {
          return res.status(400).json({ error: "q parameter required" });
        }

        const limit = Math.min(parseInt(req.query.limit) || 20, 100);

        const algoliaClient = getAlgoliaClient();
        if (!algoliaClient) {
          return res.status(500).json({ error: "Algolia not configured" });
        }

        const { results } = await algoliaClient.search([
          {
            indexName: 'colleges',
            query: q,
            params: {
              hitsPerPage: limit,
              attributesToRetrieve: ['*']
            }
          }
        ]);

        const colleges = results[0].hits;

        return res.status(200).json({
          colleges,
          total: colleges.length,
          query: q
        });

      } catch (error) {
        if (error.statusCode === 429) return res.status(429).json(error);
        logError(error, { endpoint: 'searchColleges' });
        return res.status(500).json({ error: "internal_error", detail: error?.message || String(error) });
      }
    });
  }
);

exports.syncCollegesToAlgolia = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 1,
    timeoutSeconds: 540,
    secrets: ["ALGOLIA_APP_ID", "ALGOLIA_WRITE_API_KEY"]
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        // Admin only
        const user = await verifyAuth(req);
        if (!(await isAdmin(user.uid))) {
          return res.status(403).json({ error: "Admin access required" });
        }

        const algoliaClient = getAlgoliaClient();
        if (!algoliaClient) {
          return res.status(500).json({ error: "Algolia not configured" });
        }

        const colleges = await getColleges({});
        const records = colleges.map(college => ({
          objectID: college.id,
          ...college
        }));

        await algoliaClient.saveObjects({
          indexName: 'colleges',
          objects: records
        });

        return res.status(200).json({
          message: "Sync complete",
          count: records.length
        });

      } catch (error) {
        logError(error, { endpoint: 'syncCollegesToAlgolia' });
        return res.status(500).json({ error: "internal_error", detail: error?.message || String(error) });
      }
    });
  }
);

exports.syncCollegeToAlgolia = firestoreFunctions.onDocumentWritten(
  {
    document: "colleges/{collegeId}",
    region: "us-central1",
    secrets: ["ALGOLIA_APP_ID", "ALGOLIA_WRITE_API_KEY"]
  },
  async (event) => {
    try {
      const algoliaClient = getAlgoliaClient();
      if (!algoliaClient) return;

      const collegeId = event.params.collegeId;
      const afterData = event.data?.after?.data();

      if (afterData) {
        await algoliaClient.saveObjects({
          indexName: 'colleges',
          objects: [{
            objectID: collegeId,
            ...afterData
          }]
        });
      } else {
        await algoliaClient.deleteObjects({
          indexName: 'colleges',
          objectIDs: [collegeId]
        });
      }
    } catch (error) {
      console.error("Algolia sync error:", error);
    }
  }
);

exports.onCollegeFollowerWrite = firestoreFunctions.onDocumentWritten(
  {
    document: "collegeFollowers/{followId}",
    region: "us-central1",
    maxInstances: 10
  },
  async (event) => {
    try {
      const beforeData = event.data?.before?.data();
      const afterData = event.data?.after?.data();

      const collegeId = afterData?.collegeId || beforeData?.collegeId;
      if (!collegeId) return;

      const collegeRef = admin.firestore().collection("colleges").doc(collegeId);
      
      if (!beforeData && afterData) {
        await collegeRef.update({
          followersCount: admin.firestore.FieldValue.increment(1)
        });
      } else if (beforeData && !afterData) {
        await collegeRef.update({
          followersCount: admin.firestore.FieldValue.increment(-1)
        });
      }
    } catch (error) {
      console.error("Follow count update error:", error);
    }
  }
);

exports.backfillCollegeLogos = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 1,
    timeoutSeconds: 540
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        // Admin only
        const user = await verifyAuth(req);
        if (!(await isAdmin(user.uid))) {
          return res.status(403).json({ error: "Admin access required" });
        }

        const colleges = await getColleges({});
        let updated = 0;

        for (const college of colleges) {
          if (!college.logo_url && college.website) {
            const logoUrl = `https://logo.clearbit.com/${new URL(college.website).hostname}`;
            await admin.firestore().collection("colleges").doc(college.id).update({
              logo_url: logoUrl
            });
            updated++;
          }
        }

        return res.status(200).json({
          message: "Backfill complete",
          updated
        });

      } catch (error) {
        logError(error, { endpoint: 'backfillCollegeLogos' });
        return res.status(500).json({ error: "internal_error", detail: error?.message || String(error) });
      }
    });
  }
);

// ==================== SCHOOLS & DISTRICTS ====================

exports.getStates = schoolAPI.getStates;
exports.getDistricts = schoolAPI.getDistricts;
exports.searchDistricts = schoolAPI.searchDistricts;
exports.getSchools = schoolAPI.getSchools;
exports.searchSchools = schoolAPI.searchSchools;
exports.getSchool = schoolAPI.getSchool;
exports.getDistrict = schoolAPI.getDistrict;

// ==================== PROGRAMS ====================

exports.getPrograms = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 10
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        if (req.method !== "GET") {
          return res.status(405).json({ error: "Method not allowed" });
        }

        // Rate limiting
        const user = await verifyAuth(req).catch(() => ({ uid: 'anonymous', districtId: 'public' }));
        await applyRateLimit(user.uid, user.districtId, 'read');

        const limit = Math.min(parseInt(req.query.limit) || 50, 100);
        const programType = req.query.programType;
        const cost = req.query.cost;

        let query = admin.firestore().collection("programs");

        if (programType) {
          query = query.where("program_type", "==", programType);
        }
        if (cost) {
          query = query.where("cost", "==", cost);
        }

        query = query.limit(limit);
        const snapshot = await query.get();

        const programs = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));

        return res.status(200).json({
          programs,
          total: programs.length,
          filters: { programType, cost }
        });

      } catch (error) {
        if (error.statusCode === 429) return res.status(429).json(error);
        logError(error, { endpoint: 'getPrograms' });
        return res.status(500).json({ error: "internal_error", detail: error?.message || String(error) });
      }
    });
  }
);

exports.searchPrograms = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 3,
    timeoutSeconds: 540,
    secrets: ["EXA_API_KEY", "ANTHROPIC_API_KEY"]
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        if (req.method !== "POST") {
          return res.status(405).json({ error: "Method not allowed" });
        }

        // Auth and rate limiting
        const user = await verifyAuth(req);
        await applyRateLimit(user.uid, user.districtId, 'ai');

        const { query } = req.body || {};
        
        if (!query || typeof query !== 'string' || query.trim().length === 0) {
          return res.status(400).json({ 
            error: "query parameter required",
            example: { query: "summer STEM programs for high school" }
          });
        }
        
        if (query.length < 3 || query.length > 500) {
          return res.status(400).json({ error: "query must be 3-500 characters" });
        }

        const exaApiKey = process.env.EXA_API_KEY;
        const anthropicApiKey = process.env.ANTHROPIC_API_KEY;

        if (!exaApiKey || !anthropicApiKey) {
          return res.status(500).json({ error: "API keys not configured" });
        }

        const result = await searchSingleProgram(query, exaApiKey, anthropicApiKey);
        return res.status(200).json(result);

      } catch (error) {
        if (error.statusCode === 429) return res.status(429).json(error);
        logError(error, { endpoint: 'searchPrograms' });
        return res.status(500).json({ error: "internal_error", detail: error?.message || String(error) });
      }
    });
  }
);

// ==================== FOLLOW SYSTEM ====================

exports.findCollegeByName = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 10
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

        const name = (req.query.name || "").toString().trim().toLowerCase();
        if (!name || name.length < 2) {
          return res.status(400).json({ error: "name query parameter required (min 2 chars)" });
        }

        const colleges = await getColleges({});
        const matches = colleges
          .filter(c => c.name.toLowerCase().includes(name))
          .slice(0, 20);

        return res.status(200).json({ colleges: matches, total: matches.length });
      } catch (e) {
        return res.status(500).json({ error: "internal_error", detail: e?.message || String(e) });
      }
    });
  }
);

exports.followCollege = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 10,
    minInstances: 1
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

        const user = await verifyAuth(req);
        await applyRateLimit(user.uid, user.districtId, 'write');

        const body = req.body || {};
        const collegeId = (body.collegeId || '').toString().trim();
        if (!collegeId) return res.status(400).json({ error: 'collegeId required' });

        const collegeDoc = await admin.firestore().collection("colleges").doc(collegeId).get();
        if (!collegeDoc.exists) return res.status(404).json({ error: 'college_not_found' });

        const followDoc = {
          uid: user.uid,
          collegeId,
          createdAt: admin.firestore.FieldValue.serverTimestamp()
        };

        await admin.firestore().collection("collegeFollowers").doc(`${collegeId}_${user.uid}`).set(followDoc);

        return res.status(200).json({ success: true, collegeId });
      } catch (e) {
        if (e.statusCode === 429) return res.status(429).json(e);
        return res.status(500).json({ error: 'internal_error', detail: e?.message || String(e) });
      }
    });
  }
);

exports.unfollowCollege = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 10,
    minInstances: 1
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

        const user = await verifyAuth(req);
        await applyRateLimit(user.uid, user.districtId, 'write');

        const body = req.body || {};
        const collegeId = (body.collegeId || '').toString().trim();
        if (!collegeId) return res.status(400).json({ error: 'collegeId required' });

        await admin.firestore().collection("collegeFollowers").doc(`${collegeId}_${user.uid}`).delete();

        return res.status(200).json({ success: true, collegeId });
      } catch (e) {
        if (e.statusCode === 429) return res.status(429).json(e);
        return res.status(500).json({ error: 'internal_error', detail: e?.message || String(e) });
      }
    });
  }
);

exports.getFollowedColleges = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 10
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

        const user = await verifyAuth(req);
        await applyRateLimit(user.uid, user.districtId, 'read');

        const limit = Math.min(parseInt(req.query.limit) || 50, 100);

        const snapshot = await admin.firestore().collection("collegeFollowers")
          .where("uid", "==", user.uid)
          .orderBy("createdAt", "desc")
          .limit(limit)
          .get();

        const collegeIds = snapshot.docs.map(doc => doc.data().collegeId);
        const colleges = [];

        for (const collegeId of collegeIds) {
          const collegeDoc = await admin.firestore().collection("colleges").doc(collegeId).get();
          if (collegeDoc.exists) {
            colleges.push({
              id: collegeDoc.id,
              ...collegeDoc.data()
            });
          }
        }

        return res.status(200).json({ colleges, total: colleges.length });
      } catch (e) {
        if (e.statusCode === 429) return res.status(429).json(e);
        return res.status(500).json({ error: 'internal_error', detail: e?.message || String(e) });
      }
    });
  }
);

exports.getCollegeOverview = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 10
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

        const collegeId = req.query.collegeId;
        if (!collegeId) return res.status(400).json({ error: 'collegeId required' });

        const collegeDoc = await admin.firestore().collection("colleges").doc(collegeId).get();
        if (!collegeDoc.exists) return res.status(404).json({ error: 'college_not_found' });

        return res.status(200).json({
          college: {
            id: collegeDoc.id,
            ...collegeDoc.data()
          }
        });
      } catch (e) {
        return res.status(500).json({ error: 'internal_error', detail: e?.message || String(e) });
      }
    });
  }
);

exports.getCollegePrograms = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 10
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

        const collegeId = req.query.collegeId;
        const sourceType = req.query.sourceType;
        const limit = Math.min(parseInt(req.query.limit) || 50, 100);

        if (!collegeId) return res.status(400).json({ error: 'collegeId required' });

        let query = admin.firestore().collection("programs")
          .where("collegeId", "==", collegeId);

        if (sourceType) {
          query = query.where("sourceType", "==", sourceType);
        }

        query = query.orderBy("postedAt", "desc").limit(limit);

        const snapshot = await query.get();
        const programs = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));

        return res.status(200).json({ programs, total: programs.length });
      } catch (e) {
        return res.status(500).json({ error: 'internal_error', detail: e?.message || String(e) });
      }
    });
  }
);

exports.getFeed = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 10
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

        const user = await verifyAuth(req);
        await applyRateLimit(user.uid, user.districtId, 'read');

        const limit = Math.min(parseInt(req.query.limit) || 50, 100);

        const followSnapshot = await admin.firestore().collection("collegeFollowers")
          .where("uid", "==", user.uid)
          .limit(50)
          .get();

        const followedCollegeIds = followSnapshot.docs.map(doc => doc.data().collegeId);

        if (followedCollegeIds.length === 0) {
          return res.status(200).json({ feed: [], total: 0 });
        }

        const programsSnapshot = await admin.firestore().collection("programs")
          .where("collegeId", "in", followedCollegeIds.slice(0, 10))
          .where("sourceType", "==", "college")
          .orderBy("postedAt", "desc")
          .limit(limit)
          .get();

        const feed = await Promise.all(programsSnapshot.docs.map(async (doc) => {
          const program = doc.data();
          const collegeDoc = await admin.firestore().collection("colleges").doc(program.collegeId).get();
          
          return {
            id: doc.id,
            ...program,
            college: collegeDoc.exists ? {
              id: collegeDoc.id,
              name: collegeDoc.data().name,
              logo_url: collegeDoc.data().logo_url
            } : null
          };
        }));

        return res.status(200).json({ feed, total: feed.length });
      } catch (e) {
        if (e.statusCode === 429) return res.status(429).json(e);
        return res.status(500).json({ error: 'internal_error', detail: e?.message || String(e) });
      }
    });
  }
);

exports.postCollegeProgram = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 5
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

        const user = await verifyAuth(req);
        await applyRateLimit(user.uid, user.districtId, 'write');

        if (user.role !== 'college' || !user.collegeId) {
          return res.status(403).json({ error: 'forbidden' });
        }

        const body = req.body || {};
        
        // Validate input
        const collegeId = (body.collegeId || '').toString().trim();
        if (!collegeId) return res.status(400).json({ error: 'collegeId required' });
        if (collegeId !== user.collegeId) return res.status(403).json({ error: 'college_mismatch' });
        
        const programName = (body.program_name || '').toString().trim();
        if (!programName) return res.status(400).json({ error: 'program_name required' });
        if (programName.length < 3 || programName.length > 200) {
          return res.status(400).json({ error: 'program_name must be 3-200 characters' });
        }
        
        const programType = (body.program_type || '').toString().trim();
        if (!programType) return res.status(400).json({ error: 'program_type required' });
        if (programType.length > 100) {
          return res.status(400).json({ error: 'program_type must be max 100 characters' });
        }
        
        const description = (body.description || '').toString().trim();
        if (description.length > 5000) {
          return res.status(400).json({ error: 'description must be max 5000 characters' });
        }

        const program = {
          program_name: programName,
          program_type: programType,
          description,
          grade_eligibility: (body.grade_eligibility || '').toString().trim().substring(0, 100),
          location: (body.location || '').toString().trim().substring(0, 200),
          cost: (body.cost || '').toString().trim().substring(0, 100),
          deadline: (body.deadline || '').toString().trim().substring(0, 100),
          application_requirements: (body.application_requirements || '').toString().trim().substring(0, 1000),
          selectivity: (body.selectivity || '').toString().trim().substring(0, 100),
          duration: (body.duration || '').toString().trim().substring(0, 100),
          website_url: (body.website_url || '').toString().trim().substring(0, 500),
          application_link: (body.application_link || '').toString().trim().substring(0, 500),
          contact_email: (body.contact_email || '').toString().trim().substring(0, 200),
          additional_info: (body.additional_info || '').toString().trim().substring(0, 2000),
          collegeId,
          sourceType: 'college',
          postedBy: user.uid,
          postedAt: new Date().toISOString(),
          isActive: true
        };

        const ref = await admin.firestore().collection('programs').add(program);
        return res.status(200).json({ id: ref.id, ...program });
      } catch (e) {
        if (e.statusCode === 429) return res.status(429).json(e);
        return res.status(500).json({ error: 'internal_error', detail: e?.message || String(e) });
      }
    });
  }
);

// ==================== CLAIM SYSTEM ====================

exports.requestCollegeClaim = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 5
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

        const user = await verifyAuth(req);
        await applyRateLimit(user.uid, user.districtId, 'write');

        const body = req.body || {};
        
        // Validate input
        const email = (body.email || '').toString().trim().toLowerCase();
        if (!email || !email.includes('@') || email.length < 5 || email.length > 200) {
          return res.status(400).json({ error: "Valid email required" });
        }
        
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
          return res.status(400).json({ error: "Invalid email format" });
        }
        
        const providedCollegeId = (body.collegeId || '').toString().trim();
        if (providedCollegeId && (providedCollegeId.length < 1 || providedCollegeId.length > 100)) {
          return res.status(400).json({ error: "Invalid collegeId format" });
        }

        // Extract domain
        const domain = extractDomain(email);
        if (!domain) return res.status(400).json({ error: "Invalid email domain" });

        // Find college by domain or use provided collegeId
        let collegeId = providedCollegeId;
        let collegeName = "";
        if (collegeId) {
          const collegeDoc = await admin.firestore().collection("colleges").doc(collegeId).get();
          if (!collegeDoc.exists) return res.status(400).json({ error: "College not found" });
          collegeName = collegeDoc.data().name;
        } else {
          const matched = await findCollegeByDomain(domain);
          if (!matched) return res.status(400).json({ error: "No college found for this domain. Provide collegeId." });
          collegeId = matched.id;
          collegeName = matched.name;
        }

        // Check if user already has a role
        if (user.userData.role === 'college') {
          return res.status(400).json({ error: "User already has college role" });
        }

        // Check for existing pending/approved claim
        const existingClaim = await admin.firestore().collection("collegeClaims")
          .where("uid", "==", user.uid)
          .where("status", "in", ["pending", "approved"])
          .limit(1)
          .get();

        if (!existingClaim.empty) {
          return res.status(400).json({ error: "You already have a pending or approved claim" });
        }

        // Create claim request
        const claim = {
          uid: user.uid,
          email,
          collegeId,
          collegeName,
          status: "pending",
          verificationMethod: body.verificationMethod || "email",
          requestedAt: new Date().toISOString(),
          notes: (body.notes || '').toString().trim().substring(0, 500)
        };

        const claimRef = await admin.firestore().collection("collegeClaims").add(claim);

        return res.status(200).json({
          claimId: claimRef.id,
          status: "pending",
          message: "Claim submitted for admin review"
        });

      } catch (e) {
        if (e.statusCode === 429) return res.status(429).json(e);
        return res.status(500).json({ error: "internal_error", detail: e?.message || String(e) });
      }
    });
  }
);

exports.getPendingClaims = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 5
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

        const user = await verifyAuth(req);
        if (!(await isAdmin(user.uid))) {
          return res.status(403).json({ error: "Admin access required" });
        }

        const snapshot = await admin.firestore().collection("collegeClaims")
          .where("status", "==", "pending")
          .orderBy("requestedAt", "asc")
          .limit(100)
          .get();

        const claims = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));

        return res.status(200).json({ claims, total: claims.length });
      } catch (e) {
        return res.status(500).json({ error: "internal_error", detail: e?.message || String(e) });
      }
    });
  }
);

exports.approveCollegeClaim = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 5
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

        const user = await verifyAuth(req);
        if (!(await isAdmin(user.uid))) {
          return res.status(403).json({ error: "Admin access required" });
        }

        const { claimId } = req.body || {};
        if (!claimId) return res.status(400).json({ error: "claimId required" });

        const claimDoc = await admin.firestore().collection("collegeClaims").doc(claimId).get();
        if (!claimDoc.exists) return res.status(404).json({ error: "Claim not found" });

        const claim = claimDoc.data();
        if (claim.status !== "pending") {
          return res.status(400).json({ error: "Claim is not pending" });
        }

        // Update claim status
        await claimDoc.ref.update({
          status: "approved",
          approvedAt: new Date().toISOString(),
          approvedBy: user.uid
        });

        // Update user role
        await admin.firestore().collection("users").doc(claim.uid).set({
          role: "college",
          collegeId: claim.collegeId
        }, { merge: true });

        // Set custom claims
        await admin.auth().setCustomUserClaims(claim.uid, {
          role: "college",
          collegeId: claim.collegeId
        });

        return res.status(200).json({ success: true, claimId });
      } catch (e) {
        return res.status(500).json({ error: "internal_error", detail: e?.message || String(e) });
      }
    });
  }
);

exports.rejectCollegeClaim = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 5
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

        const user = await verifyAuth(req);
        if (!(await isAdmin(user.uid))) {
          return res.status(403).json({ error: "Admin access required" });
        }

        const { claimId, reason } = req.body || {};
        if (!claimId) return res.status(400).json({ error: "claimId required" });

        const claimDoc = await admin.firestore().collection("collegeClaims").doc(claimId).get();
        if (!claimDoc.exists) return res.status(404).json({ error: "Claim not found" });

        const claim = claimDoc.data();
        if (claim.status !== "pending") {
          return res.status(400).json({ error: "Claim is not pending" });
        }

        await claimDoc.ref.update({
          status: "rejected",
          rejectedAt: new Date().toISOString(),
          rejectedBy: user.uid,
          rejectionReason: reason || "Not specified"
        });

        return res.status(200).json({ success: true, claimId });
      } catch (e) {
        return res.status(500).json({ error: "internal_error", detail: e?.message || String(e) });
      }
    });
  }
);

exports.getClaimStatus = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 10
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

        const user = await verifyAuth(req);

        const snap = await admin.firestore().collection("collegeClaims")
          .where("uid", "==", user.uid)
          .orderBy("requestedAt", "desc")
          .limit(1)
          .get();

        if (snap.empty) return res.status(200).json({ hasClaim: false });

        const claim = snap.docs[0].data();
        return res.status(200).json({
          hasClaim: true,
          claimId: snap.docs[0].id,
          status: claim.status,
          collegeName: claim.collegeName,
          requestedAt: claim.requestedAt,
          approvedAt: claim.approvedAt,
          rejectionReason: claim.rejectionReason || null
        });
      } catch (e) {
        return res.status(500).json({ error: "internal_error", detail: e?.message || String(e) });
      }
    });
  }
);
