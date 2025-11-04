// careerCollegeMapping.js
const CAREER_MAPPINGS = {
  "Investment Banker": {
    topColleges: ["upenn", "nyu", "columbia", "harvard", "princeton", "stanford", "duke", "cornell", "uchicago", "northwestern"],
    keywords: ["finance", "business", "economics", "accounting"],
    programPreferences: ["Business", "Economics", "Finance"],
    preferredLocation: ["NY", "CT", "MA", "IL", "CA"], // financial hubs
    minAdmissionRate: 0.05, // competitive schools
    ownership: "Private" // prefer private schools for finance
  },
  "Entrepreneur": {
    topColleges: ["stanford", "mit", "harvard", "upenn", "babson", "berkeley", "usc", "cornell", "northwestern", "uchicago"],
    keywords: ["entrepreneurship", "innovation", "startup", "business"],
    programPreferences: ["Business", "Entrepreneurship", "Innovation"],
    preferredLocation: ["CA", "MA", "NY", "TX"],
    minAdmissionRate: 0.05,
    ownership: null // both public and private are fine
  },
  "Software Engineer": {
    topColleges: ["mit", "stanford", "cmu", "berkeley", "caltech", "georgia-tech", "uiuc", "umich", "cornell", "uw"],
    keywords: ["computer science", "software engineering", "programming"],
    programPreferences: ["Computer Science", "Software Engineering", "Computer Engineering"],
    preferredLocation: ["CA", "MA", "WA", "TX"], // tech hubs
    minAdmissionRate: null, // many great CS schools have higher acceptance rates
    ownership: null
  },
  "Doctor": {
    topColleges: ["johns-hopkins", "duke", "harvard", "stanford", "upenn", "cornell", "vanderbilt", "rice", "northwestern", "wustl"],
    keywords: ["pre-med", "biology", "health sciences", "medicine"],
    programPreferences: ["Biology", "Pre-Medicine", "Health Sciences", "Biochemistry"],
    preferredLocation: null, // good medical schools are everywhere
    minAdmissionRate: 0.15,
    ownership: null
  },
  "Lawyer": {
    topColleges: ["harvard", "yale", "stanford", "columbia", "uchicago", "nyu", "upenn", "duke", "northwestern", "berkeley"],
    keywords: ["pre-law", "political science", "government", "legal studies"],
    programPreferences: ["Political Science", "Government", "Legal Studies", "History"],
    preferredLocation: ["NY", "MA", "CA", "IL", "DC"], // major legal markets
    minAdmissionRate: 0.15,
    ownership: null
  },
  "Data Scientist": {
    topColleges: ["stanford", "mit", "berkeley", "cmu", "harvard", "columbia", "ucla", "umich", "uiuc", "uw"],
    keywords: ["data science", "statistics", "machine learning", "analytics"],
    programPreferences: ["Data Science", "Statistics", "Computer Science", "Mathematics"],
    preferredLocation: ["CA", "MA", "WA", "NY"], // tech hubs
    minAdmissionRate: null,
    ownership: null
  },
  "Product Manager": {
    topColleges: ["stanford", "harvard", "mit", "berkeley", "upenn", "michigan", "duke", "northwestern", "cornell", "ucla"],
    keywords: ["product management", "business", "technology", "innovation"],
    programPreferences: ["Business", "Computer Science", "Engineering", "Economics"],
    preferredLocation: ["CA", "NY", "WA", "MA"], // tech and business hubs
    minAdmissionRate: 0.15,
    ownership: null
  },
  "UX Designer": {
    topColleges: ["risd", "parsons", "pratt", "stanford", "mit", "cmu", "ucla", "usc", "nyu", "berkeley"],
    keywords: ["design", "user experience", "interaction design", "hci"],
    programPreferences: ["Design", "Human-Computer Interaction", "Digital Media", "Art"],
    preferredLocation: ["CA", "NY", "WA", "MA"],
    minAdmissionRate: null,
    ownership: null
  },
  "Marketing Manager": {
    topColleges: ["upenn", "northwestern", "nyu", "michigan", "berkeley", "ucla", "usc", "boston-university", "wisconsin", "texas"],
    keywords: ["marketing", "advertising", "communications", "business"],
    programPreferences: ["Marketing", "Business", "Communications", "Advertising"],
    preferredLocation: ["NY", "CA", "IL", "TX"],
    minAdmissionRate: null,
    ownership: null
  },
  "Financial Analyst": {
    topColleges: ["upenn", "nyu", "michigan", "berkeley", "ucla", "ut-austin", "indiana", "wisconsin", "illinois", "ohio-state"],
    keywords: ["finance", "accounting", "economics", "business"],
    programPreferences: ["Finance", "Economics", "Accounting", "Business"],
    preferredLocation: ["NY", "IL", "TX", "CA"],
    minAdmissionRate: null,
    ownership: null
  },
  "Architect": {
    topColleges: ["mit", "berkeley", "cornell", "rice", "yale", "columbia", "upenn", "virginia", "michigan", "ucla"],
    keywords: ["architecture", "design", "urban planning", "construction"],
    programPreferences: ["Architecture", "Urban Design", "Environmental Design"],
    preferredLocation: ["NY", "CA", "IL", "MA"],
    minAdmissionRate: null,
    ownership: null
  },
  "Psychologist": {
    topColleges: ["stanford", "harvard", "yale", "ucla", "berkeley", "michigan", "upenn", "wisconsin", "illinois", "washington"],
    keywords: ["psychology", "behavioral science", "neuroscience", "counseling"],
    programPreferences: ["Psychology", "Neuroscience", "Behavioral Science"],
    preferredLocation: null, // Good programs nationwide
    minAdmissionRate: null,
    ownership: null
  },
  "Journalist": {
    topColleges: ["northwestern", "missouri", "syracuse", "usc", "columbia", "boston-university", "maryland", "wisconsin", "illinois", "indiana"],
    keywords: ["journalism", "communications", "media", "writing"],
    programPreferences: ["Journalism", "Communications", "Media Studies"],
    preferredLocation: ["NY", "DC", "CA", "IL"],
    minAdmissionRate: null,
    ownership: null
  },
  "Environmental Scientist": {
    topColleges: ["berkeley", "stanford", "yale", "michigan", "ucla", "washington", "cornell", "duke", "colorado", "oregon"],
    keywords: ["environmental science", "sustainability", "ecology", "climate"],
    programPreferences: ["Environmental Science", "Ecology", "Earth Science", "Biology"],
    preferredLocation: ["CA", "WA", "OR", "CO"], // Strong environmental focus
    minAdmissionRate: null,
    ownership: null
  },
  "Cybersecurity Analyst": {
    topColleges: ["cmu", "mit", "georgia-tech", "purdue", "ucf", "maryland", "nyu", "northeastern", "virginia-tech", "illinois"],
    keywords: ["cybersecurity", "information security", "computer science", "network"],
    programPreferences: ["Cybersecurity", "Computer Science", "Information Technology"],
    preferredLocation: ["VA", "MD", "DC", "CA"], // Government & tech hubs
    minAdmissionRate: null,
    ownership: null
  },
  "Biomedical Engineer": {
    topColleges: ["johns-hopkins", "mit", "stanford", "duke", "georgia-tech", "berkeley", "boston-university", "michigan", "ucsd", "rice"],
    keywords: ["biomedical", "bioengineering", "medical devices", "biotechnology"],
    programPreferences: ["Biomedical Engineering", "Bioengineering", "Biotechnology"],
    preferredLocation: ["CA", "MA", "MD", "NC"],
    minAdmissionRate: 0.20,
    ownership: null
  },
  "Physical Therapist": {
    topColleges: ["delaware", "pittsburgh", "usc", "emory", "miami", "northwestern", "iowa", "washington", "duke", "boston-university"],
    keywords: ["physical therapy", "kinesiology", "health sciences", "rehabilitation"],
    programPreferences: ["Kinesiology", "Exercise Science", "Health Sciences"],
    preferredLocation: null, // Good programs nationwide
    minAdmissionRate: null,
    ownership: null
  },
  "Aerospace Engineer": {
    topColleges: ["mit", "caltech", "georgia-tech", "michigan", "purdue", "texas-am", "embry-riddle", "illinois", "colorado", "maryland"],
    keywords: ["aerospace", "aeronautical", "aviation", "space"],
    programPreferences: ["Aerospace Engineering", "Mechanical Engineering", "Aviation"],
    preferredLocation: ["CA", "TX", "FL", "AL"], // Aerospace industry hubs
    minAdmissionRate: null,
    ownership: null
  },
  "Digital Marketing Specialist": {
    topColleges: ["nyu", "boston-university", "michigan-state", "syracuse", "wisconsin", "texas", "arizona-state", "miami", "oregon", "washington"],
    keywords: ["digital marketing", "social media", "analytics", "communications"],
    programPreferences: ["Marketing", "Digital Media", "Communications", "Business"],
    preferredLocation: ["NY", "CA", "IL", "TX"],
    minAdmissionRate: null,
    ownership: null
  },
  "Renewable Energy Engineer": {
    topColleges: ["berkeley", "mit", "stanford", "michigan", "texas", "colorado-mines", "cornell", "illinois", "purdue", "arizona-state"],
    keywords: ["renewable energy", "sustainable", "electrical engineering", "environmental"],
    programPreferences: ["Energy Engineering", "Electrical Engineering", "Environmental Engineering"],
    preferredLocation: ["CA", "TX", "AZ", "CO"], // Solar and wind energy hubs
    minAdmissionRate: null,
    ownership: null
  },
  "Game Developer": {
    topColleges: ["usc", "utah", "digipen", "rochester", "mit", "ucf", "drexel", "michigan", "georgia-tech", "northeastern"],
    keywords: ["game development", "computer science", "interactive media", "animation"],
    programPreferences: ["Game Design", "Computer Science", "Interactive Media", "Digital Arts"],
    preferredLocation: ["CA", "WA", "TX", "FL"], // Gaming industry hubs
    minAdmissionRate: null,
    ownership: null
  },
  "Healthcare Administrator": {
    topColleges: ["michigan", "minnesota", "north-carolina", "rush", "george-washington", "boston-university", "usc", "ohio-state", "alabama-birmingham", "arizona"],
    keywords: ["healthcare administration", "health management", "public health", "business"],
    programPreferences: ["Healthcare Administration", "Health Management", "Public Health", "Business"],
    preferredLocation: null, // Healthcare needed everywhere
    minAdmissionRate: null,
    ownership: null
  },
  "default": {
    topColleges: ["harvard", "stanford", "mit", "yale", "princeton", "columbia", "berkeley", "upenn", "cornell", "duke"],
    keywords: ["liberal arts", "research", "comprehensive"],
    programPreferences: [], // no specific preferences
    preferredLocation: null,
    minAdmissionRate: null,
    ownership: null
  }
};

// Scoring weights for ranking algorithm
const SCORING_WEIGHTS = {
  TOP_COLLEGE_MATCH: 100,    // Exact match from topColleges list
  PROGRAM_MATCH: 10,         // Per matching program/major
  LOCATION_MATCH: 5,         // School in preferred location
  ADMISSION_RATE: 3,         // Meets minimum admission rate
  USER_STATE_BOOST: 2,       // School in user's state
};

module.exports = { 
  CAREER_MAPPINGS,
  SCORING_WEIGHTS
};
