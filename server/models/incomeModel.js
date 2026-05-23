const pool = require('../config/db');

async function getIncome(userId) {
    const [rows] = await pool.execute(
        'SELECT * FROM income WHERE user_id = ? ORDER BY income_date DESC, id DESC',
        [userId]
    );
    return rows;
}

async function createIncome(userId, income) {
    const [result] = await pool.execute(
        'INSERT INTO income (user_id, source, amount, income_date) VALUES (?, ?, ?, ?)',
        [userId, income.source, income.amount, income.income_date]
    );
    return result.insertId;
}

async function deleteIncome(userId, id) {
    const [result] = await pool.execute('DELETE FROM income WHERE id = ? AND user_id = ?', [id, userId]);
    return result.affectedRows;
}

module.exports = { getIncome, createIncome, deleteIncome };
