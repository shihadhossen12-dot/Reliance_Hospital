import "dotenv/config";
import mysql from "mysql2/promise";

const connection = await mysql.createConnection({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DB_NAME,
  ssl: process.env.MYSQL_SSL === "true"
    ? { rejectUnauthorized: false }
    : undefined,
});

try {
  const [db] = await connection.query("SELECT DATABASE() AS database_name");
  const [tables] = await connection.query("SHOW TABLES");

  console.log("Connected database:", db[0].database_name);
  console.log("Total tables:", tables.length);
  console.log("Table names:");

  for (const table of tables) {
    console.log("-", Object.values(table)[0]);
  }
} catch (error) {
  console.error("Database Error:", error.message);
} finally {
  await connection.end();
}
