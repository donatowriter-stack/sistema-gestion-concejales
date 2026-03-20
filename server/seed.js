const bcrypt = require('bcryptjs');
const db = require('./db');

const users = [
  { username: 'admin',   display_name: 'Administrador',  password: 'admin123' },
  { username: 'maria',   display_name: 'María González', password: 'maria123' },
  { username: 'carlos',  display_name: 'Carlos López',   password: 'carlos123' },
  { username: 'laura',   display_name: 'Laura Martínez', password: 'laura123' },
  { username: 'diego',   display_name: 'Diego Rodríguez',password: 'diego123' },
  { username: 'ana',     display_name: 'Ana Fernández',  password: 'ana123' },
];

const insertUser = db.prepare(`
  INSERT OR IGNORE INTO users (username, password_hash, display_name)
  VALUES (?, ?, ?)
`);

let created = 0;
for (const user of users) {
  const hash = bcrypt.hashSync(user.password, 10);
  const result = insertUser.run(user.username, hash, user.display_name);
  if (result.changes > 0) created++;
}

console.log(`\n✓ Seed completado. ${created} usuario(s) creado(s).\n`);
console.log('Usuarios disponibles:');
console.log('┌─────────────┬──────────────────────┬──────────────┐');
console.log('│ Usuario     │ Nombre               │ Contraseña   │');
console.log('├─────────────┼──────────────────────┼──────────────┤');
for (const u of users) {
  console.log(`│ ${u.username.padEnd(11)} │ ${u.display_name.padEnd(20)} │ ${u.password.padEnd(12)} │`);
}
console.log('└─────────────┴──────────────────────┴──────────────┘\n');
console.log('Recordá cambiar las contraseñas después del primer login.\n');
