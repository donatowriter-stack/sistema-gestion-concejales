const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');

const router = express.Router();

router.post('/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Usuario y contraseña requeridos' });
  }

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user) {
    return res.status(401).json({ error: 'Credenciales inválidas' });
  }

  const valid = bcrypt.compareSync(password, user.password_hash);
  if (!valid) {
    return res.status(401).json({ error: 'Credenciales inválidas' });
  }

  if (user.blocked) {
    return res.status(403).json({ error: 'Tu cuenta está bloqueada. Contactá al administrador.' });
  }

  req.session.userId = user.id;
  req.session.username = user.username;
  req.session.displayName = user.display_name;

  res.json({
    id: user.id,
    username: user.username,
    display_name: user.display_name
  });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

router.get('/me', (req, res) => {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({ error: 'No autenticado' });
  }
  const user = db.prepare('SELECT id, username, display_name, blocked FROM users WHERE id = ?').get(req.session.userId);
  if (!user) return res.status(401).json({ error: 'Usuario no encontrado' });
  if (user.blocked) {
    req.session.destroy(() => {});
    return res.status(403).json({ error: 'Tu cuenta está bloqueada.' });
  }
  res.json({ id: user.id, username: user.username, display_name: user.display_name });
});

module.exports = router;
