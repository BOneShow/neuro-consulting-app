const express = require('express');
const { dbAll, dbRun, dbGet } = require('../config/database');
const { sendTelegramNotification } = require('../controllers/notificationController');

const router = express.Router();

// Глобальная переменная для базы
let db = null;

// Функция для установки базы из server.js
const setDB = (database) => {
    db = database;
};

// Get available time slots
router.get('/slots', async (req, res) => {
    const { date } = req.query;
    
    if (!date) {
        return res.status(400).json({ error: 'Date parameter is required' });
    }

    if (!db) {
        return res.status(500).json({ error: 'Database not available' });
    }

    try {
        const rows = await dbAll(db,
            `SELECT time, is_booked FROM time_slots WHERE date = ? ORDER BY time`,
            [date]
        );
        
        const slots = rows.map(row => ({
            time: row.time,
            booked: Boolean(row.is_booked)
        }));
        
        res.json(slots);
    } catch (error) {
        console.error('Error fetching slots:', error);
        res.status(500).json({ error: 'Database error' });
    }
});

// Create booking
router.post('/book', async (req, res) => {
    if (!db) {
        return res.status(500).json({ error: 'Database not available' });
    }

    try {
        const { date, time, service, name, email, user_chat_id } = req.body;
        
        if (!date || !time || !service || !name || !email) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        // Начинаем транзакцию
        await dbRun(db, 'BEGIN TRANSACTION');
        
        try {
            // Проверяем слот
            const slot = await dbAll(db,
                `SELECT is_booked FROM time_slots WHERE date = ? AND time = ?`,
                [date, time]
            );
            
            if (slot.length === 0) {
                await dbRun(db, 'ROLLBACK');
                return res.status(400).json({ error: 'Time slot not found' });
            }
            
            if (slot[0].is_booked) {
                await dbRun(db, 'ROLLBACK');
                return res.status(400).json({ error: 'Time slot already booked' });
            }

            // Создаем запись
            const bookingResult = await dbRun(db,
                `INSERT INTO bookings (client_name, client_email, service_type, booking_date, booking_time, user_chat_id) 
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [name, email, service, date, time, user_chat_id]
            );
            
            // Обновляем слот
            await dbRun(db,
                `UPDATE time_slots SET is_booked = 1 WHERE date = ? AND time = ?`,
                [date, time]
            );
            
            await dbRun(db, 'COMMIT');
            
            const bookingId = bookingResult.lastID;
            
            // Уведомление
            sendTelegramNotification(
                `✅ Новая запись!\nИмя: ${name}\nEmail: ${email}\nУслуга: ${service}\nДата: ${date}\nВремя: ${time}\nID: ${bookingId}`
            ).catch(err => console.error('Telegram error:', err));
            
            res.json({ 
                id: bookingId, 
                message: 'Запись успешно создана'
            });
            
        } catch (error) {
            await dbRun(db, 'ROLLBACK');
            throw error;
        }
        
    } catch (error) {
        console.error('Booking error:', error);
        res.status(500).json({ error: 'Ошибка при создании записи' });
    }
});

// Health check
router.get('/health', async (req, res) => {
    if (!db) {
        return res.status(500).json({ 
            status: 'ERROR', 
            error: 'Database not connected' 
        });
    }

    try {
        await dbAll(db, 'SELECT 1');
        res.json({ 
            status: 'OK', 
            database: 'SQLite3 connected',
            storage: '/data/database.sqlite',
            performance: 'optimized for concurrent users'
        });
    } catch (error) {
        res.status(500).json({ 
            status: 'ERROR', 
            error: error.message 
        });
    }
});

module.exports = router;
module.exports.setDB = setDB;