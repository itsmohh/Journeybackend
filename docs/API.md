# Journey API Reference

Complete API documentation for Journey backend services.

**Base URL:** `https://us-central1-journey-4070e.cloudfunctions.net`

---

## 🎓 Colleges API

### 1. Get Recommended Colleges (AI-Powered)

Personalized college recommendations based on student profile and career goals.

**Endpoint:** `GET /recommendedColleges`

**Authentication:** Required (Firebase Auth token)

**Headers:**
```http
Authorization: Bearer <firebase_id_token>
```

**Response:**
```json
{
  "colleges": [
    {
      "id": "stanford",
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
      "logoUrl": "...",
      "matchScore": 95,
      "matchCategory": "reach",
      "matchReason": "Exceptional CS program with Silicon Valley connections",
      "keyStrengths": [
        "Top 3 CS program nationwide",
        "Located in tech industry hub",
        "95%+ job placement rate"
      ],
      "careerAlignment": "Stanford's curriculum emphasizes practical skills...",
      "considerations": "Highly selective (4% acceptance). Strong academics required.",
      "aiEstimatedCost": "$80,000/year",
      "aiFinancialAid": true
    }
  ],
  "careerGoal": "Software Engineer",
  "summary": "Based on your goal to become a Software Engineer...",
  "careerInsights": "Software engineering careers require strong CS fundamentals...",
  "applicationStrategy": "Apply to 2-3 reach, 5-6 target, and 2-3 safety schools...",
  "nextSteps": [
    "Visit campuses if possible",
    "Research scholarship opportunities",
    "Start preparing essays"
  ],
  "total": 15,
  "aiPowered": true,
  "reason": "AI-powered personalized recommendations"
}
```

**Match Categories:**
- `reach` - <20% chance (highly selective)
- `target` - 20-70% chance (good fit)
- `safety` - >70% chance (likely acceptance)

**Match Scores:** 0-100 (higher = better match)

**iOS Example:**
```swift
func getRecommendedColleges() async throws -> RecommendedCollegesResponse {
    guard let user = Auth.auth().currentUser else {
        throw ServiceError.notAuthenticated
    }
    
    let idToken = try await user.getIDToken()
    let url = URL(string: "\(baseURL)/recommendedColleges")!
    
    var request = URLRequest(url: url)
    request.httpMethod = "GET"
    request.setValue("Bearer \(idToken)", forHTTPHeaderField: "Authorization")
    
    let (data, _) = try await URLSession.shared.data(for: request)
    return try JSONDecoder().decode(RecommendedCollegesResponse.self, from: data)
}
```

---

### 2. Search Colleges

Fast college search powered by Algolia.

**Endpoint:** `GET /searchColleges`

**Parameters:**
- `q` (required) - Search query
- `limit` (optional, default: 20) - Number of results

**Example:**
```http
GET /searchColleges?q=stanford&limit=10
```

**Response:**
```json
{
  "colleges": [
    {
      "objectID": "stanford",
      "name": "Stanford University",
      "state": "CA",
      "city": "Stanford",
      "ownership": "Private",
      "avgCost": 75000,
      "website": "https://www.stanford.edu"
    }
  ],
  "total": 1
}
```

**iOS Example:**
```swift
func searchColleges(query: String) async throws -> [College] {
    let url = URL(string: "\(baseURL)/searchColleges?q=\(query.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? "")")!
    let (data, _) = try await URLSession.shared.data(from: url)
    let response = try JSONDecoder().decode(CollegeSearchResponse.self, from: data)
    return response.colleges
}
```

---

### 3. Get All Colleges

Retrieve colleges with filtering.

**Endpoint:** `GET /colleges`

**Parameters:**
- `limit` (optional, default: 100) - Number of colleges
- `ownership` (optional) - Filter: "Public" or "Private"
- `state` (optional) - Filter by US state code

**Example:**
```http
GET /colleges?ownership=Private&state=CA&limit=50
```

**Response:**
```json
{
  "colleges": [...],
  "total": 50
}
```

---

## 🏫 Schools & Districts API

### 1. Get States

Retrieve all US states with school/district counts.

**Endpoint:** `GET /getStates`

