// errorTracking.js
// Comprehensive error logging and tracking

/**
 * Log error with context
 */
function logError(error, context = {}) {
  const errorInfo = {
    timestamp: new Date().toISOString(),
    message: error?.message || String(error),
    stack: error?.stack || 'No stack trace',
    code: error?.code,
    ...context
  };
  
  console.error('[ERROR]', JSON.stringify(errorInfo, null, 2));
  
  return errorInfo;
}

/**
 * Log warning
 */
function logWarning(message, context = {}) {
  const warningInfo = {
    timestamp: new Date().toISOString(),
    message,
    ...context
  };
  
  console.warn('[WARNING]', JSON.stringify(warningInfo, null, 2));
}

/**
 * Log info
 */
function logInfo(message, context = {}) {
  const info = {
    timestamp: new Date().toISOString(),
    message,
    ...context
  };
  
  console.log('[INFO]', JSON.stringify(info, null, 2));
}

/**
 * Wrap async function with error tracking
 */
function withErrorTracking(fn, functionName) {
  return async (...args) => {
    const startTime = Date.now();
    try {
      const result = await fn(...args);
      const duration = Date.now() - startTime;
      
      logInfo(`${functionName} completed successfully`, {
        function: functionName,
        duration: `${duration}ms`
      });
      
      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      
      logError(error, {
        function: functionName,
        duration: `${duration}ms`,
        args: args.length
      });
      
      throw error;
    }
  };
}

/**
 * Create standardized error response
 */
function createErrorResponse(error, statusCode = 500) {
  const response = {
    error: 'internal_error',
    message: error?.message || 'An unexpected error occurred',
    timestamp: new Date().toISOString()
  };
  
  // Don't expose stack traces in production
  if (process.env.NODE_ENV === 'development') {
    response.stack = error?.stack;
  }
  
  return { statusCode, body: response };
}

/**
 * Track performance metrics
 */
class PerformanceTracker {
  constructor(operationName) {
    this.operationName = operationName;
    this.startTime = Date.now();
    this.checkpoints = [];
  }
  
  checkpoint(name) {
    const elapsed = Date.now() - this.startTime;
    this.checkpoints.push({ name, elapsed });
  }
  
  end() {
    const totalDuration = Date.now() - this.startTime;
    
    logInfo(`Performance: ${this.operationName}`, {
      operation: this.operationName,
      totalDuration: `${totalDuration}ms`,
      checkpoints: this.checkpoints
    });
    
    return totalDuration;
  }
}

module.exports = {
  logError,
  logWarning,
  logInfo,
  withErrorTracking,
  createErrorResponse,
  PerformanceTracker
};

