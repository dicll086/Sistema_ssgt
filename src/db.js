const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = process.env.NODE_ENV === 'test' ? ':memory:' : path.resolve(__dirname, '../database.sqlite');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  // Tabla de usuarios
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('personal', 'trabajadora_social', 'admin')),
      full_name TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Tabla de trabajadores mineros
  db.run(`
    CREATE TABLE IF NOT EXISTS workers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      dni TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      position TEXT NOT NULL,
      area TEXT NOT NULL,
      shift_group TEXT NOT NULL
    )
  `);

  // Tabla de tareos diarios
  db.run(`
    CREATE TABLE IF NOT EXISTS tareos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      shift TEXT NOT NULL,
      worker_id INTEGER NOT NULL,
      attendance_status TEXT NOT NULL, -- 'ASISTIO', 'FALTA', 'DESCANSO_MEDICO', 'PERMISO', 'VACACIONES'
      hours_worked REAL DEFAULT 0,
      notes TEXT,
      created_by INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(worker_id) REFERENCES workers(id),
      FOREIGN KEY(created_by) REFERENCES users(id)
    )
  `);

  // Tabla de descansos médicos (exclusivos para gestión por trabajadora_social)
  db.run(`
    CREATE TABLE IF NOT EXISTS descansos_medicos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tareo_id INTEGER,
      worker_id INTEGER NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      total_days INTEGER NOT NULL,
      citt_code TEXT, -- Código CITT o descanso médico
      diagnosis TEXT NOT NULL,
      medical_center TEXT,
      social_notes TEXT,
      status TEXT DEFAULT 'PENDIENTE_REVISION', -- 'PENDIENTE_REVISION', 'VALIDADO', 'RECHAZADO'
      processed_by INTEGER,
      processed_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(tareo_id) REFERENCES tareos(id),
      FOREIGN KEY(worker_id) REFERENCES workers(id),
      FOREIGN KEY(processed_by) REFERENCES users(id)
    )
  `);

  // Crear usuario inicial de prueba si no existen
  const salt = bcrypt.genSaltSync(10);
  const hashedPassword = bcrypt.hashSync('123456', salt);

  db.run(`INSERT OR IGNORE INTO users (id, username, password, role, full_name) VALUES
    (1, 'operador1', '${hashedPassword}', 'personal', 'Juan Pérez - Supervisor Minero'),
    (2, 'tsocial1', '${hashedPassword}', 'trabajadora_social', 'Maria Elena - Trabajadora Social')
  `);

  db.run(`INSERT OR IGNORE INTO workers (id, dni, full_name, position, area, shift_group) VALUES
    (1, '71234567', 'Carlos Mina', 'Perforista', 'Mina Subterránea', 'Guardia A'),
    (2, '72345678', 'Ana Rojas', 'Geóloga', 'Exploraciones', 'Guardia B'),
    (3, '73456789', 'Luis Torres', 'Mecánico de Equipo Pesado', 'Mantenimiento', 'Guardia A')
  `);
});

module.exports = db;
