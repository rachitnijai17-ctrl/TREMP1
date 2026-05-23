const express = require('express');
const alertController = require('../controllers/alertController');
const { requireUser } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', requireUser, alertController.getAlerts);

module.exports = router;
