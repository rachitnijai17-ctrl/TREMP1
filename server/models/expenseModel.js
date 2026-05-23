const pool = require('../config/db');

async function getExpenses(userId, filters = {}) {
    const clauses = ['user_id = ?'];
    const params = [userId];

    if (filters.category) {
        clauses.push('category = ?');
        params.push(filters.category);
    }
    if (filters.from) {
        clauses.push('expense_date >= ?');
        params.push(filters.from);
    }
    if (filters.to) {
        clauses.push('expense_date <= ?');
        params.push(filters.to);
    }

    const [rows] = await pool.execute(
        `SELECT * FROM expenses WHERE ${clauses.join(' AND ')} ORDER BY expense_date DESC, id DESC`,
        params
    );
    return rows;
}

async function createExpense(userId, expense) {
    const [result] = await pool.execute(
        `INSERT INTO expenses (user_id, title, amount, category, payment_method, expense_date, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [userId, expense.title, expense.amount, expense.category, expense.payment_method || 'Cash', expense.expense_date, expense.notes || null]
    );
    return result.insertId;
}

async function updateExpense(userId, id, expense) {
    const [result] = await pool.execute(
        `UPDATE expenses
         SET title = ?, amount = ?, category = ?, payment_method = ?, expense_date = ?, notes = ?
         WHERE id = ? AND user_id = ?`,
        [expense.title, expense.amount, expense.category, expense.payment_method || 'Cash', expense.expense_date, expense.notes || null, id, userId]
    );
    return result.affectedRows;
}

async function deleteExpense(userId, id) {
    const [result] = await pool.execute('DELETE FROM expenses WHERE id = ? AND user_id = ?', [id, userId]);
    return result.affectedRows;
}

async function getAverageExpense(userId, excludeId = null) {
    const params = [userId];
    let sql = 'SELECT AVG(amount) AS average_amount FROM expenses WHERE user_id = ?';
    if (excludeId) {
        sql += ' AND id <> ?';
        params.push(excludeId);
    }
    const [rows] = await pool.execute(sql, params);
    return Number(rows[0]?.average_amount || 0);
}

async function getMonthlyCategorySpend(userId, category) {
    const [rows] = await pool.execute(
        `SELECT COALESCE(SUM(amount), 0) AS total
         FROM expenses
         WHERE user_id = ?
           AND category = ?
           AND YEAR(expense_date) = YEAR(CURDATE())
           AND MONTH(expense_date) = MONTH(CURDATE())`,
        [userId, category]
    );
    return Number(rows[0]?.total || 0);
}

module.exports = {
    getExpenses,
    createExpense,
    updateExpense,
    deleteExpense,
    getAverageExpense,
    getMonthlyCategorySpend
};
