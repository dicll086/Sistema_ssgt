const request = require('supertest');
const app = require('../src/server');

describe('Sistema SSGT Minería - API Tareos y Descansos Médicos', () => {
  let tokenPersonal;
  let tokenTSocial;

  beforeAll(async () => {
    // Login como Personal
    const resPersonal = await request(app)
      .post('/api/auth/login')
      .send({ username: 'operador1', password: '123456' });
    tokenPersonal = resPersonal.body.token;

    // Login como Trabajadora Social
    const resTSocial = await request(app)
      .post('/api/auth/login')
      .send({ username: 'tsocial1', password: '123456' });
    tokenTSocial = resTSocial.body.token;
  });

  test('1. Personal puede consultar la lista de trabajadores mineros', async () => {
    const res = await request(app)
      .get('/api/tareos/workers')
      .set('Authorization', `Bearer ${tokenPersonal}`);

    expect(res.statusCode).toEqual(200);
    expect(Array.isArray(res.body)).toBeTruthy();
    expect(res.body.length).toBeGreaterThan(0);
  });

  test('2. Personal puede generar un tareo diario', async () => {
    const res = await request(app)
      .post('/api/tareos')
      .set('Authorization', `Bearer ${tokenPersonal}`)
      .send({
        date: '2026-08-27',
        shift: 'Guardia Día (7:00 - 19:00)',
        worker_id: 1,
        attendance_status: 'ASISTIO',
        hours_worked: 8,
        notes: 'Turno sin novedades'
      });

    expect(res.statusCode).toEqual(201);
    expect(res.body).toHaveProperty('tareo_id');
  });

  test('3. Personal puede registrar un tareo con Descanso Médico adjunto', async () => {
    const res = await request(app)
      .post('/api/tareos')
      .set('Authorization', `Bearer ${tokenPersonal}`)
      .send({
        date: '2026-08-27',
        shift: 'Guardia Día (7:00 - 19:00)',
        worker_id: 2,
        attendance_status: 'DESCANSO_MEDICO',
        hours_worked: 0,
        notes: 'Presentó descanso médico por lumbalgia',
        descanso_medico: {
          start_date: '2026-08-27',
          end_date: '2026-08-30',
          total_days: 4,
          citt_code: 'CITT-778899',
          diagnosis: 'Lumbalgia aguda',
          medical_center: 'Clínica Internacional'
        }
      });

    expect(res.statusCode).toEqual(201);
    expect(res.body).toHaveProperty('descanso_id');
  });

  test('4. Personal NO puede procesar/validar un descanso médico (Debe retornar 403 Forbidden)', async () => {
    const resList = await request(app)
      .get('/api/descansos')
      .set('Authorization', `Bearer ${tokenPersonal}`);

    const descanso = resList.body[0];

    const resProcess = await request(app)
      .put(`/api/descansos/${descanso.id}/procesar`)
      .set('Authorization', `Bearer ${tokenPersonal}`)
      .send({
        status: 'VALIDADO',
        social_notes: 'Intento de validación por personal no autorizado'
      });

    expect(resProcess.statusCode).toEqual(403);
    expect(resProcess.body.error).toContain('Trabajadora Social');
  });

  test('5. Trabajadora Social SÍ puede procesar y validar un descanso médico', async () => {
    const resList = await request(app)
      .get('/api/descansos')
      .set('Authorization', `Bearer ${tokenTSocial}`);

    const descanso = resList.body[0];

    const resProcess = await request(app)
      .put(`/api/descansos/${descanso.id}/procesar`)
      .set('Authorization', `Bearer ${tokenTSocial}`)
      .send({
        status: 'VALIDADO',
        citt_code: 'CITT-778899-VALIDADO',
        diagnosis: 'Lumbalgia aguda en seguimiento social',
        social_notes: 'Descanso validado y registrado en ESSALUD. Apto para trámite subsidio.'
      });

    expect(resProcess.statusCode).toEqual(200);
    expect(resProcess.body.message).toContain('VALIDADO');
  });
});
