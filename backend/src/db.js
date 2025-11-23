const { Pool } = require("pg");

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,  // FIXED
    ssl: { rejectUnauthorized: false }           // good for Neon
});

module.exports = {
    query: (text, params) => pool.query(text, params)
};
