const jwt = require('jsonwebtoken');

function readToken(req) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) return null;
    try {
        return jwt.verify(token, process.env.JWT_SECRET);
    } catch {
        return null;
    }
}

function requireAdmin(req, res, next) {
    const claims = readToken(req);
    if (!claims || claims.role !== 'admin') {
        return res.status(401).json({ message: 'Admin sign-in required' });
    }
    req.admin = claims;
    next();
}

function requireCitizen(req, res, next) {
    const claims = readToken(req);
    if (!claims || claims.role !== 'citizen' || !claims.sub) {
        return res.status(401).json({ message: 'Please sign in to access your reports' });
    }
    req.citizen = { id: claims.sub };
    next();
}

module.exports = { requireAdmin, requireCitizen };
