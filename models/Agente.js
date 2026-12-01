const mongoose = require("mongoose");

const habilidadeSchema = new mongoose.Schema(
  {
    nome: { type: String, required: true, trim: true },
    tecla: { type: String, required: true, trim: true },
    descricao: { type: String, default: "", trim: true }
  },
  { _id: false }
);

const agenteSchema = new mongoose.Schema(
  {
    nome: { type: String, required: true, trim: true },
    funcao: { type: String, required: true, trim: true },
    nacionalidade: { type: String, required: true, trim: true },
    trailerUrl: { type: String, default: "", trim: true },
    habilidades: { type: [habilidadeSchema], default: [] }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Agente", agenteSchema);