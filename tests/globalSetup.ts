import { execSync } from 'node:child_process';
import dotenv from 'dotenv';
import { Client } from 'pg';
import { testDatabaseName } from './testDatabase';

// Creates the database when it is missing, so no manual setup is needed.
async function createDatabaseIfMissing(name: string): Promise<void> {
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    database: 'postgres',
  });

  await client.connect();
  try {
    const found = await client.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [name],
    );
    if (found.rowCount === 0) {
      await client.query(`CREATE DATABASE "${name.replace(/"/g, '""')}"`);
    }
  } finally {
    await client.end();
  }
}

export default async function globalSetup(): Promise<void> {
  dotenv.config({ quiet: true });
  const database = testDatabaseName();

  await createDatabaseIfMissing(database);

  execSync('npx sequelize-cli db:migrate', {
    stdio: 'inherit',
    env: { ...process.env, DB_NAME: database },
  });
}
