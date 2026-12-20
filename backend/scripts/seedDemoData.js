// Populates the database with realistic, idempotent demo data for InfraMap.
// Usage: npm run seed
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { env, validateEnv } from '../config/env.js';
import { seedDemoData } from '../services/seedService.js';

function printSummary(counters) {
  console.log('\nDemo seed summary:');
  for (const [label, { created, skipped }] of Object.entries(counters)) {
    console.log(
      `  ${label.padEnd(25)} created: ${String(created).padStart(3)} | skipped: ${String(skipped).padStart(3)}`
    );
  }
}

try {
  validateEnv();
  await connectDB(env.mongodbUri);
  const counters = await seedDemoData();
  printSummary(counters);
  console.log('\nDemo data seeding completed successfully.');
} catch (error) {
  console.error(`Demo data seeding failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