**Response:**
```json
{
  "states": [
    {
      "stateCode": "NJ",
      "stateName": "New Jersey",
      "districtCount": 584,
      "schoolCount": 2458
    }
  ],
  "total": 52
}
```

**iOS Example:**
```swift
func getStates() async throws -> [State] {
    let url = URL(string: "\(baseURL)/getStates")!
    let (data, _) = try await URLSession.shared.data(from: url)
    let response = try JSONDecoder().decode(StatesResponse.self, from: data)
    return response.states
}
```

---

### 2. Get Districts

Retrieve school districts in a state.

**Endpoint:** `GET /getDistricts`

**Parameters:**
- `state` (required) - US state code (e.g., "NJ")
- `limit` (optional, default: 100)

**Example:**
```http
GET /getDistricts?state=NJ&limit=50
```

**Response:**
```json
{
  "districts": [
    {
      "id": "3401200",
      "name": "Newark Public School District",
      "stateCode": "NJ",
      "stateName": "New Jersey",
      "schoolCount": 67
    }
  ],
  "total": 50
}
```

---

### 3. Search Districts

Search for districts by name.

**Endpoint:** `GET /searchDistricts`

**Parameters:**
- `q` (required) - Search query
- `state` (optional) - Filter by state
- `limit` (optional, default: 20)

**Example:**
```http
GET /searchDistricts?q=newark&state=NJ
```

**Response:**
```json
{
  "districts": [
    {
      "id": "3401200",
      "name": "Newark Public School District",
      "stateCode": "NJ",
      "schoolCount": 67
    }
  ],
  "total": 1,
  "query": "newark",
  "state": "NJ"
}
```

**iOS Example:**
```swift
func searchDistricts(query: String, state: String?) async throws -> [District] {
    var components = URLComponents(string: "\(baseURL)/searchDistricts")!
    components.queryItems = [
        URLQueryItem(name: "q", value: query),
        URLQueryItem(name: "state", value: state)
    ].compactMap { $0.value != nil ? $0 : nil }
    
    let (data, _) = try await URLSession.shared.data(from: components.url!)
    let response = try JSONDecoder().decode(DistrictsResponse.self, from: data)
    return response.districts
}
```

---

### 4. Get Schools

Retrieve schools in a district.

**Endpoint:** `GET /getSchools`

**Parameters:**
- `districtId` (required) - District ID
- `limit` (optional, default: 100)

**Example:**
```http
GET /getSchools?districtId=3401200&limit=100
```

**Response:**
```json
{
  "schools": [
    {
      "id": "340120002296",
      "schid": "340120002296",
      "ncessch": "340120002296",
      "name": "Science Park High School",
      "districtId": "3401200",
      "districtName": "Newark Public School District",
      "stateCode": "NJ",
      "stateName": "New Jersey",
      "address": "260 Norfolk St",
      "city": "Newark",
      "zip": "07103",
      "phone": "(973) 555-1234",
      "gradeLevel": "09-12",
      "schoolType": "Regular school"
    }
  ],
  "total": 67
}
```

---

### 5. Search Schools

Search for schools by name.

**Endpoint:** `GET /searchSchools`

**Parameters:**
- `q` (required) - Search query
- `state` (optional) - Filter by state
- `districtId` (optional) - Filter by district
- `limit` (optional, default: 20)

**Example:**
```http
GET /searchSchools?q=science&state=NJ
```

**Response:**
```json
{
  "schools": [...],
  "total": 15,
  "query": "science",
  "state": "NJ"
}
```

---

### 6. Get Single School

Get full details for a specific school.

**Endpoint:** `GET /getSchool`

**Parameters:**
- `id` (required) - School ID (schid or ncessch)

**Example:**
```http
GET /getSchool?id=340120002296
```

**Response:**
```json
{
  "school": {
    "id": "340120002296",
    "name": "Science Park High School",
    "districtId": "3401200",
    "districtName": "Newark Public School District",
    "stateCode": "NJ",
    "stateName": "New Jersey",
    "address": "260 Norfolk St",
    "city": "Newark",
    "zip": "07103",
    "phone": "(973) 555-1234",
    "gradeLevel": "09-12",
    "schoolType": "Regular school",
    "website": "https://sciencepark.nps.k12.nj.us"
  }
}
```

---

### 7. Get Single District

Get full details for a specific district.

**Endpoint:** `GET /getDistrict`

