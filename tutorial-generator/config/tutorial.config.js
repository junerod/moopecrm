import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const REPO_ROOT = path.resolve(ROOT, "..");

// CRM local preenche a chave de voz e o dono. Não imprime valor.
dotenv.config({ path: path.join(REPO_ROOT, ".env.local") });
dotenv.config({ path: path.join(REPO_ROOT, ".env") });
// Gerador ganha: a gravação nunca herda URL de produção.
dotenv.config({ path: path.join(ROOT, ".env"), override: true });

function intEnv(name, fallback) {
  const n = Number(process.env[name]);
  return Number.isFinite(n) ? Math.floor(n) : fallback;
}

function floatEnv(name, fallback) {
  const n = Number(process.env[name]);
  return Number.isFinite(n) ? n : fallback;
}

const DEFAULT_TTS_INSTRUCTIONS =
  process.env.TTS_INSTRUCTIONS ||
  "Fale em português do Brasil, de forma natural e profissional, como uma instrutora experiente de software. Tom amigável, claro e calmo, ritmo de treinamento (sem pressa e sem soar como propaganda). A marca MOOPE se pronuncia sempre igual, sem variação: 'MUPE' — os dois O soam como U, uma sílaba tônica MU e pe átono. Nunca diga môpe, múpi, mópi, muúpi nem soletre. Pronúncia natural, pausas leves entre frases.";

const baseUrl = (process.env.MOOPE_BASE_URL || "http://localhost:3666").replace(/\/$/, "");
{
  const host = new URL(baseUrl).hostname;
  if (host !== "localhost" && host !== "127.0.0.1") {
    throw new Error(`Gravação só em localhost. Recusado: ${host}`);
  }
}

export const config = {
  root: ROOT,
  baseUrl,
  user: process.env.MOOPE_USER || process.env.OWNER_EMAIL || "",
  password: process.env.MOOPE_PASSWORD || process.env.OWNER_PASSWORD || "",
  viewport: {
    width: intEnv("VIEWPORT_WIDTH", 1920),
    height: intEnv("VIEWPORT_HEIGHT", 1080),
  },
  paths: {
    tutorials: path.join(ROOT, "tutorials"),
    output: path.join(ROOT, "output"),
    temp: path.join(ROOT, "temp"),
    authDir: path.join(ROOT, "auth"),
    storageState: path.join(ROOT, "auth", "storageState.json"),
    ttsCache: path.join(ROOT, "cache", "tts"),
  },
  tts: {
    provider: (process.env.TTS_PROVIDER || "openai").toLowerCase(),
    language: process.env.TTS_LANGUAGE || "pt-BR",
    /** OpenAI: coral/nova/sage… | macOS: "Flo (Português (Brasil))" */
    voice: process.env.TTS_VOICE || "coral",
    rate: intEnv("TTS_RATE", 165),
    speed: floatEnv("TTS_SPEED", 1),
    instructions: DEFAULT_TTS_INSTRUCTIONS,
    openaiApiKey: process.env.OPENAI_API_KEY || "",
    openaiModel: process.env.OPENAI_TTS_MODEL || "gpt-4o-mini-tts",
    elevenApiKey: process.env.ELEVENLABS_API_KEY || "",
    elevenVoiceId: process.env.ELEVENLABS_VOICE_ID || "",
  },
  charsPerSecondEstimate: 13,
  narrationPaddingMs: intEnv("NARRATION_PADDING_MS", 400),
  minStepMs: 900,
  maxStepMs: 30000,
  slowMoDebugMs: 200,
  syncToleranceMs: intEnv("SYNC_TOLERANCE_MS", 4000),
};

export default config;
