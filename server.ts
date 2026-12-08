import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import type {
  BargingRecord,
  ConnectedClientInfo,
  CustomField,
  DocAttachment,
  DropdownOptions,
  Incident,
  RtpRecord,
  ServerWsEvent,
  WorkspaceState,
} from './src/types.ts';

const PORT = 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

interface StoredAuth {
  username: string;
  passwordHash: string;
  passwordSalt: string;
  version: number;
}

interface StoredFileMeta {
  id: string;
  storedName: string;
  name: string;
  type: string;
  size: number;
  createdAt: string;
}

interface PersistentStore extends WorkspaceState {
  auth: StoredAuth;
  files: Record<string, StoredFileMeta>;
}

const DEFAULT_STORE: PersistentStore = {
  auth: {
    username: process.env.ADMIN_USERNAME?.trim() || 'msm',
    passwordHash: '',
    passwordSalt: '',
    version: 1,
  },
  incidents: [],
  rtps: [],
  barging: [],
  customFields: [],
  dropdownOptions: {},
  files: {},
};

let store: PersistentStore = structuredClone(DEFAULT_STORE);
let writeQueue: Promise<void> = Promise.resolve();

async function ensureDirs(): Promise<void> {
  await fsPromises.mkdir(DATA_DIR, { recursive: true });
  await fsPromises.mkdir(UPLOADS_DIR, { recursive: true });
}

async function loadStore(): Promise<void> {
  await ensureDirs();
  if (!fs.existsSync(STORE_PATH)) {
    await persistStore();
    return;
  }
  try {
    const raw = await fsPromises.readFile(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistentStore>;
    store = {
      auth: {
        username:
          typeof parsed.auth?.username === 'string' && parsed.auth.username.trim()
            ? parsed.auth.username.trim()
            : DEFAULT_STORE.auth.username,
        passwordHash: typeof parsed.auth?.passwordHash === 'string' ? parsed.auth.passwordHash : '',
        passwordSalt: typeof parsed.auth?.passwordSalt === 'string' ? parsed.auth.passwordSalt : '',
        version: typeof parsed.auth?.version === 'number' ? parsed.auth.version : 1,
      },
      incidents: Array.isArray(parsed.incidents) ? parsed.incidents : [],
      rtps: Array.isArray(parsed.rtps) ? parsed.rtps : [],
      barging: Array.isArray(parsed.barging) ? parsed.barging : [],
      customFields: Array.isArray(parsed.customFields) ? parsed.customFields : [],
      dropdownOptions:
        parsed.dropdownOptions && typeof parsed.dropdownOptions === 'object'
          ? parsed.dropdownOptions
          : {},
      files: parsed.files && typeof parsed.files === 'object' ? parsed.files : {},
    };
  } catch (err) {
    console.error('Failed to read store.json, using empty default:', err);
    store = structuredClone(DEFAULT_STORE);
  }
}

function persistStore(): Promise<void> {
  const snapshot = JSON.stringify(store, null, 2);
  writeQueue = writeQueue.then(async () => {
    await ensureDirs();
    const tmpPath = `${STORE_PATH}.${crypto.randomUUID()}.tmp`;
    await fsPromises.writeFile(tmpPath, snapshot, 'utf8');
    await fsPromises.rename(tmpPath, STORE_PATH);
  });
  return writeQueue;
}

function getWorkspaceState(): WorkspaceState {
  return {
    incidents: store.incidents,
    rtps: store.rtps,
    barging: store.barging,
    customFields: store.customFields,
    dropdownOptions: store.dropdownOptions,
  };
}

function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return { hash, salt: usedSalt };
}

function safeEqualHex(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

interface TokenPayload {
  username: string;
  version: number;
  exp: number;
}

function signToken(username: string, version: number): string {
  const payload: TokenPayload = {
    username,
    version,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!payload.username || typeof payload.exp !== 'number' || payload.exp < Date.now()) {
      return null;
    }
    if (payload.version !== store.auth.version) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  authUser?: string;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir. Silakan masuk kembali.' });
    return;
  }
  req.authUser = payload.username;
  next();
}

