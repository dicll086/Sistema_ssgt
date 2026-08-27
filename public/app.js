let currentUser = null;
let currentToken = null;
let workersList = [];

document.addEventListener('DOMContentLoaded', () => {
  // Establecer fecha de hoy en formulario
  document.getElementById('tareo-date').valueAsDate = new Date();
  document.getElementById('dm-start').valueAsDate = new Date();
  document.getElementById('dm-end').valueAsDate = new Date();

  // Escuchar envio del formulario de login
  document.getElementById('login-form').addEventListener('submit', handleLogin);
  document.getElementById('logout-btn').addEventListener('click', handleLogout);
  document.getElementById('tareo-form').addEventListener('submit', handleCreateTareo);
  document.getElementById('process-form').addEventListener('submit', handleProcessDescanso);

  // Verificar si hay sesión previa guardada
  const savedToken = localStorage.getItem('ssgt_token');
  const savedUser = localStorage.getItem('ssgt_user');
  if (savedToken && savedUser) {
    currentToken = savedToken;
    currentUser = JSON.parse(savedUser);
    initDashboard();
  }
});

function quickLogin(username, password) {
  document.getElementById('username').value = username;
  document.getElementById('password').value = password;
  document.getElementById('login-form').dispatchEvent(new Event('submit'));
}

async function handleLogin(e) {
  e.preventDefault();
  const username = document.getElementById('username').value;
  const password = document.getElementById('password').value;

  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });

    const data = await response.json();
    if (!response.ok) {
      alert(data.error || 'Error al iniciar sesión');
      return;
    }

    currentToken = data.token;
    currentUser = data.user;

    localStorage.setItem('ssgt_token', currentToken);
    localStorage.setItem('ssgt_user', JSON.stringify(currentUser));

    initDashboard();
  } catch (err) {
    alert('Error conectando con el servidor');
  }
}

function handleLogout() {
  currentToken = null;
  currentUser = null;
  localStorage.removeItem('ssgt_token');
  localStorage.removeItem('ssgt_user');

  document.getElementById('dashboard-section').classList.add('hidden');
  document.getElementById('user-info').classList.add('hidden');
  document.getElementById('login-section').classList.remove('hidden');
}

function initDashboard() {
  document.getElementById('login-section').classList.add('hidden');
  document.getElementById('dashboard-section').classList.remove('hidden');

  // Render User Header
  const userInfo = document.getElementById('user-info');
  const userBadge = document.getElementById('user-badge');
  const userName = document.getElementById('user-name');

  userInfo.classList.remove('hidden');
  userName.textContent = currentUser.full_name;

  if (currentUser.role === 'trabajadora_social') {
    userBadge.textContent = 'TRABAJADORA SOCIAL';
    userBadge.className = 'badge badge-ts';
    document.getElementById('role-warning-banner').classList.add('hidden');
  } else {
    userBadge.textContent = 'PERSONAL';
    userBadge.className = 'badge';
    document.getElementById('role-warning-banner').classList.remove('hidden');
  }

  loadWorkers();
  loadTareos();
  loadDescansos();
}

function switchTab(tabId, eventObj) {
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));

  if (eventObj && eventObj.currentTarget) {
    eventObj.currentTarget.classList.add('active');
  }
  document.getElementById(tabId).classList.add('active');
}

function toggleDescansoFields() {
  const status = document.getElementById('tareo-status').value;
  const descansoFields = document.getElementById('descanso-medico-fields');
  const hoursGroup = document.getElementById('hours-group');

  if (status === 'DESCANSO_MEDICO') {
    descansoFields.classList.remove('hidden');
    hoursGroup.classList.add('hidden');
    document.getElementById('tareo-hours').value = 0;
  } else {
    descansoFields.classList.add('hidden');
    hoursGroup.classList.remove('hidden');
    if (status === 'ASISTIO') {
      document.getElementById('tareo-hours').value = 8;
    } else {
      document.getElementById('tareo-hours').value = 0;
    }
  }
}

async function loadWorkers() {
  try {
    const res = await fetch('/api/tareos/workers', {
      headers: { 'Authorization': `Bearer ${currentToken}` }
    });
    workersList = await res.json();
    const select = document.getElementById('tareo-worker');
    select.innerHTML = '';
    workersList.forEach(w => {
      const opt = document.createElement('option');
      opt.value = w.id;
      opt.textContent = `${w.full_name} (${w.dni}) - ${w.position} [${w.area}]`;
      select.appendChild(opt);
    });
  } catch (err) {
    console.error(err);
  }
}

