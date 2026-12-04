// Vercel : /api/venscord — la partie en ligne de Venscord (vrais comptes, serveurs partagés, MP, sauvegarde, bot IA).
// Base de données : la même base Redis (Upstash / Vercel KV) que /api/save.
import crypto from "node:crypto";

function kvConf() {
  const E = process.env, keys = Object.keys(E);
  const uk = keys.find(k => /REST_API_URL$|REDIS_REST_URL$/.test(k) && !/READ_ONLY/.test(k));
  const tk = uk && (keys.find(k => k === uk.replace(/URL$/, "TOKEN")) || keys.find(k => /REST_API_TOKEN$|REDIS_REST_TOKEN$/.test(k) && !/READ_ONLY/.test(k)));
  return uk && tk && E[uk] && E[tk] ? { url: E[uk].replace(/\/$/, ""), tok: E[tk] } : null;
}
async function kv(cmds) {
  const c = kvConf(); if (!c) throw new Err(503, "base de données non configurée");
  const r = await fetch(`${c.url}/pipeline`, { method: "POST", headers: { Authorization: `Bearer ${c.tok}`, "Content-Type": "application/json" }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Err(502, "base " + r.status);
  const j = await r.json();
  return j.map(x => x?.result ?? null);
}
const one = async cmd => (await kv([cmd]))[0];
class Err extends Error { constructor(s, m) { super(m); this.status = s; } }
const bad = m => new Err(400, m);
const P = "vs:";
const DAY = 86400;
const sha = s => crypto.createHash("sha256").update(String(s)).digest("hex");
const rid = (n = 10) => Array.from(crypto.randomBytes(n), b => "abcdefghijkmnopqrstuvwxyz23456789"[b % 33]).join("");
const J = v => { try { return v ? JSON.parse(v) : null; } catch { return null; } };
const str = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, n);
const okId = v => /^[a-z0-9_-]{3,24}$/i.test(v || "");
const COLOR = v => /^#[0-9a-f]{6}$/i.test(v || "") ? v : "#7c5cff";

/* ---------- médias : les images/sons ne sont pas gardés dans les messages, mais à part ---------- */
const MEDIA_RE = /^data:(image\/(png|jpeg|gif|webp)|audio\/(webm|ogg|mp4|mpeg)(;codecs=[a-z0-9.]+)?);base64,[A-Za-z0-9+/=]+$/;
const medUrl = k => "/api/venscord?a=med&k=" + k;
const isMedUrl = v => /^\/api\/venscord\?a=med&k=[a-f0-9]{32}$/.test(v || "");
async function media(v, max = 900000) {
  if (!v) return undefined;
  if (isMedUrl(v)) return v;
  if (typeof v !== "string" || v.length > max || !MEDIA_RE.test(v)) throw bad("fichier refusé (format ou taille)");
  const k = sha(v).slice(0, 32);
  await one(["SET", P + "med:" + k, v, "EX", 120 * DAY]);
  return medUrl(k);
}

/* ---------- comptes ---------- */
const BADGE_RE = /^[a-z0-9_]{2,20}$/;
async function cleanProfile(p = {}) {
  return {
    name: str(p.name, 32).trim() || "Joueur",
    user: str(p.user, 24).toLowerCase().replace(/[^a-z0-9._]/g, "") || "joueur",
    color: COLOR(p.color),
    pic: p.pic ? await media(p.pic, 200000) : "",
    banner: p.banner ? await media(p.banner, 400000) : "",
    bio: str(p.bio, 300),
    cs: str(p.cs, 80),
    game: str(p.game, 40),
    status: ["online", "idle", "dnd", "off"].includes(p.status) ? p.status : "online",
    badges: (Array.isArray(p.badges) ? p.badges : []).filter(b => BADGE_RE.test(b)).slice(0, 30),
    deco: /^[a-z0-9]{0,16}$/.test(p.deco || "") ? p.deco || "" : "",
    plate: /^[a-z0-9]{0,16}$/.test(p.plate || "") ? p.plate || "" : "",
    nfont: /^[a-z0-9]{0,16}$/.test(p.nfont || "") ? p.nfont || "" : "",
    nfx: /^[a-z0-9]{0,16}$/.test(p.nfx || "") ? p.nfx || "" : "",
    ncol: /^#[0-9a-f]{6}$/i.test(p.ncol || "") ? p.ncol : "",
    since: /^\d{4}-\d{2}-\d{2}$/.test(p.since || "") ? p.since : new Date().toISOString().slice(0, 10),
    nm: Math.max(0, Math.min(999, p.nm | 0)),
  };
}
async function auth(b) {
  if (!okId(b.id) || typeof b.tok !== "string") throw new Err(401, "pas connecté");
  const a = J(await one(["GET", P + "acc:" + b.id]));
  if (!a || a.h !== sha(b.tok)) throw new Err(401, "code de connexion invalide");
  return a;
}
async function freeUser(u, self) {
  let name = u, i = 0;
  for (;;) {
    const got = await one(["SET", P + "un:" + name, self, "NX"]);
    if (got === "OK") return name;
    const owner = await one(["GET", P + "un:" + name]);
    if (owner === self) return name;
    name = (u.slice(0, 19) + (Math.random() * 9000 + 1000 | 0)); if (++i > 6) throw bad("pseudo indisponible");
  }
}

/* ---------- salons ---------- */
// ck = "s:<serveur>:<salon>" ou "d:<compteA>:<compteB>" (MP, ids triés)
async function canUse(ck, acc) {
  const m = /^s:([a-z0-9]{6,16}):([a-z0-9_-]{3,16})$/.exec(ck || "");
  if (m) {
    const [srv, isMem] = await kv([["GET", P + "srv:" + m[1]], ["SISMEMBER", P + "srvm:" + m[1], acc.id]]);
    const s = J(srv); if (!s) throw new Err(404, "serveur introuvable");
    if (!isMem) throw new Err(403, "rejoins le serveur d'abord");
    if (!s.chans.some(c => c.id === m[2] && c.t !== "voice")) throw new Err(404, "salon introuvable");
    return { srv: s };
  }
  const d = /^d:([a-z0-9_-]{3,24}):([a-z0-9_-]{3,24})$/i.exec(ck || "");
  if (d && d[1] < d[2] && (d[1] === acc.id || d[2] === acc.id)) return { dm: d[1] === acc.id ? d[2] : d[1] };
  throw bad("salon invalide");
}
const STK = /^b[1-9]$/;
async function cleanMsg(m) {
  const o = { id: /^[a-z0-9]{4,14}$/.test(m.id || "") ? m.id : rid(7) };
  if (m.x) o.x = str(m.x, 2000);
  if (/^[a-z0-9]{4,14}$/.test(m.rp || "")) o.rp = m.rp;
  if (m.fw) o.fw = str(m.fw, 60);
  if (m.sil) o.sil = 1;
  if (m.nm) o.nm = 1;
  if (m.img) o.img = await media(m.img);
  if (Array.isArray(m.imgs)) o.imgs = await Promise.all(m.imgs.slice(0, 4).map(v => media(v)));
  if (m.gif) o.gif = await media(m.gif, 2600000);
  if (m.au) o.au = await media(m.au, 700000);
  if (m.vo) o.vo = Math.max(1, Math.min(59, m.vo | 0));
  if (STK.test(m.st || "")) o.st = m.st;
  if (m.poll && typeof m.poll.q === "string" && Array.isArray(m.poll.o)) {
    const opts = m.poll.o.slice(0, 4).map(x => ({ t: str(x?.t, 80), v: [] })).filter(x => x.t);
    if (opts.length >= 2) o.poll = { q: str(m.poll.q, 200), o: opts };
  }
  if (!o.x && !o.img && !o.imgs && !o.gif && !o.au && !o.vo && !o.st && !o.poll) throw bad("message vide");
  return o;
}
const MAXMSG = 150;
async function store(ck, m, isNew, dm, from) {
  const u = await one(["INCR", P + "sq:" + ck]);
  m.u = u;
  const cmds = [["HSET", P + "mh:" + ck, m.id, JSON.stringify(m)]];
  if (isNew) cmds.push(["RPUSH", P + "ml:" + ck, m.id], ["LLEN", P + "ml:" + ck]);
  if (dm) cmds.push(["HSET", P + "dmi:" + dm, from, String(u)], ["HSET", P + "dmi:" + from, dm, String(u)]);
  const r = await kv(cmds);
  if (isNew && r[2] > MAXMSG) {
    const old = await kv(Array.from({ length: r[2] - MAXMSG }, () => ["LPOP", P + "ml:" + ck]));
    const ids = old.filter(Boolean); if (ids.length) await one(["HDEL", P + "mh:" + ck, ...ids]);
  }
  return m;
}
async function getMsg(ck, mid) { const m = J(await one(["HGET", P + "mh:" + ck, mid])); if (!m) throw new Err(404, "message introuvable"); return m; }

/* ---------- serveurs ---------- */
const defChans = () => [
  { id: rid(6), name: "général", t: "text", cat: "Discussion" }, { id: rid(6), name: "memes", t: "text", cat: "Discussion" },
  { id: rid(6), name: "médias", t: "text", cat: "Discussion" }, { id: rid(6), name: "jeux", t: "text", cat: "Discussion" },
  { id: rid(6), name: "Salon vocal", t: "voice" }];
function cleanChans(l) {
  if (!Array.isArray(l)) throw bad("salons invalides");
  const out = l.slice(0, 40).map(c => ({ id: /^[a-z0-9_-]{3,16}$/i.test(c?.id || "") ? c.id : rid(6), name: str(c?.name, 40).trim() || "salon", t: c?.t === "voice" ? "voice" : c?.t === "news" ? "news" : "text", ...(c?.t !== "voice" ? { cat: str(c?.cat, 40) || "Salons textuels" } : {}), ...(c?.topic ? { topic: str(c.topic, 200) } : {}) }));
  if (!out.some(c => c.t !== "voice")) throw bad("il faut au moins un salon textuel");
  return out;
}
async function srvOut(ids) {
  if (!ids.length) return [];
  const r = await kv(ids.flatMap(id => [["GET", P + "srv:" + id], ["SCARD", P + "srvm:" + id]]));
  return ids.map((id, i) => { const s = J(r[i * 2]); return s && { ...s, n: r[i * 2 + 1] | 0 }; }).filter(Boolean);
}

/* ---------- bot IA ---------- */
const SYS = "Tu es LLMMS IA, le bot officiel de Venscord (une appli de chat façon Discord faite par LLMMS). Tu parles dans un salon de discussion entre jeunes joueurs. Réponds en français familier mais correct, court (1 à 4 phrases, jamais plus de 600 caractères), drôle si ça colle, avec quelques emojis. Tu peux utiliser le Markdown simple (**gras**, `code`). Reste gentil et respectueux, ne donne jamais d'infos dangereuses ni de contenu choquant, et ne prétends pas être humain.";
const SIM = (me, srv) => `Tu fais parler des membres d'un serveur de chat (façon Discord) qui s'appelle « ${srv} ». Le propriétaire du serveur s'appelle ${me}. Ce sont de vrais jeunes joueurs français (Roblox, Fortnite, foot, rap…), chacun avec sa personnalité.
Règles :
- Chaque membre demandé écrit UN message, comme dans un vrai chat : naturel, court (5 à 25 mots), langage familier d'ado (wesh, frérot, grave, jsp…) mais compréhensible.
- Si on te donne un message de ${me}, chaque membre RÉPOND VRAIMENT à ce qu'il dit : il répond à ses questions avec une vraie réponse, donne son avis, rebondit sur le sujet, pose une question en retour. Jamais une réponse vide du genre « mdr », « oe », « grave » toute seule.
- Les membres peuvent se répondre entre eux. Pas deux messages pareils. Peu d'emojis (0 ou 1).
- Reste gentil : pas d'insultes, rien de choquant.
Ils sont intelligents : ils répondent pour de vrai, se souviennent de la discussion, donnent leur avis, posent des questions.
Format OBLIGATOIRE : une ligne par membre, « Nom: message », rien d'autre.`;
const gemDead = new Map();
async function gemModels() {
  if (process.env.VENSCORD_GEMINI_MODELS) return process.env.VENSCORD_GEMINI_MODELS.split(",").map(x => x.trim()).filter(Boolean);
  let l = [];
  try { l = JSON.parse(await one(["GET", "llmms:gemlist"]) || "[]"); } catch {}
  l = (Array.isArray(l) ? l : []).filter(m => typeof m === "string" && !/image|tts|audio|embed|live|veo|imagen|robotics|computer/i.test(m));
  const def = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash", "gemini-2.0-flash-lite"];
  const all = [...new Set([...l, ...def])];
  // les « flash » (rapides) d'abord, puis le reste
  return [...all.filter(m => /flash/.test(m)), ...all.filter(m => !/flash/.test(m))];
}
async function askAI(msgs, sys = SYS) {
  const t0 = Date.now(), left = () => 24000 - (Date.now() - t0);
  const all = [{ role: "system", content: sys }, ...msgs];
  const gk = process.env.GEMINI_API_KEY;
  if (gk) {
    let tries = 0;
    for (const model of await gemModels()) {
      if ((gemDead.get(model) || 0) > Date.now()) continue;
      if (tries++ >= 6 || left() < 4000) break;
      try {
        const gemma = /gemma/i.test(model);
        const contents = msgs.map((m, i) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: (gemma && i === 0 ? sys + "\n\n" : "") + (m.content || " ") }] }));
        const gen = { maxOutputTokens: 1500, temperature: 1 };
        if (/2\.5-flash/.test(model)) gen.thinkingConfig = { thinkingBudget: 0 };
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(gk)}`, { method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(Math.min(10000, left())),
          body: JSON.stringify({ ...(gemma ? {} : { systemInstruction: { parts: [{ text: sys }] } }), contents, generationConfig: gen }) });
        if (!r.ok) { gemDead.set(model, Date.now() + (r.status === 429 ? 60000 : r.status === 404 || r.status === 400 || r.status === 403 ? 6 * 3600e3 : 20000)); continue; }
        const j = await r.json(); const t = (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || "").join("").trim();
        if (t) return t;
      } catch { gemDead.set(model, Date.now() + 15000); }
    }
  }
  const ok = process.env.OPENROUTER_API_KEY;
  if (ok) for (const model of [process.env.VENSCORD_AI_MODEL || "google/gemini-2.5-flash", "meta-llama/llama-3.3-70b-instruct:free"]) {
    if (left() < 4000) break;
    try {
      const r = await fetch("https://openrouter.ai/api/v1/chat/completions", { method: "POST", signal: AbortSignal.timeout(Math.min(12000, left())), headers: { Authorization: `Bearer ${ok}`, "Content-Type": "application/json" }, body: JSON.stringify({ model, max_tokens: 500, messages: all }) });
      if (r.ok) { const t = (await r.json()).choices?.[0]?.message?.content?.trim(); if (t) return t; }
    } catch {}
  }
  if (left() > 3000) try {
    const r = await fetch("https://text.pollinations.ai/openai", { method: "POST", signal: AbortSignal.timeout(Math.min(14000, left())), headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model: "openai", messages: all }) });
    if (r.ok) { const t = (await r.json()).choices?.[0]?.message?.content?.trim(); if (t) return t; }
  } catch {}
  throw new Err(503, "l'IA ne répond pas pour le moment, réessaie");
}

/* ---------- routes ---------- */
const H = {
  async reg(b) {
    const id = rid(10), tok = rid(24);
    const p = await cleanProfile(b.p); p.user = await freeUser(p.user, id);
    await one(["SET", P + "acc:" + id, JSON.stringify({ id, h: sha(tok), p, c: Date.now() })]);
    return { id, tok, p };
  },
  async login(b) { const a = await auth(b); return { id: a.id, p: a.p }; },
  async prof(b) {
    const a = await auth(b); const p = await cleanProfile(b.p);
    if (p.user !== a.p.user) { p.user = await freeUser(p.user, a.id); await one(["DEL", P + "un:" + a.p.user]); }
    a.p = p; await one(["SET", P + "acc:" + a.id, JSON.stringify(a)]);
    return { p };
  },
  async users(b) {
    const ids = (Array.isArray(b.ids) ? b.ids : []).filter(okId).slice(0, 60); if (!ids.length) return { users: {} };
    const r = await kv([["MGET", ...ids.map(i => P + "acc:" + i)]]);
    const users = {}; (r[0] || []).forEach((v, i) => { const a = J(v); if (a) users[ids[i]] = a.p; });
    return { users };
  },
  async find(b) {
    const u = str(b.user, 24).toLowerCase().replace(/^@/, ""); const id = await one(["GET", P + "un:" + u]);
    if (!id) throw new Err(404, "personne avec ce pseudo"); const a = J(await one(["GET", P + "acc:" + id]));
    return { id, p: a?.p };
  },
  async sync(b) {
    const a = await auth(b), now = Date.now();
    const subs = (Array.isArray(b.subs) ? b.subs : []).slice(0, 3);
    const base = await kv([["ZADD", P + "on", now, a.id], ["ZRANGEBYSCORE", P + "on", now - 70000, "+inf"], ["HGETALL", P + "dmi:" + a.id], ...subs.map(s => ["GET", P + "sq:" + s.ck])]);
    if (Math.random() < .02) await one(["ZREMRANGEBYSCORE", P + "on", "-inf", now - 86400000]);
    const ch = {};
    for (let i = 0; i < subs.length; i++) {
      const s = subs[i], sq = base[3 + i] | 0; ch[s.ck] = { sq, msgs: [] };
      await canUse(s.ck, a);
      if (sq > (s.since | 0)) {
        const flat = await one(["HGETALL", P + "mh:" + s.ck]) || [];
        for (let k = 1; k < flat.length; k += 2) { const m = J(flat[k]); if (m && m.u > (s.since | 0)) ch[s.ck].msgs.push(m); }
      }
    }
    if (subs.length) {
      const ex = await kv(subs.flatMap(s => { const d = /^d:([^:]+):([^:]+)$/.exec(s.ck); const other = d && (d[1] === a.id ? d[2] : d[1]); return [["HGETALL", P + "ty:" + s.ck], ...(d ? [["HSET", P + "rd:" + s.ck, a.id, String(ch[s.ck].sq)], ["HGET", P + "rd:" + s.ck, other]] : [])]; }));
      let k = 0; for (const s of subs) { const fl = ex[k++] || [], ty = []; for (let i = 0; i < fl.length; i += 2) if (fl[i] !== a.id && now - (+fl[i + 1]) < 6000) ty.push(fl[i]); ch[s.ck].ty = ty; if (s.ck.startsWith("d:")) { k++; ch[s.ck].rd = +(ex[k++] || 0); } }
    }
    const dmi = {}; const f = base[2] || []; for (let k = 0; k < f.length; k += 2) dmi[f[k]] = f[k + 1] | 0;
    return { on: base[1] || [], dmi, ch, now };
  },
  async typ(b) { const a = await auth(b); await canUse(b.ck, a); await kv([["HSET", P + "ty:" + b.ck, a.id, String(Date.now())], ["EXPIRE", P + "ty:" + b.ck, 30]]); return { ok: true }; },
  async post(b) {
    const a = await auth(b); const where = await canUse(b.ck, a);
    const n = await one(["INCR", P + "rl:" + a.id + ":" + (Date.now() / 10000 | 0)]);
    if (n === 1) await one(["EXPIRE", P + "rl:" + a.id + ":" + (Date.now() / 10000 | 0), 30]);
    if (n > 12) throw new Err(429, "doucement, tu envoies trop de messages");
    const m = await cleanMsg(b.m || {}); m.a = a.id; m.t = Date.now();
    if (await one(["HEXISTS", P + "mh:" + b.ck, m.id])) m.id = rid(8);
    return { m: await store(b.ck, m, true, where.dm, a.id) };
  },
  async upd(b) {
    const a = await auth(b); const where = await canUse(b.ck, a); const m = await getMsg(b.ck, str(b.mid, 16));
    const owner = !!where.srv && where.srv.owner === a.id;
    if (b.op === "react") { const e = str(b.e, 16); if (!e) throw bad("emoji"); m.r = m.r || {}; const l = m.r[e] = m.r[e] || []; const i = l.indexOf(a.id); if (i >= 0) l.splice(i, 1); else l.push(a.id); if (!l.length) delete m.r[e]; if (Object.keys(m.r).length > 20) throw bad("trop de réactions"); }
    else if (b.op === "vote") { if (!m.poll) throw bad("pas un sondage"); const i = b.i | 0; const had = m.poll.o[i]?.v.includes(a.id); m.poll.o.forEach(o => { o.v = o.v.filter(x => x !== a.id); }); if (m.poll.o[i] && !had) m.poll.o[i].v.push(a.id); }
    else if (b.op === "pin") { if (where.srv && !owner) throw new Err(403, "seul le propriétaire peut épingler"); m.pin = !m.pin; }
    else if (b.op === "del") { if (m.a !== a.id && !owner) throw new Err(403, "pas ton message"); m.del = 1; delete m.x; delete m.img; delete m.imgs; delete m.gif; delete m.au; delete m.poll; delete m.st; }
    else if (b.op === "edit") { if (m.a !== a.id) throw new Err(403, "pas ton message"); m.x = str(b.x, 2000); m.ed = 1; }
    else throw bad("action inconnue");
    return { m: await store(b.ck, m, false) };
  },
  async srvNew(b) {
    const a = await auth(b);
    const mine = await one(["SCARD", P + "mys:" + a.id]); if (mine >= 20) throw bad("20 serveurs en ligne maximum");
    const id = rid(8);
    const s = { id, name: str(b.name, 40).trim() || "Serveur de " + a.p.name, color: COLOR(b.color), desc: str(b.desc, 200), icon: b.icon ? await media(b.icon, 200000) : "", owner: a.id, chans: defChans(), pub: b.pub === 0 ? 0 : 1, c: Date.now() };
    await kv([["SET", P + "srv:" + id, JSON.stringify(s)], ["SADD", P + "srvm:" + id, a.id], ["SADD", P + "mys:" + a.id, id], ...(s.pub ? [["ZADD", P + "srvs", s.c, id]] : [])]);
    return { srv: { ...s, n: 1 } };
  },
  async srvList() {
    const ids = await one(["ZREVRANGE", P + "srvs", 0, 39]) || [];
    const l = await srvOut(ids); l.sort((x, y) => y.n - x.n); return { list: l };
  },
  async srvMine(b) { const a = await auth(b); const ids = await one(["SMEMBERS", P + "mys:" + a.id]) || []; return { list: await srvOut(ids) }; },
  async srvGet(b) {
    const a = await auth(b); const id = str(b.sid, 16);
    const r = await kv([["GET", P + "srv:" + id], ["SRANDMEMBER", P + "srvm:" + id, 100], ["SCARD", P + "srvm:" + id]]);
    const s = J(r[0]); if (!s) throw new Err(404, "serveur introuvable");
    return { srv: { ...s, n: r[2] | 0 }, members: (r[1] || []).filter(x => x !== a.id) };
  },
  async srvJoin(b) {
    const a = await auth(b); const id = str(b.sid, 16).toLowerCase(); const s = J(await one(["GET", P + "srv:" + id]));
    if (!s) throw new Err(404, "invitation invalide");
    if (await one(["SISMEMBER", P + "srvban:" + id, a.id])) throw new Err(403, "tu es banni de ce serveur");
    await kv([["SADD", P + "srvm:" + id, a.id], ["SADD", P + "mys:" + a.id, id]]);
    return H.srvGet({ ...b, sid: id });
  },
  async srvLeave(b) {
    const a = await auth(b); const id = str(b.sid, 16);
    await kv([["SREM", P + "srvm:" + id, a.id], ["SREM", P + "mys:" + a.id, id]]); return { ok: true };
  },
  async srvSet(b) {
    const a = await auth(b); const id = str(b.sid, 16); const s = J(await one(["GET", P + "srv:" + id]));
    if (!s) throw new Err(404, "serveur introuvable"); if (s.owner !== a.id) throw new Err(403, "seul le propriétaire peut modifier");
    if (b.name != null) s.name = str(b.name, 40).trim() || s.name;
    if (b.color) s.color = COLOR(b.color);
    if (b.desc != null) s.desc = str(b.desc, 200);
    if (b.icon !== undefined) s.icon = b.icon ? await media(b.icon, 200000) : "";
    if (b.chans) s.chans = cleanChans(b.chans);
    if (b.pub != null) s.pub = b.pub ? 1 : 0;
    await kv([["SET", P + "srv:" + id, JSON.stringify(s)], s.pub ? ["ZADD", P + "srvs", s.c, id] : ["ZREM", P + "srvs", id]]);
    return { srv: s };
  },
  async srvKick(b) {
    const a = await auth(b); const id = str(b.sid, 16); const s = J(await one(["GET", P + "srv:" + id]));
    if (!s || s.owner !== a.id) throw new Err(403, "seul le propriétaire peut faire ça"); const u = str(b.u, 24); if (u === a.id) throw bad("pas toi-même");
    await kv([["SREM", P + "srvm:" + id, u], ["SREM", P + "mys:" + u, id], ...(b.ban ? [["SADD", P + "srvban:" + id, u]] : [])]); return { ok: true };
  },
  async srvDel(b) {
    const a = await auth(b); const id = str(b.sid, 16); const s = J(await one(["GET", P + "srv:" + id]));
    if (!s || s.owner !== a.id) throw new Err(403, "seul le propriétaire peut supprimer");
    const mem = await one(["SMEMBERS", P + "srvm:" + id]) || [];
    await kv([["DEL", P + "srv:" + id, P + "srvm:" + id, P + "srvban:" + id], ["ZREM", P + "srvs", id], ...mem.map(u => ["SREM", P + "mys:" + u, id]), ...s.chans.flatMap(c => [["DEL", P + "mh:s:" + id + ":" + c.id, P + "ml:s:" + id + ":" + c.id, P + "sq:s:" + id + ":" + c.id]])]);
    return { ok: true };
  },
  async save(b) {
    const a = await auth(b); const s = JSON.stringify(b.data ?? null);
    if (!b.data || typeof b.data !== "object" || !b.data.me) throw bad("sauvegarde invalide");
    if (s.length > 950000) throw new Err(413, "sauvegarde trop grosse (supprime des images, GIF ou stickers)");
    await one(["SET", P + "save:" + a.id, JSON.stringify({ t: Date.now(), d: b.data }), "EX", 365 * DAY]); return { ok: true, t: Date.now() };
  },
  async load(b) { const a = await auth(b); const v = J(await one(["GET", P + "save:" + a.id])); return { t: v?.t || 0, data: v?.d || null }; },
  async ai(b, req) {
    const a = await auth(b); const day = new Date().toISOString().slice(0, 10);
    const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "?";
    const kind = b.sim ? "sim" : "ai";
    const [n, m] = await kv([["INCR", P + kind + ":" + a.id + ":" + day], ["INCR", P + kind + "p:" + sha(ip).slice(0, 16) + ":" + day], ["EXPIRE", P + kind + ":" + a.id + ":" + day, DAY], ["EXPIRE", P + kind + "p:" + sha(ip).slice(0, 16) + ":" + day, DAY]]);
    const lim = b.sim ? +process.env.VENSCORD_SIM_PER_DAY || 300 : +process.env.VENSCORD_AI_PER_DAY || 40;
    if (n > lim || m > lim * 3) throw new Err(429, b.sim ? "limite du jour" : "LLMMS IA est fatigué pour aujourd'hui, reviens demain 😴");
    if (b.sim) {
      const names = (Array.isArray(b.sim.names) ? b.sim.names : []).map(n => str(n, 32).replace(/[:\n]/g, "").trim()).filter(Boolean).slice(0, 4);
      if (!names.length) throw bad("personne pour répondre");
      const bios = b.sim.bios && typeof b.sim.bios === "object" ? b.sim.bios : {};
      const who = n => { const bi = str(bios[n], 160).trim(); return n + (bi ? " (" + bi + ")" : ""); };
      const me = a.p.name, clean = t => str(String(t || "").trim().replace(/^\s*\**[^:\n*]{1,32}\**\s*:\s*/, "").replace(/^[«"“]\s*|\s*[»"”]$/g, "").trim(), 400);
      const h2 = (Array.isArray(b.hist2) ? b.hist2 : []).slice(-24).map(h => ({ a: str(h?.a, 32), x: str(h?.x, 500) })).filter(h => h.x);
      // MP ou une seule personne : une vraie conversation, l'IA joue ce membre
      if (names.length === 1) {
        const n = names[0];
        const sys = `Tu es ${who(n)}, un vrai pote de ${me} sur Venscord, une appli de chat entre jeunes joueurs français.
