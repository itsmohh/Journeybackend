# Journey - Web Frontend Development Prompt

## 🎯 Project Overview

You are building a modern web application for **Journey**, a college guidance platform that helps high school students:
- Discover and explore colleges (6,800+ institutions)
- Get personalized college recommendations based on career goals
- Find high school preparation programs (Stanford, MIT, Harvard, etc.)
- Follow colleges and stay updated on their programs
- Access AI-powered college guidance

**Existing Backend:** Fully built, production-ready Firebase Cloud Functions  
**Current Frontend:** iOS app (SwiftUI)  
**Your Task:** Build a responsive web frontend (React/Next.js recommended)

---

## 🔗 API Base URL

```
https://us-central1-journey-4070e.cloudfunctions.net
```

**Important:** Add your web domain to CORS whitelist after development:
- Currently allowed: `localhost:3000`, `localhost:5173`, `journey-4070e.web.app`
- Contact backend team to add your production domain

---

## 🔐 Authentication

### Firebase Authentication Setup

```javascript
// Firebase Config
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "journey-4070e.firebaseapp.com",
  projectId: "journey-4070e",
  storageBucket: "journey-4070e.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

// Initialize Firebase
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
```

### Getting ID Token for API Calls

```javascript
import { getAuth } from 'firebase/auth';

async function getAuthToken() {
  const auth = getAuth();
  const user = auth.currentUser;
  
  if (!user) throw new Error('Not authenticated');
  
  return await user.getIDToken();
}

// Use in API calls
const token = await getAuthToken();
const response = await fetch(`${API_BASE}/recommendedColleges`, {
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  }
});
```

---

## 📚 Complete API Reference

### 🏥 System & Monitoring

#### 1. Health Check (Public)
```javascript
GET /health

// No authentication required
const response = await fetch('https://us-central1-journey-4070e.cloudfunctions.net/health');
const health = await response.json();

// Response
{
  "status": "healthy",
  "timestamp": "2025-11-02T...",
  "responseTime": "245ms",
  "version": "2.0.0",
  "checks": {
    "firestore": { "status": "ok" },
    "cache": { "status": "ok", "collegeCount": 6847 },
    "secrets": { "status": "ok" },
    "performance": { "status": "ok" }
  }
}
```

---

### 🎓 College APIs

#### 2. Get Recommended Colleges (MAIN FEATURE)
```javascript
GET /recommendedColleges
Authorization: Bearer {token}
Rate Limit: 5 requests/minute

// Example Call
const recommendations = await fetch(API_BASE + '/recommendedColleges', {
  headers: {
    'Authorization': `Bearer ${token}`
  }
});

// Response
{
  "colleges": [
    {
      "id": "166027",
      "name": "Stanford University",
      "state": "CA",
      "city": "Stanford",
      "ownership": "Private",
      "admissionRate": 0.04,
      "avgCost": 75000,
      "medianEarnings": 94000,
      "studentSize": 17246,
      "majors": ["Computer Science", "Engineering", ...],
      "website": "https://www.stanford.edu",
      "logo_url": "https://logo.clearbit.com/stanford.edu",
      "matchScore": 95,
      "careerAlignment": "Excellent CS program..."
    }
  ],
  "careerGoal": "Software Engineer",
  "total": 15,
  "reason": "Rule-based recommendations for Software Engineer"
}

// User Profile Required in Firestore:
// users/{uid} must have: { careerGoal: "string" }
```

#### 3. Search Colleges
```javascript
GET /searchColleges?q={query}&limit={limit}
Rate Limit: 20 requests/minute

// Example
const results = await fetch(
  API_BASE + '/searchColleges?q=stanford&limit=20'
);

// Response
{
  "colleges": [...],
  "total": 20,
  "query": "stanford"
}
```

#### 4. Get All Colleges (Browse)
```javascript
GET /colleges?limit={limit}&ownership={Public|Private}&state={state}
Rate Limit: 60 requests/minute

// Example
const colleges = await fetch(
  API_BASE + '/colleges?limit=100&ownership=Private&state=CA'
);

// Response
{
  "colleges": [...],
  "total": 100,
  "filters": { "ownership": "Private", "state": "CA" }
}
```

#### 5. Get College Details
```javascript
GET /getCollegeOverview?collegeId={id}

// Example
const college = await fetch(
  API_BASE + '/getCollegeOverview?collegeId=166027'
);

// Response
{
  "college": {
    "id": "166027",
    "name": "Stanford University",
    "state": "CA",
    "city": "Stanford",
    "website": "https://stanford.edu",
    "admissionRate": 0.04,
    "avgCost": 75000,
    "medianEarnings": 94000,
    "studentSize": 17246,
    "majors": ["Computer Science", ...],
    "logo_url": "..."
  }
}
```

