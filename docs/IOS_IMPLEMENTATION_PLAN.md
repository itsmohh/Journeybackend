# 📱 iOS School Selection - Complete Implementation Plan

**Estimated Time:** 45-60 minutes  
**Difficulty:** Intermediate

---

## 🎯 Overview

### What We're Building:
A 3-step school selection flow in your signup process:
```
State Picker → District Search → School Search → Grade Selection → Signup Complete
```

### Architecture:
```
User Interface (SwiftUI)
       ↓
SchoolService (API Client)
       ↓
Your Cloud Functions
       ↓
Firestore Database
```

---

## 📋 Implementation Steps

### **Phase 1: Data Models** (5 min)
### **Phase 2: API Service** (10 min)
### **Phase 3: School Selection UI** (20 min)
### **Phase 4: Signup Integration** (10 min)
### **Phase 5: Testing** (5 min)

---

## 🚀 Phase 1: Data Models

### Step 1.1: Create `Models/SchoolModels.swift`

**Location:** `Journey/Models/SchoolModels.swift`

```swift
// Journey/Models/SchoolModels.swift

import Foundation

// MARK: - State Model
struct State: Identifiable, Codable, Hashable {
    let code: String
    let name: String
    
    var id: String { code }
}

struct StateResponse: Codable {
    let states: [State]
    let total: Int
}

// MARK: - District Model
struct District: Identifiable, Codable, Hashable {
    let leaid: String
    let name: String
    let stateCode: String
    let stateName: String
    let stateLeaid: String?
    
    var id: String { leaid }
    
    // For display
    var displayName: String {
        return name
    }
}

struct DistrictResponse: Codable {
    let districts: [District]
    let total: Int
    let state: String
}

// MARK: - School Model
struct School: Identifiable, Codable, Hashable {
    let ncessch: String
    let name: String
    let districtId: String
    let districtName: String
    let stateCode: String
    let stateName: String
    let stSchid: String?
    let address: String?
    let city: String?
    let state: String?
    let zip: String?
    let phone: String?
    let website: String?
    let type: String?
    let gradeLow: Int?
    let gradeHigh: Int?
    let level: String?
    
    var id: String { ncessch }
    
    // For display
    var fullAddress: String {
        var parts: [String] = []
        if let address = address, !address.isEmpty { parts.append(address) }
        if let city = city, !city.isEmpty { parts.append(city) }
        if let state = state, !state.isEmpty { parts.append(state) }
        if let zip = zip, !zip.isEmpty { parts.append(zip) }
        return parts.joined(separator: ", ")
    }
    
    var gradeRange: String {
        if let low = gradeLow, let high = gradeHigh {
            return "Grades \(low)-\(high)"
        }
        return "High School"
    }
}

struct SchoolResponse: Codable {
    let schools: [School]
    let total: Int
    let district: String
}

// MARK: - User School Info (What gets saved to Firestore)
struct UserSchoolInfo: Codable {
    let schoolId: String
    let schoolName: String
    let districtId: String
    let districtName: String
    let stateCode: String
    let stateName: String
    let gradeLevel: Int  // 9, 10, 11, or 12
    
    // For Firestore
    var dictionary: [String: Any] {
        return [
            "schoolId": schoolId,
            "schoolName": schoolName,
            "districtId": districtId,
            "districtName": districtName,
            "stateCode": stateCode,
            "stateName": stateName,
            "gradeLevel": gradeLevel
        ]
    }
}
```

**✅ Checkpoint:** Models created. These define your data structure.

---

## 🌐 Phase 2: API Service

### Step 2.1: Create `Services/SchoolService.swift`

**Location:** `Journey/Services/SchoolService.swift`

