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

function normalizarYouTubeUrl(url) {
  if (typeof url !== "string") return null;
  const regexId = /^[a-zA-Z0-9_-]{11}$/;
  const trimmed = url.trim();
  if (regexId.test(trimmed)) return `https://www.youtube.com/watch?v=${trimmed}`;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    let id = "";

    if (host === "youtu.be") {
      id = parsed.pathname.split("/").filter(Boolean)[0] || "";
    } else if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
      if (parsed.pathname === "/watch") {
        id = parsed.searchParams.get("v") || "";
      } else {
        const parts = parsed.pathname.split("/").filter(Boolean);
        if (["embed", "shorts", "live"].includes(parts[0])) id = parts[1] || "";
      }
    }

    return id && regexId.test(id) ? `https://www.youtube.com/watch?v=${id}` : null;
  } catch {
    return null;
  }
}

app.use("/api/usuarios", usuariosRoutes);
app.use("/api/auth", authRoutes);

// GET - listar agentes
app.get("/api/agentes", async (_req, res) => {
  try {
    const lista = await Agente.find().sort({ createdAt: -1 }).lean();
    const teclasPadrao = ["C", "Q", "E", "X"];
    const trailersPadrao = {
      jett: "https://youtu.be/xU2U73Tk-DM?si=E_-1tk4ihgPK2SZh",
      sova: "https://www.youtube.com/watch?v=OZ76UP-c8Ao",
      viper: "https://www.youtube.com/watch?v=9dOSy0EhLfQ",
      sage: "https://www.youtube.com/watch?v=1aRwM_QsqQI",
      raze: "https://www.youtube.com/watch?v=ZGvz7jTVbc8",
      omen: "https://www.youtube.com/watch?v=_jJdWy6bDj4",
      gekko: "https://www.youtube.com/watch?v=iYFh_XAXSPk"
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
    console.error("Erro ao listar agentes:", erro);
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
  } catch {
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
    console.error("Erro no POST /api/agentes:", erro);
    res.status(400).json({ mensagem: "Erro ao cadastrar agente" });
  }
});

// PUT - atualizar agente (somente admin)
app.put("/api/agentes/:id", autenticarToken, autorizarAdmin, async (req, res) => {
  try {
    const trailerUrl = normalizarYouTubeUrl(req.body.trailerUrl);
    if (!trailerUrl) {
      return res.status(400).json({ mensagem: "Informe um link válido do YouTube." });
    }

    const agente = await Agente.findByIdAndUpdate(
      req.params.id,
      {
        nome: req.body.nome,
        funcao: req.body.funcao,
        nacionalidade: req.body.nacionalidade,
        trailerUrl,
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
  } catch {
    res.status(400).json({ mensagem: "Erro ao excluir agente" });
  }
});

app.use((req, res) => {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ mensagem: "Rota não encontrada" });
  }
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB conectado!");
    app.listen(3000, () => {
      console.log("Servidor rodando em http://localhost:3000");
    });
  })
  .catch((erro) => console.log("Erro ao conectar ao MongoDB:", erro));