import { after, before, beforeEach } from 'node:test';
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
import mongoose from 'mongoose';
import { initializeModels } from '../../models/index.js';

// Runs the test file against a temporary single-node replica set, so unique
// indexes and transactions behave exactly as they do in production.
export function useTestDatabase() {
  let replicaSet;

  before(async () => {
    replicaSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(replicaSet.getUri('inframap-test'));
    await initializeModels();
  });

  // Deletes documents rather than collections, which would drop the indexes.
  beforeEach(async () => {
    await Promise.all(
      Object.values(mongoose.models).map((model) => model.deleteMany({}))
    );
  });

  after(async () => {
    await mongoose.disconnect();
    await replicaSet?.stop();
  });
}
