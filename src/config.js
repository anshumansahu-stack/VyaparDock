// Configuration for API endpoints
// This allows us to easily switch between different environments

const apiBaseUrl = process.env.NODE_ENV === 'production'
  ? '/api'
  : 'http://localhost:8000';

// Named exports so feature modules can import endpoints directly.
export const API_BASE_URL = apiBaseUrl;

// Phase 2 - grounded AI resume drafting endpoint (POST JSON body).
export const GENERATE_RESUME_DRAFT_ENDPOINT = `${API_BASE_URL}/generate-resume-draft`;

const config = {
  apiBaseUrl,
  karmanMeterEndpoint: `${apiBaseUrl}/karman_o_meter`,
  generateResumeDraftEndpoint: GENERATE_RESUME_DRAFT_ENDPOINT,
};

export default config;
