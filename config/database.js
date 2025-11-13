const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// Путь к базе в /data
const dbPath = process.env.DB_PATH || path.join('/data', 'database.sqlite');

const initializeDatabase = (callback) => {
    console.log('📁 Database path:', dbPath);
    
    // Создаем директорию /data если её нет
    const dataDir = path.dirname(dbPath);
    if (!fs.existsSync(dataDir)) {
        console.log('📁 Creating data directory:', dataDir);
        fs.mkdirSync(dataDir, { recursive: true });
    }
    
    const db = new sqlite3.Database(dbPath, (err) => {
        if (err) {
            console.error('❌ Database connection error:', err);
            callback(err);
            return;
        }
        
        console.log('✅ Connected to SQLite database');
        
        // Включаем WAL mode для лучшей производительности
        db.run('PRAGMA journal_mode = WAL', (err) => {
            if (err) console.error('WAL mode error:', err);
            else console.log('🔧 WAL mode enabled');
        });
        
        // Создаем таблицы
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
                reminder_sent_1h BOOLEAN DEFAULT 0,
                user_chat_id TEXT
            )`, (err) => {
                if (err) console.error('Bookings table error:', err);
                else console.log('✅ Bookings table ready');
            });
            
            db.run(`CREATE TABLE IF NOT EXISTS time_slots (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                date TEXT NOT NULL,
                time TEXT NOT NULL,
                is_booked BOOLEAN DEFAULT 0,
                UNIQUE(date, time)
            )`, (err) => {
                if (err) console.error('Time slots table error:', err);
                else console.log('✅ Time slots table ready');
            });
            
            // Инициализируем слоты
            initializeTimeSlots(db, () => {
                callback(null, db);
            });
        });
    });
};

const initializeTimeSlots = (db, callback) => {
    const dates = [];
    const today = new Date();
    
    for (let i = 0; i < 7; i++) {
        const date = new Date(today);
        date.setDate(today.getDate() + i);
        dates.push(date.toISOString().split('T')[0]);
    }

    const times = ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00', '18:00'];
    
    let completed = 0;
    const total = dates.length * times.length;
    
    dates.forEach(date => {
        times.forEach(time => {
            db.run(
                `INSERT OR IGNORE INTO time_slots (date, time, is_booked) VALUES (?, ?, ?)`,
                [date, time, 0],
                (err) => {
                    if (err && !err.message.includes('UNIQUE constraint')) {
                        console.error('Slot insertion error:', err);
                    }
                    completed++;
                    if (completed === total) {
                        console.log('✅ Time slots initialized');
                        callback();
                    }
                }
            );
        });
    });
};

// Helper функции
function dbAll(db, sql, params = []) {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
        });
    });
}

function dbRun(db, sql, params = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function(err) {
            if (err) reject(err);
            else resolve({ id: this.lastID, changes: this.changes });
        });
    });
}

function dbGet(db, sql, params = []) {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
            if (err) reject(err);
            else resolve(row);
        });
    });
}

module.exports = { initializeDatabase, dbAll, dbRun, dbGet, dbPath };