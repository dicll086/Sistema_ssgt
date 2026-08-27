const express = require('express');
const cors = require('cors');
const path = require('path');

const authRoutes = require('./routes/auth');
const tareoRoutes = require('./routes/tareos');
const descansoRoutes = require('./routes/descansos');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/tareos', tareoRoutes);
app.use('/api/descansos', descansoRoutes);

const PORT = process.env.PORT || 3000;

if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`Servidor de Sistema SSGT Minería corriendo en http://localhost:${PORT}`);
  });
}

module.exports = app;
