// collegeRecommendations.js
// Rule-based college recommendations - fast, reliable, no AI needed

/**
 * Career to major keyword mapping
 */
const CAREER_MAJOR_MAP = {
  // Tech & Engineering
  'engineer': ['engineering', 'technology', 'computer', 'mechanical', 'electrical', 'civil', 'software'],
  'programmer': ['computer science', 'software engineering', 'information technology', 'programming'],
  'developer': ['computer science', 'software', 'web development', 'information systems'],
  'data scientist': ['data science', 'statistics', 'mathematics', 'computer science', 'analytics'],
  'cybersecurity': ['cybersecurity', 'information security', 'computer science', 'network security'],
  
  // Medical & Health
  'doctor': ['medicine', 'biology', 'pre-med', 'health sciences', 'biomedical'],
  'nurse': ['nursing', 'health sciences', 'healthcare', 'pre-nursing'],
  'pharmacist': ['pharmacy', 'pharmaceutical sciences', 'chemistry', 'pharmacology'],
  'dentist': ['pre-dental', 'biology', 'chemistry', 'dental hygiene'],
  'therapist': ['psychology', 'counseling', 'mental health', 'social work'],
  'physical therapist': ['physical therapy', 'kinesiology', 'exercise science', 'health sciences'],
  
  // Business & Finance
  'business': ['business', 'management', 'finance', 'economics', 'accounting', 'marketing'],
  'accountant': ['accounting', 'finance', 'business administration'],
  'entrepreneur': ['business', 'entrepreneurship', 'management', 'innovation'],
  'marketing': ['marketing', 'business', 'communications', 'advertising'],
  'finance': ['finance', 'economics', 'business', 'accounting'],
  
  // Education
  'teacher': ['education', 'teaching', 'pedagogy', 'curriculum'],
  'professor': ['education', 'teaching', 'research', 'academic studies', 'liberal arts'],
  'counselor': ['counseling', 'psychology', 'education', 'social work'],
  
  // Law & Government
  'lawyer': ['law', 'legal studies', 'political science', 'pre-law', 'government'],
  'politician': ['political science', 'government', 'public policy', 'law'],
  'policy': ['public policy', 'political science', 'government', 'economics'],
  
  // Creative & Arts
  'artist': ['art', 'fine arts', 'visual arts', 'studio art', 'design'],
  'designer': ['design', 'graphic design', 'visual communication', 'art', 'digital media'],
  'architect': ['architecture', 'design', 'engineering', 'urban planning'],
  'musician': ['music', 'music performance', 'music education', 'audio production'],
  'writer': ['english', 'creative writing', 'journalism', 'communications', 'literature'],
  
  // Science & Research
  'scientist': ['science', 'biology', 'chemistry', 'physics', 'research'],
  'researcher': ['research', 'science', 'biology', 'chemistry', 'psychology'],
  'biologist': ['biology', 'life sciences', 'microbiology', 'ecology'],
  'chemist': ['chemistry', 'chemical engineering', 'biochemistry'],
  'psychologist': ['psychology', 'behavioral science', 'neuroscience', 'counseling'],
  
  // Social Services
  'social worker': ['social work', 'sociology', 'psychology', 'human services'],
  'nonprofit': ['nonprofit management', 'social work', 'public administration'],
  
  // Other
  'pilot': ['aviation', 'aerospace engineering', 'flight science'],
  'chef': ['culinary arts', 'hospitality', 'food science'],
  'veterinarian': ['veterinary science', 'animal science', 'biology', 'pre-veterinary']
};

/**
 * Extract keywords from career goal
 */
function extractCareerKeywords(careerGoal) {
  const goal = careerGoal.toLowerCase().trim();
  let keywords = [];
  
  // Check exact matches first
  for (const [career, majors] of Object.entries(CAREER_MAJOR_MAP)) {
    if (goal.includes(career)) {
      keywords.push(...majors);
    }
  }
  
  // If no match, use the career goal words themselves
  if (keywords.length === 0) {
    keywords = goal
      .split(/\s+/)
      .filter(word => word.length > 3)
      .filter(word => !['want', 'become', 'work', 'career', 'job'].includes(word));
  }
  
  return [...new Set(keywords)]; // Remove duplicates
}

/**
 * Score a college based on career goal fit
 */
function scoreCollege(college, keywords) {
  let score = 0;
  
  // 1. Major relevance (most important) - up to 40 points
  const collegeMajors = (college.majors || []).join(' ').toLowerCase();
  keywords.forEach(keyword => {
    if (collegeMajors.includes(keyword)) {
      score += 8; // 8 points per keyword match
    }
  });
  
  // 2. PRESTIGE/SELECTIVITY (critical for quality) - up to 30 points
  if (college.admissionRate < 0.05) score += 30; // Elite (Harvard, Stanford)
  else if (college.admissionRate < 0.10) score += 27; // Highly selective
  else if (college.admissionRate < 0.15) score += 24;
  else if (college.admissionRate < 0.20) score += 20;
  else if (college.admissionRate < 0.30) score += 15;
  else if (college.admissionRate < 0.50) score += 10;
  else if (college.admissionRate < 0.70) score += 5;
  
  // 3. Outcomes - up to 15 points
  if (college.medianEarnings) {
    if (college.medianEarnings > 70000) score += 15;
    else if (college.medianEarnings > 60000) score += 12;
    else if (college.medianEarnings > 50000) score += 9;
    else if (college.medianEarnings > 40000) score += 6;
    else if (college.medianEarnings > 30000) score += 3;
  }
  
  // 4. Program breadth (research universities have more) - up to 10 points
  const majorCount = (college.majors || []).length;
  if (majorCount > 80) score += 10; // Major research university
  else if (majorCount > 50) score += 7;
  else if (majorCount > 30) score += 4;
  else if (majorCount > 15) score += 2;
  
  // 5. School size (research universities are typically larger) - up to 5 points
  if (college.studentSize > 20000) score += 5;
  else if (college.studentSize > 10000) score += 3;
  else if (college.studentSize > 5000) score += 1;
  
  return score;
}

