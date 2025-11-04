# 🎓 iOS Programs Integration Guide

Complete guide to integrate the High School Programs feature into your iOS app.

---

## 📡 API Endpoints

### Base URL
```
https://us-central1-journey-4070e.cloudfunctions.net
```

### 1. Get Programs (Browse Curated List)
**Endpoint:** `GET /getPrograms`

**Query Parameters:**
- `limit` (optional, default: 50, max: 100) - Number of programs to return
- `programType` (optional) - Filter by type: `pre-college`, `research`, `STEM program`, `internship`, `summer course`, `arts program`, etc.
- `cost` (optional) - Filter by cost: `free`, `paid`

**Example Requests:**
```swift
// Get all programs (first 50)
GET /getPrograms

// Get free programs
GET /getPrograms?cost=free&limit=20

// Get STEM programs
GET /getPrograms?programType=STEM program&limit=30

// Get research internships
GET /getPrograms?programType=research
```

**Response:**
```json
{
  "programs": [
    {
      "id": "stanford_summer_institutes",
      "program_name": "Stanford Pre-Collegiate Summer Institutes",
      "organization": "Stanford University",
      "program_type": "pre-college",
      "description": "Students experience Stanford's campus...",
      "grade_eligibility": "9th-12th",
      "location": "Stanford, CA",
      "cost": "$8,000-$12,000",
      "deadline": "March 15, 2025",
      "application_requirements": "Transcript, essays, letter of recommendation",
      "selectivity": "Selective (10-30%)",
      "duration": "2-3 weeks",
      "website_url": "https://summer.stanford.edu",
      "contact_email": "summer@stanford.edu",
      "additional_info": "Housing and meals included",
      "extraction_confidence": "high"
    }
  ],
  "total": 25,
  "filters": {
    "programType": null,
    "cost": "free"
  }
}
```

### 2. Search Programs (Live Search - Optional)
**Endpoint:** `POST /searchPrograms`

**Note:** This performs a live Exa + Claude search. It's slower (30-60s) but finds new programs.

**Request Body:**
```json
{
  "query": "MIT engineering programs for high school"
}
```

---

## 📱 iOS Implementation

### Step 1: Data Models

```swift
// Models/Program.swift

import Foundation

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
        case location
        case cost
        case deadline
        case applicationRequirements = "application_requirements"
        case selectivity
        case duration
        case websiteUrl = "website_url"
        case contactEmail = "contact_email"
        case additionalInfo = "additional_info"
        case extractionConfidence = "extraction_confidence"
    }
    
    // Computed properties for display
    var isFree: Bool {
        cost.lowercased().contains("free")
    }
    
    var hasStipend: Bool {
        cost.lowercased().contains("stipend")
    }
    
    var isVirtual: Bool {
        location.lowercased().contains("virtual")
    }
    
    var isHighlySelective: Bool {
        selectivity.lowercased().contains("highly selective")
    }
    
    var programTypeIcon: String {
        switch programType.lowercased() {
        case "research": return "flask.fill"
        case "internship": return "briefcase.fill"
        case "pre-college": return "building.columns.fill"
        case "stem program": return "atom"
        case "arts program": return "paintbrush.fill"
        case "summer course": return "sun.max.fill"
        case "leadership program": return "person.3.fill"
        default: return "star.fill"
        }
    }
}

struct ProgramsResponse: Codable {
    let programs: [Program]
    let total: Int
    let filters: Filters?
    
    struct Filters: Codable {
        let programType: String?
        let cost: String?
    }
}
```

### Step 2: Service Layer

```swift
// Services/ProgramsService.swift

import Foundation

class ProgramsService {
    static let shared = ProgramsService()
    
    private let baseURL = "https://us-central1-journey-4070e.cloudfunctions.net"
    
    private init() {}
    
    enum ServiceError: Error {
        case invalidURL
        case networkError(Error)
        case decodingError(Error)
        case serverError(String)
    }
    
    // MARK: - Get Programs
    
    func getPrograms(
        limit: Int = 50,
        programType: String? = nil,
        cost: String? = nil
    ) async throws -> [Program] {
        var components = URLComponents(string: "\(baseURL)/getPrograms")!
        
        var queryItems: [URLQueryItem] = [
            URLQueryItem(name: "limit", value: "\(limit)")
        ]
        
        if let programType = programType {
            queryItems.append(URLQueryItem(name: "programType", value: programType))
        }
        
        if let cost = cost {
            queryItems.append(URLQueryItem(name: "cost", value: cost))
        }
        
        components.queryItems = queryItems
        
        guard let url = components.url else {
            throw ServiceError.invalidURL
        }
        
        do {
            let (data, response) = try await URLSession.shared.data(from: url)
            
            guard let httpResponse = response as? HTTPURLResponse else {
                throw ServiceError.serverError("Invalid response")
            }
            
            guard httpResponse.statusCode == 200 else {
                throw ServiceError.serverError("Status code: \(httpResponse.statusCode)")
            }
            
            let programsResponse = try JSONDecoder().decode(ProgramsResponse.self, from: data)
            return programsResponse.programs
            
        } catch let error as DecodingError {
            throw ServiceError.decodingError(error)
        } catch {
            throw ServiceError.networkError(error)
        }
    }
    
    // MARK: - Convenience Methods
    
    func getAllPrograms() async throws -> [Program] {
        return try await getPrograms(limit: 100)
    }
    
    func getFreePrograms() async throws -> [Program] {
        return try await getPrograms(limit: 100, cost: "free")
    }
    
    func getSTEMPrograms() async throws -> [Program] {
        return try await getPrograms(limit: 100, programType: "STEM program")
    }
    
    func getResearchPrograms() async throws -> [Program] {
        return try await getPrograms(limit: 100, programType: "research")
    }
    
    func getInternships() async throws -> [Program] {
        return try await getPrograms(limit: 100, programType: "internship")
    }
}
```

