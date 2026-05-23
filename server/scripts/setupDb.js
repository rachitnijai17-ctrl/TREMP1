const fs = require('fs/promises');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config();

async function runSqlFile(connection, filePath) {
    const sql = await fs.readFile(filePath, 'utf8');
    await connection.query(sql);
}

async function main() {
    const config = {
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        multipleStatements: true
    };

    const schemaPath = path.join(__dirname, '..', '..', 'database', 'schema.sql');
    const seedPath = path.join(__dirname, '..', '..', 'database', 'seed.sql');

    try {
        const connection = await mysql.createConnection(config);
        await runSqlFile(connection, schemaPath);
        await runSqlFile(connection, seedPath);
        await connection.end();
        console.log('Database setup complete: expense_tracker schema is ready.');
    } catch (err) {
        console.error('Database setup failed.');
        console.error(`Code: ${err.code || 'UNKNOWN'}`);

        if (err.code === 'ER_ACCESS_DENIED_ERROR') {
            console.error('Fix: put your real MySQL password in DB_PASSWORD inside .env, then run npm run db:setup again.');
        } else if (err.code === 'ECONNREFUSED') {
            console.error('Fix: start the MySQL service, then run npm run db:setup again.');
        } else {
            console.error(err.message);
        }

        process.exit(1);
    }
}

main();