function envPasscodeValue(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function envUsernameValue(): string {
  return (process.env.ADMIN_USERNAME || '').trim() || store.auth.username || 'msm';
}

function sanitizeString(val: unknown, maxLen = 5000): string {
  if (typeof val !== 'string') return '';
  return val.slice(0, maxLen);
}

function sanitizeStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((v) => (typeof v === 'string' ? v.trim().slice(0, 500) : ''))
    .filter(Boolean);
}

function sanitizeDocs(val: unknown): DocAttachment[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((d): d is DocAttachment => Boolean(d && typeof d === 'object' && typeof d.id === 'string'))
    .map((d) => ({
      id: sanitizeString(d.id, 120),
      name: sanitizeString(d.name, 260) || 'dokumen',
      type: sanitizeString(d.type, 160) || 'application/octet-stream',
      size: typeof d.size === 'number' && Number.isFinite(d.size) ? d.size : 0,
      createdAt: sanitizeString(d.createdAt, 60) || new Date().toISOString(),
    }));
}

function normalizeIncident(raw: Record<string, unknown>, id: string, actor: string): Incident {
  const customRaw = raw.custom && typeof raw.custom === 'object' ? (raw.custom as Record<string, unknown>) : {};
  const custom: Record<string, string> = {};
  for (const [k, v] of Object.entries(customRaw)) {
    if (typeof k === 'string') {
      custom[k.slice(0, 120)] = typeof v === 'string' ? v.slice(0, 2000) : String(v ?? '');
    }
  }
  return {
    id,
    incidentNo: sanitizeString(raw.incidentNo, 120).trim(),
    dataCategory: sanitizeString(raw.dataCategory, 60).trim() || 'Internal',
    site: sanitizeString(raw.site, 60).trim(),
    date: sanitizeString(raw.date, 30).trim(),
    time: sanitizeString(raw.time, 30).trim(),
    shift: sanitizeString(raw.shift, 60).trim(),
    type: sanitizeString(raw.type, 120).trim(),
    dept: sanitizeString(raw.dept, 120).trim(),
    location: sanitizeString(raw.location, 300).trim(),
    worker: sanitizeString(raw.worker, 200).trim(),
    role: sanitizeString(raw.role, 120).trim(),
    tenure: sanitizeString(raw.tenure, 120).trim(),
    unit: sanitizeString(raw.unit, 120).trim(),
    unitNo: sanitizeString(raw.unitNo, 120).trim(),
    activity: sanitizeString(raw.activity, 160).trim(),
    injury: sanitizeString(raw.injury, 160).trim(),
    lostWorker: Math.max(0, Number(raw.lostWorker) || 0),
    lostAsset: Math.max(0, Number(raw.lostAsset) || 0),
    cost: Math.max(0, Number(raw.cost) || 0),
    bargingOre: Math.max(0, Number(raw.bargingOre) || 0),
    bargeCount: Math.max(0, Number(raw.bargeCount) || 0),
    potential: sanitizeString(raw.potential, 60).trim(),
    status: sanitizeString(raw.status, 60).trim() || 'Open',
    description: sanitizeString(raw.description, 10000).trim(),
    unsafeActs: sanitizeStringArray(raw.unsafeActs),
    unsafeConditions: sanitizeStringArray(raw.unsafeConditions),
    personalFactors: sanitizeStringArray(raw.personalFactors),
    jobFactors: sanitizeStringArray(raw.jobFactors),
    custom,
    docs: sanitizeDocs(raw.docs),
    updatedAt: new Date().toISOString(),
    updatedBy: actor,
  };
}

function normalizeRtp(raw: Record<string, unknown>, id: string, actor: string): RtpRecord {
  const statusRaw = sanitizeString(raw.status, 40).trim();
  const status = statusRaw === 'Close' ? 'Close' : 'Open';
  return {
    id,
    registrationNo: sanitizeString(raw.registrationNo, 160).trim(),
    unitNo: sanitizeString(raw.unitNo, 120).trim(),
    site: sanitizeString(raw.site, 60).trim(),
    date: sanitizeString(raw.date, 30).trim(),
    due: sanitizeString(raw.due, 30).trim(),
    title: sanitizeString(raw.title || raw.finding, 1000).trim(),
    dept: sanitizeString(raw.dept, 120).trim(),
    pic: sanitizeString(raw.pic, 200).trim(),
    status,
    docs: sanitizeDocs(raw.docs),
    updatedAt: new Date().toISOString(),
    updatedBy: actor,
  };
}