Tu parles comme un vrai ado français dans un chat : naturel, familier (wesh, frérot, grave, jsp…) mais compréhensible, avec ta propre personnalité.
Tu es intelligent et attentif : tu réponds VRAIMENT à ce que ${me} vient de dire, tu tiens compte de toute la conversation, tu te souviens de ce qui a été dit, tu rebondis, tu donnes ton avis et parfois tu poses une question pour relancer.
Si ${me} répond juste « non », « jsp », « oe »… tu réagis à ça par rapport à ce que TU venais de dire (ex. il dit non à ta proposition → tu demandes pourquoi ou tu proposes autre chose).
Messages courts comme dans un chat : 1 à 3 phrases, 0 ou 1 emoji. Jamais une réponse vide du genre « mdr » ou « grave » toute seule. Pas d'insultes, rien de choquant.
${b.sim.topic ? "Contexte : " + str(b.sim.topic, 300) + "\n" : ""}Écris UNIQUEMENT ton message, sans ton nom devant.`;
        const turns = []; for (const h of h2) { const role = h.a === n ? "assistant" : "user"; const content = role === "assistant" ? h.x : h.a + " : " + h.x; if (turns.length && turns.at(-1).role === role) turns.at(-1).content += "\n" + content; else turns.push({ role, content }); }
        if (b.q) { const c = me + " : " + str(b.q, 800); if (turns.length && turns.at(-1).role === "user") turns.at(-1).content += "\n" + c; else turns.push({ role: "user", content: c }); }
        if (!turns.length || turns[0].role !== "user") turns.unshift({ role: "user", content: "(début de la discussion)" });
        if (turns.at(-1).role !== "user") turns.push({ role: "user", content: "(continue la discussion naturellement)" });
        const x = clean((await askAI(turns, sys)).split(/\n{2,}/)[0]);
        if (!x) throw new Err(503, "réponse vide");
        return { lines: [{ n, x }] };
      }
      const hist = h2.length ? h2.map(h => h.a + " : " + h.x).join("\n") : (Array.isArray(b.hist) ? b.hist : []).slice(-12).map(h => str(h, 400)).join("\n");
      const ask = (hist ? "Derniers messages du salon #" + str(b.sim.ch, 40) + " :\n" + hist + "\n\n" : "") + (b.q ? "Nouveau message de " + me + " : « " + str(b.q, 800) + " »\n" : "") + (b.sim.topic ? "Contexte : " + str(b.sim.topic, 300) + "\n" : "") + "Membres à faire parler : " + names.map(who).join(", ") + ".";
      const out = await askAI([{ role: "user", content: ask }], SIM(me, str(b.sim.srv, 40) || "le serveur"));
      const lines = [], left = [...names], loose = [];
      for (const l of out.split("\n").map(x => x.trim()).filter(Boolean)) {
        const m = /^\s*\**([^:*\n]{1,40})\**\s*:\s*(.+)$/.exec(l);
        const nm = m && left.find(n => m[1].toLowerCase().includes(n.toLowerCase()) || n.toLowerCase().startsWith(m[1].trim().toLowerCase()));
        if (nm) { lines.push({ n: nm, x: clean(m[2]) }); left.splice(left.indexOf(nm), 1); } else loose.push(clean(l));
      }
      for (const x of loose) { if (!left.length) break; if (x.length > 1) lines.push({ n: left.shift(), x }); }
      return { lines: lines.filter(l => l.x) };
    }
    const q = str(b.q, 1500).trim(); if (!q) throw bad("pose une question");
    const hist = (Array.isArray(b.hist) ? b.hist : []).slice(-12).map(h => ({ role: h.role === "assistant" ? "assistant" : "user", content: str(h.content, 600) }));
    const text = str(await askAI([...hist, { role: "user", content: a.p.name + " : " + q }]), 1900);
    if (!b.ck) return { text };
    await canUse(b.ck, a);
    const msg = { id: rid(8), a: "ia", t: Date.now(), x: text, ...(/^[a-z0-9]{4,14}$/.test(b.rp || "") ? { rp: b.rp } : {}) };
    return { m: await store(b.ck, msg, true) };
  },
};

export const config = { api: { bodyParser: { sizeLimit: "4mb" } } };
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method === "GET") {
      const a = String(req.query?.a || "");
      if (a === "med") {
        const k = String(req.query?.k || ""); if (!/^[a-f0-9]{32}$/.test(k)) return res.status(400).end();
        const v = await one(["GET", P + "med:" + k]); if (!v) return res.status(404).end();
        const m = /^data:([^;,]+)[^,]*;base64,(.*)$/.exec(v); if (!m) return res.status(404).end();
        res.setHeader("Content-Type", m[1]); res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        return res.status(200).send(Buffer.from(m[2], "base64"));
      }
      if (a === "srvList") return res.status(200).json(await H.srvList());
      return res.status(400).json({ error: "action inconnue" });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "POST seulement" });
    const b = typeof req.body === "string" ? J(req.body) || {} : req.body || {};
    const f = Object.prototype.hasOwnProperty.call(H, b.a) && H[b.a];
    if (!f) return res.status(400).json({ error: "action inconnue" });
    return res.status(200).json(await f(b, req));
  } catch (e) {
    return res.status(e.status || 500).json({ error: e.status ? e.message : "erreur serveur : " + (e.message || e) });
  }
}
