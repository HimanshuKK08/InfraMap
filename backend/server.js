import mongoose from 'mongoose';
import app from './app.js';
import { connectDB } from './config/db.js';
import { env, validateEnv } from './config/env.js';
import { ensureDemoDataInitialized } from './services/seedService.js';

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
      // Do not wait forever for a request that never finishes.
      setTimeout(() => process.exit(1), 10_000).unref();
    });
  }
}

async function startServer() {
  try {
    validateEnv();
    await connectDB(env.mongodbUri);

    if (env.demoMode) {
      const result = await ensureDemoDataInitialized();
      if (result.initialized) {
        console.log('Demo environment initialized automatically');
      } else {
        console.log('Demo environment already initialized; skipping');
      }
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
