import "dotenv/config";
import mysql from "mysql2/promise";

const connection = await mysql.createConnection({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DB_NAME,
});

try {
  const [tables] = await connection.query(`
    SELECT TABLE_NAME
    FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_TYPE = 'BASE TABLE'
    ORDER BY TABLE_NAME
  `);

  console.log("Database:", process.env.MYSQL_DB_NAME);
  console.log("Total Tables:", tables.length);
  console.log("Table Names:");

  for (const table of tables) {
    console.log("-", table.TABLE_NAME);
  }

  const [migration] = await connection.query(`
    SHOW TABLES LIKE '__drizzle_migrations'
  `);

  console.log(
    "Drizzle Migration Table:",
    migration.length > 0 ? "Exists" : "Not Found"
  );
} finally {
  await connection.end();
}
