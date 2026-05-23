const incomeModel = require('../models/incomeModel');

async function getIncome(req, res, next) {
    try {
        const income = await incomeModel.getIncome(req.userId);
        res.json({ income });
    } catch (err) {
        next(err);
    }
}

async function createIncome(req, res, next) {
    try {
        const id = await incomeModel.createIncome(req.userId, req.body);
        res.status(201).json({ income: { id, ...req.body } });
    } catch (err) {
        next(err);
    }
}

async function deleteIncome(req, res, next) {
    try {
        const affectedRows = await incomeModel.deleteIncome(req.userId, req.params.id);
        if (!affectedRows) return res.status(404).json({ message: 'Income not found.' });
        res.json({ message: 'Income deleted.' });
    } catch (err) {
        next(err);
    }
}

module.exports = { getIncome, createIncome, deleteIncome };
