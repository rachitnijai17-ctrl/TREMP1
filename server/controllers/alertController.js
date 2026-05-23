const alertModel = require('../models/alertModel');

async function getAlerts(req, res, next) {
    try {
        const alerts = await alertModel.getAlerts(req.userId);
        res.json({ alerts });
    } catch (err) {
        next(err);
    }
}

module.exports = { getAlerts };