```swift
// Journey/Services/SchoolService.swift

import Foundation

enum SchoolServiceError: Error {
    case invalidURL
    case networkError(Error)
    case decodingError(Error)
    case serverError(String)
    
    var localizedDescription: String {
        switch self {
        case .invalidURL:
            return "Invalid URL"
        case .networkError(let error):
            return "Network error: \(error.localizedDescription)"
        case .decodingError(let error):
            return "Data error: \(error.localizedDescription)"
        case .serverError(let message):
            return "Server error: \(message)"
        }
    }
}

class SchoolService {
    static let shared = SchoolService()
    
    // Your Cloud Functions base URL
    private let baseURL = "https://us-central1-journey-4070e.cloudfunctions.net"
    
    // Alternative URLs (if using new deployment)
    private let getStatesURL = "https://getstates-mysdtl3f2q-uc.a.run.app"
    private let getDistrictsURL = "https://getdistricts-mysdtl3f2q-uc.a.run.app"
    private let getSchoolsURL = "https://getschools-mysdtl3f2q-uc.a.run.app"
    
    private init() {}
    
    // MARK: - Get All States
    
    func getStates() async throws -> [State] {
        guard let url = URL(string: getStatesURL) else {
            throw SchoolServiceError.invalidURL
        }
        
        do {
            let (data, response) = try await URLSession.shared.data(from: url)
            
            guard let httpResponse = response as? HTTPURLResponse else {
                throw SchoolServiceError.serverError("Invalid response")
            }
            
            guard httpResponse.statusCode == 200 else {
                throw SchoolServiceError.serverError("Status code: \(httpResponse.statusCode)")
            }
            
            let stateResponse = try JSONDecoder().decode(StateResponse.self, from: data)
            return stateResponse.states
            
        } catch let error as DecodingError {
            throw SchoolServiceError.decodingError(error)
        } catch let error as SchoolServiceError {
            throw error
        } catch {
            throw SchoolServiceError.networkError(error)
        }
    }
    
    // MARK: - Get Districts by State
    
    func getDistricts(state: String) async throws -> [District] {
        var components = URLComponents(string: getDistrictsURL)
        components?.queryItems = [
            URLQueryItem(name: "state", value: state.uppercased())
        ]
        
        guard let url = components?.url else {
            throw SchoolServiceError.invalidURL
        }
        
        do {
            let (data, response) = try await URLSession.shared.data(from: url)
            
            guard let httpResponse = response as? HTTPURLResponse else {
                throw SchoolServiceError.serverError("Invalid response")
            }
            
            guard httpResponse.statusCode == 200 else {
                throw SchoolServiceError.serverError("Status code: \(httpResponse.statusCode)")
            }
            
            let districtResponse = try JSONDecoder().decode(DistrictResponse.self, from: data)
            return districtResponse.districts
            
        } catch let error as DecodingError {
            throw SchoolServiceError.decodingError(error)
        } catch let error as SchoolServiceError {
            throw error
        } catch {
            throw SchoolServiceError.networkError(error)
        }
    }
    
    // MARK: - Get Schools by District
    
    func getSchools(district: String) async throws -> [School] {
        var components = URLComponents(string: getSchoolsURL)
        components?.queryItems = [
            URLQueryItem(name: "district", value: district),
            URLQueryItem(name: "limit", value: "500")
        ]
        
        guard let url = components?.url else {
            throw SchoolServiceError.invalidURL
        }
        
        do {
            let (data, response) = try await URLSession.shared.data(from: url)
            
            guard let httpResponse = response as? HTTPURLResponse else {
                throw SchoolServiceError.serverError("Invalid response")
            }
            
            guard httpResponse.statusCode == 200 else {
                throw SchoolServiceError.serverError("Status code: \(httpResponse.statusCode)")
            }
            
            let schoolResponse = try JSONDecoder().decode(SchoolResponse.self, from: data)
            return schoolResponse.schools
            
        } catch let error as DecodingError {
            throw SchoolServiceError.decodingError(error)
        } catch let error as SchoolServiceError {
            throw error
        } catch {
            throw SchoolServiceError.networkError(error)
        }
    }
}
```

**✅ Checkpoint:** API service created. Can now fetch data from backend.

---

## 🎨 Phase 3: School Selection UI

### Step 3.1: Create `Views/SchoolSelectionView.swift`

**Location:** `Journey/Views/SchoolSelectionView.swift`

