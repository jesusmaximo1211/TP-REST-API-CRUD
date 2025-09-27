import express from 'express';
import morgan from 'morgan';
import cors from 'cors';
import { config } from 'dotenv';
import pkg from 'pg';

config(); // carga .env

const { Pool } = pkg;
const pool = new Pool({
  host: process.env.PGHOST,
  port: process.env.PGPORT,
  database: process.env.PGDATABASE,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD
});

const app = express();
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// Helper simple para consultas
async function q(sql, params) {
  const c = await pool.connect();
  try { return await c.query(sql, params); }
  finally { c.release(); }
}

// Asegura la tabla (si no corrió init.sql)
await q(`CREATE TABLE IF NOT EXISTS users(
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`);

// LIST (paginado + búsqueda)
app.get('/users', async (req, res, next) => {
  try {
    const qstr = (req.query.q || '').toString().trim().toLowerCase();
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit || '10', 10)));
    const offset = (page - 1) * limit;
    const where = qstr ? `WHERE LOWER(name) LIKE $1 OR LOWER(email) LIKE $1` : '';
    const params = qstr ? [`%${qstr}%`] : [];
    const total = await q(`SELECT COUNT(*)::int AS c FROM users ${where}`, params);
    const rows = await q(
      `SELECT id, name, email, created_at, updated_at
       FROM users
       ${where}
       ORDER BY id DESC
       LIMIT ${limit} OFFSET ${offset}`, params);
    res.json({ total: total.rows[0].c, page, limit, results: rows.rows });
  } catch (e) { next(e); }
});

// GET by id
app.get('/users/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { rows } = await q(`SELECT id, name, email, created_at, updated_at FROM users WHERE id=$1`, [id]);
    if (!rows.length) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json(rows[0]);
  } catch (e) { next(e); }
});

// CREATE
app.post('/users', async (req, res, next) => {
  try {
    const { name, email } = req.body || {};
    if (!name || !email) return res.status(400).json({ error: 'name y email son requeridos' });
    const { rows } = await q(
      `INSERT INTO users (name, email) VALUES ($1, $2)
       RETURNING id, name, email, created_at, updated_at`, [name, email]);
    res.status(201).json(rows[0]);
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Email ya en uso' });
    next(e);
  }
});

// PUT (reemplazo total)
app.put('/users/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { name, email } = req.body || {};
    if (!name || !email) return res.status(400).json({ error: 'name y email son requeridos' });
    const ex = await q(`SELECT 1 FROM users WHERE id=$1`, [id]);
    if (!ex.rowCount) return res.status(404).json({ error: 'Usuario no encontrado' });
    const { rows } = await q(
      `UPDATE users SET name=$1, email=$2, updated_at=NOW()
       WHERE id=$3
       RETURNING id, name, email, created_at, updated_at`, [name, email, id]);
    res.json(rows[0]);
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Email ya en uso' });
    next(e);
  }
});

// PATCH (parcial)
app.patch('/users/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { name, email } = req.body || {};
    const ex = await q(`SELECT 1 FROM users WHERE id=$1`, [id]);
    if (!ex.rowCount) return res.status(404).json({ error: 'Usuario no encontrado' });
    const fields = []; const values = []; let i = 1;
    if (name !== undefined) { fields.push(`name=$${i++}`); values.push(name); }
    if (email !== undefined) { fields.push(`email=$${i++}`); values.push(email); }
    if (!fields.length) return res.status(400).json({ error: 'Nada para actualizar' });
    values.push(id);
    const { rows } = await q(
      `UPDATE users SET ${fields.join(', ')}, updated_at=NOW()
       WHERE id=$${i}
       RETURNING id, name, email, created_at, updated_at`, values);
    res.json(rows[0]);
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Email ya en uso' });
    next(e);
  }
});

// DELETE
app.delete('/users/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const r = await q(`DELETE FROM users WHERE id=$1`, [id]);
    if (!r.rowCount) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.status(204).send();
  } catch (e) { next(e); }
});

// Health + 404 + errores
app.get('/health', (_req, res) => res.json({ ok: true }));
app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));
app.use((err, req, res, next) => { console.error(err); if (res.headersSent) return next(err); res.status(500).json({ error: 'Error interno' }); });

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`API http://localhost:${PORT}`));
