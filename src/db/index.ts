import { AsyncLocalStorage } from 'node:async_hooks';
import type { Response } from 'express';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

type AppDatabase = NodePgDatabase<typeof schema>;

interface RequestDbContext {
  connectionString: string;
  isHyperdrive: boolean;
  pool: Pool | null;
  db: AppDatabase | null;
}

const requestDbStorage = new AsyncLocalStorage<RequestDbContext>();

declare global {
  var _postgresPool: Pool | undefined;
  var _postgresDb: AppDatabase | undefined;
}

function buildPoolOptions(connectionString: string, isHyperdrive = false) {
  if (isHyperdrive) {
    return {
      connectionString,
      ssl: false as const,
      max: 2,
      idleTimeoutMillis: 5000,
      connectionTimeoutMillis: 15000,
    };
  }

  const disableSsl =
    connectionString.includes('localhost') ||
    connectionString.includes('127.0.0.1') ||
    connectionString.includes('sslmode=disable') ||
    process.env.PGSSLMODE === 'disable';

  return {
    connectionString,
    ssl: disableSsl ? (false as const) : ({ rejectUnauthorized: false } as const),
    max: Number(process.env.PG_POOL_MAX || 5),
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 15000,
  };
}

export const createPool = () => {
  if (!global._postgresPool) {
    const connectionString = process.env.DATABASE_URL?.trim();

    if (connectionString) {
      global._postgresPool = new Pool(buildPoolOptions(connectionString, false));
    } else {
      global._postgresPool = new Pool({
        host: process.env.SQL_HOST,
        user: process.env.SQL_USER,
        password: process.env.SQL_PASSWORD,
        database: process.env.SQL_DB_NAME,
        max: 10,
        connectionTimeoutMillis: 15000,
      });
    }

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

function getDefaultDb(): AppDatabase {
  if (!global._postgresDb) {
    global._postgresDb = drizzle(createPool(), { schema });
  }
  return global._postgresDb;
}

function getActiveDb(): AppDatabase {
  const ctx = requestDbStorage.getStore();
  if (ctx) {
    if (!ctx.db) {
      if (!ctx.connectionString) {
        return getDefaultDb();
      }
      const pool = new Pool(buildPoolOptions(ctx.connectionString, ctx.isHyperdrive));
      pool.on('error', (err) => {
        console.error('Unexpected error on request SQL pool client:', err);
      });
      ctx.pool = pool;
      ctx.db = drizzle(pool, { schema });
    }
    return ctx.db;
  }
  return getDefaultDb();
}

export function runWithDatabaseContext(
  options: {
    connectionString: string;
    isHyperdrive?: boolean;
    res: Response;
  },
  fn: () => void
) {
  const ctx: RequestDbContext = {
    connectionString: options.connectionString,
    isHyperdrive: Boolean(options.isHyperdrive),
    pool: null,
    db: null,
  };

  let closed = false;
  const cleanup = () => {
    if (closed) return;
    closed = true;
    const activePool = ctx.pool;
    ctx.pool = null;
    ctx.db = null;
    if (activePool) {
      void activePool.end().catch(() => {});
    }
  };

  options.res.once('finish', cleanup);
  options.res.once('close', cleanup);

  requestDbStorage.run(ctx, fn);
}

export const db = new Proxy({} as AppDatabase, {
  get(_target, prop, _receiver) {
    const activeDb = getActiveDb();
    const value = Reflect.get(activeDb, prop, activeDb);
    return typeof value === 'function' ? value.bind(activeDb) : value;
  },
});