async function loadTareos() {
  try {
    const res = await fetch('/api/tareos', {
      headers: { 'Authorization': `Bearer ${currentToken}` }
    });
    const tareos = await res.json();
    const tbody = document.getElementById('tareos-table-body');
    tbody.innerHTML = '';

    tareos.forEach(t => {
      let badgeClass = 'tag-info';
      if (t.attendance_status === 'ASISTIO') badgeClass = 'tag-success';
      if (t.attendance_status === 'DESCANSO_MEDICO') badgeClass = 'tag-warning';
      if (t.attendance_status === 'FALTA') badgeClass = 'tag-danger';

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${t.date}</strong><br><small>${t.shift}</small></td>
        <td><strong>${t.worker_name}</strong><br><small>${t.worker_dni} | ${t.position}</small></td>
        <td><span class="tag ${badgeClass}">${t.attendance_status}</span></td>
        <td>${t.hours_worked} hrs</td>
        <td>
          <small>Reg: ${t.created_by_name || 'Sistema'}</small>
          ${t.descanso_id ? `<br><small class="tag tag-warning">DM Estado: ${t.descanso_status}</small>` : ''}
        </td>
      `;
      tbody.appendChild(tr);
    });
  } catch (err) {
    console.error(err);
  }
}

async function handleCreateTareo(e) {
  e.preventDefault();

  const date = document.getElementById('tareo-date').value;
  const shift = document.getElementById('tareo-shift').value;
  const worker_id = document.getElementById('tareo-worker').value;
  const attendance_status = document.getElementById('tareo-status').value;
  const hours_worked = parseFloat(document.getElementById('tareo-hours').value) || 0;
  const notes = document.getElementById('tareo-notes').value;

  let payload = { date, shift, worker_id, attendance_status, hours_worked, notes };

  if (attendance_status === 'DESCANSO_MEDICO') {
    payload.descanso_medico = {
      start_date: document.getElementById('dm-start').value,
      end_date: document.getElementById('dm-end').value,
      total_days: parseInt(document.getElementById('dm-days').value) || 1,
      citt_code: document.getElementById('dm-citt').value,
      diagnosis: document.getElementById('dm-diagnosis').value,
      medical_center: 'Centro Médico Minero'
    };
  }

  try {
    const res = await fetch('/api/tareos', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${currentToken}`
      },
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (!res.ok) {
      alert(data.error || 'Error al registrar tareo');
      return;
    }

    alert(data.message);
    document.getElementById('tareo-notes').value = '';
    loadTareos();
    loadDescansos();
  } catch (err) {
    alert('Error al enviar la solicitud');
  }
}

async function loadDescansos() {
  try {
    const res = await fetch('/api/descansos', {
      headers: { 'Authorization': `Bearer ${currentToken}` }
    });
    const descansos = await res.json();
    const tbody = document.getElementById('descansos-table-body');
    tbody.innerHTML = '';

    descansos.forEach(d => {
      let statusClass = 'tag-warning';
      if (d.status === 'VALIDADO') statusClass = 'tag-success';
      if (d.status === 'RECHAZADO') statusClass = 'tag-danger';

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>#DM-${d.id}</td>
        <td><strong>${d.worker_name}</strong><br><small>DNI: ${d.worker_dni} | ${d.area}</small></td>
        <td>${d.start_date} al ${d.end_date}<br><small><strong>${d.total_days} día(s)</strong></small></td>
        <td><strong>CITT:</strong> ${d.citt_code || 'S/N'}<br><small>Diag: ${d.diagnosis}</small></td>
        <td><span class="tag ${statusClass}">${d.status}</span></td>
        <td>
          ${d.social_notes ? `<em>"${d.social_notes}"</em><br><small>Proc. por: ${d.processed_by_name || 'TS'}</small>` : '<small class="text-muted">Sin dictaminar</small>'}
        </td>
        <td>
          ${currentUser.role === 'trabajadora_social' ?
            `<button class="btn btn-success btn-sm" onclick="openProcessModal(${d.id}, '${d.worker_name.replace(/'/g, "\\'")}', '${d.citt_code || ''}', '${d.diagnosis.replace(/'/g, "\\'")}', '${d.status}', '${(d.social_notes || '').replace(/'/g, "\\'")}')">Procesar Exclusivo TS</button>` :
            `<span class="tag tag-info" title="Solo la trabajadora social puede procesar este descanso">Lectura únicamente</span>`
          }
        </td>
      `;
      tbody.appendChild(tr);
    });
  } catch (err) {
    console.error(err);
  }
}

function openProcessModal(id, workerName, citt, diagnosis, status, notes) {
  if (currentUser.role !== 'trabajadora_social') {
    alert('Acceso restringido: Solo la Trabajadora Social puede procesar descansos médicos.');
    return;
  }
  document.getElementById('modal-descanso-id').value = id;
  document.getElementById('modal-worker-info').textContent = `Dictaminando descanso para: ${workerName}`;
  document.getElementById('modal-citt').value = citt;
  document.getElementById('modal-diagnosis').value = diagnosis;
  document.getElementById('modal-status').value = status;
  document.getElementById('modal-social-notes').value = notes;
  document.getElementById('modal-process').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modal-process').classList.add('hidden');
}

async function handleProcessDescanso(e) {
  e.preventDefault();
  const id = document.getElementById('modal-descanso-id').value;
  const status = document.getElementById('modal-status').value;
  const citt_code = document.getElementById('modal-citt').value;
  const diagnosis = document.getElementById('modal-diagnosis').value;
  const social_notes = document.getElementById('modal-social-notes').value;

  try {
    const res = await fetch(`/api/descansos/${id}/procesar`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${currentToken}`
      },
      body: JSON.stringify({ status, citt_code, diagnosis, social_notes })
    });

    const data = await res.json();
    if (!res.ok) {
      alert(data.error || 'Error al procesar descanso médico');
      return;
    }

    alert(data.message);
    closeModal();
    loadDescansos();
    loadTareos();
  } catch (err) {
    alert('Error al conectar con el servidor');
  }
}