---

### 💝 Follow System

#### 6. Follow College
```javascript
POST /followCollege
Authorization: Bearer {token}
Rate Limit: 30 requests/minute

// Request
await fetch(API_BASE + '/followCollege', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({ collegeId: "166027" })
});

// Response
{ "success": true, "collegeId": "166027" }
```

#### 7. Unfollow College
```javascript
POST /unfollowCollege
Authorization: Bearer {token}

// Same as follow, but unfollows
await fetch(API_BASE + '/unfollowCollege', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({ collegeId: "166027" })
});
```

#### 8. Get Followed Colleges
```javascript
GET /getFollowedColleges?limit={limit}
Authorization: Bearer {token}

// Returns list of colleges the user follows
const followed = await fetch(
  API_BASE + '/getFollowedColleges?limit=50',
  { headers: { 'Authorization': `Bearer ${token}` } }
);

// Response
{
  "colleges": [...],
  "total": 15
}
```

#### 9. Get Feed (Programs from Followed Colleges)
```javascript
GET /getFeed?limit={limit}
Authorization: Bearer {token}

// Returns programs posted by colleges the user follows
const feed = await fetch(
  API_BASE + '/getFeed?limit=50',
  { headers: { 'Authorization': `Bearer ${token}` } }
);

// Response
{
  "feed": [
    {
      "id": "program123",
      "program_name": "Summer AI Research Program",
      "program_type": "research",
      "description": "...",
      "collegeId": "166027",
      "postedAt": "2025-01-15T...",
      "college": {
        "id": "166027",
        "name": "Stanford University",
        "logo_url": "..."
      }
    }
  ],
  "total": 25
}
```

---

### 📖 Programs APIs

#### 10. Get Programs (Browse)
```javascript
GET /getPrograms?limit={limit}&programType={type}&cost={free|paid}
Rate Limit: 60 requests/minute

// Example
const programs = await fetch(
  API_BASE + '/getPrograms?limit=50&programType=STEM&cost=free'
);

// Response
{
  "programs": [
    {
      "id": "stanford_summer_ai",
      "program_name": "Stanford Pre-Collegiate Summer Institutes",
      "organization": "Stanford University",
      "program_type": "pre-college",
      "description": "...",
      "grade_eligibility": "9th-12th",
      "location": "Stanford, CA",
      "cost": "$8,000-$12,000",
      "deadline": "March 15, 2025",
      "website_url": "...",
      "selectivity": "Selective (10-30%)"
    }
  ],
  "total": 50
}
```

#### 11. Get College Programs
```javascript
GET /getCollegePrograms?collegeId={id}&sourceType={college|curated}&limit={limit}

// Example: Get programs posted by Stanford
const programs = await fetch(
  API_BASE + '/getCollegePrograms?collegeId=166027&sourceType=college&limit=50'
);

// Response
{
  "programs": [...],
  "total": 15
}
```

---

### 🏫 Schools & Districts APIs

#### 12. Get States
```javascript
GET /getStates

// Returns all US states with counts
const states = await fetch(API_BASE + '/getStates');

// Response
{
  "states": [
    { "name": "California", "abbr": "CA", "schoolCount": 5234, "districtCount": 458 },
    { "name": "Texas", "abbr": "TX", "schoolCount": 4521, "districtCount": 389 }
  ]
}
```

#### 13. Get Districts
```javascript
GET /getDistricts?state={state}&limit={limit}

const districts = await fetch(API_BASE + '/getDistricts?state=CA&limit=50');

// Response
{
  "districts": [
    {
      "id": "0621450",
      "name": "Los Angeles Unified",
      "state": "CA",
      "schoolCount": 687
    }
  ]
}
```

#### 14. Get Schools
```javascript
GET /getSchools?districtId={id}&limit={limit}

const schools = await fetch(
  API_BASE + '/getSchools?districtId=0621450&limit=100'
);

// Response
{
  "schools": [
    {
      "id": "062145000123",
      "name": "Lincoln High School",
      "districtId": "0621450",
      "state": "CA",
      "grades": "9-12"
    }
  ]
}
```

