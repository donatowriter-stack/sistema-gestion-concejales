const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const router = express.Router();

const uploadsDir = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: uploadsDir,
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, unique + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  const allowedExtensions = ['.pdf', '.doc', '.docx', '.png', '.jpg', '.jpeg', '.xls', '.xlsx'];
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowedExtensions.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error(`Tipo de archivo no permitido. Extensiones válidas: ${allowedExtensions.join(', ')}`));
  }
};

const upload = multer({ 
  storage, 
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter
});

const STATUS_LABELS = {
  pendiente: 'Pendiente',
  en_tramite: 'En trámite / Derivado',
  requiere_info: 'Requiere más info',
  rechazado: 'Rechazado',
  cerrado: 'Cerrado / Resuelto'
};

function enrichCase(c) {
  if (!c) return null;
  return { ...c, status_label: STATUS_LABELS[c.status] || c.status };
}

const CASE_SELECT = `
  SELECT c.*,
    cb.display_name AS created_by_name,
    ct.name AS responsible_contact_name,
    ct.cargo AS responsible_contact_cargo
  FROM cases c
  LEFT JOIN users cb ON c.created_by_id = cb.id
  LEFT JOIN contacts ct ON c.responsible_contact_id = ct.id
`;

// GET /api/cases
router.get('/', requireAuth, (req, res) => {
  const { type, area, from, to, search } = req.query;

  let sql = CASE_SELECT + ' WHERE 1=1';
  const params = [];

  if (type) { sql += ' AND c.type = ?'; params.push(type); }
  if (area) { sql += ' AND c.area = ?'; params.push(area); }
  if (from) { sql += ' AND c.entry_date >= ?'; params.push(from); }
  if (to) { sql += ' AND c.entry_date <= ?'; params.push(to); }
  if (search) {
    sql += ' AND (c.title LIKE ? OR c.resident_name LIKE ? OR c.description LIKE ?)';
    const like = `%${search}%`;
    params.push(like, like, like);
  }

  sql += ' ORDER BY c.created_at DESC';

  const cases = db.prepare(sql).all(...params);
  res.json(cases.map(enrichCase));
});

// GET /api/cases/:id
router.get('/:id', requireAuth, (req, res) => {
  const c = db.prepare(CASE_SELECT + ' WHERE c.id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Caso no encontrado' });

  const history = db.prepare(`
    SELECT h.*, u.display_name AS user_name
    FROM case_history h
    JOIN users u ON h.user_id = u.id
    WHERE h.case_id = ?
    ORDER BY h.created_at ASC
  `).all(req.params.id);

  const notes = db.prepare(`
    SELECT n.*, u.display_name AS user_name
    FROM case_notes n
    JOIN users u ON n.user_id = u.id
    WHERE n.case_id = ?
    ORDER BY n.created_at ASC
  `).all(req.params.id);

  const attachments = db.prepare(`
    SELECT a.*, u.display_name AS user_name
    FROM case_attachments a
    JOIN users u ON a.user_id = u.id
    WHERE a.case_id = ?
    ORDER BY a.created_at ASC
  `).all(req.params.id);

  res.json({ ...enrichCase(c), history, notes, attachments });
});

