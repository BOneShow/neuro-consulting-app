require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const cron = require('node-cron');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));

// Database initialization
const db = new sqlite3.Database(process.env.DB_PATH || './database.sqlite');

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_name TEXT NOT NULL,
    client_email TEXT NOT NULL,
    service_type TEXT NOT NULL,
    booking_date TEXT NOT NULL,
    booking_time TEXT NOT NULL,
    status TEXT DEFAULT 'confirmed',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    reminder_sent_24h BOOLEAN DEFAULT 0,
    reminder_sent_1h BOOLEAN DEFAULT 0
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS time_slots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    is_booked BOOLEAN DEFAULT 0,
    UNIQUE(date, time)
  )`);
});

// Routes
app.use('/api', require('./routes/api'));
app.use('/', require('./routes/web'));

// Initialize default time slots
require('./config/database').initializeTimeSlots(db);

// Start notification scheduler
require('./controllers/notificationController').startScheduler(db);

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});