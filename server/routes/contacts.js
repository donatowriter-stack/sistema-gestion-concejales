const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const CARGO_LABELS = {
  secretario: 'Secretario/a',
  subsecretario: 'Subsecretario/a',
  director: 'Director/a',
  coordinador: 'Coordinador/a',
  empleado: 'Empleado/a',
};

// GET /api/contacts
router.get('/', requireAuth, (req, res) => {
  const contacts = db.prepare(
    'SELECT * FROM contacts ORDER BY name ASC'
  ).all();
  res.json(contacts.map(c => ({ ...c, cargo_label: CARGO_LABELS[c.cargo] || c.cargo })));
});

// POST /api/contacts
router.post('/', requireAuth, (req, res) => {
  const { name, cargo, area, phone, email, notes } = req.body;
  if (!name || !cargo || !area) {
    return res.status(400).json({ error: 'Nombre, cargo y área son requeridos' });
  }

  const result = db.prepare(`
    INSERT INTO contacts (name, cargo, area, phone, email, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(name.trim(), cargo, area.trim(), phone || null, email || null, notes || null);

  const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ ...contact, cargo_label: CARGO_LABELS[contact.cargo] });
});

// PATCH /api/contacts/:id
router.patch('/:id', requireAuth, (req, res) => {
  const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(req.params.id);
  if (!contact) return res.status(404).json({ error: 'Contacto no encontrado' });

  const { name, cargo, area, phone, email, notes } = req.body;
  db.prepare(`
    UPDATE contacts SET name=?, cargo=?, area=?, phone=?, email=?, notes=?, updated_at=datetime('now')
    WHERE id=?
  `).run(
    name ?? contact.name,
    cargo ?? contact.cargo,
    area ?? contact.area,
    phone !== undefined ? (phone || null) : contact.phone,
    email !== undefined ? (email || null) : contact.email,
    notes !== undefined ? (notes || null) : contact.notes,
    req.params.id
  );

  const updated = db.prepare('SELECT * FROM contacts WHERE id = ?').get(req.params.id);
  res.json({ ...updated, cargo_label: CARGO_LABELS[updated.cargo] });
});

// DELETE /api/contacts/:id
router.delete('/:id', requireAuth, (req, res) => {
  const contact = db.prepare('SELECT id FROM contacts WHERE id = ?').get(req.params.id);
  if (!contact) return res.status(404).json({ error: 'Contacto no encontrado' });

  // Clear reference in cases before deleting
  db.prepare('UPDATE cases SET responsible_contact_id = NULL WHERE responsible_contact_id = ?').run(req.params.id);
  db.prepare('DELETE FROM contacts WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
