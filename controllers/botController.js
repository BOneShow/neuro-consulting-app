const { sendTelegramNotification } = require('./notificationController');

class BotController {
    constructor(botToken) {
        this.botToken = botToken;
    }

    // Обработка входящих сообщений от пользователей
    handleUpdate(update) {
        if (update.message) {
            const chatId = update.message.chat.id;
            const text = update.message.text;

            // Команда /start
            if (text === '/start') {
                this.sendWelcomeMessage(chatId);
            }

            // Команда /myid
            if (text === '/myid') {
                this.sendChatId(chatId);
            }
        }
    }

    // Приветственное сообщение с кнопкой запуска
    async sendWelcomeMessage(chatId) {
        const welcomeText = `👋 Добро пожаловать!

Я - бот для записи на консультации к *Инне Щербаковой*, эксперту по нейроинжинирингу.

Здесь вы можете:
• Записаться на персональную консультацию
• Получить уведомления о предстоящих сессиях
• Узнать о доступных услугах

*Ваш Chat ID:* \`${chatId}\`
Сохраните этот номер для получения уведомлений.`;

        const keyboard = {
            inline_keyboard: [
                [{
                    text: "🚀 Открыть приложение",
                    web_app: { url: `https://yourdomain.com` }
                }],
                [{
                    text: "📋 Мои записи",
                    callback_data: "my_bookings"
                }],
                [{
                    text: "ℹ️ Узнать мой Chat ID",
                    callback_data: "get_my_id"
                }]
            ]
        };

        try {
            await sendTelegramNotification(this.botToken, chatId, welcomeText, keyboard);
        } catch (error) {
            console.error('Error sending welcome message:', error);
        }
    }

    // Отправка Chat ID пользователю
    async sendChatId(chatId) {
        const message = `🆔 *Ваш Chat ID:* \`${chatId}\`\n\nИспользуйте этот номер в приложении для получения уведомлений о записях.`;

        try {
            await sendTelegramNotification(this.botToken, chatId, message);
        } catch (error) {
            console.error('Error sending chat ID:', error);
        }
    }

    // Обработка callback от кнопок
    async handleCallback(callbackQuery) {
        const chatId = callbackQuery.message.chat.id;
        const data = callbackQuery.data;

        if (data === 'get_my_id') {
            await this.sendChatId(chatId);
        } else if (data === 'my_bookings') {
            await this.sendBookingsInfo(chatId);
        }

        // Ответ на callback чтобы убрать "часики" у кнопки
        await this.answerCallback(callbackQuery.id);
    }

    async sendBookingsInfo(chatId) {
        const message = `📋 *Ваши записи*\n\nФункция просмотра записей доступна в основном приложении. Нажмите кнопку "Открыть приложение" ниже.`;

        const keyboard = {
            inline_keyboard: [[{
                text: "🚀 Открыть приложение",
                web_app: { url: `https://yourdomain.com` }
            }]]
        };

        await sendTelegramNotification(this.botToken, chatId, message, keyboard);
    }

    async answerCallback(callbackQueryId) {
        const url = `https://api.telegram.org/bot${this.botToken}/answerCallbackQuery`;
        
        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    callback_query_id: callbackQueryId
                })
            });
            return await response.json();
        } catch (error) {
            console.error('Error answering callback:', error);
        }
    }
}

module.exports = BotController;