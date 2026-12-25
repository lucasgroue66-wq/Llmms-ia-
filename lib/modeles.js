// Choix du meilleur modèle : notes du Labo, temps de réponse, pannes, réglages par tâche. Pas d'état à part des Map en mémoire.
export const CATS = ["roblox", "code", "maths", "texte"];
export function categorie(body) { // tâche → catégorie du classement
  const t = String(body?.tier || ""), m = String(body?.mode || "");
  if (m === "roblox" || t === "studio" || t === "5") return "roblox";
  if (["dev", "review", "plan"].includes(m) || t === "web") return "code";
  if (t === "maths" || t === "devoirs" || m === "solve") return "maths";
  return "texte";
}
// Ordre d'essai. notes[modele][cat] = 0-100 ; ms[modele] = temps de réponse moyen
export function ordonner(liste, { effort, notes = {}, ms = {}, cat = "texte", eviter = "", decale = 0, facile = false }) {
  const pro = m => /pro|argon|ultra/i.test(m), leger = m => /lite|nano|gemma/i.test(m);
  const base = effort === "high" ? [...liste.filter(m => pro(m)), ...liste.filter(m => !pro(m))] : [...liste.filter(m => !pro(m) && !leger(m)), ...liste.filter(m => leger(m) && !/gemma/i.test(m)), ...liste.filter(pro), ...liste.filter(m => /gemma/i.test(m))]; // les meilleurs gardés pour les demandes dures
  const val = m => notes[m]?.[cat];
  let l = base;
  if (base.filter(m => Number.isFinite(val(m))).length >= 2) {
    const s = new Map(base.map((m, i) => { const v = Number.isFinite(val(m)) ? val(m) : 55 - i; return [m, v - (effort === "high" ? 0 : Math.min(25, (ms[m] || 3000) / 1000)) - (facile && pro(m) ? 40 : effort !== "high" && pro(m) ? 15 : 0)]; }));
    l = [...base].sort((a, b) => s.get(b) - s.get(a));
  }
  if (decale && l.length > 1) l = [...l.slice(decale % l.length), ...l.slice(0, decale % l.length)];
  if (eviter && l.length > 1) l = [...l.filter(m => m !== eviter), ...l.filter(m => m === eviter)];
  return l;
}
// Créativité par tâche. Gemini 3 et plus : Google conseille de garder la valeur par défaut, on n'y touche pas.
export function temperature(model, body) {
  if (Number(model.match(/gemini-(\d+)/)?.[1] || 0) >= 3 || /latest/.test(model)) return undefined;
  const c = categorie(body); return c === "maths" ? 0.1 : c !== "texte" ? 0.25 : /ecriture|idees/.test(String(body?.tier)) ? 1 : 0.6;
}
export function conseils(model, cat) {
  const code = cat === "code" || cat === "roblox";
  if (/lite|nano|gemma|mini/i.test(model)) return code ? "\n\nRappel : va au plus simple qui marche. Peu de scripts, courts, chacun complet. Vérifie chaque « end » et chaque nom avant d'envoyer." : "\n\nRappel : réponse courte et sûre. Si tu n'es pas certain, dis-le.";
  if (/flash/i.test(model)) return code ? "\n\nRappel : ne raccourcis rien. Écris chaque script en entier, puis relis les noms (remotes, dossiers, variables) d'un script à l'autre." : "";
  if (/pro|argon|ultra/i.test(model)) return "\n\nRappel : garde ta réflexion pour toi et livre un résultat direct, sans long préambule.";
  return "";
}
// Disjoncteur : 3 pannes de suite → modèle mis de côté 10 minutes
const pannes = new Map();
export const enPanne = m => (pannes.get(m)?.fin || 0) > Date.now();
export function noterPanne(m) { const p = pannes.get(m) || { n: 0, fin: 0 }; if (++p.n >= 3) { p.fin = Date.now() + 10 * 60e3; p.n = 0; } pannes.set(m, p); }
export const noterSucces = m => pannes.delete(m);
export const delaiMax = effort => effort === "high" ? 110e3 : effort === "medium" ? 60e3 : 30e3;
// identifiant opaque : le site peut demander « un autre modèle que celui-ci » sans connaître son vrai nom
export function jeton(m) { let h = 5381; for (const c of String(m)) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return "m" + h.toString(36); }

// Fournisseurs gratuits en secours : utilisés seulement si leur clé est réglée dans Vercel
export const SECOURS = [
  { nom: "groq", cle: "GROQ_API_KEY", url: "https://api.groq.com/openai/v1", max: 8000 },
  { nom: "cerebras", cle: "CEREBRAS_API_KEY", url: "https://api.cerebras.ai/v1", max: 8000 },
  { nom: "mistral", cle: "MISTRAL_API_KEY", url: "https://api.mistral.ai/v1", max: 16000 },
];
export function meilleursSecours(ids) {
  const s = id => { const x = id.toLowerCase(); return (/large|120b|235b|405b|maverick|kimi|glm|deepseek|gpt-oss|codestral|devstral/.test(x) ? 40 : 0) + (/70b|32b|medium/.test(x) ? 25 : 0) + (/latest|versatile/.test(x) ? 5 : 0) - (/8b|7b|3b|mini|small|instant|nano/.test(x) ? 20 : 0); };
  return ids.filter(id => !/whisper|tts|guard|embed|vision|ocr|moder|audio|voxtral|orpheus|compound|safeguard|transcri/i.test(id)).sort((a, b) => s(b) - s(a)).slice(0, 2);
}