#### 15. Search Schools
```javascript
GET /searchSchools?q={query}&state={state}&limit={limit}

const schools = await fetch(
  API_BASE + '/searchSchools?q=science&state=CA&limit=20'
);
```

---

### 🤖 AI Features

#### 16. AI Guidance Chat
```javascript
POST /guidance
Authorization: Bearer {token}
Rate Limit: 5 requests/minute (STRICT)

// Request
await fetch(API_BASE + '/guidance', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    prompt: "How do I prepare for college applications?"
  })
});

// Response
{
  "recommendations": [
    {
      "title": "Start building your academic profile",
      "description": "Focus on GPA and challenging courses...",
      "gradeLevel": 11,
      "category": "academic",
      "dueDate": "2025-06-01",
      "resources": [
        {
          "title": "College Board Planning Guide",
          "url": "...",
          "type": "online"
        }
      ]
    }
  ]
}
```

#### 17. Search Programs (AI-Powered, SLOW)
```javascript
POST /searchPrograms
Authorization: Bearer {token}
Rate Limit: 5 requests/minute
⚠️ Takes 30-60 seconds!

// Request
await fetch(API_BASE + '/searchPrograms', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    query: "MIT engineering programs for high school students"
  })
});

// Use with loading state!
```

---

### 🎓 College Representative Features

#### 18. Request College Claim
```javascript
POST /requestCollegeClaim
Authorization: Bearer {token}

// For college representatives to claim their institution
await fetch(API_BASE + '/requestCollegeClaim', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    email: "admin@university.edu",
    collegeId: "166027",
    notes: "I am the admissions director"
  })
});

// Response
{
  "claimId": "claim123",
  "status": "pending",
  "message": "Claim submitted for admin review"
}
```

#### 19. Get Claim Status
```javascript
GET /getClaimStatus
Authorization: Bearer {token}

// Check status of user's college claim
const status = await fetch(
  API_BASE + '/getClaimStatus',
  { headers: { 'Authorization': `Bearer ${token}` } }
);

// Response
{
  "hasClaim": true,
  "status": "approved",
  "collegeName": "Stanford University",
  "requestedAt": "2025-01-15T..."
}
```

#### 20. Post College Program (College Reps Only)
```javascript
POST /postCollegeProgram
Authorization: Bearer {token}
Rate Limit: 30 requests/minute

// Only works if user has role='college' in Firestore
await fetch(API_BASE + '/postCollegeProgram', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    collegeId: "166027",
    program_name: "Summer AI Research Program",
    program_type: "research",
    description: "...",
    grade_eligibility: "11th-12th",
    location: "Stanford, CA",
    cost: "Free with stipend",
    deadline: "March 1, 2025",
    website_url: "https://..."
  })
});
```

---

## 💾 Data Models

### User Profile (Firestore: `users/{uid}`)
```typescript
interface UserProfile {
  uid: string;
  email: string;
  careerGoal?: string;           // REQUIRED for recommendations
  gradeLevel?: string;           // "9th", "10th", "11th", "12th"
  gpa?: number;
  state?: string;
  district_id?: string;
  interests?: string[];
  role?: 'student' | 'college';  // Default: student
  collegeId?: string;            // If role=college
  createdAt: Date;
}
```

### College
```typescript
interface College {
  id: string;
  name: string;
  state: string;
  city: string;
  website: string;
  ownership: 'Public' | 'Private';
  admissionRate: number;         // 0.0 - 1.0
  avgCost: number;              // Annual cost in USD
  medianEarnings: number;        // Post-graduation
  studentSize: number;
  majors: string[];
  logo_url?: string;
  followersCount?: number;
}
```

### Program
```typescript
interface Program {
  id: string;
  program_name: string;
  organization: string;
  program_type: string;          // "STEM", "research", "internship", etc.
  description: string;
  grade_eligibility: string;     // "9th-12th"
  location: string;
  cost: string;                  // "Free", "$500", "Free with stipend"
  deadline: string;
  website_url: string;
  selectivity?: string;          // "Highly selective", "Open"
  sourceType: 'curated' | 'college';  // Who posted it
  collegeId?: string;            // If sourceType='college'
  postedAt: string;              // ISO date
}
```

---

## 🎨 Recommended Tech Stack

### Frontend Framework
- **Next.js 14+** (App Router) - Best for SEO, performance
- **React 18+** - If you prefer SPA
- **TypeScript** - Strongly recommended

### UI Libraries
- **Tailwind CSS** - Modern, responsive styling
- **shadcn/ui** - Beautiful, accessible components
- **Framer Motion** - Smooth animations
- **React Query** - Data fetching & caching

