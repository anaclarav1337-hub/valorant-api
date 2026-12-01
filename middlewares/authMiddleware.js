const jwt = require("jsonwebtoken");

function getJwtSecret() {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET não configurado no .env");
  }
  return process.env.JWT_SECRET;
}

function autenticarToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ mensagem: "Token de autenticação não fornecido." });
  }

  const token = authHeader.slice(7).trim();

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    req.usuario = {
      id: decoded.id,
      nome: decoded.nome,
      email: decoded.email,
      role: decoded.role
    };
    next();
  } catch (erro) {
    return res.status(401).json({ mensagem: "Sessão inválida ou expirada." });
  }
}

function autorizarAdmin(req, res, next) {
  if (!req.usuario || req.usuario.role !== "admin") {
    return res.status(403).json({
      mensagem: "Acesso negado. Somente administradores podem realizar esta operação."
    });
  }
  next();
}

module.exports = { autenticarToken, autorizarAdmin };