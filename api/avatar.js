// Vercel : /api/avatar — tête du skin Roblox de LLMMS (Llmms99587), utilisée comme icône du modèle « Propria ».
// Sert aussi /api/affiche (réécriture dans vercel.json) : l'offre gratuite de Vercel est limitée à 12 fonctions.
import affiche from "../lib/affiche.js";
const DEFAULT_USER = process.env.ROBLOX_AVATAR_USER || "Llmms99587";
const caches = new Map(); // pseudo -> { type, body, at }

export default async function handler(req, res) {
  if (req.query?.affiche) return affiche(req, res);
  const q = String(req.query?.u || "").trim();
  const USERNAME = /^[A-Za-z0-9_]{3,20}$/.test(q) ? q : DEFAULT_USER;
  try {
    let cache = caches.get(USERNAME.toLowerCase());
    if (!cache || Date.now() - cache.at > 6 * 3600e3) {
      const u = await fetch("https://users.roblox.com/v1/usernames/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ usernames: [USERNAME], excludeBannedUsers: false }) });
      const id = (await u.json())?.data?.[0]?.id;
      if (!id) throw new Error("joueur introuvable");
      const t = await fetch(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${id}&size=420x420&format=Png&isCircular=false`);
      const url = (await t.json())?.data?.[0]?.imageUrl;
      if (!url) throw new Error("image indisponible");
      const img = await fetch(url);
      if (!img.ok) throw new Error("image " + img.status);
      cache = { type: img.headers.get("content-type") || "image/png", body: Buffer.from(await img.arrayBuffer()), at: Date.now() };
      if (caches.size > 300) caches.clear();
      caches.set(USERNAME.toLowerCase(), cache);
    }
    res.setHeader("Content-Type", cache.type);
    res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800");
    res.status(200).send(cache.body);
  } catch {
    res.setHeader("Cache-Control", "public, max-age=300");
    res.redirect(302, "/favicon.svg");
  }
}
