const expenseModel = require('../models/expenseModel');
const budgetModel = require('../models/budgetModel');
const alertModel = require('../models/alertModel');

async function runExpenseAlerts(userId, expense, expenseId = null) {
    const alerts = [];
    const averageExpense = await expenseModel.getAverageExpense(userId, expenseId);

    if (averageExpense > 0 && Number(expense.amount) > averageExpense * 1.5) {
        const message = `Expense spike detected: ${expense.title} ($${Number(expense.amount).toFixed(2)}) is above 1.5x your average expense ($${averageExpense.toFixed(2)}).`;
        await alertModel.createAlert(userId, message, 'spike');
        alerts.push({ type: 'spike', message, averageExpense });
    }

    const budget = await budgetModel.findBudget(userId, expense.category);
    if (budget) {
        const monthlySpend = await expenseModel.getMonthlyCategorySpend(userId, expense.category);
        if (monthlySpend > Number(budget.monthly_limit)) {
            const message = `Budget exceeded for ${expense.category}: spent $${monthlySpend.toFixed(2)} of $${Number(budget.monthly_limit).toFixed(2)}.`;
            await alertModel.createAlert(userId, message, 'budget');
            alerts.push({ type: 'budget', message, monthlySpend, monthlyLimit: Number(budget.monthly_limit) });
        }
    }

    return alerts;
}

async function getExpenses(req, res, next) {
    try {
        const expenses = await expenseModel.getExpenses(req.userId, req.query);
        res.json({ expenses });
    } catch (err) {
        next(err);
    }
}

async function createExpense(req, res, next) {
    try {
        const id = await expenseModel.createExpense(req.userId, req.body);
        const alerts = await runExpenseAlerts(req.userId, req.body, id);
        res.status(201).json({
            expense: { id, ...req.body },
            warning: alerts.find((alert) => alert.type === 'spike')?.message || null,
            alerts
        });
    } catch (err) {
        next(err);
    }
}

async function updateExpense(req, res, next) {
    try {
        const affectedRows = await expenseModel.updateExpense(req.userId, req.params.id, req.body);
        if (!affectedRows) return res.status(404).json({ message: 'Expense not found.' });
        const alerts = await runExpenseAlerts(req.userId, req.body, Number(req.params.id));
        res.json({
            expense: { id: Number(req.params.id), ...req.body },
            warning: alerts.find((alert) => alert.type === 'spike')?.message || null,
            alerts
        });
    } catch (err) {
        next(err);
    }
}

async function deleteExpense(req, res, next) {
    try {
        const affectedRows = await expenseModel.deleteExpense(req.userId, req.params.id);
        if (!affectedRows) return res.status(404).json({ message: 'Expense not found.' });
        res.json({ message: 'Expense deleted.' });
    } catch (err) {
        next(err);
    }
}

module.exports = { getExpenses, createExpense, updateExpense, deleteExpense };
