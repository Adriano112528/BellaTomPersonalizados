const { initializeApp, cert, getApps } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");

const path = require("path");
const fs = require("fs");

const caminhoCredencial = fs.existsSync("/etc/secrets/firebase-service-account.json")
  ? "/etc/secrets/firebase-service-account.json"
  : path.join(__dirname, "..", "firebase-service-account.json");

const serviceAccount = require(caminhoCredencial);

if (getApps().length === 0) {
  initializeApp({
    credential: cert(serviceAccount),
  });
}

const adminAuth = getAuth();

const ADMIN_UID = "oj7SX0uJC2WGlAhY8PKgKfQVUZ83";

async function verificarToken(req, res, next) {
  try {
    const cabecalho = req.headers.authorization;

    if (!cabecalho || !cabecalho.startsWith("Bearer ")) {
      return res.status(401).json({
        erro: "Autenticação necessária.",
      });
    }

    const token = cabecalho.slice(7).trim();

    if (!token) {
      return res.status(401).json({
        erro: "Token não informado.",
      });
    }

    const usuario = await adminAuth.verifyIdToken(token, true);

    if (usuario.uid !== ADMIN_UID) {
      return res.status(403).json({
        erro: "Acesso permitido somente ao administrador.",
      });
    }

    req.usuario = usuario;

    return next();
  } catch (erro) {
    console.error("Erro na autenticação:", erro.message);

    return res.status(401).json({
      erro: "Token inválido ou expirado.",
    });
  }
}

module.exports = verificarToken;
