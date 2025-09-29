// index.js

const express = require('express');
const app = express();
const PORT = 3000;

app.use(express.json());

// Configuration
const TOTAL_SEATS = 10;
const LOCK_TIMEOUT = 30 * 1000; // 30 seconds

// In-memory data stores
let seats = Array.from({ length: TOTAL_SEATS }, (_, i) => ({
  id: i + 1,
  status: 'available', // available | locked | booked
  lockedBy: null,
  lockExpiry: null,
}));

let lockTimers = {}; // To manage timeouts

// Utility: Clear lock if timeout expires
function autoUnlockSeat(seatId) {
  lockTimers[seatId] = setTimeout(() => {
    const seat = seats.find(s => s.id === seatId);
    if (seat && seat.status === 'locked') {
      console.log(`Lock expired for seat ${seatId}`);
      seat.status = 'available';
      seat.lockedBy = null;
      seat.lockExpiry = null;
    }
  }, LOCK_TIMEOUT);
}

// GET all seats
app.get('/seats', (req, res) => {
  res.json(seats);
});

// POST lock seat
app.post('/lock', (req, res) => {
  const { seatId, userId } = req.body;

  const seat = seats.find(s => s.id === seatId);
  if (!seat) return res.status(404).json({ message: 'Seat not found' });

  if (seat.status === 'booked') {
    return res.status(400).json({ message: 'Seat already booked' });
  }

  if (seat.status === 'locked' && seat.lockedBy !== userId) {
    return res.status(400).json({ message: 'Seat is temporarily locked by another user' });
  }

  seat.status = 'locked';
  seat.lockedBy = userId;
  seat.lockExpiry = Date.now() + LOCK_TIMEOUT;

  // Clear previous timeout if any
  clearTimeout(lockTimers[seatId]);

  // Set new auto unlock
  autoUnlockSeat(seatId);

  return res.json({ message: 'Seat locked successfully', seat });
});

// POST confirm booking
app.post('/confirm', (req, res) => {
  const { seatId, userId } = req.body;

  const seat = seats.find(s => s.id === seatId);
  if (!seat) return res.status(404).json({ message: 'Seat not found' });

  if (seat.status !== 'locked' || seat.lockedBy !== userId) {
    return res.status(400).json({ message: 'Seat not locked by this user or already booked' });
  }

  // Confirm booking
  seat.status = 'booked';
  seat.lockedBy = null;
  seat.lockExpiry = null;

  clearTimeout(lockTimers[seatId]);

  return res.json({ message: 'Seat booked successfully', seat });
});

// POST release seat manually
app.post('/release', (req, res) => {
  const { seatId, userId } = req.body;

  const seat = seats.find(s => s.id === seatId);
  if (!seat) return res.status(404).json({ message: 'Seat not found' });

  if (seat.status !== 'locked' || seat.lockedBy !== userId) {
    return res.status(400).json({ message: 'Seat not locked by this user' });
  }

  // Release lock
  seat.status = 'available';
  seat.lockedBy = null;
  seat.lockExpiry = null;

  clearTimeout(lockTimers[seatId]);

  return res.json({ message: 'Seat released successfully' });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Ticket Booking System running at http://localhost:${PORT}`);
});
