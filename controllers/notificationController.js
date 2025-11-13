const axios = require('axios');

// Универсальная функция отправки сообщений в Telegram
const sendTelegramMessage = async (botToken, chatId, message, keyboard = null) => {
    try {
        const payload = {
            chat_id: chatId,
            text: message,
            parse_mode: 'Markdown'
        };

        // Добавляем клавиатуру если есть
        if (keyboard) {
            payload.reply_markup = keyboard;
        }

        const response = await axios.post(
            `https://api.telegram.org/bot${botToken}/sendMessage`,
            payload
        );

        return response.data;
    } catch (error) {
        console.error('Error sending Telegram message:', error.response?.data || error.message);
        throw error;
    }
};

// Функция для уведомлений администратора (старая функция, оставляем для совместимости)
const sendTelegramNotification = async (message) => {
    const botToken = process.env.BOT_TOKEN;
    const chatId = process.env.ADMIN_CHAT_ID;
    
    if (!botToken || !chatId) {
        console.log('Telegram credentials not configured');
        return;
    }
    
    return await sendTelegramMessage(botToken, chatId, message);
};

// Новая функция с поддержкой клавиатур
const sendTelegramMessageWithKeyboard = async (chatId, message, keyboard) => {
    const botToken = process.env.BOT_TOKEN;
    if (!botToken) {
        console.log('BOT_TOKEN not configured');
        return;
    }
    
    return await sendTelegramMessage(botToken, chatId, message, keyboard);
};

const startScheduler = (dbPath) => {
    const cron = require('node-cron');
    const Database = require('better-sqlite3');
    
    // Проверяем 24-часовые напоминания каждый час
    cron.schedule('0 * * * *', async () => {
        const db = new Database(dbPath);
        try {
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            const tomorrowStr = tomorrow.toISOString().split('T')[0];
            
            const bookings = db.prepare(`
                SELECT * FROM bookings 
                WHERE booking_date = ? AND reminder_sent_24h = 0
            `).all(tomorrowStr);
            
            for (const booking of bookings) {
                const message = `⏰ *Напоминание за 24 часа*\n\nСессия с *${booking.client_name}*\n📅 Завтра в *${booking.booking_time}*\n💼 Услуга: ${booking.service_type}`;
                
                // Отправляем напоминание администратору
                await sendTelegramNotification(message);
                
                // Отправляем напоминание пользователю если есть chat_id
                if (booking.user_chat_id) {
                    const userMessage = `⏰ *Напоминание о консультации*\n\nЗавтра в *${booking.booking_time}* у вас запланирована консультация с Инной Щербаковой.\n\nПодготовьте вопросы и будьте готовы к сессии!`;
                    await sendTelegramMessageWithKeyboard(booking.user_chat_id, userMessage);
                }
                
                // Помечаем как отправленное
                db.prepare(`
                    UPDATE bookings SET reminder_sent_24h = 1 
                    WHERE id = ?
                `).run(booking.id);
            }
        } finally {
            db.close();
        }
    });
    
    // Проверяем 1-часовые напоминания каждые 15 минут
    cron.schedule('*/15 * * * *', async () => {
        const db = new Database(dbPath);
        try {
            const now = new Date();
            const future = new Date(now.getTime() + 60 * 60 * 1000); // 1 час от сейчас
            
            const futureDate = future.toISOString().split('T')[0];
            const futureTime = future.toTimeString().slice(0, 5);
            
            const bookings = db.prepare(`
                SELECT * FROM bookings 
                WHERE booking_date = ? AND booking_time = ? AND reminder_sent_1h = 0
            `).all(futureDate, futureTime);
            
            for (const booking of bookings) {
                const message = `🔔 *Напоминание за 1 час*\n\nСкоро сессия с *${booking.client_name}*\n⏰ В *${booking.booking_time}*\n\nСсылка для подключения будет отправлена за 10 минут до начала.`;
                
                // Отправляем напоминание администратору
                await sendTelegramNotification(message);
                
                // Отправляем напоминание пользователю если есть chat_id
                if (booking.user_chat_id) {
                    const userMessage = `🔔 *Скоро начало консультации*\n\nЧерез 1 час в *${booking.booking_time}* у вас консультация с Инной Щербаковой.\n\nПриготовьтесь к встрече!`;
                    await sendTelegramMessageWithKeyboard(booking.user_chat_id, userMessage);
                }
                
                // Помечаем как отправленное
                db.prepare(`
                    UPDATE bookings SET reminder_sent_1h = 1 
                    WHERE id = ?
                `).run(booking.id);
            }
        } finally {
            db.close();
        }
    });
};

module.exports = { 
    sendTelegramNotification, 
    sendTelegramMessageWithKeyboard,
    startScheduler 
};