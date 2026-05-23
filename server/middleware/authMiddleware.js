function requireUser(req, res, next) {
    const userId = Number(req.header('x-user-id'));

    if (!Number.isInteger(userId) || userId <= 0) {
        return res.status(401).json({ message: 'Missing or invalid user session.' });
    }

    req.userId = userId;
    next();
}

module.exports = { requireUser };
