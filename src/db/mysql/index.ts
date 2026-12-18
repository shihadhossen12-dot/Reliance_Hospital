import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import * as schema from '../schema.ts';

declare global {
  var _relianceMysqlPool: mysql.Pool | undefined;
}

export function createMysqlPool(): mysql.Pool {
  if (!global._relianceMysqlPool) {
    global._relianceMysqlPool = mysql.createPool({
      host: process.env['MYSQL_HOST'],
      port: Number(process.env['MYSQL_PORT'] || 3306),
      user: process.env['MYSQL_USER'],
      password: process.env['MYSQL_PASSWORD'],
      database: process.env['MYSQL_DB_NAME'],
      connectionLimit: process.env['VERCEL'] ? 3 : 10,
      connectTimeout: 15000,
      enableKeepAlive: true,
      ssl: process.env['MYSQL_SSL'] === 'true' ? { rejectUnauthorized: false } : undefined,
      charset: 'utf8mb4',
      waitForConnections: true,
    });
  }
  return global._relianceMysqlPool;
}

export const mysqlPool = createMysqlPool();
export const mysqlDb = drizzle(mysqlPool, { schema, mode: 'default' });
