const express = require('express');
const BotController = require('../controllers/botController');

const router = express.Router();
const botController = new BotController(process.env.BOT_TOKEN);

// Webhook для Telegram
router.post('/webhook', (req, res) => {
    const update = req.body;
    
    // Обрабатываем сообщения
    if (update.message) {
        botController.handleUpdate(update);
    }
    
    // Обрабатываем callback от кнопок
    if (update.callback_query) {
        botController.handleCallback(update.callback_query);
    }
    
    res.send('OK');
});

// Установка webhook (вызови этот URL один раз для настройки)
router.get('/set-webhook', async (req, res) => {
    const webhookUrl = `${process.env.WEBHOOK_URL}/bot/webhook`;
    
    try {
        const response = await fetch(`https://api.telegram.org/bot${process.env.BOT_TOKEN}/setWebhook`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                url: webhookUrl
            })
        });
        
        const result = await response.json();
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;


