// Loaded before every test file. These values win over a local .env file, and
// tests never connect to MONGODB_URI: each file starts its own database.
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.JWT_SECRET = 'test-only-secret-test-only-secret-test';
process.env.JWT_EXPIRES_IN = '1h';
// Also replaced by a mock transport, see helpers/email.js.
process.env.SMTP_HOST = 'smtp.invalid';
process.env.SMTP_PORT = '587';
process.env.SMTP_SECURE = 'false';
process.env.SMTP_USER = 'smtp-user';
process.env.SMTP_PASSWORD = 'smtp-password';
process.env.EMAIL_FROM_ADDRESS = 'noreply@example.com';
process.env.EMAIL_FROM_NAME = 'InfraMap Test';
process.env.MONGODB_URI = 'mongodb://tests-must-not-use-this.invalid/none';
