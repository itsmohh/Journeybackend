// healthCheck.js
// Health check and system status endpoint

const functions = require("firebase-functions/v2/https");
const { admin, corsHandler, getColleges } = require('./shared');

/**
 * Health check endpoint - monitors system status
 * GET /health
 */
exports.health = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 10,
    timeoutSeconds: 10
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      const startTime = Date.now();
      const health = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        checks: {}
      };

      try {
        // Check 1: Firebase connection
        try {
          await admin.firestore().collection('colleges').limit(1).get();
          health.checks.firestore = { status: 'ok', message: 'Connected' };
        } catch (error) {
          health.checks.firestore = { status: 'error', message: error.message };
          health.status = 'unhealthy';
        }

        // Check 2: Cache status
        try {
          const colleges = await getColleges({});
          health.checks.cache = { 
            status: 'ok', 
            collegeCount: colleges.length,
            message: 'Cache operational'
          };
        } catch (error) {
          health.checks.cache = { status: 'error', message: error.message };
          health.status = 'degraded';
        }

        // Check 3: Environment variables
        const requiredSecrets = ['OPENAI_API_KEY', 'EXA_API_KEY', 'ANTHROPIC_API_KEY'];
        const missingSecrets = requiredSecrets.filter(key => !process.env[key]);
        
        health.checks.secrets = {
          status: missingSecrets.length === 0 ? 'ok' : 'warning',
          configured: requiredSecrets.length - missingSecrets.length,
          total: requiredSecrets.length,
          missing: missingSecrets.length > 0 ? missingSecrets : undefined
        };

        // Check 4: Response time
        const responseTime = Date.now() - startTime;
        health.checks.performance = {
          status: responseTime < 1000 ? 'ok' : 'warning',
          responseTime: `${responseTime}ms`,
          message: responseTime < 1000 ? 'Good' : 'Slow response'
        };

        health.responseTime = `${responseTime}ms`;
        health.version = '2.0.0';
        health.region = 'us-central1';

        const statusCode = health.status === 'healthy' ? 200 : 
                          health.status === 'degraded' ? 200 : 503;

        return res.status(statusCode).json(health);

      } catch (error) {
        return res.status(503).json({
          status: 'unhealthy',
          error: error.message,
          timestamp: new Date().toISOString()
        });
      }
    });
  }
);

/**
 * System stats endpoint - detailed metrics (admin only)
 * GET /systemStats
 */
exports.systemStats = functions.onRequest(
  {
    cors: true,
    region: "us-central1",
    maxInstances: 5,
    timeoutSeconds: 30
  },
  async (req, res) => {
    return corsHandler(req, res, async () => {
      try {
        // Verify admin auth
        const authHeader = req.headers.authorization || "";
        const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
        if (!idToken) {
          return res.status(401).json({ error: "Missing token" });
        }

        const decoded = await admin.auth().verifyIdToken(idToken);
        const adminDoc = await admin.firestore().collection("admins").doc(decoded.uid).get();
        
        if (!adminDoc.exists) {
          return res.status(403).json({ error: "Admin access required" });
        }

        // Collect detailed stats
        const stats = {
          timestamp: new Date().toISOString(),
          collections: {}
        };

        // Count documents in key collections
        const collections = ['colleges', 'users', 'programs', 'collegeFollowers', 'collegeClaims'];
        
        for (const collectionName of collections) {
          try {
            const snapshot = await admin.firestore().collection(collectionName).count().get();
            stats.collections[collectionName] = {
              count: snapshot.data().count
            };
          } catch (error) {
            stats.collections[collectionName] = {
              error: error.message
            };
          }
        }

        // Cache stats
        const colleges = await getColleges({});
        stats.cache = {
          colleges: colleges.length,
          lastRefresh: 'On demand'
        };

        // Rate limit stats (last hour)
        const now = new Date();
        const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
        const rateLimitSnapshot = await admin.firestore()
          .collection('rate_limits')
          .where('expiresAt', '>', oneHourAgo)
          .limit(1000)
          .get();
        
        stats.rateLimits = {
          activeWindows: rateLimitSnapshot.size,
          message: 'Active rate limit windows in last hour'
        };

        return res.status(200).json(stats);

      } catch (error) {
        return res.status(500).json({
          error: 'internal_error',
          detail: error.message
        });
      }
    });
  }
);

