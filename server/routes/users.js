const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function requireAdmin(req, res, next) {
  const user = db.prepare('SELECT username FROM users WHERE id = ?').get(req.session.userId);
  if (!user || user.username !== 'admin') {
    return res.status(403).json({ error: 'Solo el administrador puede realizar esta acción' });
  }
  next();
}

// GET /api/users — list all users (admin only)
router.get('/', requireAuth, requireAdmin, (req, res) => {
  const users = db.prepare(
    'SELECT id, username, display_name, blocked, created_at FROM users ORDER BY display_name ASC'
  ).all();
  res.json(users);
});

// POST /api/users — create user (admin only)
router.post('/', requireAuth, requireAdmin, (req, res) => {
  const { username, display_name, password } = req.body;
  if (!username || !display_name || !password) {
    return res.status(400).json({ error: 'Usuario, nombre y contraseña son requeridos' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username.trim());
  if (existing) {
    return res.status(409).json({ error: 'El nombre de usuario ya existe' });
  }

  const hash = bcrypt.hashSync(password, 10);
  const result = db.prepare(
    'INSERT INTO users (username, display_name, password_hash) VALUES (?, ?, ?)'
  ).run(username.trim().toLowerCase(), display_name.trim(), hash);

  const newUser = db.prepare(
    'SELECT id, username, display_name, blocked, created_at FROM users WHERE id = ?'
  ).get(result.lastInsertRowid);
  res.status(201).json(newUser);
});

// PATCH /api/users/:id/password — reset password (admin only)
router.patch('/:id/password', requireAuth, requireAdmin, (req, res) => {
  const { password } = req.body;
  if (!password || password.length < 6) {
    return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
  }

  const user = db.prepare('SELECT id, username FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

  const hash = bcrypt.hashSync(password, 10);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, req.params.id);
  res.json({ ok: true });
});

// DELETE /api/users/:id — delete user (admin only)
router.delete('/:id', requireAuth, requireAdmin, (req, res) => {
  const user = db.prepare('SELECT id, username FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });
  if (user.username === 'admin') {
    return res.status(400).json({ error: 'No se puede eliminar al administrador' });
  }

  // Reassign or nullify cases created by this user (keep data integrity)
  db.prepare('UPDATE cases SET created_by_id = (SELECT id FROM users WHERE username = \'admin\') WHERE created_by_id = ?').run(req.params.id);
  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// PATCH /api/users/:id/block — block or unblock user (admin only)
router.patch('/:id/block', requireAuth, requireAdmin, (req, res) => {
  const user = db.prepare('SELECT id, username FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });
  if (user.username === 'admin') {
    return res.status(400).json({ error: 'No se puede bloquear al administrador' });
  }

  const { blocked } = req.body;
  db.prepare('UPDATE users SET blocked = ? WHERE id = ?').run(blocked ? 1 : 0, req.params.id);

  // If blocking, destroy all active sessions for this user would require session store iteration;
  // since we use in-memory sessions, the user will be rejected at next request via /me check.
  const updated = db.prepare(
    'SELECT id, username, display_name, blocked, created_at FROM users WHERE id = ?'
  ).get(req.params.id);
  res.json(updated);
});

module.exports = router;