```swift
// Journey/Views/SchoolSelectionView.swift

import SwiftUI

struct SchoolSelectionView: View {
    @Environment(\.dismiss) var dismiss
    @StateObject private var viewModel = SchoolSelectionViewModel()
    @Binding var selectedSchoolInfo: UserSchoolInfo?
    
    var body: some View {
        NavigationStack {
            Form {
                // STEP 1: State Selection
                Section {
                    if viewModel.isLoadingStates {
                        HStack {
                            ProgressView()
                            Text("Loading states...")
                                .foregroundColor(.secondary)
                        }
                    } else {
                        Picker("State", selection: $viewModel.selectedState) {
                            Text("Select a state").tag(nil as State?)
                            ForEach(viewModel.states) { state in
                                Text(state.name).tag(state as State?)
                            }
                        }
                        .pickerStyle(.menu)
                    }
                } header: {
                    Text("Step 1: Select Your State")
                } footer: {
                    if viewModel.selectedState != nil {
                        Text("✓ State selected")
                            .foregroundColor(.green)
                    }
                }
                
                // STEP 2: District Selection
                if viewModel.selectedState != nil {
                    Section {
                        if viewModel.isLoadingDistricts {
                            HStack {
                                ProgressView()
                                Text("Loading districts...")
                                    .foregroundColor(.secondary)
                            }
                        } else if viewModel.districts.isEmpty {
                            Text("No districts found")
                                .foregroundColor(.secondary)
                        } else {
                            NavigationLink {
                                DistrictSearchView(
                                    districts: viewModel.districts,
                                    selectedDistrict: $viewModel.selectedDistrict
                                )
                            } label: {
                                HStack {
                                    VStack(alignment: .leading, spacing: 4) {
                                        Text("School District")
                                            .font(.subheadline)
                                            .foregroundColor(.secondary)
                                        
                                        if let district = viewModel.selectedDistrict {
                                            Text(district.name)
                                                .font(.body)
                                        } else {
                                            Text("Tap to select")
                                                .foregroundColor(.blue)
                                        }
                                    }
                                    Spacer()
                                    Text("\(viewModel.districts.count) available")
                                        .font(.caption)
                                        .foregroundColor(.secondary)
                                }
                            }
                        }
                    } header: {
                        Text("Step 2: Select Your School District")
                    } footer: {
                        if viewModel.selectedDistrict != nil {
                            Text("✓ District selected")
                                .foregroundColor(.green)
                        }
                    }
                }
                
                // STEP 3: School Selection
                if viewModel.selectedDistrict != nil {
                    Section {
                        if viewModel.isLoadingSchools {
                            HStack {
                                ProgressView()
                                Text("Loading schools...")
                                    .foregroundColor(.secondary)
                            }
                        } else if viewModel.schools.isEmpty {
                            Text("No schools found")
                                .foregroundColor(.secondary)
                        } else {
                            NavigationLink {
                                SchoolSearchView(
                                    schools: viewModel.schools,
                                    selectedSchool: $viewModel.selectedSchool
                                )
                            } label: {
                                HStack {
                                    VStack(alignment: .leading, spacing: 4) {
                                        Text("High School")
                                            .font(.subheadline)
                                            .foregroundColor(.secondary)
                                        
                                        if let school = viewModel.selectedSchool {
                                            Text(school.name)
                                                .font(.body)
                                            if !school.fullAddress.isEmpty {
                                                Text(school.fullAddress)
                                                    .font(.caption)
                                                    .foregroundColor(.secondary)
                                            }
                                        } else {
                                            Text("Tap to select")
                                                .foregroundColor(.blue)
                                        }
                                    }
                                    Spacer()
                                    Text("\(viewModel.schools.count) available")
                                        .font(.caption)
                                        .foregroundColor(.secondary)
                                }
                            }
                        }
                    } header: {
                        Text("Step 3: Select Your High School")
                    } footer: {
                        if viewModel.selectedSchool != nil {
                            Text("✓ School selected")
                                .foregroundColor(.green)
                        }
                    }
                }
                
                // STEP 4: Grade Level Selection
                if viewModel.selectedSchool != nil {
                    Section {
                        Picker("Current Grade", selection: $viewModel.selectedGrade) {
                            ForEach(9...12, id: \.self) { grade in
                                Text("Grade \(grade)").tag(grade)
                            }
                        }
                        .pickerStyle(.segmented)
                    } header: {
                        Text("Step 4: Select Your Current Grade")
                    } footer: {
                        Text("✓ All steps complete!")
                            .foregroundColor(.green)
                    }
                }
            }
            .navigationTitle("School Information")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        dismiss()
                    }
                }
                
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") {
                        if let schoolInfo = viewModel.createSchoolInfo() {
                            selectedSchoolInfo = schoolInfo
                            dismiss()
                        }
                    }
                    .disabled(!viewModel.isComplete)
                    .fontWeight(.semibold)
                }
            }
            .task {
                await viewModel.loadStates()
            }
            .alert("Error", isPresented: $viewModel.showError) {
                Button("OK", role: .cancel) { }
            } message: {
                Text(viewModel.errorMessage)
            }
        }
    }
}

// MARK: - View Model

@MainActor
class SchoolSelectionViewModel: ObservableObject {
    @Published var states: [State] = []
    @Published var districts: [District] = []
    @Published var schools: [School] = []
    
    @Published var selectedState: State? = nil {
        didSet {
            if selectedState?.code != oldValue?.code {
                // Clear downstream selections
                selectedDistrict = nil
                selectedSchool = nil
                districts = []
                schools = []
                
                // Load new districts
                if selectedState != nil {
                    Task { await loadDistricts() }
                }
            }
        }
    }
    
    @Published var selectedDistrict: District? = nil {
        didSet {
            if selectedDistrict?.id != oldValue?.id {
                // Clear downstream selections
                selectedSchool = nil
                schools = []
                
                // Load new schools
                if selectedDistrict != nil {
                    Task { await loadSchools() }
                }
            }
        }
    }
    
    @Published var selectedSchool: School? = nil
    @Published var selectedGrade: Int = 9
    
    @Published var isLoadingStates = false
    @Published var isLoadingDistricts = false
    @Published var isLoadingSchools = false
    
    @Published var showError = false
    @Published var errorMessage = ""
    
    var isComplete: Bool {
        selectedState != nil &&
        selectedDistrict != nil &&
        selectedSchool != nil
    }
    
    func loadStates() async {
        isLoadingStates = true
        defer { isLoadingStates = false }
        
        do {
            states = try await SchoolService.shared.getStates()
            print("✅ Loaded \(states.count) states")
        } catch {
            errorMessage = "Failed to load states: \(error.localizedDescription)"
            showError = true
            print("❌ Error loading states: \(error)")
        }
    }
    
    func loadDistricts() async {
        guard let state = selectedState else { return }
        
        isLoadingDistricts = true
        defer { isLoadingDistricts = false }
        
        do {
            districts = try await SchoolService.shared.getDistricts(state: state.code)
            print("✅ Loaded \(districts.count) districts for \(state.code)")
        } catch {
            errorMessage = "Failed to load districts: \(error.localizedDescription)"
            showError = true
            print("❌ Error loading districts: \(error)")
        }
    }
    
    func loadSchools() async {
        guard let district = selectedDistrict else { return }
        
        isLoadingSchools = true
        defer { isLoadingSchools = false }
        
        do {
            schools = try await SchoolService.shared.getSchools(district: district.id)
            print("✅ Loaded \(schools.count) schools for \(district.name)")
        } catch {
            errorMessage = "Failed to load schools: \(error.localizedDescription)"
            showError = true
            print("❌ Error loading schools: \(error)")
        }
    }
    
    func createSchoolInfo() -> UserSchoolInfo? {
        guard let state = selectedState,
              let district = selectedDistrict,
              let school = selectedSchool else {
            return nil
        }
        
        return UserSchoolInfo(
            schoolId: school.id,
            schoolName: school.name,
            districtId: district.id,
            districtName: district.name,
            stateCode: state.code,
            stateName: state.name,
            gradeLevel: selectedGrade
        )
    }
}
```

