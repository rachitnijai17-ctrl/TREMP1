const budgetModel = require('../models/budgetModel');
const expenseModel = require('../models/expenseModel');
const alertModel = require('../models/alertModel');

async function getBudgets(req, res, next) {
    try {
        const budgets = await budgetModel.getBudgets(req.userId);
        res.json({ budgets });
    } catch (err) {
        next(err);
    }
}

async function setBudget(req, res, next) {
    try {
        const { category, monthly_limit } = req.body;
        await budgetModel.upsertBudget(req.userId, category, monthly_limit);

        const monthlySpend = await expenseModel.getMonthlyCategorySpend(req.userId, category);
        let alert = null;
        if (monthlySpend > Number(monthly_limit)) {
            const message = `Budget exceeded for ${category}: spent $${monthlySpend.toFixed(2)} of $${Number(monthly_limit).toFixed(2)}.`;
            await alertModel.createAlert(req.userId, message, 'budget');
            alert = { type: 'budget', message };
        }

        res.status(201).json({ budget: { category, monthly_limit: Number(monthly_limit), spent: monthlySpend }, alert });
    } catch (err) {
        next(err);
    }
}

module.exports = { getBudgets, setBudget };
