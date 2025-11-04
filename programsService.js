// programsService.js - Service to search and extract high school programs
const Exa = require("exa-js").default;
const Anthropic = require("@anthropic-ai/sdk").default;

/**
 * Extract structured program data using Claude
 */
async function extractProgramData(searchResult, anthropicApiKey) {
  const anthropic = new Anthropic({
    apiKey: anthropicApiKey
  });

  const prompt = `Extract high school program information from this web content.

URL: ${searchResult.url}
Title: ${searchResult.title}

Content:
${searchResult.text}

${searchResult.highlights ? `Key highlights: ${searchResult.highlights.join(' ')}` : ''}

Extract ALL programs mentioned in this content. For EACH program, provide:

1. **Program Name**: Official program title
2. **Organization/University**: Who runs it
3. **Program Type**: Select from: internship, research, pre-college, summer course, workshop, competition, fellowship, arts program, STEM program, humanities program, leadership program, volunteering, other
4. **Description**: 2-3 sentence summary of what students do
5. **Grade Eligibility**: Which grades (9th, 10th, 11th, 12th, or "rising 9-12")
6. **Location**: Specific city/state OR "Virtual" OR "Hybrid"
7. **Cost**: Exact amount (e.g., "$3,500", "Free", "$2,000 + travel", "Stipend: $5,000")
8. **Deadline**: Application deadline (convert to standard format: "March 15, 2025" or "Rolling")
9. **Application Requirements**: List key requirements (GPA, essays, letters of rec, portfolio, etc.)
10. **Selectivity**: Estimate - "Highly selective (<10%)", "Selective (10-30%)", "Moderately selective (30-50%)", "Open enrollment", "Unknown"
11. **Duration**: Length (e.g., "6 weeks", "3 months", "Academic year", "2-week intensive")
12. **Website URL**: Direct link to program main page
13. **Application Link**: Direct link to apply/application portal (if different from website, otherwise same)
14. **Contact Email**: If mentioned
15. **Additional Info**: Any notable details (housing provided, credit offered, specific focus areas)

Return as JSON array. If a field is not found, use "Not specified" or null.

CRITICAL: Only extract programs that are:
- Explicitly for high school students (grades 9-12)
- Currently accepting applications OR will open applications between October 2025 - December 2026
- Have clear application deadlines and processes
- Include application links whenever possible
- Real, verifiable programs (not just general articles about programs)

Format:
{
  "programs": [
    {
      "program_name": "...",
      "organization": "...",
      "program_type": "...",
      "description": "...",
      "grade_eligibility": "...",
      "location": "...",
      "cost": "...",
      "deadline": "...",
      "application_requirements": "...",
      "selectivity": "...",
      "duration": "...",
      "website_url": "...",
      "application_link": "...",
      "contact_email": "...",
      "additional_info": "...",
      "extraction_confidence": "high/medium/low"
    }
  ],
  "source_url": "${searchResult.url}",
  "extraction_notes": "Any issues or clarifications"
}

Return ONLY valid JSON.`;

  try {
    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 4096,
      messages: [{ role: "user", content: prompt }]
    });
    
    let responseText = message.content[0].text;
    
    // Extract JSON from markdown code blocks if present
    if (responseText.includes("```json")) {
      responseText = responseText.split("```json")[1].split("```")[0];
    } else if (responseText.includes("```")) {
      responseText = responseText.split("```")[1].split("```")[0];
    }
    
    const extracted = JSON.parse(responseText.trim());
    return extracted;
    
  } catch (error) {
    console.error(`[extractProgramData] Error for ${searchResult.url}:`, error.message);
    return null;
  }
}

/**
 * Search for a single program by query
 */
async function searchSingleProgram(query, exaApiKey, anthropicApiKey) {
  const exa = new Exa(exaApiKey);
  
  console.log(`[searchSingleProgram] Searching for: "${query}"`);
  
  try {
    // Search with Exa
    const result = await exa.searchAndContents(query, {
      type: "auto",
      useAutoprompt: true,
      numResults: 3, // Get top 3 results for testing
      text: {
        maxCharacters: 5000,
        includeHtmlTags: false
      },
      highlights: {
        highlightsPerUrl: 3,
        numSentences: 2,
        query: "application deadline cost eligibility requirements"
      },
      startPublishedDate: "2024-01-01",
      excludeDomains: [
        "reddit.com",
        "quora.com",
        "facebook.com",
        "pinterest.com"
      ]
    });
    
    console.log(`[searchSingleProgram] Found ${result.results.length} results`);
    
    const allPrograms = [];
    
    // Process each result
    for (const searchResult of result.results) {
      console.log(`[searchSingleProgram] Processing: ${searchResult.title}`);
      
      const extracted = await extractProgramData(searchResult, anthropicApiKey);
      
      if (extracted && extracted.programs && extracted.programs.length > 0) {
        console.log(`[searchSingleProgram] Extracted ${extracted.programs.length} program(s)`);
        
        // Add metadata
        extracted.programs.forEach(program => {
          program.source_url = extracted.source_url || searchResult.url;
          program.search_query = query;
          program.discovered_date = new Date().toISOString();
          program.exa_score = searchResult.score;
        });
        
        allPrograms.push(...extracted.programs);
      }
    }
    
    return {
      success: true,
      query: query,
      programs: allPrograms,
      total: allPrograms.length
    };
    
  } catch (error) {
    console.error(`[searchSingleProgram] Error:`, error);
    throw error;
  }
}

module.exports = {
  searchSingleProgram,
  extractProgramData
};