### Step 3.2: Create `Views/DistrictSearchView.swift`

```swift
// Journey/Views/DistrictSearchView.swift

import SwiftUI

struct DistrictSearchView: View {
    let districts: [District]
    @Binding var selectedDistrict: District?
    @Environment(\.dismiss) var dismiss
    @State private var searchText = ""
    
    var filteredDistricts: [District] {
        if searchText.isEmpty {
            return districts
        }
        return districts.filter { district in
            district.name.localizedCaseInsensitiveContains(searchText)
        }
    }
    
    var body: some View {
        List {
            ForEach(filteredDistricts) { district in
                Button {
                    selectedDistrict = district
                    dismiss()
                } label: {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(district.name)
                            .font(.body)
                            .foregroundColor(.primary)
                        
                        Text(district.stateName)
                            .font(.caption)
                            .foregroundColor(.secondary)
                    }
                    .padding(.vertical, 4)
                }
            }
        }
        .searchable(text: $searchText, prompt: "Search districts")
        .navigationTitle("Select District")
        .navigationBarTitleDisplayMode(.inline)
    }
}
```

### Step 3.3: Create `Views/SchoolSearchView.swift`

```swift
// Journey/Views/SchoolSearchView.swift

import SwiftUI

struct SchoolSearchView: View {
    let schools: [School]
    @Binding var selectedSchool: School?
    @Environment(\.dismiss) var dismiss
    @State private var searchText = ""
    
    var filteredSchools: [School] {
        if searchText.isEmpty {
            return schools
        }
        return schools.filter { school in
            school.name.localizedCaseInsensitiveContains(searchText)
        }
    }
    
    var body: some View {
        List {
            ForEach(filteredSchools) { school in
                Button {
                    selectedSchool = school
                    dismiss()
                } label: {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(school.name)
                            .font(.body)
                            .fontWeight(.medium)
                            .foregroundColor(.primary)
                        
                        if !school.fullAddress.isEmpty {
                            Text(school.fullAddress)
                                .font(.caption)
                                .foregroundColor(.secondary)
                        }
                        
                        HStack {
                            Text(school.gradeRange)
                                .font(.caption2)
                                .foregroundColor(.secondary)
                            
                            if let type = school.type {
                                Text("•")
                                    .foregroundColor(.secondary)
                                Text(type)
                                    .font(.caption2)
                                    .foregroundColor(.secondary)
                            }
                        }
                    }
                    .padding(.vertical, 4)
                }
            }
        }
        .searchable(text: $searchText, prompt: "Search schools")
        .navigationTitle("Select School")
        .navigationBarTitleDisplayMode(.inline)
    }
}
```

