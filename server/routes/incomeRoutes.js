const express = require('express');
const incomeController = require('../controllers/incomeController');
const { requireUser } = require('../middleware/authMiddleware');
const { validateIncome } = require('../middleware/validate');

const router = express.Router();

router.get('/', requireUser, incomeController.getIncome);
router.post('/', requireUser, validateIncome, incomeController.createIncome);
router.delete('/:id', requireUser, incomeController.deleteIncome);

module.exports = router;
