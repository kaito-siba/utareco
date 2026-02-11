export type SqlitePrimitive = number | string | null;

export type SqliteParams =
  | ReadonlyArray<SqlitePrimitive>
  | Record<string, SqlitePrimitive>;

export interface SqliteRunResult {
  changes: number;
  lastInsertRowId: number;
}

export interface SqliteDatabase {
  execAsync?(sql: string): Promise<void>;
  getAllAsync<T>(sql: string, params?: SqliteParams): Promise<T[]>;
  getFirstAsync<T>(sql: string, params?: SqliteParams): Promise<T | null>;
  runAsync(
    sql: string,
    params?: SqliteParams,
  ): Promise<SqliteRunResult | undefined>;
  withTransactionAsync?(task: () => Promise<void>): Promise<void>;
}
