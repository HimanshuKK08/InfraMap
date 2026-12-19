import mongoose from 'mongoose';
import app from './app.js';
import { connectDB } from './config/db.js';
import { env, validateEnv } from './config/env.js';
import { isEmailConfigured } from './services/emailService.js';

function failStartup(error) {
  console.error(`Failed to start server: ${error.message}`);
  process.exit(1);
}

// Lets running requests finish before closing the database connection.
function shutDownOnSignal(server) {
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      console.log('Shutting down');
      server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      });
      // Longer than the slowest email timeout.
      setTimeout(() => process.exit(1), 30_000).unref();
    });
  }
}

async function startServer() {
  try {
    validateEnv();
    await connectDB(env.mongodbUri);

    if (!isEmailConfigured()) {
      console.warn('SMTP is not configured: invitations cannot be sent');
    }

    const server = app.listen(env.port, () => {
      console.log(`Server running on port ${env.port}`);
    });
    // Errors such as a port already in use are emitted, not thrown.
    server.on('error', failStartup);
    shutDownOnSignal(server);
  } catch (error) {
    failStartup(error);
  }
}

startServer();
