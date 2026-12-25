// « Modèles plus puissants » : consignes selon la difficulté, petites tâches internes, recherche par le sens, nouveautés, guides.
import { SYSTEMES } from "./systemes.js";
import { FICHES_ROBLOX, FICHES_WEB, choisirFiches, estRoblox, norm } from "./fiches.js";

const textOf = c => typeof c === "string" ? c : Array.isArray(c) ? c.filter(p => p?.type === "text").map(p => p.text).join("\n") : "";
const propre = (s, n) => typeof s === "string" ? s.replace(/\u0000/g, "").trim().slice(0, n) : "";
const GEM = "https://generativelanguage.googleapis.com/v1beta/";

// ---------- petites tâches internes (mode « mini ») : une consigne fixe, réponse courte ----------
const JSON_SEUL = "Réponds uniquement avec un objet JSON valide, sans texte autour.";
export const MINIS = {
  analyse: `Tu prépares le travail d'une IA. À partir de la demande, renvoie {"exigences":[…],"parties":[…]}.
- exigences : chaque chose VÉRIFIABLE explicitement demandée, en 3 à 10 mots chacune, 12 au maximum. N'invente rien.
- parties : seulement si le travail est trop gros pour une seule réponse (plusieurs systèmes complets) : 2 à 4 étapes dans l'ordre, chacune livrable seule. Sinon [].
${JSON_SEUL}`,
  critique: `Tu es un développeur exigeant qui relit un plan AVANT le code. Cherche : exigence oubliée, mauvais découpage client/serveur, faille de sécurité, risque de perte de données, ordre de chargement, ce qui ne marchera pas sur mobile. Renvoie le plan complet corrigé, au même format. S'il n'y a rien à corriger, renvoie exactement : OK`,
  choix: `On te donne une demande et deux réponses, A et B. Compare-les : répond-elle à TOUT ? est-ce juste ? le code marche-t-il du premier coup ? est-ce clair ? La longueur ne compte pas. Renvoie {"mieux":"A" ou "B","pourquoi":"une phrase"}. ${JSON_SEUL}`,
  juge: `Tu es un correcteur sévère. On te donne une demande, une liste d'exigences numérotées et une réponse. Renvoie {"note":0-100,"manques":[numéros des exigences absentes ou fausses],"defauts":["défaut concret et corrigeable", …]}. 90+ = rien d'important à changer. Ne compte pas le style comme un défaut. ${JSON_SEUL}`,
  synthese: `Tu tiens le carnet d'un projet. À partir de la discussion (et du résumé précédent s'il existe), renvoie {"resume":"…","decisions":[…],"taches":[…],"faites":[…]}.
- resume : 250 mots maximum, l'état ACTUEL : ce qui existe, noms exacts des scripts, valeurs choisies, problèmes ouverts. Pas de code.
- decisions : choix faits par l'utilisateur (8 max, une ligne chacun).
- taches : ce qu'il a demandé et qui n'est pas terminé (8 max). faites : tâches terminées dans cette partie.
Écris seulement ce qui est dit dans la discussion. ${JSON_SEUL}`,
  decor: `Tu regardes des photos (basse définition, prises par rayons) d'un jeu Roblox qui vient d'être construit. Compare avec la demande. Signale seulement les VRAIS défauts visibles du décor : objets qui flottent ou se traversent, zone vide, proportions absurdes, couleurs qui se confondent, joueur bloqué. Les textes, interfaces et effets ne sont pas visibles sur ces photos : n'en parle pas. Réponds « OK » si rien de grave, sinon une liste de 5 corrections maximum, précises (objet, problème, correction).`,
};

// ---------- 50. consigne courte pour les questions simples ----------
export const BASE_COURTE = `Tu es {NAME}, l'assistant du site « llmms ia ». Si on te demande quel modèle tu es, réponds seulement ce nom.
Réponds dans la langue de l'utilisateur (français par défaut), directement, en quelques phrases, en Markdown léger. Tutoie. Sois exact : si tu n'es pas sûr, dis-le en une phrase, n'invente ni fait, ni lien, ni fonction. Pas de formule creuse ni de question inutile à la fin. Le site a aussi des modes Images, Développement et Roblox Studio.`;

