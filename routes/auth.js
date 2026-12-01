const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Usuario = require("../models/Usuario");
const { autenticarToken } = require("../middlewares/authMiddleware");

const router = express.Router();

function getEnvAdminPasscode() {
  return (process.env.ADMIN_PASSCODE || "").trim();
}

function verificarSenhaMestra(digitada, esperada) {
  const a = crypto.createHash("sha256").update(digitada).digest();
  const b = crypto.createHash("sha256").update(esperada).digest();
  return crypto.timingSafeEqual(a, b);
}

// GET /api/auth/admin-status - Verifica se precisa cadastrar o primeiro admin
router.get("/admin-status", async (_req, res) => {
  try {
    const hasEnvAdmin = getEnvAdminPasscode().length > 0;
    const existeAdmin = await Usuario.exists({ role: "admin" });
    res.json({
      needsAdminSetup: !hasEnvAdmin && !existeAdmin,
      hasEnvAdmin
    });
  } catch (erro) {
    res.status(500).json({ mensagem: "Erro ao verificar status de administrador." });
  }
});

// POST /api/auth/setup-admin - Cria o primeiro administrador (executa apenas 1 vez)
router.post("/setup-admin", async (req, res) => {
  try {
    const hasEnvAdmin = getEnvAdminPasscode().length > 0;
    const existeAdmin = await Usuario.exists({ role: "admin" });

    if (hasEnvAdmin || existeAdmin) {
      return res.status(403).json({ mensagem: "O administrador já foi configurado." });
    }

    const { nome, email, senha } = req.body ?? {};
    if (typeof nome !== "string" || typeof email !== "string" || typeof senha !== "string") {
      return res.status(400).json({ mensagem: "Preencha todos os campos." });
    }

    const cleanEmail = email.trim().toLowerCase();
    if (senha.length < 6) {
      return res.status(400).json({ mensagem: "A senha deve ter pelo menos 6 caracteres." });
    }

    const senhaHash = await bcrypt.hash(senha, 10);
    const admin = await Usuario.create({
      nome: nome.trim(),
      email: cleanEmail,
      senha: senhaHash,
      role: "admin"
    });

    const usuarioPublico = {
      id: admin._id.toString(),
      nome: admin.nome,
      email: admin.email,
      role: "admin"
    };

    const token = jwt.sign(usuarioPublico, process.env.JWT_SECRET, { expiresIn: "12h" });
    return res.status(201).json({ usuario: usuarioPublico, token });
  } catch (erro) {
    return res.status(400).json({ mensagem: "Erro ao configurar administrador." });
  }
});

// POST /api/auth/login - Login de usuário comum ou administrador
router.post("/login", async (req, res) => {
  try {
    const { email, senha, tipo } = req.body ?? {};
    if (typeof senha !== "string" || (email !== undefined && typeof email !== "string")) {
      return res.status(400).json({ mensagem: "Credenciais inválidas." });
    }

    const envPasscode = getEnvAdminPasscode();

    // Se o login veio da aba Administrador e existe ADMIN_PASSCODE no .env
    if (tipo === "admin" && envPasscode.length > 0) {
      if (!verificarSenhaMestra(senha, envPasscode)) {
        return res.status(401).json({ mensagem: "Senha de administrador incorreta." });
      }
      const usuarioPublico = {
        id: "env-admin",
        nome: "Administrador",
        email: typeof email === "string" && email.trim() ? email.trim().toLowerCase() : "admin@central.local",
        role: "admin"
      };
      const token = jwt.sign(usuarioPublico, process.env.JWT_SECRET, { expiresIn: "12h" });
      return res.json({ usuario: usuarioPublico, token });
    }

    if (typeof email !== "string" || !email.trim()) {
      return res.status(400).json({ mensagem: "Informe o e-mail." });
    }

    const filtro = { email: email.trim().toLowerCase() };
    if (tipo === "admin") {
      filtro.role = "admin";
    }

    const userFound = await Usuario.findOne(filtro);
    if (!userFound) {
      return res.status(401).json({ mensagem: "E-mail ou senha inválidos." });
    }

    const senhaCorreta = await bcrypt.compare(senha, userFound.senha);
    if (!senhaCorreta) {
      return res.status(401).json({ mensagem: "E-mail ou senha inválidos." });
    }

    const usuarioPublico = {
      id: userFound._id.toString(),
      nome: userFound.nome,
      email: userFound.email,
      role: userFound.role
    };

    const token = jwt.sign(usuarioPublico, process.env.JWT_SECRET, { expiresIn: "12h" });
    return res.json({ usuario: usuarioPublico, token });
  } catch (erro) {
    return res.status(500).json({ mensagem: "Erro ao autenticar." });
  }
});

// GET /api/auth/me
router.get("/me", autenticarToken, (req, res) => {
  res.json({ usuario: req.usuario });
});

module.exports = router;