function normalizeBarging(raw: Record<string, unknown>, id: string, actor: string): BargingRecord {
  return {
    id,
    date: sanitizeString(raw.date, 30).trim(),
    site: sanitizeString(raw.site, 60).trim(),
    ore: Math.max(0, Number(raw.ore) || 0),
    barges: Math.max(0, Number(raw.barges) || 0),
    updatedAt: new Date().toISOString(),
    updatedBy: actor,
  };
}

// WebSocket session tracking
interface WsSession {
  ws: WebSocket;
  clientId: string;
  username: string;
  connectedAt: string;
  isAlive: boolean;
}

const activeClients = new Map<WebSocket, WsSession>();

function sendWs(ws: WebSocket, event: ServerWsEvent): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(event));
  }
}

function broadcastWs(event: ServerWsEvent): void {
  const payload = JSON.stringify(event);
  for (const session of activeClients.values()) {
    if (session.ws.readyState === WebSocket.OPEN) {
      session.ws.send(payload);
    }
  }
}

function broadcastPresence(): void {
  const clients: ConnectedClientInfo[] = [];
  for (const session of activeClients.values()) {
    clients.push({
      clientId: session.clientId,
      username: session.username,
      connectedAt: session.connectedAt,
    });
  }
  broadcastWs({
    type: 'presence:update',
    activeCount: clients.length,
    clients,
  });
}

