
const mysql = require('mysql2/promise');

let pool;

const connectDB = async () => {
  try {
    const host = process.env.DB_HOST || process.env.MYSQLHOST || 'localhost';
    const port = Number(process.env.DB_PORT || process.env.MYSQLPORT || 3306);
    const database = process.env.DB_NAME || process.env.MYSQLDATABASE || 'paperhub';
    const user = process.env.DB_USER || process.env.MYSQLUSER || 'paperhub_user';
    const password = process.env.DB_PASSWORD || process.env.MYSQLPASSWORD;

    if (!password) {
      throw new Error('Database password is not configured');
    }

    pool = mysql.createPool({
      host,
      port,
      database,
      user,
      password,
      ssl: process.env.DB_SSL === 'true'
        ? { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' }
        : undefined,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0
    });

    const connection = await pool.getConnection();
    await connection.ping();
    connection.release();

    console.log('MySQL Connected: paperhub');
  } catch (error) {
    console.error('MySQL connection error:', error.message);
    throw error;
  }
};

const getDB = () => {
  if (!pool) {
    throw new Error('MySQL has not been connected yet');
  }
  return pool;
};

module.exports = connectDB;
module.exports.getDB = getDB;
