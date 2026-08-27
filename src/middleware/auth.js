const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'secret_key_sistema_ssgt_mineria';

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Acceso no autorizado: Token no provisto' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Token inválido o expirado' });
    }
    req.user = user;
    next();
  });
};

// Middleware para verificar que la acción la realice EXCLUSIVAMENTE la trabajadora social
const requireTrabajadoraSocial = (req, res, next) => {
  if (!req.user || req.user.role !== 'trabajadora_social') {
    return res.status(403).json({
      error: 'Acceso denegado: Los descansos médicos solo pueden ser trabajados y procesados exclusivamente por la Trabajadora Social.'
    });
  }
  next();
};

module.exports = {
  JWT_SECRET,
  authenticateToken,
  requireTrabajadoraSocial
};
