const express = require('express');
const budgetController = require('../controllers/budgetController');
const { requireUser } = require('../middleware/authMiddleware');
const { validateBudget } = require('../middleware/validate');

const router = express.Router();

router.get('/', requireUser, budgetController.getBudgets);
router.post('/', requireUser, validateBudget, budgetController.setBudget);

module.exports = router;
