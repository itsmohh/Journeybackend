// rateLimiting.js
// Rate limiting middleware for all endpoints

const { checkRateLimit } = require('./shared');
const { logWarning } = require('./errorTracking');

/**
 * Rate limit configurations for different endpoint types
 */
const RATE_LIMITS = {
  // AI/expensive endpoints
  ai: {
    user: 5,          // 5 requests per user per minute
    district: 200     // 200 requests per district per minute
  },
  
  // Standard read endpoints
  read: {
    user: 60,         // 60 requests per user per minute (1 per second)
    district: 3000    // 3000 requests per district per minute
  },
  
  // Write endpoints
  write: {
    user: 30,         // 30 requests per user per minute
    district: 1500    // 1500 requests per district per minute
  },
  
  // Search endpoints
  search: {
    user: 20,         // 20 searches per user per minute
    district: 1000    // 1000 searches per district per minute
  }
};

/**
 * Apply rate limiting to an endpoint
 * Usage: await applyRateLimit(uid, districtId, 'ai');
 */
async function applyRateLimit(uid, districtId, limitType = 'read') {
  const limits = RATE_LIMITS[limitType] || RATE_LIMITS.read;
  
  try {
    const counts = await checkRateLimit(uid, districtId, limits);
    
    // Log if approaching limits
    if (counts.userCount > limits.user * 0.8) {
      logWarning('User approaching rate limit', {
        uid,
        count: counts.userCount,
        limit: limits.user,
        type: limitType
      });
    }
    
    return true;
  } catch (error) {
    if (error.message === 'RATE_LIMIT_USER') {
      logWarning('User rate limit exceeded', { uid, limitType });
      throw {
        statusCode: 429,
        error: 'rate_limit_exceeded',
        message: 'Too many requests. Please try again in a minute.',
        retryAfter: 60
      };
    }
    
    if (error.message === 'RATE_LIMIT_DISTRICT') {
      logWarning('District rate limit exceeded', { districtId, limitType });
      throw {
        statusCode: 429,
        error: 'rate_limit_exceeded',
        message: 'Too many requests from your organization. Please try again in a minute.',
        retryAfter: 60
      };
    }
    
    throw error;
  }
}

/**
 * Rate limit middleware wrapper for Cloud Functions
 */
function withRateLimit(limitType = 'read') {
  return async (user) => {
    await applyRateLimit(user.uid, user.districtId, limitType);
  };
}

module.exports = {
  RATE_LIMITS,
  applyRateLimit,
  withRateLimit
};

