# Journey - Firebase Backend

Production-ready backend API for Journey iOS app. Provides colleges, schools, districts, and high school programs with intelligent recommendations, rate limiting, and comprehensive monitoring.

---

## 📁 Project Structure

```
backend/
├── index.js                      # Main Cloud Functions entry point (1,207 lines)
├── shared.js                     # Common utilities, caching, authentication
├── rateLimiting.js               # Rate limiting middleware for all endpoints
├── healthCheck.js                # Health monitoring and system stats
├── validation.js                 # Input validation helpers
├── errorTracking.js              # Error logging and performance tracking
├── schoolAPI.js                  # School/District API endpoints
├── collegeRecommendations.js     # Rule-based college recommendations
├── careerCollegeMapping.js       # Career-to-college mappings
├── programsService.js            # High school programs search (Exa + Claude)
├── algoliaConfig.js              # Algolia search configuration
├── docs/
│   ├── API.md                    # Complete API reference
│   ├── IOS_IMPLEMENTATION_PLAN.md    # iOS integration guide (schools)
│   └── IOS_PROGRAMS_INTEGRATION.md   # iOS integration guide (programs)
├── package.json                  # Dependencies
├── firebase.json                 # Firebase configuration
├── firestore.rules               # Firestore security rules
└── firestore.indexes.json        # Firestore index definitions
```

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- Firebase CLI: `npm install -g firebase-tools`
- Firebase project set up

### Installation

```bash
# Install dependencies
npm install

# Login to Firebase
firebase login

# Deploy functions
firebase deploy --only functions
```

### Environment Setup

Required Firebase Secrets:
```bash
firebase functions:secrets:set OPENAI_API_KEY      # For AI guidance
firebase functions:secrets:set ANTHROPIC_API_KEY   # For program extraction
firebase functions:secrets:set EXA_API_KEY         # For program search
firebase functions:secrets:set ALGOLIA_APP_ID      # For college search
firebase functions:secrets:set ALGOLIA_WRITE_API_KEY
```

---

## 📚 API Endpoints

### Base URL
```
https://us-central1-journey-4070e.cloudfunctions.net
```

### System & Monitoring

#### Health Check
```http
GET /health

Returns: System health status
- Firestore connection status
- Cache status and college count
- API key configuration
- Response time metrics
- Overall system status (healthy/degraded/unhealthy)
```

#### System Stats (Admin Only)
```http
GET /systemStats
Authorization: Bearer <firebase_admin_token>

Returns: Detailed system metrics
- Document counts for all collections
- Cache statistics
- Rate limit activity
```

---

### Colleges

#### Get Recommended Colleges (Rule-Based)
```http
GET /recommendedColleges
Authorization: Bearer <firebase_token>

Returns: Personalized college recommendations
- Top 15 colleges matched to user's career goal
- Match scores based on 5 factors
- Sorted by selectivity and relevance
- Rule-based scoring (Major Relevance, Prestige, Outcomes, Program Breadth, Size)
```

#### Search Colleges
```http
GET /searchColleges?q=stanford&limit=20

Returns: Fast search powered by Algolia
Rate Limit: 20 requests/minute per user
```

#### Get All Colleges
```http
GET /colleges?limit=100&ownership=Private

Returns: List of colleges with filtering options
Rate Limit: 60 requests/minute per user
```

---

### Schools & Districts

#### Get States
```http
GET /getStates

Returns: All US states with school/district counts
```

#### Get Districts
```http
GET /getDistricts?state=NJ&limit=50

Returns: Districts in a specific state
```

#### Search Districts
```http
GET /searchDistricts?q=newark&state=NJ&limit=20

Returns: Districts matching search query
```

#### Get Schools
```http
GET /getSchools?districtId=3401200&limit=100

Returns: Schools in a specific district
```

#### Search Schools
```http
GET /searchSchools?q=science&state=NJ&limit=20

Returns: Schools matching search query
```

#### Get Single School
```http
GET /getSchool?id=340120002296

Returns: Full details for a specific school
```

#### Get Single District
```http
GET /getDistrict?id=3401200

Returns: Full details for a specific district
```

---

### High School Programs

#### Get Programs
```http
GET /getPrograms?limit=50&programType=STEM&cost=free

Returns: Curated high school programs from Firestore
- 100+ programs (Stanford, MIT, Harvard, NASA, etc.)
- Filter by type, cost, location
- Academic years 2025-2026
```