async function startServer(): Promise<void> {
  await loadStore();

  const app = express();
  app.use(express.json({ limit: '25mb' }));

  // Auth status & login routes
  app.get('/api/auth/status', (_req: Request, res: Response) => {
    const envPass = envPasscodeValue();
    const needsSetup = !envPass && !store.auth.passwordHash;
    res.json({
      needsSetup,
      envPasscodeConfigured: Boolean(envPass),
      defaultUsername: envPass ? envUsernameValue() : store.auth.username,
    });
  });

  app.post('/api/auth/setup', async (req: Request, res: Response) => {
    const envPass = envPasscodeValue();
    if (envPass || store.auth.passwordHash) {
      res.status(403).json({ error: 'Akun admin sudah diaktifkan.' });
      return;
    }
    const username = sanitizeString(req.body?.username, 80).trim();
    const password = sanitizeString(req.body?.password, 200);
    if (!username || username.length < 2) {
      res.status(400).json({ error: 'Username minimal 2 karakter.' });
      return;
    }
    if (!password || password.length < 8) {
      res.status(400).json({ error: 'Password minimal 8 karakter.' });
      return;
    }
    const { hash, salt } = hashPassword(password);
    store.auth = {
      username,
      passwordHash: hash,
      passwordSalt: salt,
      version: store.auth.version + 1,
    };
    await persistStore();
    const token = signToken(store.auth.username, store.auth.version);
    res.json({ token, username: store.auth.username });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const username = sanitizeString(req.body?.username, 80).trim();
    const password = sanitizeString(req.body?.password, 200);
    const envPass = envPasscodeValue();

    if (envPass) {
      const expectedUser = envUsernameValue();
      if (safeEqualText(username, expectedUser) && safeEqualText(password, envPass)) {
        const token = signToken(expectedUser, store.auth.version);
        res.json({ token, username: expectedUser });
        return;
      }
      res.status(401).json({ error: 'Username atau password tidak sesuai.' });
      return;
    }

    if (!store.auth.passwordHash) {
      res.status(400).json({ error: 'Akun admin belum diaktifkan. Silakan buat password pertama terlebih dahulu.' });
      return;
    }

    const { hash } = hashPassword(password, store.auth.passwordSalt);
    if (safeEqualText(username, store.auth.username) && safeEqualHex(hash, store.auth.passwordHash)) {
      const token = signToken(store.auth.username, store.auth.version);
      res.json({ token, username: store.auth.username });
      return;
    }

    res.status(401).json({ error: 'Username atau password tidak sesuai.' });
  });

  app.put('/api/auth/credentials', requireAuth, async (req: AuthedRequest, res: Response) => {
    const envPass = envPasscodeValue();
    if (envPass) {
      res.status(400).json({
        error: 'Password dikelola melalui environment variable ADMIN_PASSCODE pada server.',
      });
      return;
    }
    const currentPassword = sanitizeString(req.body?.currentPassword, 200);
    const newUsername = sanitizeString(req.body?.newUsername, 80).trim();
    const newPassword = sanitizeString(req.body?.newPassword, 200);

    if (!newUsername || newUsername.length < 2) {
      res.status(400).json({ error: 'Username baru minimal 2 karakter.' });
      return;
    }
    if (!newPassword || newPassword.length < 8) {
      res.status(400).json({ error: 'Password baru minimal 8 karakter.' });
      return;
    }

    const { hash: currentHash } = hashPassword(currentPassword, store.auth.passwordSalt);
    if (!safeEqualHex(currentHash, store.auth.passwordHash)) {
      res.status(401).json({ error: 'Password saat ini salah.' });
      return;
    }

    const { hash, salt } = hashPassword(newPassword);
    store.auth = {
      username: newUsername,
      passwordHash: hash,
      passwordSalt: salt,
      version: store.auth.version + 1,
    };
    await persistStore();
    const token = signToken(store.auth.username, store.auth.version);
    res.json({ token, username: store.auth.username });
  });

  // Protected workspace state
  app.get('/api/state', requireAuth, (_req: AuthedRequest, res: Response) => {
    res.json(getWorkspaceState());
  });

  // File uploads (for both Incidents & RTP documentation)
  app.post('/api/uploads', requireAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const filesInput = Array.isArray(req.body?.files) ? req.body.files : [];
      if (!filesInput.length) {
        res.status(400).json({ error: 'Tidak ada file yang dikirim.' });
        return;
      }
      if (filesInput.length > 15) {
        res.status(400).json({ error: 'Maksimal 15 file per unggahan.' });
        return;
      }

      const savedDocs: DocAttachment[] = [];
      for (const item of filesInput) {
        const rawName = sanitizeString(item?.name, 260);
        const safeBaseName = path.basename(rawName).replace(/[^\w.\- ()]/g, '_') || 'dokumen';
        const mimeType = sanitizeString(item?.type, 160) || 'application/octet-stream';
        const dataBase64 = typeof item?.dataBase64 === 'string' ? item.dataBase64 : '';
        const cleanedB64 = dataBase64.includes(',') ? dataBase64.split(',')[1] : dataBase64;
        const buffer = Buffer.from(cleanedB64, 'base64');

        if (!buffer.length) {
          res.status(400).json({ error: `File ${safeBaseName} kosong atau tidak valid.` });
          return;
        }
        if (buffer.length > 10 * 1024 * 1024) {
          res.status(400).json({ error: `File ${safeBaseName} melebihi batas 10 MB.` });
          return;
        }

        const docId = `DOC-${crypto.randomUUID()}`;
        const storedName = `${docId}.bin`;
        const resolvedPath = path.resolve(UPLOADS_DIR, storedName);
        if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
          res.status(400).json({ error: 'Path file tidak valid.' });
          return;
        }

        await fsPromises.writeFile(resolvedPath, buffer);
        const meta: StoredFileMeta = {
          id: docId,
          storedName,
          name: safeBaseName,
          type: mimeType,
          size: buffer.length,
          createdAt: new Date().toISOString(),
        };
        store.files[docId] = meta;
        savedDocs.push({
          id: meta.id,
          name: meta.name,
          type: meta.type,
          size: meta.size,
          createdAt: meta.createdAt,
        });
      }

      await persistStore();
      res.json({ docs: savedDocs });
    } catch (err) {
      console.error('Upload error:', err);
      res.status(500).json({ error: 'Gagal menyimpan dokumentasi di server.' });
    }
  });

  app.get('/api/uploads/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    const id = sanitizeString(req.params.id, 120);
    const meta = store.files[id];
    if (!meta) {
      res.status(404).json({ error: 'Dokumentasi tidak ditemukan.' });
      return;
    }
    const resolvedPath = path.resolve(UPLOADS_DIR, meta.storedName);
    if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'File dokumentasi tidak ditemukan di penyimpanan server.' });
      return;
    }
    res.setHeader('Content-Type', meta.type || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${meta.name.replace(/"/g, '')}"`,
    );
    fs.createReadStream(resolvedPath).pipe(res);
  });

  // Incident routes
  app.post('/api/incidents', requireAuth, async (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const site = sanitizeString(body.site, 60).trim();
    if (!site) {
      res.status(400).json({ error: 'Site wajib dipilih.' });
      return;
    }
    const year = new Date().getFullYear();
    const requestedId = sanitizeString(body.id, 120).trim();
    const id = requestedId || `INC-${site}-${year}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    const actor = req.authUser || 'msm';
    const incident = normalizeIncident(body, id, actor);
    const idx = store.incidents.findIndex((x) => x.id === id);
    if (idx >= 0) {
      store.incidents[idx] = { ...store.incidents[idx], ...incident };
    } else {
      store.incidents.push(incident);
    }
    await persistStore();
    broadcastWs({ type: 'incident:upserted', incident, actor });
    res.json({ incident });
  });

  app.put('/api/incidents/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    const id = sanitizeString(req.params.id, 120).trim();
    const body = (req.body || {}) as Record<string, unknown>;
    const actor = req.authUser || 'msm';
    const incident = normalizeIncident(body, id, actor);
    const idx = store.incidents.findIndex((x) => x.id === id);
    if (idx >= 0) {
      store.incidents[idx] = { ...store.incidents[idx], ...incident };
    } else {
      store.incidents.push(incident);
    }
    await persistStore();
    broadcastWs({ type: 'incident:upserted', incident, actor });
    res.json({ incident });
  });

  app.delete('/api/incidents/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    const id = sanitizeString(req.params.id, 120).trim();
    const actor = req.authUser || 'msm';
    const exists = store.incidents.some((x) => x.id === id);
    if (exists) {
      store.incidents = store.incidents.filter((x) => x.id !== id);
      await persistStore();
      broadcastWs({ type: 'incident:deleted', id, actor });
    }
    res.json({ deleted: exists, id });
  });

  app.delete('/api/incidents', requireAuth, async (req: AuthedRequest, res: Response) => {
    const actor = req.authUser || 'msm';
    store.incidents = [];
    await persistStore();
    broadcastWs({ type: 'data:cleared', actor });
    res.json({ cleared: true });
  });

  // RTP routes
  app.post('/api/rtps', requireAuth, async (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const site = sanitizeString(body.site, 60).trim() || 'BPN';
    const requestedId = sanitizeString(body.id, 120).trim();
    const id = requestedId || `RTP-${site}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    const actor = req.authUser || 'msm';
    const rtp = normalizeRtp(body, id, actor);
    const idx = store.rtps.findIndex((x) => x.id === id);
    if (idx >= 0) {
      store.rtps[idx] = { ...store.rtps[idx], ...rtp };
    } else {
      store.rtps.push(rtp);
    }
    await persistStore();
    broadcastWs({ type: 'rtp:upserted', rtp, actor });
    res.json({ rtp });
  });

  app.put('/api/rtps/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    const id = sanitizeString(req.params.id, 120).trim();
    const body = (req.body || {}) as Record<string, unknown>;
    const actor = req.authUser || 'msm';
    const rtp = normalizeRtp(body, id, actor);
    const idx = store.rtps.findIndex((x) => x.id === id);
    if (idx >= 0) {
      store.rtps[idx] = { ...store.rtps[idx], ...rtp };
    } else {
      store.rtps.push(rtp);
    }
    await persistStore();
    broadcastWs({ type: 'rtp:upserted', rtp, actor });
    res.json({ rtp });
  });

  app.patch('/api/rtps/:id/toggle', requireAuth, async (req: AuthedRequest, res: Response) => {
    const id = sanitizeString(req.params.id, 120).trim();
    const idx = store.rtps.findIndex((x) => x.id === id);
    if (idx < 0) {
      res.status(404).json({ error: 'RTP tidak ditemukan.' });
      return;
    }
    const actor = req.authUser || 'msm';
    const nextStatus = store.rtps[idx].status === 'Open' ? 'Close' : 'Open';
    const updated: RtpRecord = {
      ...store.rtps[idx],
      status: nextStatus,
      updatedAt: new Date().toISOString(),
      updatedBy: actor,
    };
    store.rtps[idx] = updated;
    await persistStore();
    broadcastWs({ type: 'rtp:upserted', rtp: updated, actor });
    res.json({ rtp: updated });
  });

  app.delete('/api/rtps/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    const id = sanitizeString(req.params.id, 120).trim();
    const actor = req.authUser || 'msm';
    const exists = store.rtps.some((x) => x.id === id);
    if (exists) {
      store.rtps = store.rtps.filter((x) => x.id !== id);
      await persistStore();
      broadcastWs({ type: 'rtp:deleted', id, actor });
    }
    res.json({ deleted: exists, id });
  });

  // Barging routes
  app.post('/api/barging', requireAuth, async (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const requestedId = sanitizeString(body.id, 120).trim();
    const id = requestedId || `BRG-${crypto.randomUUID().slice(0, 7).toUpperCase()}`;
    const actor = req.authUser || 'msm';
    const record = normalizeBarging(body, id, actor);
    const idx = store.barging.findIndex((x) => x.id === id);
    if (idx >= 0) {
      store.barging[idx] = { ...store.barging[idx], ...record };
    } else {
      store.barging.push(record);
    }
    await persistStore();
    broadcastWs({ type: 'barging:upserted', record, actor });
    res.json({ record });
  });

  app.put('/api/barging/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    const id = sanitizeString(req.params.id, 120).trim();
    const body = (req.body || {}) as Record<string, unknown>;
    const actor = req.authUser || 'msm';
    const record = normalizeBarging(body, id, actor);
    const idx = store.barging.findIndex((x) => x.id === id);
    if (idx >= 0) {
      store.barging[idx] = { ...store.barging[idx], ...record };
    } else {
      store.barging.push(record);
    }
    await persistStore();
    broadcastWs({ type: 'barging:upserted', record, actor });
    res.json({ record });
  });

  app.delete('/api/barging/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    const id = sanitizeString(req.params.id, 120).trim();
    const actor = req.authUser || 'msm';
    const exists = store.barging.some((x) => x.id === id);
    if (exists) {
      store.barging = store.barging.filter((x) => x.id !== id);
      await persistStore();
      broadcastWs({ type: 'barging:deleted', id, actor });
    }
    res.json({ deleted: exists, id });
  });

  // Form configuration routes
  app.put('/api/config', requireAuth, async (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as {
      customFields?: CustomField[];
      dropdownOptions?: DropdownOptions;
    };
    if (Array.isArray(body.customFields)) {
      store.customFields = body.customFields
        .filter((f) => f && typeof f.id === 'string' && typeof f.label === 'string')
        .map((f) => ({
          id: sanitizeString(f.id, 80),
          label: sanitizeString(f.label, 200).trim(),
          type: ['text', 'number', 'date', 'select'].includes(f.type) ? f.type : 'text',
          options: sanitizeStringArray(f.options),
          required: Boolean(f.required),
        }));
    }
    if (body.dropdownOptions && typeof body.dropdownOptions === 'object') {
      const nextOpts: DropdownOptions = {};
      const keys = ['site', 'dept', 'role', 'unit', 'activity', 'type'] as const;
      for (const k of keys) {
        if (Array.isArray(body.dropdownOptions[k])) {
          nextOpts[k] = sanitizeStringArray(body.dropdownOptions[k]);
        } else if (store.dropdownOptions[k]) {
          nextOpts[k] = store.dropdownOptions[k];
        }
      }
      store.dropdownOptions = nextOpts;
    }
    const actor = req.authUser || 'msm';
    await persistStore();
    broadcastWs({
      type: 'config:updated',
      customFields: store.customFields,
      dropdownOptions: store.dropdownOptions,
      actor,
    });
    res.json({
      customFields: store.customFields,
      dropdownOptions: store.dropdownOptions,
    });
  });

  // Import JSON backups (Incidents array, MSM_RTP_BACKUP, MSM_BARGING_BACKUP)
  app.post('/api/import', requireAuth, async (req: AuthedRequest, res: Response) => {
    const payload = req.body;
    const actor = req.authUser || 'msm';
    let summary = '';

    if (Array.isArray(payload)) {
      let count = 0;
      for (const row of payload) {
        if (row && typeof row === 'object' && typeof (row as Record<string, unknown>).id === 'string') {
          const rec = row as Record<string, unknown>;
          const id = sanitizeString(rec.id, 120).trim();
          const normalized = normalizeIncident(rec, id, actor);
          const idx = store.incidents.findIndex((old) => old.id === id);
          if (idx >= 0) store.incidents[idx] = { ...store.incidents[idx], ...normalized };
          else store.incidents.push(normalized);
          count++;
        }
      }
      summary = `${count} data insiden diimpor`;
    } else if (
      payload &&
      typeof payload === 'object' &&
      payload.type === 'MSM_RTP_BACKUP' &&
      Array.isArray(payload.records)
    ) {
      let count = 0;
      for (const row of payload.records) {
        if (row && typeof row === 'object' && typeof (row as Record<string, unknown>).id === 'string') {
          const rec = row as Record<string, unknown>;
          const id = sanitizeString(rec.id, 120).trim();
          const normalized = normalizeRtp(rec, id, actor);
          const idx = store.rtps.findIndex((old) => old.id === id);
          if (idx >= 0) store.rtps[idx] = { ...store.rtps[idx], ...normalized };
          else store.rtps.push(normalized);
          count++;
        }
      }
      summary = `${count} data RTP diimpor`;
    } else if (
      payload &&
      typeof payload === 'object' &&
      payload.type === 'MSM_BARGING_BACKUP' &&
      Array.isArray(payload.records)
    ) {
      let count = 0;
      for (const row of payload.records) {
        if (row && typeof row === 'object' && typeof (row as Record<string, unknown>).id === 'string') {
          const rec = row as Record<string, unknown>;
          const id = sanitizeString(rec.id, 120).trim();
          const normalized = normalizeBarging(rec, id, actor);
          const idx = store.barging.findIndex((old) => old.id === id);
          if (idx >= 0) store.barging[idx] = { ...store.barging[idx], ...normalized };
          else store.barging.push(normalized);
          count++;
        }
      }
      summary = `${count} data tongkang diimpor`;
    } else {
      res.status(400).json({ error: 'Format backup JSON tidak dikenali.' });
      return;
    }

    await persistStore();
    const state = getWorkspaceState();
    broadcastWs({ type: 'data:imported', state, summary, actor });
    res.json({ summary, state });
  });

  // Frontend serving (Vite dev middleware in dev, static dist in prod)
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    let authed = false;
    const authTimeout = setTimeout(() => {
      if (!authed && ws.readyState === WebSocket.OPEN) {
        sendWs(ws, { type: 'auth:error', message: 'Batas waktu autentikasi habis.' });
        ws.close();
      }
    }, 10000);

    ws.on('pong', () => {
      const session = activeClients.get(ws);
      if (session) session.isAlive = true;
    });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as { type?: string; token?: string };
        if (msg.type === 'auth' && typeof msg.token === 'string') {
          const payload = verifyToken(msg.token);
          if (!payload) {
            sendWs(ws, { type: 'auth:error', message: 'Token sesi tidak valid.' });
            ws.close();
            return;
          }
          clearTimeout(authTimeout);
          authed = true;
          const clientId = crypto.randomUUID().slice(0, 8);
          const session: WsSession = {
            ws,
            clientId,
            username: payload.username,
            connectedAt: new Date().toISOString(),
            isAlive: true,
          };
          activeClients.set(ws, session);
          sendWs(ws, { type: 'auth:ok', clientId, username: payload.username });
          sendWs(ws, { type: 'sync:full', state: getWorkspaceState() });
          broadcastPresence();
        }
      } catch {
        // Ignore malformed WS payloads
      }
    });

    ws.on('close', () => {
      clearTimeout(authTimeout);
      if (activeClients.delete(ws)) {
        broadcastPresence();
      }
    });

    ws.on('error', () => {
      clearTimeout(authTimeout);
      if (activeClients.delete(ws)) {
        broadcastPresence();
      }
    });
  });

  const heartbeatInterval = setInterval(() => {
    for (const [ws, session] of activeClients.entries()) {
      if (!session.isAlive) {
        activeClients.delete(ws);
        ws.terminate();
        broadcastPresence();
        continue;
      }
      session.isAlive = false;
      ws.ping();
    }
  }, 25000);

  wss.on('close', () => clearInterval(heartbeatInterval));

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`MSM Incident Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
