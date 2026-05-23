const mysql = require('mysql2/promise');
require('dotenv').config();

async function main() {
    const config = {
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'expense_tracker'
    };

    try {
        const connection = await mysql.createConnection(config);
        const [rows] = await connection.execute('SELECT DATABASE() AS db, NOW() AS time');
        await connection.end();
        console.log(`MySQL connected successfully to database "${rows[0].db}" at ${rows[0].time}.`);
    } catch (err) {
        console.error('MySQL connection failed.');
        console.error(`Code: ${err.code || 'UNKNOWN'}`);

        if (err.code === 'ER_ACCESS_DENIED_ERROR') {
            console.error('Fix: update DB_USER and DB_PASSWORD in .env. Your current password is blank.');
        } else if (err.code === 'ER_BAD_DB_ERROR') {
            console.error(`Fix: create the database "${config.database}" by running database/schema.sql.`);
        } else if (err.code === 'ECONNREFUSED') {
            console.error('Fix: start the MySQL service, then try again.');
        } else {
            console.error(err.message);
        }

        process.exit(1);
    }
}

main();
