const jwt = require('jsonwebtoken');

function requireAuth(req, res, next) {
  const authError = authenticate(req);
  if (authError) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: authError } });
  }
  return next();
}

function requireRole(...roles) {
  return function roleGuard(req, res, next) {
    const authError = authenticate(req);
    if (authError) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: authError } });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Role tidak memiliki akses.' } });
    }
    return next();
  };
}

function authenticate(req) {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return 'Silakan masuk terlebih dahulu.';
  }
  try {
    const claims = jwt.verify(token, process.env.JWT_SECRET);
    if (!claims || typeof claims !== 'object' || !['penjual', 'pelanggan'].includes(claims.role)) {
      return 'Token tidak memiliki role yang valid.';
    }
    req.user = claims;
    return null;
  } catch (error) {
    return 'Token tidak valid atau kedaluwarsa.';
  }
}

module.exports = { requireAuth, requireRole };
