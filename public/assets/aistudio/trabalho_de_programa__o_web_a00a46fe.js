
const express = require("express");
const mongoose = require("mongoose");
require("dotenv").config();

const Agente = require("./models/Agente");

// Importar as rotas
const usuariosRoutes = require("./routes/usuarios");
const authRoutes = require("./routes/auth");

// Importar os middlewares
const {
    autenticarToken,
    autorizarAdmin
} = require("./middlewares/authMiddleware");

const app = express();

app.use(express.static("public"));
app.use(express.json());

// Conectar as rotas
app.use("/usuarios", usuariosRoutes);
app.use("/auth", authRoutes);

// Página inicial
app.get("/", (req, res) => {
    res.sendFile(__dirname + "/public/index.html");
});

// Conexão com o MongoDB
mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log("MongoDB conectado!");
    })
    .catch((erro) => {
        console.log("Erro ao conectar ao MongoDB:", erro);
    });

// GET - listar agentes
app.get("/agentes", async (req, res) => {
    try {
        const agentes = await Agente.find();
        res.json(agentes);
    } catch (erro) {
        res.status(500).json({
            mensagem: "Erro ao listar agentes"
        });
    }
});

// GET - buscar agente por ID
app.get("/agentes/:id", async (req, res) => {
    try {
        const agente = await Agente.findById(req.params.id);

        if (!agente) {
            return res.status(404).json({
                mensagem: "Agente não encontrado"
            });
        }

        res.json(agente);
    } catch (erro) {
        res.status(400).json({
            mensagem: "ID inválido"
        });
    }
});

// POST - cadastrar agente (somente admin)
app.post("/agentes", autenticarToken, autorizarAdmin, async (req, res) => {
    try {
        const novoAgente = new Agente({
            nome: req.body.nome,
            funcao: req.body.funcao,
            nacionalidade: req.body.nacionalidade,
            habilidades: req.body.habilidades
        });

        await novoAgente.save();

        res.status(201).json(novoAgente);
    } catch (erro) {
        res.status(400).json({
            mensagem: "Erro ao cadastrar agente"
        });
    }
});

// PUT - atualizar agente (somente admin)
app.put("/agentes/:id", autenticarToken, autorizarAdmin, async (req, res) => {
    try {
        const agente = await Agente.findByIdAndUpdate(
            req.params.id,
            {
                nome: req.body.nome,
                funcao: req.body.funcao,
                nacionalidade: req.body.nacionalidade,
                habilidades: req.body.habilidades
            },
            { new: true, runValidators: true }
        );

        if (!agente) {
            return res.status(404).json({
                mensagem: "Agente não encontrado"
            });
        }

        res.json(agente);
    } catch (erro) {
        res.status(400).json({
            mensagem: "Erro ao atualizar agente"
        });
    }
});

// DELETE - excluir agente (somente admin)
app.delete("/agentes/:id", autenticarToken, autorizarAdmin, async (req, res) => {
    try {
        const agente = await Agente.findByIdAndDelete(req.params.id);

        if (!agente) {
            return res.status(404).json({
                mensagem: "Agente não encontrado"
            });
        }

        res.json({
            mensagem: "Agente excluído com sucesso"
        });
    } catch (erro) {
        res.status(400).json({
            mensagem: "Erro ao excluir agente"
        });
    }
});

// Iniciar servidor
app.listen(3000, () => {
    console.log("Servidor rodando em http://localhost:3000");
});
