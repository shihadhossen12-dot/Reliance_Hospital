import "dotenv/config";
import pg from "pg";
import mysql from "mysql2/promise";

const { Pool, types } = pg;
// Keep temporal values as PostgreSQL text to avoid timezone shifts during transfer.
for (const oid of [1082, 1114, 1184]) types.setTypeParser(oid, (value) => value);

const pgPool = new Pool({
  host: process.env.SQL_HOST,
  port: Number(process.env.SQL_PORT || 5432),
  user: process.env.SQL_USER,
  password: process.env.SQL_PASSWORD,
  database: process.env.SQL_DB_NAME,
  connectionTimeoutMillis: 15000,
  max: 2,
});
const mysqlConnection = await mysql.createConnection({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DB_NAME,
  ssl: process.env.MYSQL_SSL === "true" ? { rejectUnauthorized: false } : undefined,
});

const priority = ["departments", "doctors", "doctor_schedules", "sliders"];
const quoteMySql = (name) => `\`${name.replaceAll("`", "``")}\``;
const quotePg = (name) => `"${name.replaceAll('"', '""')}"`;

function mysqlValue(value, dataType, pgDataType) {
  if (value === null || value === undefined) return null;
  if (dataType === "json" && typeof value !== "string") return JSON.stringify(value);
  if (typeof value === "boolean") return value ? 1 : 0;
  if (value instanceof Date) return value.toISOString().slice(0, 19).replace("T", " ");
  if ((dataType === "timestamp" || dataType === "datetime") && pgDataType === "timestamp with time zone") {
    return new Date(value).toISOString().slice(0, 19).replace("T", " ");
  }
  return value;
}

try {
  const pgTables = await pgPool.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name",
  );
  const [mysqlTables] = await mysqlConnection.query(
    "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'",
  );
  const mysqlTableSet = new Set(mysqlTables.map((row) => row.TABLE_NAME));
  const pgTableSet = new Set(pgTables.rows.map((row) => row.table_name));
  const commonTables = priority.filter((name) => pgTableSet.has(name) && mysqlTableSet.has(name));
  commonTables.push(
    ...pgTables.rows
      .map((row) => row.table_name)
      .filter((name) => name !== "__drizzle_migrations" && mysqlTableSet.has(name) && !priority.includes(name))
      .sort(),
  );

  console.log(`PostgreSQL: ${pgTableSet.size} public tables; MySQL: ${mysqlTableSet.size} tables.`);
  console.log("Copy order:", commonTables.join(" -> "));
  await mysqlConnection.query("SET FOREIGN_KEY_CHECKS = 0");
  const results = [];

  for (const table of commonTables) {
    const [columns] = await mysqlConnection.query(
      "SELECT COLUMN_NAME, DATA_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION",
      [table],
    );
    const pgColumns = await pgPool.query(
      "SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position",
      [table],
    );
    const pgColumnMap = new Map(pgColumns.rows.map((row) => [row.column_name, row.data_type]));
    const transferColumns = columns
      .filter((column) => pgColumnMap.has(column.COLUMN_NAME))
      .map((column) => ({ ...column, PG_DATA_TYPE: pgColumnMap.get(column.COLUMN_NAME) }));
    const selectedNames = transferColumns.map((column) => column.COLUMN_NAME);
    if (!selectedNames.includes("id")) {
      console.log(`${table}: skipped (no shared id column)`);
      continue;
    }

    const before = await pgPool.query(`SELECT COUNT(*)::bigint AS count FROM public.${quotePg(table)}`);
    const pgCount = Number(before.rows[0].count);
    const source = await pgPool.query(`SELECT ${selectedNames.map(quotePg).join(", ")} FROM public.${quotePg(table)}`);
    let copied = 0;
    for (let offset = 0; offset < source.rows.length; offset += 250) {
      const batch = source.rows.slice(offset, offset + 250);
      if (!batch.length) continue;
      const placeholders = batch.map(() => `(${selectedNames.map(() => "?").join(", ")})`).join(", ");
      const values = batch.flatMap((row) =>
        selectedNames.map((name, index) =>
          mysqlValue(row[name], transferColumns[index].DATA_TYPE, transferColumns[index].PG_DATA_TYPE),
        ),
      );
      const [insertResult] = await mysqlConnection.query(
        `INSERT IGNORE INTO ${quoteMySql(table)} (${selectedNames.map(quoteMySql).join(", ")}) VALUES ${placeholders}`,
        values,
      );
      copied += insertResult.affectedRows;
    }
    const [[mysqlRow]] = await mysqlConnection.query(`SELECT COUNT(*) AS count FROM ${quoteMySql(table)}`);
    results.push({ table, pgCount, mysqlCount: Number(mysqlRow.count), newlyInserted: copied });
  }

  await mysqlConnection.query("SET FOREIGN_KEY_CHECKS = 1");
  console.log("\nTable counts after migration (PostgreSQL vs MySQL):");
  for (const row of results) {
    const status = row.pgCount === row.mysqlCount ? "MATCH" : "DIFF";
    console.log(`${status}\t${row.table}\tPG=${row.pgCount}\tMySQL=${row.mysqlCount}\tinserted=${row.newlyInserted}`);
  }
  const missing = [...pgTableSet].filter((table) => !mysqlTableSet.has(table) && table !== "__drizzle_migrations");
  if (missing.length) console.log("PostgreSQL tables without a MySQL counterpart:", missing.join(", "));
} finally {
  await mysqlConnection.query("SET FOREIGN_KEY_CHECKS = 1").catch(() => {});
  await Promise.allSettled([mysqlConnection.end(), pgPool.end()]);
}
