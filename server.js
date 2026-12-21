import "dotenv/config";
import path from "node:path";
import crypto from "node:crypto";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { createClient } from "@supabase/supabase-js";

const app = express();
const httpServer = createServer(app);
const PORT = Number(process.env.PORT || 3000);
const allowedOrigins = (process.env.FRONTEND_ORIGIN || "http://localhost:3000").split(",").map(v => v.trim()).filter(Boolean);
const hasSupabase = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY);
const authClient = hasSupabase ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY) : null;
const db = hasSupabase ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
const adminIds = new Set((process.env.ADMIN_USER_IDS || "").split(",").map(v => v.trim()).filter(Boolean));

app.disable("x-powered-by");
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin(origin, callback) {
  if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) return callback(null, true);
  return callback(new Error("Origin not allowed"));
} }));
app.use(express.json({ limit: "32kb" }));
app.use("/api", rateLimit({ windowMs: 60_000, limit: 100, standardHeaders: "draft-7", legacyHeaders: false }));

const io = new Server(httpServer, {
  cors: { origin: allowedOrigins.length ? allowedOrigins : true, methods: ["GET", "POST"] },
  connectionStateRecovery: { maxDisconnectionDuration: 2 * 60 * 1000 }
});

const cleanText = (value, max) => typeof value === "string" ? value.trim().slice(0, max) : "";
async function requireUser(req, res, next) {
  if (!hasSupabase) return res.status(503).json({ error: "Authentication is not configured yet." });
  const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return res.status(401).json({ error: "Sign in is required." });
  const { data, error } = await authClient.auth.getUser(token);
  if (error || !data.user) return res.status(401).json({ error: "Your session is invalid or expired." });
  req.user = data.user;
  next();
}
function requireAdmin(req, res, next) {
  if (!adminIds.has(req.user.id)) return res.status(403).json({ error: "Administrator access required." });
  next();
}

app.get("/api/health", (_req, res) => res.json({
  status: "ok",
  service: "PlayNova API",
  realtime: true,
  databaseConfigured: hasSupabase,
  timestamp: new Date().toISOString()
}));

app.get("/api/games", async (_req, res) => {
  if (!hasSupabase) return res.json({ games: [], source: "not-configured" });
  const { data, error } = await db.from("games").select("id,title,description,category,cover_url,game_url,created_at").eq("status", "published").order("created_at", { ascending: false }).limit(100);
  if (error) return res.status(500).json({ error: "Could not load the game catalog." });
  res.json({ games: data, source: "supabase" });
});

app.post("/api/creator/submissions", requireUser, async (req, res) => {
  const title = cleanText(req.body?.title, 70);
  const description = cleanText(req.body?.description, 500);
  const category = cleanText(req.body?.category, 30);
  const gameUrl = cleanText(req.body?.gameUrl, 500);
  if (title.length < 3 || description.length < 10 || !category || !gameUrl) {
    return res.status(400).json({ error: "Add a title, description, category and hosted game URL." });
  }
  let parsed;
  try { parsed = new URL(gameUrl); } catch { return res.status(400).json({ error: "Enter a valid game URL." }); }
  if (parsed.protocol !== "https:") return res.status(400).json({ error: "Game URLs must use HTTPS." });
  const { data, error } = await db.from("game_submissions").insert({
    user_id: req.user.id, title, description, category, game_url: parsed.toString(), status: "pending"
  }).select("id,title,status,created_at").single();
  if (error) return res.status(500).json({ error: "Submission could not be saved." });
  res.status(201).json({ submission: data, message: "Submitted for administrator review." });
});

app.get("/api/admin/submissions", requireUser, requireAdmin, async (_req, res) => {
  const { data, error } = await db.from("game_submissions").select("*").eq("status", "pending").order("created_at", { ascending: true }).limit(100);
  if (error) return res.status(500).json({ error: "Could not load submissions." });
  res.json({ submissions: data });
});

app.patch("/api/admin/submissions/:id", requireUser, requireAdmin, async (req, res) => {
  const status = req.body?.status;
  if (!["approved", "rejected"].includes(status)) return res.status(400).json({ error: "Status must be approved or rejected." });
  const { data: submission, error: readError } = await db.from("game_submissions").select("*").eq("id", req.params.id).single();
  if (readError || !submission) return res.status(404).json({ error: "Submission not found." });
  const { data, error } = await db.from("game_submissions").update({ status, reviewed_at: new Date().toISOString(), reviewed_by: req.user.id }).eq("id", req.params.id).select("*").single();
  if (error) return res.status(500).json({ error: "Could not update submission." });
  if (status === "approved") {
    const { error: publishError } = await db.from("games").insert({
      title: submission.title, description: submission.description, category: submission.category,
      game_url: submission.game_url, creator_id: submission.user_id, status: "published"
    });
    if (publishError) return res.status(500).json({ error: "Approved, but publishing failed. Check the games table." });
  }
  res.json({ submission: data });
});

const rooms = new Map();
const makeCode = () => crypto.randomBytes(3).toString("hex").slice(0, 4).toUpperCase();
io.on("connection", socket => {
  socket.on("room:create", (ack = () => {}) => {
    let code;
    do { code = makeCode(); } while (rooms.has(code));
    rooms.set(code, { players: [socket.id], createdAt: Date.now() });
    socket.join(code);
    socket.data.roomCode = code;
    ack({ ok: true, code, players: 1 });
  });

  socket.on("room:join", (rawCode, ack = () => {}) => {
    const code = cleanText(rawCode, 4).toUpperCase();
    const room = rooms.get(code);
    if (!room) return ack({ ok: false, error: "Room not found. Check the code." });
    if (room.players.length >= 4) return ack({ ok: false, error: "This room is full (4 players maximum)." });
    if (socket.data.roomCode) return ack({ ok: false, error: "Leave your current room first." });
    room.players.push(socket.id);
    socket.join(code);
    socket.data.roomCode = code;
    io.to(code).emit("room:update", { code, players: room.players.length });
    ack({ ok: true, code, players: room.players.length });
  });

  socket.on("room:leave", () => leaveRoom(socket));
  socket.on("disconnect", () => leaveRoom(socket));
});
function leaveRoom(socket) {
  const code = socket.data.roomCode;
  if (!code) return;
  const room = rooms.get(code);
  if (room) {
    room.players = room.players.filter(id => id !== socket.id);
    if (!room.players.length) rooms.delete(code);
    else io.to(code).emit("room:update", { code, players: room.players.length });
  }
  socket.leave(code);
  delete socket.data.roomCode;
}

app.use((err, _req, res, _next) => {
  if (err.message === "Origin not allowed") return res.status(403).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: "Unexpected server error." });
});
const siteRoot = process.cwd();
app.get("/", (_req, res) => res.sendFile(path.join(siteRoot, "index.html")));
app.get("/index.html", (_req, res) => res.sendFile(path.join(siteRoot, "index.html")));
app.get("/style.css", (_req, res) => {
  res.setHeader("Content-Type", "text/css; charset=utf-8");
  res.sendFile(path.join(siteRoot, "style.css"));
});
app.get("/script.js", (_req, res) => {
  res.setHeader("Content-Type", "text/javascript; charset=utf-8");
  res.sendFile(path.join(siteRoot, "script.js"));
});
app.get("/multiplayer.js", (_req, res) => {
  res.setHeader("Content-Type", "text/javascript; charset=utf-8");
  res.sendFile(path.join(siteRoot, "multiplayer.js"));
});
httpServer.listen(PORT, () => console.log(`PlayNova API listening on port ${PORT}`));
