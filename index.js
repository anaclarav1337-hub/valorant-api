const path = require("path");
const express = require("express");
const mongoose = require("mongoose");
require("dotenv").config();

const Agente = require("./models/Agente");
const usuariosRoutes = require("./routes/usuarios");
const authRoutes = require("./routes/auth");
const { autenticarToken, autorizarAdmin } = require("./middlewares/authMiddleware");

const app = express();

app.use(express.static("public"));
app.use(express.json({ limit: "100kb" }));

// Função auxiliar para validar e normalizar link do YouTube
function normalizarYouTubeUrl(url) {
  if (typeof url !== "string") return null;
  const regexId = /^[a-zA-Z0-9_-]{11}$/;
  const trimmed = url.trim();
  if (regexId.test(trimmed)) return `https://www.youtube.com/watch?v=${trimmed}`;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();

    if (host === "youtu.be") {
      id = parsed.pathname.split("/").filter(Boolean)[0];
    } else if (host === "youtube.com" || host === "m.youtube.com") {
      if (parsed.pathname === "/watch") {
        id = parsed.searchParams.get("v");
      } else {
        const parts = parsed.pathname.split("/").filter(Boolean);
        if (["embed", "shorts", "live"].includes(parts[0])) id = parts[1];
      }
    }

    return id && regexId.test(id) ? `https://www.youtube.com/watch?v=${id}` : null;
  } catch {
    return null;
  }
}

// Conectar as rotas com prefixo /api (usado pelo front-end)
app.use("/api/usuarios", usuariosRoutes);
app.use("/api/auth", authRoutes);

// Conexão com o MongoDB
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB conectado!"))
  .catch((erro) => console.log("Erro ao conectar ao MongoDB:", erro));

// GET - listar agentes (compatível com registros antigos e novos do MongoDB)
// GET - listar agentes (com trailers padrão para registros antigos sem trailerUrl)
app.get("/api/agentes", async (_req, res) => {
  try {
    const lista = await Agente.find().sort({ createdAt: -1 }).lean();
    const teclasPadrao = ["C", "Q", "E", "X"];
    const trailersPadrao = {
      jett: "https://www.youtube.com/watch?v=TAAAWu2liT8",
      sova: "https://www.youtube.com/watch?v=YQBJ9VJbh38",
      vipe: "https://www.youtube.com/watch?v=xBQ4FpTRGkI",
      raze: "https://www.youtube.com/watch?v=ZGvz7jTVbc8",
      omen: "https://www.youtube.com/watch?v=BXdTpUNCefk"
    };

    const agentesFormatados = lista.map((agente) => {
      const chave = typeof agente.nome === "string" ? agente.nome.trim().toLowerCase() : "";
      const trailerSalvo = typeof agente.trailerUrl === "string" ? agente.trailerUrl.trim() : "";

      return {
        ...agente,
        trailerUrl: trailerSalvo || trailersPadrao[chave] || "",
        habilidades: Array.isArray(agente.habilidades)
          ? agente.habilidades.map((hab, idx) =>
              typeof hab === "string"
                ? { nome: hab, tecla: teclasPadrao[idx % teclasPadrao.length] }
                : {
                    nome: hab?.nome || "Habilidade",
                    tecla: hab?.tecla || teclasPadrao[idx % teclasPadrao.length],
                    descricao: hab?.descricao || ""
                  }
            )
          : []
      };
    });

    res.json(agentesFormatados);
  } catch (erro) {
    res.status(500).json({ mensagem: "Erro ao listar agentes" });
  }
});

// GET - buscar agente por ID
app.get("/api/agentes/:id", async (req, res) => {
  try {
    const agente = await Agente.findById(req.params.id);
    if (!agente) {
      return res.status(404).json({ mensagem: "Agente não encontrado" });
    }
    res.json(agente);
  } catch (erro) {
    res.status(400).json({ mensagem: "ID inválido" });
  }
});

// POST - cadastrar agente (somente admin)
app.post("/api/agentes", autenticarToken, autorizarAdmin, async (req, res) => {
  try {
    const trailerUrl = normalizarYouTubeUrl(req.body.trailerUrl);
    if (!trailerUrl) {
      return res.status(400).json({ mensagem: "Informe um link válido do YouTube." });
    }

    const novoAgente = new Agente({
      nome: req.body.nome,
      funcao: req.body.funcao,
      nacionalidade: req.body.nacionalidade,
      trailerUrl,
      habilidades: req.body.habilidades
    });

    await novoAgente.save();
    res.status(201).json(novoAgente);
  } catch (erro) {
    res.status(400).json({ mensagem: "Erro ao cadastrar agente" });
  }
});

// PUT - atualizar agente (somente admin)
app.put("/api/agentes/:id", autenticarToken, autorizarAdmin, async (req, res) => {
  try {
    const agente = await Agente.findByIdAndUpdate(
      req.params.id,
      {
        nome: req.body.nome,
        funcao: req.body.funcao,
        nacionalidade: req.body.nacionalidade,
        trailerUrl: req.body.trailerUrl,
        habilidades: req.body.habilidades
      },
      { returnDocument: "after", runValidators: true }
    );

    if (!agente) {
      return res.status(404).json({ mensagem: "Agente não encontrado" });
    }
    res.json(agente);
  } catch (erro) {
    console.error("Erro no PUT /api/agentes:", erro);
    res.status(400).json({ mensagem: erro.message || "Erro ao atualizar agente" });
  }
});

// DELETE - excluir agente (somente admin)
app.delete("/api/agentes/:id", autenticarToken, autorizarAdmin, async (req, res) => {
  try {
    const agente = await Agente.findByIdAndDelete(req.params.id);
    if (!agente) {
      return res.status(404).json({ mensagem: "Agente não encontrado" });
    }
    res.json({ mensagem: "Agente excluído com sucesso" });
  } catch (erro) {
    res.status(400).json({ mensagem: "Erro ao excluir agente" });
  }
});

// DEPOIS (use isto no lugar):
app.use((req, res) => {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ mensagem: "Rota não encontrada" });
  }
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(3000, () => {
  console.log("Servidor rodando em http://localhost:3000");
});