#### Search Programs (Live)
```http
POST /searchPrograms
Body: { "query": "MIT engineering programs" }

Returns: Live search using Exa + Claude AI
- Real-time web search
- AI-extracted structured data
- Takes 30-60 seconds
Rate Limit: 5 requests/minute per user
```

---

### College Follow System

#### Follow College
```http
POST /followCollege
Body: { "collegeId": "123456" }
Authorization: Bearer <firebase_token>

Returns: Success confirmation
Rate Limit: 30 requests/minute per user
```

#### Unfollow College
```http
POST /unfollowCollege
Body: { "collegeId": "123456" }
Authorization: Bearer <firebase_token>

Returns: Success confirmation
```

#### Get Followed Colleges
```http
GET /getFollowedColleges?limit=50
Authorization: Bearer <firebase_token>

Returns: List of colleges the user follows
```

#### Get College Programs Feed
```http
GET /getFeed?limit=50
Authorization: Bearer <firebase_token>

Returns: Programs posted by followed colleges
```

---

### College Claim System

#### Request College Claim
```http
POST /requestCollegeClaim
Body: {
  "email": "admin@university.edu",
  "collegeId": "123456"
}
Authorization: Bearer <firebase_token>

Returns: Claim request status (pending admin approval)
```

#### Get Claim Status
```http
GET /getClaimStatus
Authorization: Bearer <firebase_token>

Returns: Status of user's college claim request
```

---

### AI Guidance
```http
POST /guidance
Body: { "prompt": "How do I prepare for college applications?" }
Authorization: Bearer <firebase_token>

Returns: AI-powered college guidance
Rate Limit: 5 requests/minute per user
```

---

## 🤖 Intelligent Features

### College Recommendations
- **Algorithm:** Rule-based scoring system
- **Factors:** 
  - Major Relevance (40 points)
  - Prestige/Selectivity (30 points)
  - Outcomes/Earnings (15 points)
  - Program Breadth (10 points)
  - School Size (5 points)
- **Input:** User career goal, GPA, location, preferences
- **Process:** Analyzes 6,800+ colleges, scores based on multiple factors
- **Output:** Top 15 personalized colleges sorted by relevance and selectivity
- **Performance:** ~2-5 seconds (with caching)

### Program Search
- **Exa AI:** Web search for high school programs
- **Claude AI:** Extracts structured data from web content
- **Combined:** Finds and structures program information from live web sources

### AI Guidance
- **Model:** OpenAI GPT-4o-mini
- **Purpose:** College application guidance and planning
- **Output:** Structured recommendations with resources and timelines

---

## 🔒 Security & Performance

### Rate Limiting
All endpoints are rate-limited to prevent abuse:
- **AI Endpoints:** 5 req/min per user, 200 req/min per district
- **Read Endpoints:** 60 req/min per user, 3000 req/min per district
- **Write Endpoints:** 30 req/min per user, 1500 req/min per district
- **Search Endpoints:** 20 req/min per user, 1000 req/min per district

### CORS Configuration
Whitelisted domains only:
- `localhost:3000`, `localhost:5173` (development)
- `journey-4070e.web.app`, `journey-4070e.firebaseapp.com` (Firebase)
- Any domain ending with `.journey.app`

### Caching
- **College Data:** 1-hour in-memory cache
- **Performance:** 90% reduction in Firestore reads
- **Response Time:** ~5ms for cached requests vs ~1000ms for uncached

### Input Validation
- All POST endpoints validate input data
- Length limits enforced on all string fields
- Email format validation
- Protection against injection attacks

### Error Tracking
- Structured error logging with context
- Performance tracking with checkpoints
- Detailed logs for debugging production issues

---

## 📊 Data Sources

### Colleges
- **Source:** IPEDS (Integrated Postsecondary Education Data System)
- **Count:** 6,800+ colleges
- **Data:** Names, locations, majors, costs, admission rates, outcomes
- **Search:** Algolia (fast, indexed search)

### Schools & Districts
- **Source:** NCES (National Center for Education Statistics)
- **Count:** 30,000+ schools, 15,000+ districts
- **Data:** Names, locations, grades, types, demographics
- **Storage:** Firestore collections (states, districts, schools)