**✅ Checkpoint:** All UI components created. Ready to integrate into signup.

---

## 🔗 Phase 4: Signup Integration

### Step 4.1: Update `Views/AuthenticationView.swift`

Add these properties to your AuthenticationView:

```swift
// Add these @State properties
@State private var showingSchoolSelection = false
@State private var selectedSchoolInfo: UserSchoolInfo?
```

Add this button in your signup form (after name/email/password):

```swift
// In your signup form
Section("School Information") {
    Button {
        showingSchoolSelection = true
    } label: {
        HStack {
            VStack(alignment: .leading, spacing: 4) {
                Text("School")
                    .font(.subheadline)
                    .foregroundColor(.secondary)
                
                if let schoolInfo = selectedSchoolInfo {
                    Text(schoolInfo.schoolName)
                        .font(.body)
                        .foregroundColor(.primary)
                    
                    Text("\(schoolInfo.districtName), \(schoolInfo.stateName)")
                        .font(.caption)
                        .foregroundColor(.secondary)
                    
                    Text("Grade \(schoolInfo.gradeLevel)")
                        .font(.caption)
                        .foregroundColor(.secondary)
                } else {
                    Text("Required for signup")
                        .foregroundColor(.red)
                }
            }
            
            Spacer()
            
            Image(systemName: "chevron.right")
                .foregroundColor(.secondary)
        }
    }
}
.sheet(isPresented: $showingSchoolSelection) {
    SchoolSelectionView(selectedSchoolInfo: $selectedSchoolInfo)
}
```

Update your signup validation:

```swift
var canSignUp: Bool {
    !email.isEmpty &&
    !password.isEmpty &&
    !name.isEmpty &&
    selectedSchoolInfo != nil  // ← Add this
}
```

### Step 4.2: Save School Info to Firestore

In your signup function, after creating the user:

