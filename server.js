require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const { initializeDatabase } = require('./config/database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));

// Глобальная переменная для базы
let db = null;

// Инициализация базы
initializeDatabase((err, database) => {
    if (err) {
        console.error('❌ Database initialization failed:', err);
        process.exit(1);
    } else {
        db = database;
        console.log('🚀 Database initialized successfully');
        
        // Устанавливаем db для API routes
        require('./routes/api').setDB(db);
    }
});

// Routes
app.use('/api', require('./routes/api'));
app.use('/', require('./routes/web'));

// Health check
app.get('/health', (req, res) => {
    res.json({ 
        status: 'OK', 
        service: 'Neuro Consulting App',
        database: db ? 'connected' : 'connecting',
        storage: '/data/database.sqlite',
        timestamp: new Date().toISOString()
    });
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('🛑 Shutting down gracefully...');
    if (db) {
        db.close((err) => {
            if (err) {
                console.error('Database close error:', err);
            } else {
                console.log('✅ Database connection closed');
            }
            process.exit(0);
        });
    } else {
        process.exit(0);
    }
});

app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`💾 Database storage: /data/database.sqlite`);
    console.log(`👥 Ready for concurrent users`);
});