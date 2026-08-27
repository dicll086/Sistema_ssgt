const express = require('express');
const router = express.Router();
const db = require('../db');
const { authenticateToken, requireTrabajadoraSocial } = require('../middleware/auth');

// GET /api/descansos - Listar todos los descansos médicos (Accesible por usuarios autenticados para consulta)
router.get('/', authenticateToken, (req, res) => {
  const query = `
    SELECT dm.*, w.full_name as worker_name, w.dni as worker_dni, w.position, w.area, u.full_name as processed_by_name
    FROM descansos_medicos dm
    JOIN workers w ON dm.worker_id = w.id
    LEFT JOIN users u ON dm.processed_by = u.id
    ORDER BY dm.created_at DESC
  `;
  db.all(query, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// POST /api/descansos - Registrar descanso médico independiente o desde tareo (Personal o cualquier usuario)
router.post('/', authenticateToken, (req, res) => {
  const { tareo_id, worker_id, start_date, end_date, total_days, citt_code, diagnosis, medical_center } = req.body;

  if (!worker_id || !start_date || !end_date || !diagnosis) {
    return res.status(400).json({ error: 'Faltan campos requeridos (trabajador, fecha inicio, fecha fin, diagnóstico)' });
  }

  db.run(
    `INSERT INTO descansos_medicos (tareo_id, worker_id, start_date, end_date, total_days, citt_code, diagnosis, medical_center, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDIENTE_REVISION')`,
    [tareo_id || null, worker_id, start_date, end_date, total_days || 1, citt_code || '', diagnosis, medical_center || ''],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({ message: 'Descanso médico registrado. Pendiente de evaluación por la Trabajadora Social.', id: this.lastID });
    }
  );
});

// PUT /api/descansos/:id/procesar - EXCLUSIVO para Trabajadora Social
// Permite aprobar (VALIDADO), rechazar (RECHAZADO), dictaminar y agregar notas sociales.
router.put('/:id/procesar', authenticateToken, requireTrabajadoraSocial, (req, res) => {
  const { id } = req.params;
  const { status, social_notes, citt_code, diagnosis } = req.body;

  if (!status || !['VALIDADO', 'RECHAZADO', 'PENDIENTE_REVISION'].includes(status)) {
    return res.status(400).json({ error: 'Estado no válido. Debe ser VALIDADO, RECHAZADO o PENDIENTE_REVISION' });
  }

  const processedAt = new Date().toISOString();

  db.run(
    `UPDATE descansos_medicos
     SET status = ?, social_notes = ?, citt_code = COALESCE(?, citt_code), diagnosis = COALESCE(?, diagnosis), processed_by = ?, processed_at = ?
     WHERE id = ?`,
    [status, social_notes || '', citt_code || null, diagnosis || null, req.user.id, processedAt, id],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      if (this.changes === 0) {
        return res.status(404).json({ error: 'Descanso médico no encontrado' });
      }

      res.json({ message: `Descanso médico procesado correctamente por la Trabajadora Social (${status})` });
    }
  );
});

module.exports = router;
