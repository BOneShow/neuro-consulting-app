const express = require('express');
const router = express.Router();
const sqlite3 = require('sqlite3').verbose();
const Booking = require('../models/Booking');
const { sendTelegramNotification } = require('../controllers/notificationController');

const db = new sqlite3.Database(process.env.DB_PATH || './database.sqlite');
const bookingModel = new Booking(db);

// Get available time slots for a date
router.get('/slots', (req, res) => {
  const { date } = req.query;
  
  db.all(
    `SELECT time, is_booked FROM time_slots WHERE date = ? ORDER BY time`,
    [date],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      const slots = rows.map(row => ({
        time: row.time,
        booked: Boolean(row.is_booked)
      }));
      
      res.json(slots);
    }
  );
});

// Create new booking
router.post('/book', async (req, res) => {
  try {
    const { date, time, service, name, email } = req.body;
    
    bookingModel.create({
      client_name: name,
      client_email: email,
      service_type: service,
      booking_date: date,
      booking_time: time
    }, async (err, booking) => {
      if (err) {
        return res.status(500).json({ error: 'Ошибка при создании записи' });
      }
      
      // Send immediate notification
      await sendTelegramNotification(
        `✅ Новая запись!\nИмя: ${name}\nEmail: ${email}\nУслуга: ${service}\nДата: ${date}\nВремя: ${time}\nID: ${booking.id}`
      );
      
      res.json({ id: booking.id, message: 'Запись успешно создана' });
    });
    
  } catch (error) {
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

// Get all bookings (for admin)
router.get('/bookings', (req, res) => {
  bookingModel.findAll((err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

module.exports = router;