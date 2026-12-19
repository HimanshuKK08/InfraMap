import mongoose from 'mongoose';
import { initializeModels } from '../models/index.js';

// Registration, approvals and access removal rely on multi-document
// transactions, which a standalone MongoDB server does not support.
async function assertTransactionSupport(connection) {
  const hello = await connection.db.admin().command({ hello: 1 });
  const isReplicaSet = Boolean(hello.setName);
  const isShardedCluster = hello.msg === 'isdbgrid';

  if (!isReplicaSet && !isShardedCluster) {
    throw new Error(
      'MongoDB must run as a replica set because InfraMap uses transactions. ' +
        'See "MongoDB replica set" in Readme.md.'
    );
  }
}

export async function connectDB(uri) {
  const conn = await mongoose.connect(uri);
  await assertTransactionSupport(conn.connection);
  await initializeModels();
  console.log(`MongoDB connected: ${conn.connection.host}`);
  return conn;
}
