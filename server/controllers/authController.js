const bcrypt = require('bcrypt');
const userModel = require('../models/userModel');

async function register(req, res, next) {
    try {
        const { name, email, password } = req.body;
        const passwordHash = await bcrypt.hash(password, 12);
        const user = await userModel.createUser({ name, email, password: passwordHash });
        res.status(201).json({ user: { ...user, role: 'Project Reviewer' } });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Email is already registered.' });
        }
        next(err);
    }
}

async function login(req, res, next) {
    try {
        const { email, password } = req.body;
        const user = await userModel.findUserByEmail(email);
        if (!user) return res.status(401).json({ message: 'Invalid email or password.' });

        const matches = await bcrypt.compare(password, user.password);
        if (!matches) return res.status(401).json({ message: 'Invalid email or password.' });

        res.json({
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: 'Project Reviewer'
            }
        });
    } catch (err) {
        next(err);
    }
}

module.exports = { register, login };
