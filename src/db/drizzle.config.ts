import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

const databaseUrl = process.env['DATABASE_URL'];
const sqlHost = process.env['SQL_HOST'];
const sqlDbName = process.env['SQL_DB_NAME'];
const user = process.env['SQL_ADMIN_USER'] || process.env['SQL_USER'];
const password = process.env['SQL_ADMIN_PASSWORD'] || process.env['SQL_PASSWORD'];
const dbCredentials = databaseUrl
  ? { url: databaseUrl }
  : sqlHost && sqlDbName && user && password
    ? { host: sqlHost, user, password, database: sqlDbName, ssl: false as const }
    : undefined;

if (!dbCredentials) {
  throw new Error('Set DATABASE_URL before running Drizzle Kit.');
}

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials,
  verbose: true,
});
