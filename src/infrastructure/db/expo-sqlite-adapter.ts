import type {
  SqliteDatabase,
  SqliteParams,
  SqliteRunResult,
} from './sqlite-types';

interface ExpoSqliteDatabase {
  execAsync(sql: string): Promise<void>;
  getAllAsync<T>(sql: string, params?: SqliteParams): Promise<T[]>;
  getFirstAsync<T>(sql: string, params?: SqliteParams): Promise<T | null>;
  runAsync(
    sql: string,
    params?: SqliteParams,
  ): Promise<SqliteRunResult | undefined>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

type ExpoSqliteModule = {
  openDatabaseAsync?: (databaseName: string) => Promise<ExpoSqliteDatabase>;
};

const loadExpoSqliteModule = async (): Promise<ExpoSqliteModule> => {
  const moduleName = 'expo-sqlite';
  return (await import(moduleName)) as ExpoSqliteModule;
};

export const createExpoSqliteDatabase = async (
  databaseName: string,
): Promise<SqliteDatabase> => {
  const module = await loadExpoSqliteModule();

  if (typeof module.openDatabaseAsync !== 'function') {
    throw new Error('expo-sqlite.openDatabaseAsync is not available');
  }

  return module.openDatabaseAsync(databaseName);
};
