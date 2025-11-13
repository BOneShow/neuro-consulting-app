const axios = require('axios');

const sendTelegramNotification = async (message) => {
  try {
    const botToken = process.env.BOT_TOKEN;
    const chatId = process.env.ADMIN_CHAT_ID;
    
    if (!botToken || !chatId) {
      console.log('Telegram credentials not configured');
      return;
    }
    
    await axios.post(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      chat_id: chatId,
      text: message,
      parse_mode: 'HTML'
    });
    
  } catch (error) {
    console.error('Error sending Telegram notification:', error.message);
  }
};

const startScheduler = (db) => {
  const cron = require('node-cron');
  
  // Check for 24-hour reminders every hour
  cron.schedule('0 * * * *', () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];
    
    db.all(
      `SELECT * FROM bookings WHERE booking_date = ? AND reminder_sent_24h = 0`,
      [tomorrowStr],
      async (err, bookings) => {
        if (err) return;
        
        for (const booking of bookings) {
          await sendTelegramNotification(
            `⏰ Напоминание за 24 часа\nСессия с ${booking.client_name}\nЗавтра в ${booking.booking_time}\nУслуга: ${booking.service_type}`
          );
          
          // Mark as sent
          db.run(
            `UPDATE bookings SET reminder_sent_24h = 1 WHERE id = ?`,
            [booking.id]
          );
        }
      }
    );
  });
  
  // Check for 1-hour reminders every 15 minutes
  cron.schedule('*/15 * * * *', () => {
    const now = new Date();
    const future = new Date(now.getTime() + 60 * 60 * 1000); // 1 hour from now
    
    const futureDate = future.toISOString().split('T')[0];
    const futureTime = future.toTimeString().slice(0, 5);
    
    db.all(
      `SELECT * FROM bookings WHERE booking_date = ? AND booking_time = ? AND reminder_sent_1h = 0`,
      [futureDate, futureTime],
      async (err, bookings) => {
        if (err) return;
        
        for (const booking of bookings) {
          await sendTelegramNotification(
            `🔔 Напоминание за 1 час\nСкоро сессия с ${booking.client_name}\nВ ${booking.booking_time}\nСсылка для подключения: [будет отправлена за 10 минут до начала]`
          );
          
          // Mark as sent
          db.run(
            `UPDATE bookings SET reminder_sent_1h = 1 WHERE id = ?`,
            [booking.id]
          );
        }
      }
    );
  });
};

module.exports = { sendTelegramNotification, startScheduler };