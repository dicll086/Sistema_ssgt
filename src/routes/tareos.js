const express = require('express');
const router = express.Router();
const db = require('../db');
const { authenticateToken } = require('../middleware/auth');

// GET /api/tareos/workers - Obtener padrón de trabajadores
router.get('/workers', authenticateToken, (req, res) => {
  db.all(`SELECT * FROM workers ORDER BY full_name ASC`, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// GET /api/tareos - Obtener historial de tareos
router.get('/', authenticateToken, (req, res) => {
  const query = `
    SELECT t.*, w.full_name as worker_name, w.dni as worker_dni, w.position, w.area, u.full_name as created_by_name,
           dm.id as descanso_id, dm.status as descanso_status, dm.diagnosis
    FROM tareos t
    JOIN workers w ON t.worker_id = w.id
    LEFT JOIN users u ON t.created_by = u.id
    LEFT JOIN descansos_medicos dm ON dm.tareo_id = t.id
    ORDER BY t.date DESC, t.id DESC
  `;
  db.all(query, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// POST /api/tareos - Crear tareo (Personal o cualquier rol autorizado)
router.post('/', authenticateToken, (req, res) => {
  const { date, shift, worker_id, attendance_status, hours_worked, notes, descanso_medico } = req.body;

  if (!date || !shift || !worker_id || !attendance_status) {
    return res.status(400).json({ error: 'Campos requeridos faltantes (fecha, turno, trabajador, estado de asistencia)' });
  }

  const hours = attendance_status === 'ASISTIO' ? (hours_worked || 8) : 0;

  db.run(
    `INSERT INTO tareos (date, shift, worker_id, attendance_status, hours_worked, notes, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [date, shift, worker_id, attendance_status, hours, notes || '', req.user.id],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });

      const tareoId = this.lastID;

      // Si la asistencia es DESCANSO_MEDICO y viene información de descanso médico
      if (attendance_status === 'DESCANSO_MEDICO' && descanso_medico) {
        const { start_date, end_date, total_days, citt_code, diagnosis, medical_center } = descanso_medico;

        db.run(
          `INSERT INTO descansos_medicos (tareo_id, worker_id, start_date, end_date, total_days, citt_code, diagnosis, medical_center, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDIENTE_REVISION')`,
          [tareoId, worker_id, start_date || date, end_date || date, total_days || 1, citt_code || '', diagnosis || 'Descanso Médico Ingresado', medical_center || ''],
          function (err2) {
            if (err2) return res.status(500).json({ error: err2.message });
            return res.status(201).json({
              message: 'Tareo y solicitud de descanso médico registrados correctamente. Queda pendiente revisión por la Trabajadora Social.',
              tareo_id: tareoId,
              descanso_id: this.lastID
            });
          }
        );
      } else {
        return res.status(201).json({ message: 'Tareo registrado exitosamente', tareo_id: tareoId });
      }
    }
  );
});

module.exports = router;