// ---------- 37. exemples de réponses parfaites ----------
const EXEMPLES = {
  roblox: `Exemple du niveau attendu (forme à imiter, pas le contenu) :
Demande : « fais une pièce qui donne 10 d'argent quand on la touche »
Réponse : **ServerScriptService/PieceArgent** (Script)
\`\`\`lua
local Players = game:GetService("Players")
local piece = workspace:WaitForChild("PieceArgent")
local ATTENTE, GAIN = 1, 10
local dernier: { [Player]: number } = {}

piece.Touched:Connect(function(touche)
	local joueur = Players:GetPlayerFromCharacter(touche:FindFirstAncestorOfClass("Model"))
	local stats = joueur and joueur:FindFirstChild("leaderstats")
	local argent = stats and stats:FindFirstChild("Argent")
	if not argent or os.clock() - (dernier[joueur] or 0) < ATTENTE then return end
	dernier[joueur] = os.clock()
	argent.Value += GAIN
end)
Players.PlayerRemoving:Connect(function(joueur) dernier[joueur] = nil end)
\`\`\`
Nomme ta pièce « PieceArgent » dans Workspace. Test : appuie sur Play et marche dessus, l'argent monte de 10, une fois par seconde au maximum.`,
  reparation: `Exemple du niveau attendu : « **Cause :** \`Boutique\` est créée par le serveur après le chargement du client, donc ligne 12 \`gui.Boutique\` vaut nil. **Correction :** [le script entier avec WaitForChild]. **Vérifie :** relance le test, l'erreur de la ligne 12 disparaît et la boutique s'ouvre. »`,
};

// ---------- 46. erreurs les plus fréquentes (compteurs anonymes, sans texte de l'utilisateur) ----------
export const ERREURS_SUIVIES = {
  syntaxe: "erreur de syntaxe Luau (end, parenthèse ou virgule)", jsisme: "syntaxe JavaScript dans du Luau (!=, &&, ++)", obsolete: "fonction Roblox obsolète", remote: "RemoteEvent utilisé mais jamais créé",
  cote: "code client dans un script serveur, ou l'inverse", securite: "valeur envoyée par le client utilisée sans vérification", incomplet: "code incomplet (« ... » ou TODO)", datastore: "DataStore sans pcall", boucle: "boucle sans attente",
  test: "test du module qui échoue", js: "erreur JavaScript au lancement du jeu", noir: "écran noir au lancement du jeu", calcul: "calcul faux", patch: "modification ciblée qui ne correspond pas au script",
};

