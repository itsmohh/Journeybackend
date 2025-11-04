// schoolAPI.js - API endpoints for states, districts, and schools
const functions = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const cors = require("cors");

const corsHandler = cors({ origin: true });

// Ensure Firebase Admin is initialized
function ensureAdmin() {
  if (!admin.apps.length) {
    admin.initializeApp();
  }
}

/**
 * Get all states
 * GET /getStates
 * Returns: [{ code: "AL", name: "Alabama" }, ...]
 */
exports.getStates = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 10
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        ensureAdmin();
        if (req.method !== "GET") {
          return res.status(405).json({ error: "Method not allowed" });
        }

        console.log("[getStates] Fetching all states...");
        
        const statesSnapshot = await admin.firestore()
          .collection("states")
          .orderBy("name", "asc")
          .get();

        const states = statesSnapshot.docs.map(doc => ({
          code: doc.id,
          ...doc.data()
        }));

        console.log(`[getStates] Returning ${states.length} states`);

        return res.status(200).json({
          states,
          total: states.length
        });

      } catch (error) {
        console.error("[getStates] Error:", error);
        return res.status(500).json({
          error: "internal_error",
          detail: error?.message || String(error)
        });
      }
    });
  }
);

/**
 * Get districts by state
 * GET /getDistricts?state=AL
 * Returns: [{ id: "100005", name: "Albertville City", stateCode: "AL", ... }, ...]
 */
exports.getDistricts = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 10
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        ensureAdmin();
        if (req.method !== "GET") {
          return res.status(405).json({ error: "Method not allowed" });
        }

        const stateCode = (req.query.state || "").toString().trim().toUpperCase();
        
        if (!stateCode) {
          return res.status(400).json({ error: "state parameter required" });
        }

        console.log(`[getDistricts] Fetching districts for state: ${stateCode}`);

        const districtsSnapshot = await admin.firestore()
          .collection("districts")
          .where("stateCode", "==", stateCode)
          .orderBy("name", "asc")
          .get();

        const districts = districtsSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));

        console.log(`[getDistricts] Returning ${districts.length} districts for ${stateCode}`);

        return res.status(200).json({
          districts,
          total: districts.length,
          state: stateCode
        });

      } catch (error) {
        console.error("[getDistricts] Error:", error);
        return res.status(500).json({
          error: "internal_error",
          detail: error?.message || String(error)
        });
      }
    });
  }
);

/**
 * Search districts by name
 * GET /searchDistricts?q=Newark&state=NJ&limit=20
 * Returns: Districts matching the search query
 */
exports.searchDistricts = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 10
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        ensureAdmin();
        if (req.method !== "GET") {
          return res.status(405).json({ error: "Method not allowed" });
        }

        const searchQuery = (req.query.q || "").toString().trim().toLowerCase();
        const stateCode = (req.query.state || "").toString().trim().toUpperCase();
        const limit = Math.max(1, Math.min(100, Number(req.query.limit || 20)));

        if (!searchQuery) {
          return res.status(400).json({ error: "q (query) parameter required" });
        }

        console.log(`[searchDistricts] Searching for: "${searchQuery}" in state: ${stateCode || "all"}`);

        let query = admin.firestore().collection("districts");
        
        // Filter by state if provided
        if (stateCode) {
          query = query.where("stateCode", "==", stateCode);
        }

        // Get districts and filter in-memory
        const districtsSnapshot = await query.limit(5000).get();

        const districts = districtsSnapshot.docs
          .map(doc => ({
            id: doc.id,
            ...doc.data()
          }))
          .filter(district => 
            district.name.toLowerCase().includes(searchQuery)
          )
          .slice(0, limit);

        console.log(`[searchDistricts] Found ${districts.length} matches for "${searchQuery}"`);

        return res.status(200).json({
          districts,
          total: districts.length,
          query: searchQuery,
          state: stateCode || "all"
        });

      } catch (error) {
        console.error("[searchDistricts] Error:", error);
        return res.status(500).json({
          error: "internal_error",
          detail: error?.message || String(error)
        });
      }
    });
  }
);

/**
 * Get schools by district
 * GET /getSchools?district=100005
 * Optional: &limit=50
 * Returns: [{ id: "10000500871", name: "Albertville High School", ... }, ...]
 */
