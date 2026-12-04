// The tests use TEST_DB_NAME when it is set, otherwise the normal DB_NAME.
// Any name works. The database is created if it does not exist.
export function testDatabaseName(): string {
  return process.env.TEST_DB_NAME || process.env.DB_NAME || 'helicore';
}
