class Booking {
  constructor(db) {
    this.db = db;
  }

  create(bookingData, callback) {
    const { client_name, client_email, service_type, booking_date, booking_time } = bookingData;
    
    this.db.run(
      `INSERT INTO bookings (client_name, client_email, service_type, booking_date, booking_time) 
       VALUES (?, ?, ?, ?, ?)`,
      [client_name, client_email, service_type, booking_date, booking_time],
      function(err) {
        if (err) {
          callback(err);
        } else {
          // Mark time slot as booked
          this.db.run(
            `UPDATE time_slots SET is_booked = 1 WHERE date = ? AND time = ?`,
            [booking_date, booking_time]
          );
          callback(null, { id: this.lastID, ...bookingData });
        }
      }.bind(this)
    );
  }

  findAll(callback) {
    this.db.all(`SELECT * FROM bookings ORDER BY created_at DESC`, callback);
  }

  findByDate(date, callback) {
    this.db.all(`SELECT * FROM bookings WHERE booking_date = ?`, [date], callback);
  }
}

module.exports = Booking;