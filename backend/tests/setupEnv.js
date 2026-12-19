// Loaded before every test file. These values win over a local .env file, and
// tests never connect to MONGODB_URI: each file starts its own database.
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.JWT_SECRET = 'test-only-secret-test-only-secret-test';
process.env.JWT_EXPIRES_IN = '1h';
process.env.MONGODB_URI = 'mongodb://tests-must-not-use-this.invalid/none';