### Step 3: ViewModel

```swift
// ViewModels/ProgramsViewModel.swift

import Foundation

@MainActor
class ProgramsViewModel: ObservableObject {
    @Published var programs: [Program] = []
    @Published var filteredPrograms: [Program] = []
    @Published var isLoading = false
    @Published var errorMessage: String?
    
    @Published var selectedType: String? = nil
    @Published var showOnlyFree = false
    @Published var searchText = ""
    
    private let service = ProgramsService.shared
    
    func loadPrograms() async {
        isLoading = true
        errorMessage = nil
        
        do {
            programs = try await service.getAllPrograms()
            applyFilters()
        } catch {
            errorMessage = "Failed to load programs: \(error.localizedDescription)"
        }
        
        isLoading = false
    }
    
    func applyFilters() {
        var result = programs
        
        // Filter by type
        if let type = selectedType {
            result = result.filter { $0.programType == type }
        }
        
        // Filter by cost
        if showOnlyFree {
            result = result.filter { $0.isFree }
        }
        
        // Search filter
        if !searchText.isEmpty {
            result = result.filter { program in
                program.programName.localizedCaseInsensitiveContains(searchText) ||
                program.organization.localizedCaseInsensitiveContains(searchText) ||
                program.description.localizedCaseInsensitiveContains(searchText)
            }
        }
        
        filteredPrograms = result
    }
    
    var programTypes: [String] {
        Array(Set(programs.map { $0.programType })).sorted()
    }
}
```

### Step 4: UI Views

