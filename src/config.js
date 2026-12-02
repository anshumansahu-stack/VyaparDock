// Configuration for API endpoints
// This allows us to easily switch between different environments

const config = {
  apiBaseUrl: process.env.NODE_ENV === 'production' 
    ? '/api' 
    : 'http://localhost:8000',
};

export default config;