const os = require('os');
const express = require('express');
const { Pool } = require('pg');

const PORT = process.env.PORT || 3000;

// All database settings come from environment variables (set in compose.yaml).
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  connectionTimeoutMillis: 3000,
});

// Without this handler, a dropped database connection would crash the process.
pool.on('error', (err) => {
  console.error('Database connection error:', err.message);
});

const app = express();
app.use(express.json());

app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.url}`);
  next();
});

function dbError(res, err) {
  console.error('Database error:', err.message);
  res.status(503).json({ error: 'Database unavailable. Please try again.' });
}

function parseId(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    res.status(400).json({ error: 'Invalid task id.' });
    return null;
  }
  return id;
}

// Liveness check: does NOT touch the database.
// "pod" is the host name of the container, so you can see which replica answered.
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', pod: os.hostname() });
});

app.get('/tasks', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, title, done, created_at FROM tasks ORDER BY id'
    );
    res.json(result.rows);
  } catch (err) {
    dbError(res, err);
  }
});

app.post('/tasks', async (req, res) => {
  const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
  if (!title || title.length > 200) {
    return res.status(400).json({ error: 'Title is required (max 200 characters).' });
  }
  try {
    const result = await pool.query(
      'INSERT INTO tasks (title) VALUES ($1) RETURNING id, title, done, created_at',
      [title]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    dbError(res, err);
  }
});

// Toggles the done flag of one task.
app.patch('/tasks/:id', async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;
  try {
    const result = await pool.query(
      'UPDATE tasks SET done = NOT done WHERE id = $1 RETURNING id, title, done, created_at',
      [id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Task not found.' });
    res.json(result.rows[0]);
  } catch (err) {
    dbError(res, err);
  }
});

app.delete('/tasks/:id', async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;
  try {
    const result = await pool.query('DELETE FROM tasks WHERE id = $1', [id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Task not found.' });
    res.status(204).end();
  } catch (err) {
    dbError(res, err);
  }
});

app.listen(PORT, () => {
  console.log(`Task Tracker API listening on port ${PORT}`);
  console.log(`Database host: ${process.env.DB_HOST || 'localhost'}`);
  pool
    .query('SELECT 1')
    .then(() => console.log('Connected to the database.'))
    .catch((err) => console.error('Could not reach the database yet:', err.message));
});
