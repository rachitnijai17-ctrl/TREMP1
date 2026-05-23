const express = require('express');
const expenseController = require('../controllers/expenseController');
const { requireUser } = require('../middleware/authMiddleware');
const { validateExpense } = require('../middleware/validate');

const router = express.Router();

router.get('/', requireUser, expenseController.getExpenses);
router.post('/', requireUser, validateExpense, expenseController.createExpense);
router.put('/:id', requireUser, validateExpense, expenseController.updateExpense);
router.delete('/:id', requireUser, expenseController.deleteExpense);

module.exports = router;
