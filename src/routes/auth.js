const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const { requireCitizen } = require('../middleware');

const adminLoginLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
const citizenAuthLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });

function createCitizenSession(user, res) {
    const token = jwt.sign({ role: 'citizen' }, process.env.JWT_SECRET, {
        subject: user._id.toString(),
        expiresIn: '8h'
    });
    res.json({
        token,
        role: 'user',
        user: { id: user._id, name: user.name, email: user.email }
    });
}

router.post('/register', citizenAuthLimit, async (req, res, next) => {
    try {
        const name = String(req.body.name || '').trim();
        const email = String(req.body.email || '').trim().toLowerCase();
        const password = String(req.body.password || '');

        if (name.length < 2 || name.length > 100) {
            return res.status(400).json({ message: 'Enter your name (2 to 100 characters)' });
        }
        if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({ message: 'Enter a valid email address' });
        }
        if (password.length < 8 || password.length > 128) {
            return res.status(400).json({ message: 'Password must be between 8 and 128 characters' });
        }

        const existing = await User.findOne({ email }).lean();
        if (existing) return res.status(409).json({ message: 'An account with this email already exists' });

        const user = await User.create({
            name,
            email,
            passwordHash: await bcrypt.hash(password, 12)
        });
        createCitizenSession(user, res);
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ message: 'An account with this email already exists' });
        next(error);
    }
});

router.post('/user-login', citizenAuthLimit, async (req, res, next) => {
    try {
        const email = String(req.body.email || '').trim().toLowerCase();
        const password = String(req.body.password || '');
        const user = await User.findOne({ email }).select('+passwordHash');
        if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }
        createCitizenSession(user, res);
    } catch (error) {
        next(error);
    }
});

router.get('/me', requireCitizen, async (req, res, next) => {
    try {
        const user = await User.findById(req.citizen.id).select('name email');
        if (!user) return res.status(401).json({ message: 'Account not found. Please sign in again.' });
        res.json({ user: { id: user._id, name: user.name, email: user.email } });
    } catch (error) {
        next(error);
    }
});

router.post('/login', adminLoginLimit, async (req, res, next) => {
    try {
        const email = String(req.body.email || '').trim().toLowerCase();
        const password = String(req.body.password || '');
        const expected = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
        const stored = process.env.ADMIN_PASSWORD || '';

        if (email && email === expected && stored) {
            const adminMatches = stored.startsWith('$2')
                ? await bcrypt.compare(password, stored)
                : password === stored;
            if (adminMatches) {
                return res.json({
                    role: 'admin',
                    token: jwt.sign({ role: 'admin', email }, process.env.JWT_SECRET, { expiresIn: '8h' }),
                    admin: { email }
                });
            }
        }

        const user = await User.findOne({ email }).select('+passwordHash');
        if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }
        createCitizenSession(user, res);
    } catch (error) {
        next(error);
    }
});

module.exports = router;
