// Une fois par semaine (tâche planifiée Vercel) : nouveautés Roblox + épreuves des nouveaux modèles gratuits.
import { EPREUVES, corriger, bilan } from "../lib/labo.js";
import { nouveautesRoblox } from "../lib/force.js";
const GEM = "https://generativelanguage.googleapis.com/v1beta/openai";
function conf() { const E = process.env, uk = Object.keys(E).find(k => /REST_API_URL$|REDIS_REST_URL$/.test(k) && !/READ_ONLY/.test(k)); const t = uk && E[uk.replace(/URL$/, "TOKEN")]; return t ? { url: E[uk].replace(/\/$/, ""), t } : null; }
async function kv(cmds) { const c = conf(); const r = await fetch(c.url + "/pipeline", { method: "POST", headers: { Authorization: `Bearer ${c.t}`, "Content-Type": "application/json" }, body: JSON.stringify(cmds) }); return r.json(); }
export default async function handler(req, res) {
  if (process.env.CRON_SECRET && req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) { res.status(401).json({ error: "refusé" }); return; }
  if (!conf()) { res.status(200).json({ ok: false, raison: "pas de base de données" }); return; }
  const v = await kv([["SET", "llmms:veille", "1", "EX", 6 * 86400, "NX"]]); // une seule fois par semaine, même si l'adresse est ouverte à la main
  if (!v?.[0]?.result) { res.status(200).json({ ok: true, deja: true }); return; }
  const news = await nouveautesRoblox(kv, true), key = process.env.GEMINI_API_KEY, faits = [];
  if (key) {
    const l = ((await (await fetch(GEM + "/models", { headers: { Authorization: `Bearer ${key}` } })).json()).data || []).map(m => String(m.id).replace(/^models\//, "")).filter(id => /^gemini/i.test(id) && !/(image|tts|live|audio|embed|robot|computer|vision|banana|native|aqa|learnlm|veo|omni|deep-research|latest|decision|genie|transcri)/i.test(id));
    const notes = JSON.parse((await kv([["GET", "llmms:notes"]]))?.[0]?.result || "{}") || {};
    for (const m of l.filter(x => !notes[x]).slice(0, 3)) {
      const pts = [], t0 = Date.now();
      for (const e of EPREUVES.filter(x => ["nombre", "json", "motifs"].includes(x.type) && x.cat !== "roblox")) {
        try { const r = await fetch(GEM + "/chat/completions", { method: "POST", signal: AbortSignal.timeout(25000), headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ model: m, max_tokens: 4000, messages: [{ role: "user", content: e.q }] }) }); if (r.status === 429 || r.status === 404) break; if (r.ok) pts.push({ id: e.id, note: await corriger(e, (await r.json())?.choices?.[0]?.message?.content) }); } catch {}
        await new Promise(r => setTimeout(r, 1500));
        if (Date.now() - t0 > 85000) break;
      }
      if (pts.length < 5) continue; // épreuves incomplètes (quota) : pas de note injuste
      const b = bilan(pts); notes[m] = { maths: b.maths, texte: b.texte, total: b.total, date: new Date().toISOString().slice(0, 10), auto: true }; faits.push(m);
    }
    if (faits.length) await kv([["SET", "llmms:notes", JSON.stringify(notes)]]);
  }
  res.status(200).json({ ok: true, nouveautes: news.length, modeles_testes: faits.length });
}