```swift
// Views/ProgramsListView.swift

import SwiftUI

struct ProgramsListView: View {
    @StateObject private var viewModel = ProgramsViewModel()
    
    var body: some View {
        NavigationView {
            ZStack {
                if viewModel.isLoading {
                    ProgressView("Loading programs...")
                } else if let error = viewModel.errorMessage {
                    VStack(spacing: 16) {
                        Image(systemName: "exclamationmark.triangle")
                            .font(.system(size: 50))
                            .foregroundColor(.red)
                        Text(error)
                            .multilineTextAlignment(.center)
                        Button("Retry") {
                            Task {
                                await viewModel.loadPrograms()
                            }
                        }
                        .buttonStyle(.bordered)
                    }
                    .padding()
                } else {
                    List {
                        // Filters Section
                        Section {
                            HStack {
                                Text("Show only free")
                                Spacer()
                                Toggle("", isOn: $viewModel.showOnlyFree)
                                    .onChange(of: viewModel.showOnlyFree) { _ in
                                        viewModel.applyFilters()
                                    }
                            }
                            
                            Picker("Program Type", selection: $viewModel.selectedType) {
                                Text("All Types").tag(nil as String?)
                                ForEach(viewModel.programTypes, id: \.self) { type in
                                    Text(type).tag(type as String?)
                                }
                            }
                            .onChange(of: viewModel.selectedType) { _ in
                                viewModel.applyFilters()
                            }
                        } header: {
                            Text("Filters")
                        }
                        
                        // Programs List
                        Section {
                            ForEach(viewModel.filteredPrograms) { program in
                                NavigationLink(destination: ProgramDetailView(program: program)) {
                                    ProgramRowView(program: program)
                                }
                            }
                        } header: {
                            Text("\(viewModel.filteredPrograms.count) Programs")
                        }
                    }
                    .searchable(text: $viewModel.searchText, prompt: "Search programs")
                    .onChange(of: viewModel.searchText) { _ in
                        viewModel.applyFilters()
                    }
                }
            }
            .navigationTitle("Programs")
            .task {
                await viewModel.loadPrograms()
            }
        }
    }
}

// Program Row
struct ProgramRowView: View {
    let program: Program
    
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Image(systemName: program.programTypeIcon)
                    .foregroundColor(.blue)
                Text(program.programName)
                    .font(.headline)
                Spacer()
                if program.isFree {
                    Text("FREE")
                        .font(.caption)
                        .fontWeight(.bold)
                        .foregroundColor(.white)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background(Color.green)
                        .cornerRadius(8)
                }
            }
            
            Text(program.organization)
                .font(.subheadline)
                .foregroundColor(.secondary)
            
            Text(program.description)
                .font(.caption)
                .foregroundColor(.secondary)
                .lineLimit(2)
            
            HStack {
                Label(program.location, systemImage: "location.fill")
                Spacer()
                Label(program.deadline, systemImage: "calendar")
            }
            .font(.caption)
            .foregroundColor(.secondary)
        }
        .padding(.vertical, 4)
    }
}

// Program Detail View
struct ProgramDetailView: View {
    let program: Program
    @Environment(\.openURL) var openURL
    
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                // Header
                VStack(alignment: .leading, spacing: 8) {
                    Text(program.programName)
                        .font(.title)
                        .fontWeight(.bold)
                    
                    Text(program.organization)
                        .font(.title3)
                        .foregroundColor(.secondary)
                    
                    HStack {
                        TagView(text: program.programType, color: .blue)
                        if program.isFree {
                            TagView(text: "FREE", color: .green)
                        }
                        if program.isHighlySelective {
                            TagView(text: "Competitive", color: .orange)
                        }
                    }
                }
                
                Divider()
                
                // Description
                InfoSection(title: "About", content: program.description)
                
                // Details Grid
                LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 16) {
                    InfoCard(icon: "dollarsign.circle", title: "Cost", value: program.cost)
                    InfoCard(icon: "calendar", title: "Deadline", value: program.deadline)
                    InfoCard(icon: "clock", title: "Duration", value: program.duration)
                    InfoCard(icon: "location", title: "Location", value: program.location)
                    InfoCard(icon: "person.2", title: "Eligibility", value: program.gradeEligibility)
                    InfoCard(icon: "chart.bar", title: "Selectivity", value: program.selectivity)
                }
                
                if program.applicationRequirements != "Not specified" {
                    InfoSection(title: "Requirements", content: program.applicationRequirements)
                }
                
                if let additionalInfo = program.additionalInfo, additionalInfo != "Not specified" {
                    InfoSection(title: "Additional Info", content: additionalInfo)
                }
                
                // Action Buttons
                VStack(spacing: 12) {
                    Button(action: {
                        if let url = URL(string: program.websiteUrl) {
                            openURL(url)
                        }
                    }) {
                        Label("Visit Website", systemImage: "safari")
                            .frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.borderedProminent)
                    
                    if let email = program.contactEmail, email != "Not specified" {
                        Button(action: {
                            if let url = URL(string: "mailto:\(email)") {
                                openURL(url)
                            }
                        }) {
                            Label("Contact via Email", systemImage: "envelope")
                                .frame(maxWidth: .infinity)
                        }
                        .buttonStyle(.bordered)
                    }
                }
            }
            .padding()
        }
        .navigationTitle("Program Details")
        .navigationBarTitleDisplayMode(.inline)
    }
}

// Helper Views
struct TagView: View {
    let text: String
    let color: Color
    
    var body: some View {
        Text(text)
            .font(.caption)
            .fontWeight(.semibold)
            .foregroundColor(.white)
            .padding(.horizontal, 12)
            .padding(.vertical, 6)
            .background(color)
            .cornerRadius(12)
    }
}

struct InfoSection: View {
    let title: String
    let content: String
    
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title)
                .font(.headline)
            Text(content)
                .font(.body)
                .foregroundColor(.secondary)
        }
    }
}

struct InfoCard: View {
    let icon: String
    let title: String
    let value: String
    
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Image(systemName: icon)
                    .foregroundColor(.blue)
                Text(title)
                    .font(.caption)
                    .foregroundColor(.secondary)
            }
            Text(value)
                .font(.subheadline)
                .fontWeight(.medium)
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color(UIColor.secondarySystemBackground))
        .cornerRadius(12)
    }
}
```

---

## 🧪 Testing

```swift
// Test in your app:

struct ContentView: View {
    var body: some View {
        ProgramsListView()
    }
}
```

---

## 📊 Available Data

**100 programs total** including:
- Stanford, MIT, Harvard, Princeton, Columbia
- Carnegie Mellon (16 programs!)
- NASA internships
- Free STEM programs
- Research opportunities
- Pre-college courses
- Arts and writing programs

**Program Types:**
- `pre-college` (34)
- `STEM program` (29)
- `summer course` (10)
- `research` (8)
- `arts program` (7)
- `internship` (7)
- `humanities program` (2)
- `workshop` (2)
- `volunteering` (1)

**Cost Breakdown:**
- 25 free programs
- 16 paid programs
- 2 with stipends
- 57 not specified

---

## 🚀 Next Steps

1. Add ProgramsListView to your navigation
2. Customize colors/styling to match your app
3. Add favorites/bookmarking feature
4. Implement notifications for deadlines
5. Add sharing functionality

---

## 💡 Tips

- Cache programs locally for offline access
- Add pull-to-refresh
- Implement pagination if needed
- Consider adding filters for location/state
- Add deadline reminders using UserNotifications

**Programs are updated and ready to use! 🎉**