```swift
// After user signup succeeds
if let schoolInfo = selectedSchoolInfo {
    try await Firestore.firestore()
        .collection("users")
        .document(user.uid)
        .setData([
            "name": name,
            "email": email,
            "school_info": schoolInfo.dictionary  // ← Save school info
        ], merge: true)
}
```

**✅ Checkpoint:** School selection integrated into signup flow!

---

## 🧪 Phase 5: Testing

### Step 5.1: Test Each Component

**Test 1: States Loading**
```swift
// Run app → Go to signup → Click school selection
// Should see: 54 states in dropdown
// Try: Select "New Jersey"
```

**Test 2: Districts Loading**
```swift
// After selecting NJ
// Should see: "314 available" districts
// Try: Search for "Princeton"
// Should find: Princeton Public School District
```

**Test 3: Schools Loading**
```swift
// After selecting district
// Should see: Schools in that district only
// Try: Search for your school
// Should find: Your high school
```

**Test 4: Complete Flow**
```swift
// Complete all 4 steps
// Should see: Green checkmarks
// Click "Done"
// Should return to signup with school info filled
```

**Test 5: Signup**
```swift
// Complete signup with school info
// Check Firestore: users/{uid}/school_info should exist
```

---

## 📊 Data Flow Diagram

```
┌─────────────────────────────────────────────────────────┐
│                    User Taps "School"                    │
└─────────────────────┬───────────────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────┐
│          SchoolSelectionView Opens                       │
│          ↓                                               │
│     loadStates() called                                  │
└─────────────────────┬───────────────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────┐
│     SchoolService.getStates()                            │
│          ↓                                               │
│     GET https://getstates.../                            │
│          ↓                                               │
│     Returns 54 states                                    │
└─────────────────────┬───────────────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────┐
│     User selects "NJ"                                    │
│          ↓                                               │
│     selectedState = NJ                                   │
│          ↓                                               │
│     loadDistricts() called automatically                 │
└─────────────────────┬───────────────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────┐
│     SchoolService.getDistricts(state: "NJ")              │
│          ↓                                               │
│     GET https://getdistricts...?state=NJ                 │
│          ↓                                               │
│     Returns 314 NJ districts                             │
└─────────────────────┬───────────────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────┐
│     User selects "Princeton Public School District"      │
│          ↓                                               │
│     selectedDistrict = Princeton                         │
│          ↓                                               │
│     loadSchools() called automatically                   │
└─────────────────────┬───────────────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────┐
│     SchoolService.getSchools(district: "3413410")        │
│          ↓                                               │
│     GET https://getschools...?district=3413410           │
│          ↓                                               │
│     Returns schools in Princeton                         │
└─────────────────────┬───────────────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────┐
│     User selects "Princeton High School"                 │
│          ↓                                               │
│     User selects "Grade 11"                              │
│          ↓                                               │
│     Taps "Done"                                          │
└─────────────────────┬───────────────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────┐
│     createSchoolInfo() creates UserSchoolInfo            │
│          ↓                                               │
│     Returns to signup with school info                   │
│          ↓                                               │
│     User completes signup                                │
│          ↓                                               │
│     Saved to Firestore: users/{uid}/school_info          │
└─────────────────────────────────────────────────────────┘
```

---

## 🎨 UI Screenshots (What It Looks Like)

### Screen 1: Initial View
```
┌─────────────────────────────────┐
│  School Information        Done │
├─────────────────────────────────┤
│                                 │
│  Step 1: Select Your State      │
│  ┌─────────────────────────┐   │
│  │ State   [Select a state]│▼  │
│  └─────────────────────────┘   │
│                                 │
└─────────────────────────────────┘
```

### Screen 2: After Selecting NJ
```
┌─────────────────────────────────┐
│  School Information        Done │
├─────────────────────────────────┤
│  Step 1: Select Your State      │
│  State: New Jersey          ✓   │
│                                 │
│  Step 2: Select Your District   │
│  School District                │
│  Tap to select              →   │
│  314 available                  │
│                                 │
└─────────────────────────────────┘
```

### Screen 3: District Search
```
┌─────────────────────────────────┐
│  < Select District              │
│  [Search districts________]     │
├─────────────────────────────────┤
│  Princeton Public School...     │
│  NEW JERSEY                     │
│─────────────────────────────────│
│  Newark Public School Dist...   │
│  NEW JERSEY                     │
│─────────────────────────────────│
│  Jersey City Public Schools     │
│  NEW JERSEY                     │
│─────────────────────────────────│
└─────────────────────────────────┘
```

