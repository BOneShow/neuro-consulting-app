const initializeTimeSlots = (db) => {
  const dates = [];
  const today = new Date();
  
  for (let i = 0; i < 7; i++) {
    const date = new Date(today);
    date.setDate(today.getDate() + i);
    dates.push(date.toISOString().split('T')[0]);
  }

  const times = ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00', '18:00'];

  dates.forEach(date => {
    times.forEach(time => {
      db.run(
        `INSERT OR IGNORE INTO time_slots (date, time, is_booked) VALUES (?, ?, ?)`,
        [date, time, 0]
      );
    });
  });
};

module.exports = { initializeTimeSlots };