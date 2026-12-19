import mongoose from 'mongoose';

// Commits everything `work` does with the session, or nothing. MongoDB may run
// `work` again after a write conflict, so it must only have database effects.
export async function runInTransaction(work) {
  let result;
  await mongoose.connection.transaction(async (session) => {
    result = await work(session);
  });
  return result;
}