### Screen 4: Complete
```
┌─────────────────────────────────┐
│  School Information        Done │
├─────────────────────────────────┤
│  Step 1: Select Your State      │
│  New Jersey                 ✓   │
│                                 │
│  Step 2: Select Your District   │
│  Princeton Public School...  ✓  │
│                                 │
│  Step 3: Select Your School     │
│  Princeton High School       ✓  │
│  601 Moore St, Princeton...     │
│                                 │
│  Step 4: Select Grade           │
│  [ 9 ][ 10 ][11*][ 12 ]        │
│  ✓ All steps complete!          │
└─────────────────────────────────┘
```

---

## ✅ Final Checklist

### Code Files to Create:
- [ ] `Journey/Models/SchoolModels.swift`
- [ ] `Journey/Services/SchoolService.swift`
- [ ] `Journey/Views/SchoolSelectionView.swift`
- [ ] `Journey/Views/DistrictSearchView.swift`
- [ ] `Journey/Views/SchoolSearchView.swift`

### Modifications to Existing Files:
- [ ] `Journey/Views/AuthenticationView.swift`
  - Add `@State` properties
  - Add school selection button
  - Add sheet modifier
  - Update validation
  - Save to Firestore

### Testing:
- [ ] States load (54 total)
- [ ] Selecting state loads districts
- [ ] Selecting district loads schools
- [ ] Search works in districts
- [ ] Search works in schools
- [ ] Grade selection works
- [ ] Done button saves info
- [ ] Signup saves to Firestore
- [ ] Can view in Firestore console

---

## 🐛 Common Issues & Solutions

### Issue 1: States Not Loading
**Symptoms:** Empty dropdown, loading spinner forever  
**Solution:**
```swift
// Check SchoolService URLs are correct
private let getStatesURL = "https://getstates-mysdtl3f2q-uc.a.run.app"

// Test URL in browser - should return JSON
// Add print statements:
print("📡 Fetching states from: \(url)")
```

### Issue 2: Districts/Schools Not Loading
**Symptoms:** "No districts found" after selecting state  
**Solution:**
```swift
// Check state code is uppercase
func getDistricts(state: String) async throws -> [District] {
    // ✅ Always uppercase
    URLQueryItem(name: "state", value: state.uppercased())
}

// Check network logs
print("📡 Fetching districts for state: \(state.uppercased())")
```

### Issue 3: Firestore Save Fails
**Symptoms:** Signup completes but no school_info in Firestore  
**Solution:**
```swift
// Make sure you're using .dictionary property
"school_info": schoolInfo.dictionary

// Check Firestore rules allow writes
// Add error handling:
do {
    try await firestore.collection("users").document(uid).setData(...)
    print("✅ Saved school info to Firestore")
} catch {
    print("❌ Firestore error: \(error)")
}
```

### Issue 4: Decode Errors
**Symptoms:** "DecodingError: keyNotFound"  
**Solution:**
```swift
// Make sure model properties match API response
// Use optional (?) for fields that might be missing
let phone: String?  // ✅ Optional
let website: String?  // ✅ Optional

// Test with curl to see exact API response
```

---

## 🎯 Success Criteria

You'll know it's working when:
1. ✅ User can select from 54 states
2. ✅ Selecting state shows only districts from that state
3. ✅ Selecting district shows only schools from that district
4. ✅ Search filters districts/schools instantly
5. ✅ Grade selection works (9-12)
6. ✅ Tapping "Done" returns to signup with school info
7. ✅ Signup saves school_info to Firestore
8. ✅ Can see school_info in Firebase console

---

## 📞 Support

If you get stuck:
1. Check console logs for error messages
2. Test API URLs in browser/Postman
3. Verify Firestore indexes are built
4. Check network requests in Xcode debugger

---

**Estimated Total Time: 45-60 minutes**

**You're ready to implement!** 🚀

Follow the steps in order, test as you go, and you'll have a working school selection system in under an hour!


