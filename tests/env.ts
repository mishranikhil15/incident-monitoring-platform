import dotenv from 'dotenv';
import { testDatabaseName } from './testDatabase';

dotenv.config({ quiet: true });

process.env.DB_NAME = testDatabaseName();
process.env.LOG_LEVEL = 'silent';
