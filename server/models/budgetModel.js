const pool = require('../config/db');

async function getBudgets(userId) {
    const [rows] = await pool.execute(
        `SELECT b.*,
                COALESCE(SUM(
                    CASE
                        WHEN YEAR(e.expense_date) = YEAR(CURDATE())
                         AND MONTH(e.expense_date) = MONTH(CURDATE())
                        THEN e.amount
                        ELSE 0
                    END
                ), 0) AS spent
         FROM budgets b
         LEFT JOIN expenses e ON e.user_id = b.user_id AND e.category = b.category
         WHERE b.user_id = ?
         GROUP BY b.id
         ORDER BY b.category`,
        [userId]
    );
    return rows;
}

async function upsertBudget(userId, category, monthlyLimit) {
    await pool.execute(
        `INSERT INTO budgets (user_id, category, monthly_limit)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE monthly_limit = VALUES(monthly_limit)`,
        [userId, category, monthlyLimit]
    );
}

async function findBudget(userId, category) {
    const [rows] = await pool.execute(
        'SELECT * FROM budgets WHERE user_id = ? AND category = ? LIMIT 1',
        [userId, category]
    );
    return rows[0] || null;
}

module.exports = { getBudgets, upsertBudget, findBudget };
