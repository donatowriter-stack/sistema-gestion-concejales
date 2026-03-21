require('dotenv').config();
const express = require('express');
const session = require('express-session');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs');

// Initialize DB on startup
const db = require('./db');

// Auto-seed if no users exist
const dbPathUsed = process.env.DB_PATH || 'data/concejales.db (local)';
const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get();
console.log(`[db] Ruta: ${dbPathUsed} | Usuarios en DB: ${userCount.count}`);
if (userCount.count === 0) {
  console.log('[seed] No hay usuarios. Ejecutando seed automático...');
  require('./seed');
} else {
  const users = db.prepare('SELECT username FROM users').all();
  console.log('[db] Usuarios encontrados:', users.map(u => u.username).join(', '));
}

const authRoutes = require('./routes/auth');
const casesRoutes = require('./routes/cases');
const contactsRoutes = require('./routes/contacts');
const usersRoutes = require('./routes/users');

const app = express();
const PORT = process.env.PORT || process.env.SERVER_PORT || 3001;
const NODE_ENV = process.env.NODE_ENV || 'production';
const SESSION_SECRET = process.env.SESSION_SECRET;
if (!SESSION_SECRET && NODE_ENV === 'production') {
  console.error('ERROR: SESSION_SECRET no está configurado. Defina la variable de entorno SESSION_SECRET antes de iniciar en producción.');
  process.exit(1);
}
const secret = SESSION_SECRET || 'dev-only-secret';

app.set('trust proxy', 1);

app.use(helmet());
app.use(helmet.crossOriginResourcePolicy({ policy: "cross-origin" }));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Demasiados intentos de inicio de sesión. Por favor, intente nuevamente más tarde.' },
  standardHeaders: true,
  legacyHeaders: false,
});

if (NODE_ENV === 'development') {
  app.use(cors({
    origin: 'http://localhost:5173',
    credentials: true
  }));
}

app.use(session({
  secret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: NODE_ENV === 'production',
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 1000 * 60 * 60 * 24 * 7 // 7 días
  }
}));

// API routes
app.use('/api/auth/login', loginLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/cases', casesRoutes);
app.use('/api/contacts', contactsRoutes);
app.use('/api/users', usersRoutes);

// Serve uploaded files
const uploadsDir = process.env.UPLOADS_PATH || path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

// Serve frontend in production
if (NODE_ENV === 'production') {
  const distPath = path.join(__dirname, '..', 'client', 'dist');
  app.use(express.static(distPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`\n✓ Servidor corriendo en http://localhost:${PORT}`);
  if (NODE_ENV === 'development') {
    console.log('✓ Frontend en http://localhost:5173');
  }
  console.log('\nUsuarios de prueba:');
  console.log('  usuario: admin  contraseña: admin123');
  console.log('  usuario: maria  contraseña: maria123');
  console.log('  (ver server/seed.js para todos los usuarios)\n');
});
