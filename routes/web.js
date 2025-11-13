const express = require('express');
const path = require('path');
const router = express.Router();

router.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

router.get('/academy', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/academy.html'));
});

router.get('/services', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/services.html'));
});

router.get('/profile', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/profile.html'));
});

module.exports = router;