**Parameters:**
- `id` (required) - District ID

**Example:**
```http
GET /getDistrict?id=3401200
```

**Response:**
```json
{
  "district": {
    "id": "3401200",
    "name": "Newark Public School District",
    "stateCode": "NJ",
    "stateName": "New Jersey",
    "schoolCount": 67
  }
}
```

---

## 📚 Programs API

### 1. Get Programs

Retrieve curated high school programs from database.

**Endpoint:** `GET /getPrograms`

**Parameters:**
- `limit` (optional, default: 50, max: 100)
- `programType` (optional) - Filter by type
- `cost` (optional) - Filter: "free" or "paid"

**Program Types:**
- `pre-college`
- `research`
- `STEM program`
- `internship`
- `summer course`
- `arts program`
- `humanities program`
- `leadership program`
- `workshop`
- `volunteering`

**Example:**
```http
GET /getPrograms?programType=STEM program&cost=free&limit=20
```

**Response:**
```json
{
  "programs": [
    {
      "id": "mit_research_science_institute",
      "program_name": "MIT Research Science Institute (RSI)",
      "organization": "Massachusetts Institute of Technology",
      "program_type": "research",
      "description": "Six-week summer research program...",
      "grade_eligibility": "11th grade",
      "location": "Cambridge, MA",
      "cost": "Free (fully funded)",
      "deadline": "January 2026",
      "application_requirements": "Transcript, essays, recommendations, PSAT scores",
      "selectivity": "Highly selective (<5%)",
      "duration": "6 weeks",
      "website_url": "https://www.cee.org/programs/rsi",
      "contact_email": "rsi@cee.org",
      "additional_info": "Housing and meals provided",
      "extraction_confidence": "high"
    }
  ],
  "total": 20,
  "filters": {
    "programType": "STEM program",
    "cost": "free"
  }
}
```

**iOS Example:**
```swift
func getPrograms(type: String? = nil, cost: String? = nil) async throws -> [Program] {
    var components = URLComponents(string: "\(baseURL)/getPrograms")!
    var items: [URLQueryItem] = [URLQueryItem(name: "limit", value: "100")]
    
    if let type = type {
        items.append(URLQueryItem(name: "programType", value: type))
    }
    if let cost = cost {
        items.append(URLQueryItem(name: "cost", value: cost))
    }
    
    components.queryItems = items
    let (data, _) = try await URLSession.shared.data(from: components.url!)
    let response = try JSONDecoder().decode(ProgramsResponse.self, from: data)
    return response.programs
}
```

---

### 2. Search Programs (Live Search)

Real-time program search using Exa + Claude AI.

**Endpoint:** `POST /searchPrograms`

**Body:**
```json
{
  "query": "MIT engineering summer programs for high school"
}
```

**Response:**
```json
{
  "programs": [...],
  "total": 5,
  "query": "MIT engineering summer programs for high school"
}
```

**Note:** Takes 30-60 seconds (live web search + AI extraction)

**iOS Example:**
```swift
func searchPrograms(query: String) async throws -> [Program] {
    let url = URL(string: "\(baseURL)/searchPrograms")!
    var request = URLRequest(url: url)
    request.httpMethod = "POST"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    
    let body = ["query": query]
    request.httpBody = try JSONEncoder().encode(body)
    
    let (data, _) = try await URLSession.shared.data(for: request)
    let response = try JSONDecoder().decode(ProgramsResponse.self, from: data)
    return response.programs
}
```

---

## 🤖 AI Guidance API

### Chat Guidance

AI-powered college counseling chat.

**Endpoint:** `POST /guidance`

**Rate Limit:** 20 requests per minute per user

**Body:**
```json
{
  "messages": [
    {
      "role": "user",
      "content": "What should I major in for a career in AI?"
    }
  ]
}
```

**Response:**
```json
{
  "response": "For a career in AI, I recommend majoring in...",
  "usage": {
    "input_tokens": 150,
    "output_tokens": 300
  }
}
```

---

## 📊 Data Models

### iOS Swift Models

