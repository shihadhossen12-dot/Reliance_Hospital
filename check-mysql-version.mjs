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
  const [rows] = await connection.query(`
    SELECT
      VERSION() AS mysql_version,
      @@version_comment AS server_type,
      DATABASE() AS database_name,
      @@sql_mode AS sql_mode
  `);

  console.log(rows[0]);
} finally {
  await connection.end();
}
