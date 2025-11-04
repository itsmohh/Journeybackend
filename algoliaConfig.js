// algoliaConfig.js
const { algoliasearch } = require('algoliasearch');

// Lazy initialization - only create client when actually needed
// This prevents errors during deployment when secrets aren't available yet
let algoliaClient = null;

function getAlgoliaClient() {
  if (!algoliaClient) {
    // Initialize Algolia client with credentials from Secret Manager
    // These environment variables are automatically populated by Firebase Functions
    // when you declare the secrets in the function configuration
    const appId = (process.env.ALGOLIA_APP_ID || '').trim();
    const apiKey = (process.env.ALGOLIA_WRITE_API_KEY || '').trim();
    
    algoliaClient = algoliasearch(appId, apiKey);
  }
  return algoliaClient;
}

module.exports = {
  getAlgoliaClient
};

