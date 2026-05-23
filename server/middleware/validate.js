function isPositiveNumber(value) {
    const numberValue = Number(value);
    return Number.isFinite(numberValue) && numberValue > 0;
}

function isNonNegativeNumber(value) {
    const numberValue = Number(value);
    return Number.isFinite(numberValue) && numberValue >= 0;
}

function isValidDate(value) {
    return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function validateRequired(fields, body) {
    const missing = fields.filter((field) => body[field] === undefined || body[field] === null || body[field] === '');
    return missing;
}

function validateRegistration(req, res, next) {
    const missing = validateRequired(['name', 'email', 'password'], req.body);
    if (missing.length) return res.status(400).json({ message: `Missing fields: ${missing.join(', ')}` });
    if (!/^[^\s@]+@[^\s@]+$/.test(req.body.email)) return res.status(400).json({ message: 'Invalid email address.' });
    if (String(req.body.password).length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    next();
}

function validateLogin(req, res, next) {
    const missing = validateRequired(['email', 'password'], req.body);
    if (missing.length) return res.status(400).json({ message: `Missing fields: ${missing.join(', ')}` });
    next();
}

function validateExpense(req, res, next) {
    const missing = validateRequired(['title', 'amount', 'category', 'expense_date'], req.body);
    if (missing.length) return res.status(400).json({ message: `Missing fields: ${missing.join(', ')}` });
    if (!isPositiveNumber(req.body.amount)) return res.status(400).json({ message: 'Amount must be positive.' });
    if (!isValidDate(req.body.expense_date)) return res.status(400).json({ message: 'Expense date must be YYYY-MM-DD.' });
    next();
}

function validateIncome(req, res, next) {
    const missing = validateRequired(['source', 'amount', 'income_date'], req.body);
    if (missing.length) return res.status(400).json({ message: `Missing fields: ${missing.join(', ')}` });
    if (!isPositiveNumber(req.body.amount)) return res.status(400).json({ message: 'Amount must be positive.' });
    if (!isValidDate(req.body.income_date)) return res.status(400).json({ message: 'Income date must be YYYY-MM-DD.' });
    next();
}

function validateBudget(req, res, next) {
    const missing = validateRequired(['category', 'monthly_limit'], req.body);
    if (missing.length) return res.status(400).json({ message: `Missing fields: ${missing.join(', ')}` });
    if (!isNonNegativeNumber(req.body.monthly_limit)) return res.status(400).json({ message: 'Monthly limit must be zero or greater.' });
    next();
}

module.exports = {
    validateRegistration,
    validateLogin,
    validateExpense,
    validateIncome,
    validateBudget
};
