# Sistema de Gestión - Bloque Concejal

## Inicio rápido

### Primera vez (instalar y configurar)
```bash
# Desde la carpeta del proyecto:
npm run install:all   # Instala todas las dependencias
npm run seed          # Crea los 6 usuarios iniciales
```

### Iniciar en desarrollo
```bash
npm run dev
# Backend: http://localhost:3001
# Frontend: http://localhost:5173
```

### Iniciar en producción (un solo proceso)
```bash
npm run build   # Compila el frontend
npm start       # Sirve todo desde http://localhost:3001
```

---

## Usuarios iniciales

| Usuario  | Nombre               | Contraseña   |
|----------|----------------------|--------------|
| admin    | Administrador        | admin123     |
| maria    | María González       | maria123     |
| carlos   | Carlos López         | carlos123    |
| laura    | Laura Martínez       | laura123     |
| diego    | Diego Rodríguez      | diego123     |
| ana      | Ana Fernández        | ana123       |

**Importante:** Cambiar las contraseñas después del primer uso.

---

## Datos almacenados

- Base de datos: `data/concejales.db` (SQLite, un solo archivo)
- Archivos adjuntos: `uploads/`

Para hacer backup, alcanza con copiar esas dos carpetas.
