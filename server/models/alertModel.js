const pool = require('../config/db');

async function getAlerts(userId) {
    const [rows] = await pool.execute(
        'SELECT * FROM alerts WHERE user_id = ? ORDER BY created_at DESC, id DESC',
        [userId]
    );
    return rows;
}

async function createAlert(userId, message, type) {
    const [result] = await pool.execute(
        'INSERT INTO alerts (user_id, message, type) VALUES (?, ?, ?)',
        [userId, message, type]
    );
    return result.insertId;
}

module.exports = { getAlerts, createAlert };