### State Management
- **Zustand** or **Jotai** - Lightweight state
- **React Query** - Server state (recommended)

### Firebase SDK
```bash
npm install firebase
npm install @tanstack/react-query
```

---

## 🎯 Key User Flows

### 1. Student Onboarding Flow
```
1. Sign up (email/password or Google)
2. Set career goal (REQUIRED for recommendations)
3. Set grade level, location (optional)
4. View recommended colleges
5. Explore and follow colleges
6. Browse programs
```

### 2. College Discovery Flow
```
1. View personalized recommendations
2. Search for specific colleges
3. View college details
4. Follow/unfollow colleges
5. View programs offered by college
6. Save favorites (via follow system)
```

### 3. Programs Discovery Flow
```
1. Browse curated programs
2. Filter by type, cost, location
3. View program details
4. Apply directly via external link
5. Follow colleges offering programs
```

### 4. College Representative Flow
```
1. Sign up as student first
2. Request college claim (provide .edu email)
3. Wait for admin approval
4. Post programs for their college
5. View engagement metrics
```

---

## ⚡ Rate Limiting (IMPORTANT!)

The backend has strict rate limits. Your frontend MUST:

### Rate Limits by Endpoint Type
- **AI Endpoints** (recommendations, guidance): 5 req/min per user
- **Search**: 20 req/min per user
- **Reads**: 60 req/min per user
- **Writes**: 30 req/min per user

### Implementation
```javascript
// Show user-friendly error for 429 responses
if (response.status === 429) {
  const data = await response.json();
  toast.error(`Rate limit exceeded. Try again in ${data.retryAfter || 60} seconds`);
  return;
}

// Add loading states to prevent rapid requests
const [isLoading, setIsLoading] = useState(false);

async function getRecommendations() {
  if (isLoading) return;
  setIsLoading(true);
  
  try {
    // API call
  } finally {
    setIsLoading(false);
  }
}
```

### Debounce Search Inputs
```javascript
import { useDebouncedCallback } from 'use-debounce';

const debouncedSearch = useDebouncedCallback(
  (query) => searchColleges(query),
  500
);
```

---

## 🎨 UI/UX Recommendations

### Homepage
- Hero section with value proposition
- "Get Started" CTA → onboarding
- Featured colleges carousel
- Recent programs showcase
- Student testimonials

### Dashboard (After Login)
- **Welcome card** with student's name & career goal
- **Recommended Colleges** (15 cards with match scores)
- **Followed Colleges** section
- **Programs Feed** from followed colleges
- **Quick actions**: Search, Browse, AI Guidance

### College Card Component
```jsx
<CollegeCard>
  <CollegeLogo />
  <CollegeName />
  <Location />
  <MatchScore />     {/* If from recommendations */}
  <AdmissionRate />
  <Cost />
  <FollowButton />
  <ViewDetailsButton />
</CollegeCard>
```

### College Detail Page
- Header with logo, name, location
- Key stats (admission rate, cost, size, earnings)
- **Tabs:**
  - Overview (description, majors, website)
  - Programs (college-posted + curated)
  - Stats (charts for data)
- Follow button (sticky)
- "Apply" CTA linking to website

### Programs Page
- Filter sidebar (type, cost, grade, location)
- Program cards with key info
- Quick apply via external link
- "Follow college" CTA in each card

### Profile Page
- Edit career goal (triggers new recommendations!)
- Edit grade level, location
- View followed colleges
- Account settings

---

## 🚨 Critical Requirements

### 1. User Profile Creation
When a user signs up, CREATE a Firestore document:
```javascript
import { doc, setDoc } from 'firebase/firestore';

async function createUserProfile(uid, email) {
  await setDoc(doc(db, 'users', uid), {
    uid,
    email,
    createdAt: new Date(),
    careerGoal: '',  // Will set during onboarding
    gradeLevel: '11th',
    role: 'student'
  });
}
```

### 2. Career Goal is REQUIRED
Recommendations won't work without it! Force onboarding:
```javascript
if (!userProfile.careerGoal) {
  router.push('/onboarding');
}
```

### 3. Handle Loading States
Many endpoints take 2-5 seconds:
```jsx
{isLoading && <Skeleton />}
{!isLoading && data && <Content />}
```

