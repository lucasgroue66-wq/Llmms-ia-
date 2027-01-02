// /api/affiche (servi par api/avatar.js) — vraies affiches pour Ciné LLMMS, via l'API officielle de TMDB.
// Il faut la variable TMDB_KEY dans Vercel (clé API v3, ou jeton d'accès v4). Sans elle, la page garde ses affiches dessinées.
const BASE = "https://api.themoviedb.org/3";

async function tmdb(chemin, params) {
  const key = process.env.TMDB_KEY.trim();
  const u = new URL(BASE + chemin);
  for (const [k, v] of Object.entries({ language: "fr-FR", ...params })) u.searchParams.set(k, v);
  const jeton = key.length > 60;
  if (!jeton) u.searchParams.set("api_key", key);
  const r = await fetch(u, { headers: jeton ? { Authorization: `Bearer ${key}` } : {}, signal: AbortSignal.timeout(8000) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("tmdb " + r.status);
  return r.json();
}

export default async function handler(req, res) {
  if (!process.env.TMDB_KEY) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ actif: false });
  }
  const id = String(req.query?.id || "");
  const t = String(req.query?.t || "").slice(0, 150);
  const y = String(req.query?.y || "");
  try {
    let x = null;
    if (/^tt\d{5,10}$/.test(id)) x = (await tmdb(`/find/${id}`, { external_source: "imdb_id" }))?.movie_results?.[0];
    else if (/^s\d{1,8}$/.test(id)) x = await tmdb(`/tv/${id.slice(1)}`);
    else if (/^h\d{1,12}$/.test(id) && t && /^\d{4}$/.test(y)) {
      const l = (await tmdb("/search/tv", { query: t }))?.results || [];
      // On ne garde un résultat que si l'année colle, pour ne pas afficher l'affiche d'une autre série
      x = l.find((r) => Math.abs(+(r.first_air_date || "0").slice(0, 4) - +y) <= 1);
    } else return res.status(400).json({ erreur: "identifiant invalide" });
    res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=604800");
    res.status(200).json({ actif: true, p: x?.poster_path || null, b: x?.backdrop_path || null });
  } catch {
    res.setHeader("Cache-Control", "no-store");
    res.status(502).json({ actif: true, erreur: "TMDB ne répond pas" });
  }
}
