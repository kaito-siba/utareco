import type { SqliteDatabase } from './sqlite-types';

export const runInTransaction = async (
  database: SqliteDatabase,
  task: () => Promise<void>,
): Promise<void> => {
  if (typeof database.withTransactionAsync === 'function') {
    await database.withTransactionAsync(task);
    return;
  }

  await task();
};