### Programs
- **Source:** AI-generated from web searches + curated
- **Count:** 100+ programs
- **Data:** Names, organizations, requirements, deadlines, costs
- **Storage:** Firestore collection (programs)

---

## 📱 iOS Integration

Complete iOS integration guides in `docs/`:
- **IOS_IMPLEMENTATION_PLAN.md** - Schools/districts integration
- **IOS_PROGRAMS_INTEGRATION.md** - Programs integration
- **API.md** - Complete API reference with Swift examples

---

## 🛠️ Tech Stack

- **Runtime:** Node.js 20
- **Platform:** Firebase Cloud Functions (Gen 2)
- **Database:** Cloud Firestore
- **Search:** Algolia
- **AI:** OpenAI GPT-4o-mini, Anthropic Claude, Exa AI
- **Auth:** Firebase Authentication
- **Secrets:** Firebase Secret Manager
- **Architecture:** Modular, production-ready

---

## 📦 Dependencies

```json
{
  "firebase-admin": "^12.x",
  "firebase-functions": "^5.x",
  "@anthropic-ai/sdk": "^0.67.0",
  "exa-js": "^1.x",
  "algoliasearch": "^5.x",
  "cors": "^2.x"
}
```

---

## 🚦 Deployment

### Deploy All Functions
```bash
firebase deploy --only functions
```

### Deploy Specific Function
```bash
firebase deploy --only functions:recommendedColleges
```

### View Logs
```bash
firebase functions:log

# Or stream in real-time
firebase functions:log --follow
```

### Monitor
- **Firebase Console:** https://console.firebase.google.com/project/journey-4070e
- **Health Check:** https://us-central1-journey-4070e.cloudfunctions.net/health

---

## 📈 Performance Metrics

- **College Recommendations:** ~2-5 seconds (with caching)
- **College Search:** <500ms (Algolia)
- **School Queries:** <1 second (Firestore indexed)
- **Programs Search:** <1 second (Firestore)
- **Live Program Search:** 30-60 seconds (Exa + Claude)
- **Health Check:** <300ms
- **Cached College Queries:** ~5ms

---

## 🔧 Configuration

### Add Production Domains to CORS Whitelist

Edit `shared.js` to add your production domains:
```javascript
const ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:5173',
  'https://journey-4070e.web.app',
  'https://journey-4070e.firebaseapp.com',
  'https://yourapp.com',  // Add your domain
  'https://www.yourapp.com'
];
```

Then redeploy:
```bash
firebase deploy --only functions
```

---

## 🆘 Monitoring & Debugging

### Health Check
Monitor system health in real-time:
```bash
curl https://us-central1-journey-4070e.cloudfunctions.net/health
```

### System Stats (Admin)
View detailed metrics:
```bash
curl -H "Authorization: Bearer YOUR_ADMIN_TOKEN" \
  https://us-central1-journey-4070e.cloudfunctions.net/systemStats
```

### View Logs
```bash
# All functions
firebase functions:log

# Specific function
firebase functions:log --only recommendedColleges

# Filter by severity
firebase functions:log --log-filter "severity>=WARNING"
```

### Set Up Uptime Monitoring
Use the `/health` endpoint with services like:
- UptimeRobot
- Pingdom
- Better Uptime

---

## 🔐 Security Best Practices

1. **Never commit API keys** - Use Firebase Secret Manager
2. **Validate all input** - All POST endpoints have validation
3. **Rate limit everything** - Prevents abuse and DDoS
4. **Whitelist CORS domains** - Prevents unauthorized access
5. **Use Firebase Authentication** - Verify tokens on protected endpoints
6. **Monitor health regularly** - Set up alerts on `/health` endpoint

---

## 🤝 Contributing

1. Make changes in your branch
2. Test with Firebase emulator: `firebase emulators:start`
3. Deploy to production
4. Update documentation in `docs/`
5. Monitor `/health` endpoint after deployment

---

## 📝 License

Proprietary - Journey App

---

## 🎯 Future Enhancements

- [ ] Add Redis for distributed caching
- [ ] Implement CI/CD with GitHub Actions
- [ ] Add comprehensive unit tests
- [ ] Create staging environment
- [ ] Add Sentry for error tracking
- [ ] Implement WebSocket for real-time updates

---

**Built with ❤️ for Journey iOS App**

**Version:** 2.0.0 (Production-Ready)
