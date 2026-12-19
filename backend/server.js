import app from './app.js';
import { connectDB } from './config/db.js';
import { env, validateEnv } from './config/env.js';

function failStartup(error) {
  console.error(`Failed to start server: ${error.message}`);
  process.exit(1);
}

async function startServer() {
  try {
    validateEnv();
    await connectDB(env.mongodbUri);

    const server = app.listen(env.port, () => {
      console.log(`Server running on port ${env.port}`);
    });
    // Errors such as a port already in use are emitted, not thrown.
    server.on('error', failStartup);
  } catch (error) {
    failStartup(error);
  }
}

startServer();