/**
 * Determine match category based on admission rate
 */
function getMatchCategory(admissionRate) {
  if (!admissionRate || admissionRate === 0) return 'target';
  if (admissionRate < 0.2) return 'reach';
  if (admissionRate < 0.7) return 'target';
  return 'safety';
}

/**
 * Generate match reason based on college data
 */
function generateMatchReason(college, keywords) {
  const reasons = [];
  
  // Check major alignment
  const collegeMajors = (college.majors || []).join(' ').toLowerCase();
  const matchingKeywords = keywords.filter(k => collegeMajors.includes(k));
  
  if (matchingKeywords.length > 0) {
    reasons.push(`Strong programs in ${matchingKeywords.slice(0, 2).join(' and ')}`);
  }
  
  // Check outcomes
  if (college.medianEarnings > 50000) {
    reasons.push('excellent career outcomes');
  }
  
  // Check value
  if (college.admissionRate < 0.3) {
    reasons.push('highly selective institution');
  }
  
  // Check program breadth
  if ((college.majors || []).length > 40) {
    reasons.push('wide range of academic programs');
  }
  
  if (reasons.length === 0) {
    return 'Offers relevant programs for your career goal';
  }
  
  return reasons.slice(0, 3).join(', ');
}

/**
 * Main recommendation function
 */
async function getRecommendedColleges(userProfile, allColleges) {
  const careerGoal = userProfile.careerGoal || 'General Education';
  console.log(`[Rule-Based] Analyzing colleges for career: ${careerGoal}`);
  
  // Step 1: Extract keywords from career goal
  const keywords = extractCareerKeywords(careerGoal);
  console.log(`[Rule-Based] Extracted keywords: ${keywords.join(', ')}`);
  
  // Step 2: Filter colleges - must have majors and valid admission rate
  const validColleges = allColleges.filter(c => 
    c.majors && 
    c.majors.length > 0 && 
    c.admissionRate !== undefined && 
    c.admissionRate >= 0 && 
    c.admissionRate <= 1
  );
  
  console.log(`[Rule-Based] Filtered to ${validColleges.length} valid colleges`);
  
  // Step 3: Score each college with small random tiebreaker
  const scoredColleges = validColleges.map(college => ({
    college,
    score: scoreCollege(college, keywords),
    tiebreaker: Math.random() // Prevent alphabetical bias for same scores
  }));
  
  // Step 4: Sort by score, then by selectivity (lower admission rate = better)
  const topColleges = scoredColleges
    .sort((a, b) => {
      // Primary: Score
      if (b.score !== a.score) return b.score - a.score;
      
      // Secondary: Selectivity (lower admission rate first)
      const admissionA = a.college.admissionRate || 1;
      const admissionB = b.college.admissionRate || 1;
      if (admissionA !== admissionB) return admissionA - admissionB;
      
      // Tertiary: Random tiebreaker
      return b.tiebreaker - a.tiebreaker;
    })
    .slice(0, 30); // Take top 30 first
  
  // Step 4.5: Final re-rank top 30 by selectivity to ensure elite schools are first
  const finalTop15 = topColleges
    .sort((a, b) => {
      // Among top scorers, heavily prefer more selective schools
      const scoreA = a.score + (1 - (a.college.admissionRate || 1)) * 20; // Boost for selectivity
      const scoreB = b.score + (1 - (b.college.admissionRate || 1)) * 20;
      return scoreB - scoreA;
    })
    .slice(0, 15);
  
  console.log(`[Rule-Based] Top scores: ${finalTop15.slice(0, 5).map(c => c.score).join(', ')}`);
  console.log(`[Rule-Based] Top colleges: ${finalTop15.slice(0, 5).map(c => c.college.name).join(', ')}`);
  
  // Step 5: Build response with match details
  const recommendations = finalTop15.map((item, index) => {
    const college = item.college;
    const matchScore = Math.min(Math.round((item.score / 100) * 100), 99); // Normalize to 0-99
    
    return {
      ...college,
      matchScore,
      matchReason: generateMatchReason(college, keywords),
      matchCategory: getMatchCategory(college.admissionRate),
      rank: index + 1
    };
  });

  return {
    colleges: recommendations,
    careerGoal,
    summary: `Found ${recommendations.length} colleges with strong programs for ${careerGoal}.`,
    total: recommendations.length,
    aiPowered: false,
    reason: `Rule-based recommendations for ${careerGoal}`
  };
}

/**
 * Fallback (same as main function for rule-based)
 */
async function getFallbackRecommendations(userProfile, colleges) {
  return getRecommendedColleges(userProfile, colleges);
}

module.exports = {
  getRecommendedColleges,
  getFallbackRecommendations
};
