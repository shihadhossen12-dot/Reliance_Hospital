import { defineConfig } from 'drizzle-kit';
import 'dotenv/config';

const host = process.env['MYSQL_HOST'];
const port = Number(process.env['MYSQL_PORT'] || 3306);
const database = process.env['MYSQL_DB_NAME'];
const user = process.env['MYSQL_USER'];
const password = process.env['MYSQL_PASSWORD'];

if (!host) throw new Error('MYSQL_HOST must be set in environment variables.');
if (!database) throw new Error('MYSQL_DB_NAME must be set in environment variables.');
if (!user) throw new Error('MYSQL_USER must be set in environment variables.');
if (!password) throw new Error('MYSQL_PASSWORD must be set in environment variables.');

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle/mysql',
  dialect: 'mysql',
  dbCredentials: {
    host,
    port,
    database,
    user,
    password,
  },
  verbose: true,
});
