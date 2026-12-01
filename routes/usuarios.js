const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Usuario = require("../models/Usuario");

const router = express.Router();

// POST /api/usuarios - Cadastro de usuário comum
router.post("/", async (req, res) => {
  try {
    const { nome, email, senha } = req.body ?? {};

    if (typeof nome !== "string" || typeof email !== "string" || typeof senha !== "string") {
      return res.status(400).json({ mensagem: "Dados inválidos para cadastro." });
    }

    const cleanNome = nome.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanNome.length < 2) {
      return res.status(400).json({ mensagem: "O nome deve ter pelo menos 2 caracteres." });
    }
    if (senha.length < 6) {
      return res.status(400).json({ mensagem: "A senha deve ter pelo menos 6 caracteres." });
    }

    const existente = await Usuario.findOne({ email: cleanEmail });
    if (existente) {
      return res.status(409).json({ mensagem: "Já existe uma conta com este e-mail." });
    }

    const senhaHash = await bcrypt.hash(senha, 10);

    const novoUsuario = await Usuario.create({
      nome: cleanNome,
      email: cleanEmail,
      senha: senhaHash,
      role: "user" // Sempre forçado para usuário padrão
    });

    const usuarioPublico = {
      id: novoUsuario._id.toString(),
      nome: novoUsuario.nome,
      email: novoUsuario.email,
      role: novoUsuario.role
    };

    const token = jwt.sign(usuarioPublico, process.env.JWT_SECRET, { expiresIn: "12h" });

    return res.status(201).json({ usuario: usuarioPublico, token });
  } catch (erro) {
    return res.status(500).json({ mensagem: "Erro ao cadastrar usuário." });
  }
});

module.exports = router;