require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL && process.env.DATABASE_URL.includes('railway')
    ? { rejectUnauthorized: false }
    : false,
});

app.use(cors());
app.use(express.json());

// Serve index.html at root
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// GET /api/events — return all events
app.get('/api/events', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM events ORDER BY date ASC');
    res.json(result.rows);
  } catch (err) {
    console.error('GET /api/events error:', err);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
});

// POST /api/events — create event
app.post('/api/events', async (req, res) => {
  const { id, date, title, type } = req.body;
  if (!id || !date || !title || !type) {
    return res.status(400).json({ error: 'id, date, title, and type are required' });
  }
  try {
    const result = await pool.query(
      'INSERT INTO events (id, date, title, type) VALUES ($1, $2, $3, $4) RETURNING *',
      [id, date, title, type]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('POST /api/events error:', err);
    res.status(500).json({ error: 'Failed to create event' });
  }
});

// PUT /api/events/:id — update event
app.put('/api/events/:id', async (req, res) => {
  const { title, date, type } = req.body;
  if (!title || !date || !type) {
    return res.status(400).json({ error: 'title, date, and type are required' });
  }
  try {
    const result = await pool.query(
      'UPDATE events SET title=$1, date=$2, type=$3 WHERE id=$4 RETURNING *',
      [title, date, type, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('PUT /api/events/:id error:', err);
    res.status(500).json({ error: 'Failed to update event' });
  }
});

// DELETE /api/events/:id — delete event
app.delete('/api/events/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM events WHERE id=$1', [req.params.id]);
    res.status(204).send();
  } catch (err) {
    console.error('DELETE /api/events/:id error:', err);
    res.status(500).json({ error: 'Failed to delete event' });
  }
});

async function init() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS events (
      id   TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      title TEXT NOT NULL,
      type TEXT NOT NULL
    )
  `);
  console.log('Database ready');

  app.listen(PORT, () => {
    console.log(`MX Locker Calendar running on port ${PORT}`);
  });
}

init().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