```swift
// College Model
struct College: Identifiable, Codable {
    let id: String
    let name: String
    let state: String?
    let city: String?
    let ownership: String?
    let admissionRate: Double?
    let avgCost: Int?
    let medianEarnings: Int?
    let studentSize: Int?
    let majors: [String]?
    let website: String?
    let logoUrl: String?
    
    // AI Fields (optional)
    let matchScore: Int?
    let matchCategory: String?
    let matchReason: String?
    let keyStrengths: [String]?
    let careerAlignment: String?
    let considerations: String?
    let aiEstimatedCost: String?
    let aiFinancialAid: Bool?
}

// State Model
struct State: Identifiable, Codable {
    let id: String { stateCode }
    let stateCode: String
    let stateName: String
    let districtCount: Int
    let schoolCount: Int
}

// District Model
struct District: Identifiable, Codable {
    let id: String
    let name: String
    let stateCode: String
    let stateName: String
    let schoolCount: Int
}

// School Model
struct School: Identifiable, Codable {
    let id: String
    let schid: String
    let ncessch: String?
    let name: String
    let districtId: String
    let districtName: String
    let stateCode: String
    let stateName: String
    let address: String?
    let city: String?
    let zip: String?
    let phone: String?
    let gradeLevel: String?
    let schoolType: String?
    let website: String?
}

// Program Model
struct Program: Identifiable, Codable {
    let id: String
    let programName: String
    let organization: String
    let programType: String
    let description: String
    let gradeEligibility: String
    let location: String
    let cost: String
    let deadline: String
    let applicationRequirements: String
    let selectivity: String
    let duration: String
    let websiteUrl: String
    let contactEmail: String?
    let additionalInfo: String?
    let extractionConfidence: String
    
    enum CodingKeys: String, CodingKey {
        case id
        case programName = "program_name"
        case organization
        case programType = "program_type"
        case description
        case gradeEligibility = "grade_eligibility"
        case location, cost, deadline
        case applicationRequirements = "application_requirements"
        case selectivity, duration
        case websiteUrl = "website_url"
        case contactEmail = "contact_email"
        case additionalInfo = "additional_info"
        case extractionConfidence = "extraction_confidence"
    }
}
```

---

## ⚠️ Error Handling

All endpoints return errors in this format:

```json
{
  "error": "error_code",
  "detail": "Human-readable error message"
}
```

**Common Error Codes:**
- `invalid_request` - Missing or invalid parameters
- `not_found` - Resource not found
- `unauthorized` - Missing or invalid authentication
- `internal_error` - Server error
- `rate_limit_exceeded` - Too many requests

**iOS Error Handling:**
```swift
do {
    let colleges = try await service.getRecommendedColleges()
} catch {
    if let httpResponse = (error as NSError).userInfo[NSURLErrorKey] as? HTTPURLResponse {
        switch httpResponse.statusCode {
        case 400: print("Invalid request")
        case 401: print("Authentication required")
        case 404: print("Not found")
        case 500: print("Server error")
        default: print("Unknown error")
        }
    }
}
```

---

## 🔐 Authentication

### Endpoints Requiring Auth
- `/recommendedColleges` - Requires Firebase Auth token

### How to Authenticate
```swift
guard let user = Auth.auth().currentUser else { return }
let idToken = try await user.getIDToken()

var request = URLRequest(url: url)
request.setValue("Bearer \(idToken)", forHTTPHeaderField: "Authorization")
```

---

## 🚀 Performance

| Endpoint | Typical Response Time |
|----------|----------------------|
| `/recommendedColleges` (AI) | 5-10 seconds |
| `/searchColleges` (Algolia) | <500ms |
| `/getStates` | <200ms |
| `/getDistricts` | <500ms |
| `/searchDistricts` | <500ms |
| `/getSchools` | <1 second |
| `/searchSchools` | <500ms |
| `/getPrograms` | <500ms |
| `/searchPrograms` (Live) | 30-60 seconds |

---

## 📝 Notes

1. All `GET` endpoints support CORS for web/mobile access
2. Firestore queries are indexed for fast performance
3. AI endpoints have automatic fallbacks for reliability
4. Rate limiting applied to guidance endpoint only
5. All responses use camelCase in iOS, snake_case in raw API

---

**For complete integration guides, see:**
- `IOS_IMPLEMENTATION_PLAN.md` - Schools/Districts
- `IOS_PROGRAMS_INTEGRATION.md` - Programs

**Questions?** Check function logs: `firebase functions:log`



