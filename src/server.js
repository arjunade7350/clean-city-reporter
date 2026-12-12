require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const helmet = require('helmet');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const port = Number(process.env.PORT) || 3000;

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 24) {
    throw Error('Set JWT_SECRET to a random secret at least 24 characters long.');
}
if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
    throw Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env.');
}
if (!process.env.MONGODB_URI) {
    throw Error('Set MONGODB_URI in .env.');
}

fs.mkdirSync(path.join(process.cwd(), 'uploads'), { recursive: true });

app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
        directives: {
            ...helmet.contentSecurityPolicy.getDefaultDirectives(),
            'script-src': ["'self'", 'https://kit.fontawesome.com'],
            'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://cdnjs.cloudflare.com'],
            'font-src': ["'self'", 'https://fonts.gstatic.com', 'https://ka-f.fontawesome.com', 'https://cdnjs.cloudflare.com'],
            'img-src': ["'self'", 'data:', 'blob:'],
            'connect-src': ["'self'", 'https://ka-f.fontawesome.com']
        }
    }
}));
app.use(cors({ origin: process.env.CLIENT_ORIGIN || true }));
app.use(express.json({ limit: '30kb' }));
app.use(express.urlencoded({ extended: true, limit: '30kb' }));
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/reports', require('./routes/reports'));
app.use(express.static(path.join(process.cwd(), 'public')));
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use((err, req, res, next) => {
    console.error(err.message);
    if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ message: 'Photo must be 5 MB or smaller' });
    if (err.name === 'MulterError') return res.status(400).json({ message: 'Invalid photo upload' });
    if (err.name === 'ValidationError') return res.status(400).json({ message: 'Please check the submitted report fields' });
    res.status(err.status || 500).json({ message: err.status ? err.message : 'Server error. Please try again.' });
});

mongoose.connect(process.env.MONGODB_URI)
    .then(() => app.listen(port, () => console.log(`Clean City Reporter running at http://localhost:${port}`)))
    .catch((err) => {
        console.error('MongoDB connection failed:', err.message);
        process.exit(1);
    });
