import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

// Resolve .env relative to the backend folder so the server can be started
// from any working directory. Variables already set in the environment win.
dotenv.config({
  path: fileURLToPath(new URL('../.env', import.meta.url)),
});

export const env = {
  port: process.env.PORT || '5000',
  mongodbUri: process.env.MONGODB_URI,
  clientUrl: process.env.CLIENT_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN,
  trustProxy: process.env.TRUST_PROXY || '0',
  demoMode: process.env.DEMO_MODE === 'true',
};

const MIN_JWT_SECRET_LENGTH = 32;

function isPort(value) {
  const port = Number(value);
  return Number.isInteger(port) && port >= 1 && port <= 65535;
}

// CORS compares the exact origin.
function isOrigin(value) {
  return (
    /^https?:\/\//.test(value) &&
    URL.canParse(value) &&
    new URL(value).origin === value
  );
}

// Throws one error describing every problem, so a misconfigured server fails
// at startup instead of on the first request.
export function validateEnv(config = env) {
  const problems = [];

  if (!isPort(config.port)) {
    problems.push('PORT must be a number between 1 and 65535');
  }

  if (!config.mongodbUri) {
    problems.push('MONGODB_URI is required');
  } else if (!/^mongodb(\+srv)?:\/\//.test(config.mongodbUri)) {
    problems.push('MONGODB_URI must start with mongodb:// or mongodb+srv://');
  }

  if (!config.clientUrl) {
    problems.push('CLIENT_URL is required');
  } else if (!isOrigin(config.clientUrl)) {
    problems.push(
      'CLIENT_URL must look like https://app.example.com, without a path or trailing slash'
    );
  }

  if (!/^\d$/.test(config.trustProxy)) {
    problems.push('TRUST_PROXY must be the number of proxies, from 0 to 9');
  }

  if (!config.jwtSecret) {
    problems.push('JWT_SECRET is required');
  } else if (config.jwtSecret.length < MIN_JWT_SECRET_LENGTH) {
    problems.push(
      `JWT_SECRET must contain at least ${MIN_JWT_SECRET_LENGTH} characters`
    );
  }

  // The unit is mandatory: jsonwebtoken reads a bare "3600" as milliseconds.
  if (!config.jwtExpiresIn) {
    problems.push('JWT_EXPIRES_IN is required');
  } else if (!/^[1-9]\d*[smhd]$/.test(config.jwtExpiresIn)) {
    problems.push('JWT_EXPIRES_IN must look like 30m, 1h or 7d');
  }

  if (problems.length > 0) {
    throw new Error(
      `Invalid environment configuration:\n- ${problems.join('\n- ')}`
    );
  }
}
