// Configuration for API endpoints
// This allows us to easily switch between different environments

const apiBaseUrl = process.env.NODE_ENV === 'production'
  ? '/api'
  : 'http://localhost:8000';

const config = {
  apiBaseUrl,
  karmanMeterEndpoint: `${apiBaseUrl}/karman_o_meter`,
};

export default config;
