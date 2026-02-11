import { SQLITE_SCHEMA_STATEMENTS } from './schema';
import type { SqliteDatabase } from './sqlite-types';
import { runInTransaction } from './transaction';

const runStatement = async (
  database: SqliteDatabase,
  statement: string,
): Promise<void> => {
  if (typeof database.execAsync === 'function') {
    await database.execAsync(statement);
    return;
  }

  await database.runAsync(statement);
};

export const initializeDatabase = async (
  database: SqliteDatabase,
): Promise<void> => {
  await database.runAsync('PRAGMA foreign_keys = ON');

  await runInTransaction(database, async () => {
    for (const statement of SQLITE_SCHEMA_STATEMENTS) {
      await runStatement(database, statement);
    }
  });
};