// POST /api/cases
router.post('/', requireAuth, (req, res) => {
  const {
    type, title, resident_name, resident_phone, resident_address, resident_email,
    description, area, area_custom, status = 'pendiente', status_note,
    responsible_contact_id, entry_date, due_date
  } = req.body;

  if (!type || !title) return res.status(400).json({ error: 'Tipo y título son requeridos' });
  if (!resident_name || !resident_name.trim()) return res.status(400).json({ error: 'El nombre y apellido es requerido' });
  if (!resident_phone || !resident_phone.trim()) return res.status(400).json({ error: 'El teléfono es requerido' });

  const result = db.prepare(`
    INSERT INTO cases (
      type, title, resident_name, resident_phone, resident_address, resident_email,
      description, area, area_custom, status, status_note,
      responsible_contact_id, created_by_id, entry_date, due_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    type, title, resident_name.trim(), resident_phone.trim(),
    resident_address || null, resident_email || null,
    description || null, area || null, area_custom || null,
    status, status_note || null,
    responsible_contact_id || null, req.session.userId,
    entry_date || new Date().toISOString().split('T')[0],
    due_date || null
  );

  const newCase = db.prepare(CASE_SELECT + ' WHERE c.id = ?').get(result.lastInsertRowid);

  db.prepare(`
    INSERT INTO case_history (case_id, user_id, action, new_value)
    VALUES (?, ?, 'creado', ?)
  `).run(newCase.id, req.session.userId, `Estado inicial: ${STATUS_LABELS[status]}`);

  res.status(201).json(enrichCase(newCase));
});

// PATCH /api/cases/:id
router.patch('/:id', requireAuth, (req, res) => {
  const c = db.prepare('SELECT * FROM cases WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Caso no encontrado' });

  const fields = [
    'type', 'title', 'resident_name', 'resident_phone', 'resident_address',
    'resident_email', 'description', 'area', 'area_custom', 'status',
    'status_note', 'responsible_contact_id', 'entry_date', 'due_date'
  ];

  const updates = [];
  const params = [];
  const historyEntries = [];

  for (const field of fields) {
    if (req.body[field] !== undefined) {
      if (field === 'status' && req.body[field] !== c[field]) {
        // If leaving requiere_info and there's a status_note, save it to history first
        if (c.status === 'requiere_info' && c.status_note) {
          historyEntries.push({
            action: 'info_requerida',
            old_value: null,
            new_value: `Información requerida (registrada): ${c.status_note}`
          });
        }
        historyEntries.push({
          action: 'cambio_estado',
          old_value: STATUS_LABELS[c[field]],
          new_value: STATUS_LABELS[req.body[field]]
        });
      } else if (field === 'responsible_contact_id' && req.body[field] !== c[field]) {
        const oldContact = c.responsible_contact_id
          ? db.prepare('SELECT name FROM contacts WHERE id = ?').get(c.responsible_contact_id)
          : null;
        const newContact = req.body[field]
          ? db.prepare('SELECT name FROM contacts WHERE id = ?').get(req.body[field])
          : null;
        historyEntries.push({
          action: 'cambio_responsable',
          old_value: oldContact ? oldContact.name : 'Sin asignar',
          new_value: newContact ? newContact.name : 'Sin asignar'
        });
      }
      updates.push(`${field} = ?`);
      params.push(req.body[field] === '' ? null : req.body[field]);
    }
  }

  if (updates.length === 0) return res.json(enrichCase(c));

  updates.push('updated_at = ?');
  params.push(new Date().toISOString());
  params.push(req.params.id);

  db.prepare(`UPDATE cases SET ${updates.join(', ')} WHERE id = ?`).run(...params);

  for (const entry of historyEntries) {
    db.prepare(`
      INSERT INTO case_history (case_id, user_id, action, old_value, new_value)
      VALUES (?, ?, ?, ?, ?)
    `).run(c.id, req.session.userId, entry.action, entry.old_value, entry.new_value);
  }

  if (historyEntries.length === 0 && updates.length > 1) {
    db.prepare(`
      INSERT INTO case_history (case_id, user_id, action)
      VALUES (?, ?, 'editado')
    `).run(c.id, req.session.userId);
  }

  const updated = db.prepare(CASE_SELECT + ' WHERE c.id = ?').get(req.params.id);
  res.json(enrichCase(updated));
});

// DELETE /api/cases/:id (admin only)
router.delete('/:id', requireAuth, (req, res) => {
  const user = db.prepare('SELECT username FROM users WHERE id = ?').get(req.session.userId);
  if (!user || user.username !== 'admin') {
    return res.status(403).json({ error: 'Solo el administrador puede eliminar casos' });
  }

  const c = db.prepare('SELECT id FROM cases WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Caso no encontrado' });

  db.prepare('DELETE FROM cases WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// POST /api/cases/:id/notes
router.post('/:id/notes', requireAuth, (req, res) => {
  const { content } = req.body;
  if (!content || !content.trim()) return res.status(400).json({ error: 'Contenido requerido' });

  const c = db.prepare('SELECT id FROM cases WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Caso no encontrado' });

  const result = db.prepare(`
    INSERT INTO case_notes (case_id, user_id, content) VALUES (?, ?, ?)
  `).run(req.params.id, req.session.userId, content.trim());

  db.prepare('UPDATE cases SET updated_at = ? WHERE id = ?')
    .run(new Date().toISOString(), req.params.id);

  const note = db.prepare(`
    SELECT n.*, u.display_name AS user_name
    FROM case_notes n JOIN users u ON n.user_id = u.id
    WHERE n.id = ?
  `).get(result.lastInsertRowid);

  res.status(201).json(note);
});

// POST /api/cases/:id/attachments
const uploadMiddleware = upload.array('files', 10);

router.post('/:id/attachments', requireAuth, (req, res, next) => {
  uploadMiddleware(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    next();
  });
}, (req, res) => {
  const c = db.prepare('SELECT id FROM cases WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Caso no encontrado' });

  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ error: 'No se recibieron archivos' });
  }

  const inserted = [];
  for (const file of req.files) {
    const result = db.prepare(`
      INSERT INTO case_attachments (case_id, user_id, filename, original_name)
      VALUES (?, ?, ?, ?)
    `).run(req.params.id, req.session.userId, file.filename, file.originalname);
    inserted.push({ id: result.lastInsertRowid, filename: file.filename, original_name: file.originalname });
  }

  db.prepare('UPDATE cases SET updated_at = ? WHERE id = ?')
    .run(new Date().toISOString(), req.params.id);

  db.prepare(`
    INSERT INTO case_history (case_id, user_id, action, new_value)
    VALUES (?, ?, 'adjunto_agregado', ?)
  `).run(req.params.id, req.session.userId, `${req.files.length} archivo(s) adjuntado(s)`);

  res.status(201).json(inserted);
});

// GET /api/cases/meta/users
router.get('/meta/users', requireAuth, (req, res) => {
  const users = db.prepare('SELECT id, username, display_name FROM users ORDER BY display_name').all();
  res.json(users);
});

module.exports = router;