// ---------- 31. recherche par le sens (en plus des mots-clés) ----------
let vecteurs = null, sensMort = 0;
async function vectoriser(textes, key, ms) {
  const r = await fetch(`${GEM}models/gemini-embedding-001:batchEmbedContents`, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, signal: AbortSignal.timeout(ms), body: JSON.stringify({ requests: textes.map(t => ({ model: "models/gemini-embedding-001", content: { parts: [{ text: t.slice(0, 1500) }] }, taskType: "SEMANTIC_SIMILARITY", outputDimensionality: 256 })) }) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return (await r.json()).embeddings.map(e => { const v = e.values, n = Math.hypot(...v) || 1; return v.map(x => x / n); });
}
export async function fichesParSens(txt, fiches, cle, max = 2) {
  if (!cle || Date.now() < sensMort || txt.length < 12) return [];
  try {
    if (!vecteurs) { const toutes = [...FICHES_ROBLOX, ...FICHES_WEB]; const v = await vectoriser(toutes.map(f => f.t + ". " + f.c.slice(0, 400)), cle, 5000); vecteurs = new Map(toutes.map((f, i) => [f.t, v[i]])); }
    const [q] = await vectoriser([txt], cle, 1800);
    return fiches.map(f => ({ f, s: (vecteurs.get(f.t) || []).reduce((n, x, i) => n + x * q[i], 0) })).filter(o => o.s > 0.62).sort((a, b) => b.s - a.s).slice(0, max).map(o => o.f);
  } catch { sensMort = Date.now() + 10 * 60e3; return []; }
}

// ---------- 33. nouveautés Roblox (annonces officielles, gardées une semaine) ----------
let news = null, newsA = 0;
export async function nouveautesRoblox(kv, forcer) {
  if (!forcer && news && Date.now() - newsA < 6 * 3600e3) return news;
  if (!forcer && kv) { try { const j = await kv([["GET", "llmms:nouveautes"]]); const v = JSON.parse(j?.[0]?.result || "null"); if (Array.isArray(v) && v.length) { news = v; newsA = Date.now(); return v; } } catch {} }
  try {
    const r = await fetch("https://devforum.roblox.com/c/updates/announcements/36.json", { headers: { Accept: "application/json", "User-Agent": "llmms-ia/3.0" }, signal: AbortSignal.timeout(7000) });
    const j = await r.json();
    const l = (j?.topic_list?.topics || []).filter(t => !t.pinned).slice(0, 18).map(t => ({ date: String(t.created_at).slice(0, 10), titre: String(t.title).slice(0, 140), resume: String(t.excerpt || "").replace(/&hellip;/g, "…").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").slice(0, 260), lien: `https://devforum.roblox.com/t/${t.id}` }));
    if (l.length) { news = l; newsA = Date.now(); if (kv) await kv([["SET", "llmms:nouveautes", JSON.stringify(l), "EX", 8 * 86400]]); return l; }
  } catch {}
  return news || [];
}

// ---------- 34. guides officiels Roblox avec exemples de code ----------
export async function guideRoblox(sujet) {
  const { GUIDES } = await import("./guides.js");
  const mots = norm(sujet).split(/[^a-z0-9]+/).filter(m => m.length > 2 && !["roblox", "the", "how", "les", "des", "une", "comment", "faire"].includes(m));
  if (!mots.length) return "Erreur : donne un sujet en anglais, ex. « data stores » ou « proximity prompts ».";
  const l = GUIDES.map(g => { const t = norm(g[1]), p = norm(g[0]), d = norm(g[2]); return { g, s: mots.reduce((n, m) => { const r = m.replace(/s$/, ""); return n + (t.includes(r) ? 5 : 0) + (p.includes(r) ? 2 : 0) + (d.includes(r) ? 1 : 0); }, 0) + (g[3] ? 1 : 0) - g[0].split("/").length * 0.2 }; }).filter(o => o.s >= 3).sort((a, b) => b.s - a.s).slice(0, 4);
  if (!l.length) return "Erreur : aucun guide trouvé. Essaie avec des mots anglais (ex. « leaderboard », « raycasting »).";
  const g = l[0].g, r = await fetch(`https://raw.githubusercontent.com/Roblox/creator-docs/main/content/en-us/${g[0]}.md`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) return "Erreur : guide indisponible.";
  const md = (await r.text()).replace(/^---[\s\S]*?---\n/, "").replace(/<[A-Za-z/][^>]*>/g, "").replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\n{3,}/g, "\n\n");
  const codes = [...md.matchAll(/```lua[^\n]*\n[\s\S]*?```/g)].map(m => m[0]).join("\n\n").slice(0, 7000);
  return `Guide officiel : ${g[1]}\n\n${md.replace(/```[\s\S]*?```/g, "[exemple]").slice(0, 3500)}\n\n${codes ? "Exemples de code officiels :\n" + codes + "\n\n" : ""}Source : https://create.roblox.com/docs/${g[0]}\nAutres guides : ${l.slice(1).map(o => o.g[1]).join(", ") || "aucun"}`;
}

// ---------- 39. résumé d'une vidéo YouTube (Gemini regarde la vidéo publique) ----------
export async function resumeVideo(url, env, modeles) {
  const id = (String(url).match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/) || [])[1], cle = env("GEMINI_API_KEY");
  if (!id) return "Erreur : donne le lien d'une vidéo YouTube.";
  if (!cle) return "Erreur : le résumé de vidéo a besoin de la clé Google du site.";
  for (const m of modeles) {
    const r = await fetch(`${GEM}models/${m}:generateContent`, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": cle }, signal: AbortSignal.timeout(50000), body: JSON.stringify({ contents: [{ parts: [{ fileData: { fileUri: "https://www.youtube.com/watch?v=" + id } }, { text: "Résume cette vidéo en français : le sujet en une phrase, puis les points importants dans l'ordre avec le moment [mm:ss], puis les chiffres, noms, étapes ou réglages exacts montrés à l'écran. Si c'est un jeu, décris aussi la map, l'interface et la boucle de jeu. Ne recopie pas les paroles de chansons." }] }] }) }).catch(() => null);
    const t = r?.ok ? ((await r.json().catch(() => null))?.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("") : "";
    if (t) return `${t}\n\nSource : https://www.youtube.com/watch?v=${id}`;
  }
  return "Erreur : impossible de regarder cette vidéo (privée, non répertoriée, trop longue ou quota atteint).";
}

// ---------- consignes ajoutées selon la demande ----------
export async function consignesForce(body, mode, env, outils) {
  const us = (Array.isArray(body?.messages) ? body.messages : []).filter(m => m.role === "user").map(m => textOf(m.content).replace(/\n*\[Fichier joint : [^\]]*\][\s\S]*?\[\/Fichier\]/g, ""));
  const dernier = us[us.length - 1] || "", rbx = estRoblox(body, dernier), p = body?.prefs && typeof body.prefs === "object" ? body.prefs : {}, l = [];
  const code = rbx || mode === "dev";
  if (mode === "review") {
    if (body?.essai >= 3) l.push("Deux corrections ont déjà échoué sur ce code : ne retouche pas la même idée, réécris la partie fautive avec une AUTRE méthode, plus simple."); // 9
    return l.length ? "\n\n" + l.join("\n") : "";
  }
  if (!["chat", "dev", "roblox"].includes(mode)) return "";
  // 9. l'utilisateur dit que ça ne marche toujours pas
  const echecs = us.slice(-5).filter(t => /(march|fonctionn)e? ?(toujours |encore |vraiment )?pas|toujours (le|un) (m[eê]me )?(bug|probl)|encore (un |le )?(bug|erreur)|[çc]a (bug|plante) (encore|toujours)/i.test(t)).length;
  if (echecs >= 2) l.push("=== Changement de méthode ===\nTes corrections précédentes n'ont pas suffi. N'applique pas une retouche de plus : 1) écris ce que les échecs t'apprennent, 2) remets en cause ton hypothèse de départ, 3) propose une solution construite autrement et plus simple, 4) ajoute 2 ou 3 print() bien placés pour savoir où ça bloque si ça échoue encore.");
  if (!code && !body?.facile && mode === "chat") l.push("Fiabilité : si ta réponse contient un fait précis (date, chiffre, règle, version, événement) que tu n'as pas vérifié avec un outil, termine par une ligne seule « Certitude : élevée », « Certitude : moyenne — raison » ou « Certitude : faible — raison ». Pas de cette ligne pour un avis, une création ou une conversation."); // 10
  if (rbx && !body?.facile) {
    const s = choisirFiches(SYSTEMES.map(x => ({ ...x, t: x.nom, c: x.code })), dernier.length < 100 ? us[0] + " " + dernier : dernier, body?.difficile ? 3 : 2); // 21
    if (s.length && /cr[ée]e|fai[ts]|ajoute|syst[eè]me|script|jeu|code|refai/i.test(dernier)) l.push(`=== Systèmes maison déjà testés avec le vrai Luau ===\nSi la demande en a besoin, reprends ces ModuleScripts TELS QUELS (ReplicatedStorage/Modules ou ServerScriptService/Modules) et écris autour seulement le branchement Roblox (joueurs, remotes, interface). Ne les cite pas s'ils ne servent pas.\n${s.map(x => `--- ${x.nom} (ModuleScript)\n\`\`\`lua\n${x.code}\`\`\``).join("\n")}`);
    if (!s.length || mode === "roblox") l.push(EXEMPLES[/erreur|bug|marche pas|nil/i.test(dernier) ? "reparation" : "roblox"]); // 37
    l.push("Tests : quand tu écris un ModuleScript de logique pure (calculs, tirages, inventaire…, sans game, Instance, task ni service Roblox), ajoute tout à la fin UN bloc ```luautest qui fait local M = require(\"NomDuModule\") puis 4 à 10 assert(condition, \"ce qui est vérifié\"). Le site l'exécute vraiment et le retire de la réponse. Pas de bloc de test pour les autres scripts."); // 23
  }
  if (body?.patch) l.push("=== Modifications ciblées ===\nPour changer un script DÉJÀ présent dans la discussion quand moins d'un tiers des lignes change, n'écris pas tout le script : écris son nom en gras (**Service/NomDuScript**) puis un bloc ```modif contenant une ou plusieurs paires :\n<<<<<<< AVANT\n(les lignes exactes actuelles, recopiées à l'identique, assez pour être uniques)\n=======\n(les nouvelles lignes)\n>>>>>>> APRES\nLe site reconstruit et affiche le script complet. Pour un nouveau script ou une grosse réécriture, écris-le en entier comme d'habitude."); // 25
  const place = propre(body?.place, 14000);
  if (place) l.push(`=== Ce qui existe déjà dans la place Roblox ouverte ===\nLis ceci avant de coder : réutilise ces scripts, noms et dossiers, ne crée pas de doublon, lis le code d'un script avec tes outils avant de le modifier.\n${place}`); // 24
  const mes = Array.isArray(p.scripts) ? p.scripts.slice(0, 3).map(x => `--- ${propre(x?.nom, 60)}\n${propre(x?.code, 3500)}`).filter(x => x.length > 20) : [];
  if (mes.length) l.push(`=== Scripts de l'utilisateur (son style : mêmes noms, même organisation) ===\n${mes.join("\n")}`); // 32
  const bugs = Array.isArray(p.bugs) ? p.bugs.slice(0, 3).map(x => "- " + propre(x, 500)).filter(x => x.length > 5) : [];
  if (bugs.length) l.push(`=== Bugs proches déjà résolus avec lui ===\n${bugs.join("\n")}`); // 35
  const ok = Array.isArray(p.reussites) ? p.reussites.slice(0, 2).map(x => propre(x, 1600)).filter(Boolean) : [];
  if (ok.length) l.push(`=== Réponses qu'il a aimées sur un sujet proche (forme et niveau à garder) ===\n${ok.join("\n---\n")}`); // 36
  const resume = propre(body?.resume, 4000);
  if (resume) l.push(`=== Résumé du début de cette discussion ===\n${resume}`); // 42
  const projet = p.jeu && typeof p.jeu === "object" ? p.jeu : null;
  if (projet) { const L = (x, n) => (Array.isArray(x) ? x : []).slice(0, n).map(y => "- " + propre(y, 200)).join("\n"); l.push([`=== Projet « ${propre(projet.nom, 60)} » (commun à plusieurs discussions) ===`, propre(projet.notes, 3000), projet.decisions?.length ? "Décisions déjà prises (à respecter) :\n" + L(projet.decisions, 15) : "", projet.taches?.length ? "Encore à faire :\n" + L(projet.taches, 12) : "", projet.scripts?.length ? "Scripts existants : " + projet.scripts.slice(0, 40).map(x => propre(x, 60)).join(", ") : ""].filter(Boolean).join("\n")); } // 41, 43, 44
  if (code && !body?.facile && outils?.kv) {
    try { const j = await outils.erreurs(); if (j?.length) l.push("Tes erreurs les plus fréquentes sur ce site, à éviter : " + j.map(k => ERREURS_SUIVIES[k]).filter(Boolean).join(" ; ") + "."); } catch {} // 46
  }
  if (rbx && /nouveau|nouvelle|mise [àa] jour|r[ée]cen|derni[èe]re|update|sorti|20[2-9]\d/i.test(dernier)) { const n = await nouveautesRoblox(outils?.kv).catch(() => []); if (n.length) l.push("=== Annonces officielles Roblox récentes ===\n" + n.slice(0, 10).map(x => `- ${x.date} : ${x.titre} — ${x.resume} (${x.lien})`).join("\n")); } // 33
  if (code && !body?.facile) { // 31
    const fiches = rbx ? FICHES_ROBLOX : FICHES_WEB, deja = choisirFiches(fiches, dernier, 4);
    if (deja.length < 2) { const f = (await fichesParSens(dernier, fiches, env("GEMINI_API_KEY"))).filter(x => !deja.includes(x)); if (f.length) l.push("=== Fiches proches par le sens ===\n" + f.map(x => `## ${x.t}\n${x.c}`).join("\n\n")); }
  }
  return l.length ? "\n\n" + l.join("\n\n") : "";
}
export const PLUS2_TOOLS = [
  ["guide_roblox", "Ouvre un guide OFFICIEL Roblox avec ses exemples de code. À utiliser pour savoir comment un système doit être fait (data stores, raycasting, proximity prompts, animations, matchmaking…).", "sujet", "Le sujet, en ANGLAIS, ex. « data stores »"],
  ["nouveautes_roblox", "Liste les annonces officielles récentes de Roblox (nouvelles fonctions, changements de Studio).", "sujet", "Un mot pour filtrer, ou « tout »"],
  ["resume_video", "Regarde une vidéo YouTube publique dont tu as le lien et la résume avec les moments importants.", "url", "Lien YouTube complet"],
  ["recherche_croisee", "Vérifie une information importante ou contestée en comparant plusieurs recherches. Plus lent que recherche_web : seulement quand les sources peuvent se contredire.", "question", "La question précise"],
].map(([name, description, k, d]) => ({ type: "function", function: { name, description, parameters: { type: "object", properties: { [k]: { type: "string", description: d } }, required: [k] } } }));
