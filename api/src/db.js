import mysql from 'mysql2/promise';

export const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'db_serumpunspot_babel',
  waitForConnections: true,
  connectionLimit: 10,
  namedPlaceholders: true
});

export async function testConnection() {
  const [rows] = await pool.query('SELECT 1 AS connected');
  return rows[0].connected === 1;
}