### 4. Error Handling
```javascript
try {
  const response = await fetch(...);
  
  if (!response.ok) {
    if (response.status === 429) {
      // Rate limit
    } else if (response.status === 401) {
      // Not authenticated
      router.push('/login');
    } else if (response.status === 404) {
      // Not found
    }
  }
} catch (error) {
  console.error('API Error:', error);
  toast.error('Something went wrong');
}
```

### 5. Optimistic UI Updates
For follow/unfollow:
```javascript
// Update UI immediately
setIsFollowing(true);

try {
  await followCollege(collegeId);
} catch (error) {
  // Revert on error
  setIsFollowing(false);
}
```

---

## 🔧 Environment Variables

Create `.env.local`:
```bash
# Firebase
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=journey-4070e.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=journey-4070e
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=

# API
NEXT_PUBLIC_API_BASE_URL=https://us-central1-journey-4070e.cloudfunctions.net
```

---

## 📱 Responsive Design

- **Mobile-first** approach
- Breakpoints: 640px (sm), 768px (md), 1024px (lg), 1280px (xl)
- College cards: 1 column (mobile), 2 (tablet), 3 (desktop)
- Hamburger menu on mobile
- Bottom navigation for mobile (Home, Search, Followed, Profile)

---

## 🎯 Phase 1 MVP (Build This First)

### Week 1: Core Setup
- [ ] Next.js project setup
- [ ] Firebase authentication
- [ ] API client setup
- [ ] Basic routing (/, /login, /signup, /dashboard)

### Week 2: College Discovery
- [ ] Recommended colleges page
- [ ] College search
- [ ] College detail page
- [ ] Follow/unfollow functionality

### Week 3: Programs & Polish
- [ ] Programs browse page
- [ ] Programs filter
- [ ] User profile page
- [ ] Onboarding flow

### Week 4: Advanced Features
- [ ] Feed page (followed colleges' programs)
- [ ] AI guidance chat
- [ ] College claim request
- [ ] Admin dashboard (for internal use)

---

## 📚 Example API Client

```typescript
// lib/api.ts
class JourneyAPI {
  private baseURL = process.env.NEXT_PUBLIC_API_BASE_URL!;
  
  private async getAuthToken() {
    const auth = getAuth();
    const user = auth.currentUser;
    if (!user) throw new Error('Not authenticated');
    return await user.getIDToken();
  }
  
  async getRecommendedColleges() {
    const token = await this.getAuthToken();
    const response = await fetch(`${this.baseURL}/recommendedColleges`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    if (!response.ok) {
      throw new Error(`API Error: ${response.status}`);
    }
    
    return await response.json();
  }
  
  async searchColleges(query: string, limit = 20) {
    const response = await fetch(
      `${this.baseURL}/searchColleges?q=${encodeURIComponent(query)}&limit=${limit}`
    );
    return await response.json();
  }
  
  async followCollege(collegeId: string) {
    const token = await this.getAuthToken();
    const response = await fetch(`${this.baseURL}/followCollege`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ collegeId })
    });
    
    if (!response.ok) {
      if (response.status === 429) {
        throw new Error('RATE_LIMIT');
      }
      throw new Error('Failed to follow college');
    }
    
    return await response.json();
  }
  
  // Add more methods...
}

export const api = new JourneyAPI();
```

---

## 🎨 Design Inspiration

- **Tailwind UI** - For professional components
- **College Board** - For college discovery UX
- **Common App** - For application flow UX
- **Notion** - For clean, modern interface
- **Linear** - For smooth animations

---

## ✅ Checklist Before Launch

- [ ] All API endpoints tested
- [ ] Error handling implemented
- [ ] Loading states everywhere
- [ ] Rate limiting respected
- [ ] Mobile responsive
- [ ] SEO optimized (meta tags, sitemap)
- [ ] Analytics integrated (Google Analytics, etc.)
- [ ] Production domain added to CORS whitelist
- [ ] Environment variables configured
- [ ] 404/error pages implemented

---

## 🚀 Contact Backend Team For

1. **Adding your domain to CORS whitelist**
2. **Firebase credentials** (if not provided)
3. **Admin role** (if building admin features)
4. **Rate limit increases** (if needed for special cases)

---

## 📖 Additional Resources

- **API Documentation:** `/docs/API.md` in backend repo
- **Firebase Docs:** https://firebase.google.com/docs
- **Next.js Docs:** https://nextjs.org/docs
- **Tailwind CSS:** https://tailwindcss.com/docs

---

**🎉 You're all set! Build an amazing web experience for Journey students!**

**Backend Version:** 2.0.0 (Production-Ready)  
**Last Updated:** November 2, 2025

