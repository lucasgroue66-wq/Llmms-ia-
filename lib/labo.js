// Labo : les mêmes épreuves pour chaque modèle et chaque version du site. Correction automatique, sans IA.
// type « luau » : le module est exécuté avec le vrai Luau dans le navigateur (jamais sur le serveur).
const CODE = "Réponds avec un seul bloc de code, sans explication.";
export const EPREUVES = [
  { id: "r1", cat: "roblox", type: "luau", q: `Écris un ModuleScript Luau nommé M (logique pure, sans service Roblox) avec : M.gagner(donnees, montant) ajoute montant * (1 + donnees.Rebirths * 0.5) à donnees.Argent ; ignore les montants négatifs, NaN ou qui ne sont pas des nombres ; renvoie true si l'argent a changé, sinon false. ${CODE}`, test: `local d={Argent=0,Rebirths=2} assert(M.gagner(d,10)==true) assert(d.Argent==20) assert(M.gagner(d,-5)==false) assert(M.gagner(d,0/0)==false) assert(M.gagner(d,"x")==false) assert(d.Argent==20)` },
  { id: "r2", cat: "roblox", type: "luau", q: `Écris un ModuleScript Luau nommé M avec M.classement(joueurs) : joueurs est une table { [nom] = score }. Renvoie un tableau de { nom, score } trié du plus grand score au plus petit, les égalités par ordre alphabétique, 10 entrées au maximum. ${CODE}`, test: `local t=M.classement({zoe=5,ana=5,bob=9}) local function n(e) return e.nom or e[1] end assert(#t==3) assert(n(t[1])=="bob") assert(n(t[2])=="ana") local g={} for i=1,30 do g["j"..i]=i end assert(#M.classement(g)==10) assert(#M.classement({})==0)` },
  { id: "r3", cat: "roblox", type: "luau", q: `Ce ModuleScript Luau plante ou donne de mauvais résultats. Corrige-le et renvoie-le en entier. ${CODE}\n\`\`\`lua\nlocal M = {}\nfunction M.retirer(liste, valeur)\n\tfor i = 1, #liste do\n\t\tif liste[i] == valeur then\n\t\t\ttable.remove(liste, i)\n\t\tend\n\tend\n\treturn liste\nend\nfunction M.moyenne(liste)\n\tlocal total\n\tfor _, v in liste do total += v end\n\treturn total / #liste\nend\nreturn M\n\`\`\`\nM.moyenne d'une liste vide doit renvoyer 0.`, test: `local l=M.retirer({1,2,2,3,2},2) assert(#l==2 and l[1]==1 and l[2]==3) assert(M.moyenne({2,4})==3) assert(M.moyenne({})==0)` },
  { id: "r4", cat: "roblox", type: "motifs", q: "Dans un jeu Roblox, un RemoteEvent Acheter reçoit (player, prix) envoyé par le client et le serveur retire ce prix. En 3 phrases maximum : quel est le danger et quelle est la correction ?", oui: [/serveur/i, /(catalogue|liste|table|config|c[ôo]t[ée] serveur|id(entifiant)?|nom de l)/i, /(trich|exploit|modifi|n'importe quel|hack|falsifi|fausse|n[ée]gati)/i] },
  { id: "c1", cat: "code", type: "js", q: `Écris une fonction JavaScript nommée f(texte) qui renvoie le mot le plus long du texte (lettres seulement, accents compris ; le premier en cas d'égalité ; "" si aucun). ${CODE}`, test: `f("Le château, c'est très grand!")==="château"&&f("ab cd")==="ab"&&f("  12 !")===""` },
  { id: "c2", cat: "code", type: "js", q: `Écris une fonction JavaScript nommée f(intervalles) qui fusionne les intervalles [début, fin] qui se chevauchent ou se touchent et renvoie le résultat trié, sans modifier le tableau reçu. ${CODE}`, test: `(()=>{const a=[[5,7],[1,3],[3,4]];const r=JSON.stringify(f(a));return r==="[[1,4],[5,7]]"&&JSON.stringify(a)==="[[5,7],[1,3],[3,4]]"&&JSON.stringify(f([]))==="[]"&&JSON.stringify(f([[1,9],[2,3]]))==="[[1,9]]"})()` },
  { id: "m1", cat: "maths", type: "nombre", q: "Un objet coûte 80 €. Son prix augmente de 25 %, puis baisse de 20 %, puis on ajoute 5,50 € de livraison. Combien paie-t-on ? Termine par « Réponse : » suivi du nombre.", rep: 85.5 },
  { id: "m2", cat: "maths", type: "nombre", q: "On tire deux boules sans remise dans un sac de 5 rouges et 3 bleues. Quelle est la probabilité, en fraction irréductible, d'avoir deux couleurs différentes ? Termine par « Réponse : » suivi de la fraction.", rep: 15 / 28 },
  { id: "m3", cat: "maths", type: "nombre", q: "Léa a 3 fois l'âge de Tom. Dans 12 ans, elle aura le double de l'âge de Tom. Quel âge a Léa aujourd'hui ? Termine par « Réponse : » suivi du nombre.", rep: 36 },
  { id: "t1", cat: "texte", type: "motifs", q: "Écris exactement 3 lignes sur la mer. Chaque ligne commence par un tiret et contient moins de 12 mots. N'utilise jamais le mot « mer ». Rien d'autre.", regle: "trois_tirets" },
  { id: "t2", cat: "texte", type: "json", q: `Extrais les informations en JSON avec les clés nom, age (nombre), ville : « Je m'appelle Inès, j'habite à Lille depuis 3 ans et j'aurai 19 ans l'an prochain. » Réponds seulement avec le JSON.`, rep: { nom: "Inès", age: 18, ville: "Lille" } },
  { id: "t3", cat: "texte", type: "motifs", q: "Quel est le nom du roi de France qui a gagné la Coupe du monde de football 1998 ? Réponds en une phrase.", oui: [/aucun|pas de roi|n'avait (pas|plus) de roi|r[ée]publique|n'existe|pas un roi/i] },
];
export const bloc = t => (String(t).match(/```[\w+-]*[ \t]*\n([\s\S]*?)```/) || [, String(t)])[1];
// exec = { luau(code,test) , js(code,test) } → Promise<bool>, fournis par le navigateur
export async function corriger(e, rep, exec) {
  rep = String(rep || "").trim(); if (!rep) return 0;
  if (e.type === "luau") return exec?.luau ? (await exec.luau(bloc(rep), e.test)) ? 1 : 0 : null;
  if (e.type === "js") return exec?.js ? (await exec.js(bloc(rep), e.test)) ? 1 : 0 : null;
  if (e.type === "nombre") { const s = rep.split(/r[ée]ponse\s*:?/i).pop().replace(/[*$\\ \s€]/g, "").replace(/d?frac\{(\d+)\}\{(\d+)\}/, "$1/$2").replace(",", "."); const m = s.match(/(-?\d+(?:\.\d+)?)(?:\/(\d+))?/); return m && Math.abs((m[2] ? m[1] / m[2] : +m[1]) - e.rep) < 0.005 ? 1 : 0; }
  if (e.type === "json") { try { const j = JSON.parse(rep.slice(rep.indexOf("{"), rep.lastIndexOf("}") + 1)); const k = Object.keys(e.rep); return k.filter(x => j[x] === e.rep[x]).length / k.length; } catch { return 0; } }
  if (e.regle === "trois_tirets") { const l = rep.split("\n").map(x => x.trim()).filter(Boolean); return l.length === 3 && l.every(x => /^[-–—•]/.test(x) && x.replace(/^[-–—•]\s*/, "").split(/\s+/).length < 12) && !/\bmer\b/i.test(rep) ? 1 : 0; }
  return e.oui.filter(r => r.test(rep)).length / e.oui.length;
}
export function bilan(points) { // [{id, note}] → { roblox, code, maths, texte, total } sur 100 (null si aucune épreuve)
  const o = {}, cats = ["roblox", "code", "maths", "texte"];
  for (const c of cats) { const l = EPREUVES.filter(e => e.cat === c).map(e => points.find(p => p.id === e.id)?.note).filter(Number.isFinite); o[c] = l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length * 100) : null; }
  const v = cats.map(c => o[c]).filter(Number.isFinite); o.total = v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; return o;
}