exports.getSchools = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 10
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        ensureAdmin();
        if (req.method !== "GET") {
          return res.status(405).json({ error: "Method not allowed" });
        }

        const districtId = (req.query.district || "").toString().trim();
        const limit = Math.max(1, Math.min(500, Number(req.query.limit || 100)));
        
        if (!districtId) {
          return res.status(400).json({ error: "district parameter required" });
        }

        console.log(`[getSchools] Fetching schools for district: ${districtId}`);

        let query = admin.firestore()
          .collection("schools")
          .where("districtId", "==", districtId)
          .orderBy("name", "asc")
          .limit(limit);

        const schoolsSnapshot = await query.get();

        const schools = schoolsSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));

        console.log(`[getSchools] Returning ${schools.length} schools for district ${districtId}`);

        return res.status(200).json({
          schools,
          total: schools.length,
          district: districtId
        });

      } catch (error) {
        console.error("[getSchools] Error:", error);
        return res.status(500).json({
          error: "internal_error",
          detail: error?.message || String(error)
        });
      }
    });
  }
);

/**
 * Search schools by name
 * GET /searchSchools?q=lincoln&state=AL&limit=20
 * Returns: Quick search across schools in a state
 */
exports.searchSchools = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 10
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        ensureAdmin();
        if (req.method !== "GET") {
          return res.status(405).json({ error: "Method not allowed" });
        }

        const searchQuery = (req.query.q || "").toString().trim().toLowerCase();
        const stateCode = (req.query.state || "").toString().trim().toUpperCase();
        const limit = Math.max(1, Math.min(100, Number(req.query.limit || 20)));

        if (!searchQuery) {
          return res.status(400).json({ error: "q (query) parameter required" });
        }

        console.log(`[searchSchools] Searching for: "${searchQuery}" in state: ${stateCode || "all"}`);

        let query = admin.firestore().collection("schools");
        
        // Filter by state if provided
        if (stateCode) {
          query = query.where("stateCode", "==", stateCode);
        }

        // Get schools and filter in-memory (Firestore doesn't support full-text search)
        const schoolsSnapshot = await query.limit(1000).get();

        const schools = schoolsSnapshot.docs
          .map(doc => ({
            id: doc.id,
            ...doc.data()
          }))
          .filter(school => 
            school.name.toLowerCase().includes(searchQuery)
          )
          .slice(0, limit);

        console.log(`[searchSchools] Found ${schools.length} matches for "${searchQuery}"`);

        return res.status(200).json({
          schools,
          total: schools.length,
          query: searchQuery,
          state: stateCode || "all"
        });

      } catch (error) {
        console.error("[searchSchools] Error:", error);
        return res.status(500).json({
          error: "internal_error",
          detail: error?.message || String(error)
        });
      }
    });
  }
);

/**
 * Get school by ID
 * GET /getSchool?id=10000500871
 * Returns: { id: "10000500871", name: "Albertville High School", ... }
 */
exports.getSchool = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 10
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        ensureAdmin();
        if (req.method !== "GET") {
          return res.status(405).json({ error: "Method not allowed" });
        }

        const schoolId = (req.query.id || "").toString().trim();
        
        if (!schoolId) {
          return res.status(400).json({ error: "id parameter required" });
        }

        console.log(`[getSchool] Fetching school: ${schoolId}`);

        const schoolDoc = await admin.firestore()
          .collection("schools")
          .doc(schoolId)
          .get();

        if (!schoolDoc.exists) {
          return res.status(404).json({ error: "School not found" });
        }

        const school = {
          id: schoolDoc.id,
          ...schoolDoc.data()
        };

        console.log(`[getSchool] Found school: ${school.name}`);

        return res.status(200).json(school);

      } catch (error) {
        console.error("[getSchool] Error:", error);
        return res.status(500).json({
          error: "internal_error",
          detail: error?.message || String(error)
        });
      }
    });
  }
);

/**
 * Get district by ID
 * GET /getDistrict?id=100005
 * Returns: { id: "100005", name: "Albertville City", ... }
 */
exports.getDistrict = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 10
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        ensureAdmin();
        if (req.method !== "GET") {
          return res.status(405).json({ error: "Method not allowed" });
        }

        const districtId = (req.query.id || "").toString().trim();
        
        if (!districtId) {
          return res.status(400).json({ error: "id parameter required" });
        }

        console.log(`[getDistrict] Fetching district: ${districtId}`);

        const districtDoc = await admin.firestore()
          .collection("districts")
          .doc(districtId)
          .get();

        if (!districtDoc.exists) {
          return res.status(404).json({ error: "District not found" });
        }

        const district = {
          id: districtDoc.id,
          ...districtDoc.data()
        };

        console.log(`[getDistrict] Found district: ${district.name}`);

        return res.status(200).json(district);

      } catch (error) {
        console.error("[getDistrict] Error:", error);
        return res.status(500).json({
          error: "internal_error",
          detail: error?.message || String(error)
        });
      }
    });
  }
);

