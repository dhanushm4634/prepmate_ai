import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import { drizzle as drizzlePostgres } from 'drizzle-orm/node-postgres';
import { migrate as migratePostgres } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import * as schema from './schema.ts';

const migrationsFolder = path.resolve(process.cwd(), 'drizzle');
const memoryClient = new PGlite();
const memoryDb = drizzlePglite(memoryClient, { schema });
let activeDb: object = memoryDb;
let dbMode: 'memory' | 'postgres' = 'memory';
let initialization: Promise<void> | undefined;

export const db = new Proxy(memoryDb, {
  get(_target, property) {
    const value = Reflect.get(activeDb, property, activeDb);
    return typeof value === 'function' ? value.bind(activeDb) : value;
  },
});

export function getDatabaseMode(): 'memory' | 'postgres' {
  return dbMode;
}

function createPostgresPool(): Pool | undefined {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (databaseUrl) {
    return new Pool({
      connectionString: databaseUrl,
      max: 10,
      connectionTimeoutMillis: 10000,
    });
  }

  const host = process.env.SQL_HOST?.trim();
  const user = process.env.SQL_USER?.trim();
  const password = process.env.SQL_PASSWORD;
  const database = process.env.SQL_DB_NAME?.trim();
  if (!host || !user || !password || !database) return undefined;

  return new Pool({
    host,
    user,
    password,
    database,
    max: 10,
    connectionTimeoutMillis: 5000,
  });
}

async function useMemoryDatabase(reason: string): Promise<void> {
  console.warn(`[database] ${reason} Using ephemeral in-memory PostgreSQL; data is lost when the server stops.`);
  await memoryClient.waitReady;
  await migratePglite(memoryDb, { migrationsFolder });
  activeDb = memoryDb;
  dbMode = 'memory';
}

export function initializeDatabase(): Promise<void> {
  if (!initialization) {
    initialization = (async () => {
      const pool = createPostgresPool();
      if (!pool) {
        if (process.env.NODE_ENV === 'production') {
          throw new Error(
            '[database] PostgreSQL is required in production. Set DATABASE_URL or all SQL_* connection variables.',
          );
        }
        await useMemoryDatabase('DATABASE_URL is not configured.');
        return;
      }

      try {
        await pool.query('SELECT 1');
        const postgresDb = drizzlePostgres(pool, { schema });
        await migratePostgres(postgresDb, { migrationsFolder });
        activeDb = postgresDb;
        dbMode = 'postgres';
        console.info('[database] Connected to PostgreSQL and applied migrations.');
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`[database] PostgreSQL is unavailable (${message}).`);
        await pool.end().catch((closeError: unknown) => {
          console.warn('[database] Could not close the failed PostgreSQL pool:', closeError);
        });
        if (process.env.NODE_ENV === 'production') {
          throw error;
        }
        await useMemoryDatabase('PostgreSQL connection or migration failed.');
      }
    })().catch((error) => {
      initialization = undefined;
      throw error;
    });
  }
  return initialization;
}
