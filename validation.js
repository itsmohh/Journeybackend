// validation.js
// Input validation helpers for POST endpoints

/**
 * Validate request has required fields
 */
function validateRequired(data, fields) {
  const missing = [];
  for (const field of fields) {
    if (data[field] === undefined || data[field] === null || data[field] === '') {
      missing.push(field);
    }
  }
  
  if (missing.length > 0) {
    return { valid: false, error: `Missing required fields: ${missing.join(', ')}` };
  }
  
  return { valid: true };
}

/**
 * Validate string field
 */
function validateString(value, fieldName, options = {}) {
  if (typeof value !== 'string') {
    return { valid: false, error: `${fieldName} must be a string` };
  }
  
  if (options.minLength && value.length < options.minLength) {
    return { valid: false, error: `${fieldName} must be at least ${options.minLength} characters` };
  }
  
  if (options.maxLength && value.length > options.maxLength) {
    return { valid: false, error: `${fieldName} must be at most ${options.maxLength} characters` };
  }
  
  if (options.pattern && !options.pattern.test(value)) {
    return { valid: false, error: `${fieldName} has invalid format` };
  }
  
  return { valid: true };
}

/**
 * Validate email
 */
function validateEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return { valid: false, error: 'Invalid email format' };
  }
  return { valid: true };
}

/**
 * Validate URL
 */
function validateURL(url) {
  try {
    new URL(url);
    return { valid: true };
  } catch {
    return { valid: false, error: 'Invalid URL format' };
  }
}

/**
 * Validate number in range
 */
function validateNumber(value, fieldName, options = {}) {
  if (typeof value !== 'number' || isNaN(value)) {
    return { valid: false, error: `${fieldName} must be a number` };
  }
  
  if (options.min !== undefined && value < options.min) {
    return { valid: false, error: `${fieldName} must be at least ${options.min}` };
  }
  
  if (options.max !== undefined && value > options.max) {
    return { valid: false, error: `${fieldName} must be at most ${options.max}` };
  }
  
  return { valid: true };
}

/**
 * Validate enum value
 */
function validateEnum(value, fieldName, allowedValues) {
  if (!allowedValues.includes(value)) {
    return { valid: false, error: `${fieldName} must be one of: ${allowedValues.join(', ')}` };
  }
  return { valid: true };
}

/**
 * Sanitize string (remove dangerous characters)
 */
function sanitizeString(str) {
  if (typeof str !== 'string') return str;
  
  // Remove null bytes, control characters, and problematic Unicode
  return str
    .replace(/\u0000/g, '')  // Null bytes
    .replace(/[\u0001-\u001F\u007F-\u009F]/g, '') // Control characters
    .replace(/[\u2028\u2029]/g, ' ') // Line/paragraph separators
    .trim();
}

/**
 * Validate guidance request
 */
function validateGuidanceRequest(body) {
  const required = validateRequired(body, ['messages']);
  if (!required.valid) return required;
  
  if (!Array.isArray(body.messages)) {
    return { valid: false, error: 'messages must be an array' };
  }
  
  if (body.messages.length === 0) {
    return { valid: false, error: 'messages array cannot be empty' };
  }
  
  if (body.messages.length > 50) {
    return { valid: false, error: 'messages array too large (max 50)' };
  }
  
  // Validate each message
  for (const msg of body.messages) {
    if (!msg.role || !msg.content) {
      return { valid: false, error: 'Each message must have role and content' };
    }
    
    if (!['user', 'assistant', 'system'].includes(msg.role)) {
      return { valid: false, error: 'Invalid message role' };
    }
    
    const contentCheck = validateString(msg.content, 'message content', { maxLength: 10000 });
    if (!contentCheck.valid) return contentCheck;
  }
  
  return { valid: true };
}

/**
 * Validate search programs request
 */
function validateSearchProgramsRequest(body) {
  const required = validateRequired(body, ['query']);
  if (!required.valid) return required;
  
  const queryCheck = validateString(body.query, 'query', { minLength: 3, maxLength: 500 });
  if (!queryCheck.valid) return queryCheck;
  
  return { valid: true };
}

/**
 * Validate post college program request
 */
function validatePostProgramRequest(body) {
  const required = validateRequired(body, ['program_name', 'program_type']);
  if (!required.valid) return required;
  
  const nameCheck = validateString(body.program_name, 'program_name', { minLength: 3, maxLength: 200 });
  if (!nameCheck.valid) return nameCheck;
  
  const typeCheck = validateString(body.program_type, 'program_type', { maxLength: 100 });
  if (!typeCheck.valid) return typeCheck;
  
  if (body.description) {
    const descCheck = validateString(body.description, 'description', { maxLength: 5000 });
    if (!descCheck.valid) return descCheck;
  }
  
  if (body.website) {
    const urlCheck = validateURL(body.website);
    if (!urlCheck.valid) return urlCheck;
  }
  
  return { valid: true };
}

/**
 * Validate request college claim
 */
function validateClaimRequest(body) {
  const required = validateRequired(body, ['collegeId', 'email', 'verificationMethod']);
  if (!required.valid) return required;
  
  const emailCheck = validateEmail(body.email);
  if (!emailCheck.valid) return emailCheck;
  
  const methodCheck = validateEnum(body.verificationMethod, 'verificationMethod', ['email', 'manual']);
  if (!methodCheck.valid) return methodCheck;
  
  return { valid: true };
}

module.exports = {
  validateRequired,
  validateString,
  validateEmail,
  validateURL,
  validateNumber,
  validateEnum,
  sanitizeString,
  validateGuidanceRequest,
  validateSearchProgramsRequest,
  validatePostProgramRequest,
  validateClaimRequest
};

