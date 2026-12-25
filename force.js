/* =========================================================
   llmms ia — modèles plus puissants (chargé après plus.js)
   ========================================================= */
const enJson=t=>{ try{ return JSON.parse(String(t).slice(String(t).indexOf("{"),String(t).lastIndexOf("}")+1)); }catch{ return null; } };
const mini=async(tache,contenu,signal,x)=>quickCall({mode:"mini",tache,tier:"5.5",light:"auto",messages:[{role:"user",content:contenu}],...x},signal).catch(e=>{ if(e?.name==="AbortError"&&signal?.aborted) throw e; return null; });
const motsDe=s=>new Set((String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").match(/[a-z]{4,}/g)||[]).filter(m=>!/^(fais|dans|avec|pour|quand|jeu|roblox|script|cree|local|function|then|return|game|mais|comme|plus|cette|faire|veux|peux)$/.test(m)).map(m=>m.slice(0,7)));
const proche=(a,b)=>{ const B=b instanceof Set?b:motsDe(b); let n=0; for(const m of motsDe(a)) if(B.has(m)) n++; return n; };
const puce=(txt,cls="")=>{ const s=el("span","chip "+cls); s.textContent=txt; return s; };
const dernierUser=c=>[...c.messages].reverse().find(m=>m.role==="user"&&!m._auto);
const ST={ jeux:()=>store.get("llmms3-jeux",{}), biblio:()=>store.get("llmms3-biblio",[]), bugs:()=>store.get("llmms3-bugs",[]), bons:()=>store.get("llmms3-reussites",[]), duels:()=>store.get("llmms3-duels",{}) };
CLES.push("llmms3-jeux","llmms3-biblio","llmms3-bugs","llmms3-reussites");

/* ---------- 46. compteurs d'erreurs (seulement un nom de catégorie) ---------- */
const TYPES=[["syntaxe",/syntaxe Luau|déséquilibrés|until/],["jsisme",/n'existe(nt)? pas en Luau/],["obsolete",/obsolète|déprécié/],["remote",/aucun script ne le crée/],["cote",/côté serveur\)|dans un LocalScript|Script serveur/],["securite",/client envoie|non vérifié/],["incomplet",/incomplet/],["datastore",/DataStore sans pcall/],["boucle",/sans attente/],["test",/^Test du module/],["js",/JavaScript/],["noir",/Écran noir/],["calcul",/calcul faux/],["patch",/^patch/]];
function compterErreurs(l){ if(LOCAL_MODE) return; const k=TYPES.filter(([,r])=>l.some(x=>r.test(x))).map(x=>x[0]); if(k.length) fetch("/api/chat",{method:"POST",headers:headers(),body:JSON.stringify({mode:"stat",k}),keepalive:true}).catch(()=>{}); }

/* ---------- 22 et 23. vrai Luau : syntaxe et tests ---------- */
const Luau={ w:null, n:0, att:new Map(), mort:false,
  demander(msg,ms){ if(this.mort||LOCAL_MODE) return Promise.resolve(null); return new Promise(ok=>{ try{ if(!this.w){ this.w=new Worker("luau-worker.js",{type:"module"}); this.pret=false; this.w.onmessage=e=>{ this.pret=true; this.att.get(e.data.id)?.(e.data.panne?null:e.data.r); }; this.w.onerror=()=>{ this.mort=true; this.vider(); }; } }catch{ this.mort=true; return ok(null); }
    const id=++this.n, fin=r=>{ clearTimeout(t); this.att.delete(id); ok(r); }; const t=setTimeout(()=>{ this.w?.terminate(); this.w=null; const v=msg.op==="run"&&this.pret?{ok:false,err:"le test ne se termine pas (boucle infinie ?)"}:null; fin(v); this.vider(); },(this.pret?ms:20000)); this.att.set(id,fin); this.w.postMessage({id,...msg}); }); },
  vider(){ for(const f of [...this.att.values()]) f(null); } };
const blocsLua=t=>{ const out=[], re=/```(lua|luau)\s*\n([\s\S]*?)```/gi; let m, fin=0; while((m=re.exec(t))){ const av=t.slice(Math.max(fin,m.index-260),m.index); fin=m.index+m[0].length; out.push({nom:titreBloc(av,"lua",m[2])||`bloc ${out.length+1}`,code:m[2],module:/ModuleScript/i.test(av)||/\breturn\s+\w+\s*$/.test(m[2].trim())}); } return out; };
let testsCourants=[], testsBilan=null;
function sortirTests(t){ const l=[]; const r=String(t).replace(/(?:\n[^\n]{0,80}(?:[Tt]ests?)[^\n]{0,60}\n+)?```luautest\s*\n([\s\S]*?)```\s*/gi,(_,c)=>{ l.push(c); return "\n"; }); if(l.length) testsCourants=l; return r.trimEnd(); }
async function lancerTests(blocs){ testsBilan=null; if(!testsCourants.length) return []; const mods={}; blocs.filter(b=>b.module).forEach(b=>mods[b.nom.split(".")[0]]=b.code); const out=[]; let bons=0, faits=0;
  for(const t of testsCourants.slice(0,4)){ const n=(t.match(/require\(\s*["']([\w]+)["']\s*\)/)||[])[1]; if(!n||!mods[n]||/\b(game|workspace|Instance|task|Enum|Vector3|CFrame|Color3|UDim2|Random|DateTime)\b/.test(nettoyerLua(mods[n]))) continue; const r=await Luau.demander({op:"run",modules:mods,test:t},5000); if(!r) continue; faits++; if(r.ok) bons++; else out.push(`Test du module ${n} qui échoue (exécuté pour de vrai) : ${r.err}. Corrige le module, ou le test s'il est faux.`); }
  if(faits) testsBilan=[bons,faits]; return out; }
/* 27. anti-triche : ce que le serveur accepte du client */
function lintSecurite(t){ const out=[]; for(const b of blocsLua(t)){ const s=nettoyerLua(b.code); if(!/OnServerEvent|OnServerInvoke/.test(s)) continue; const re=/(?:OnServerEvent\s*:\s*Connect\s*\(|OnServerInvoke\s*=)\s*(?:function\s*\(([^)]*)\)|([A-Za-z_][\w.]*))/g; let m;
    while((m=re.exec(s))){ let args=m[1], corps=s.slice(m.index,m.index+1800); if(m[2]){ const f=s.match(new RegExp("function\\s+"+m[2].replace(/\./g,"\\.")+"\\s*\\(([^)]*)\\)([\\s\\S]{0,1800})")); if(!f) continue; args=f[1]; corps=f[2]; } const p=(args||"").split(",").map(x=>x.split(":")[0].trim()).filter(Boolean).slice(1); if(!p.length||p[0]==="...") continue;
      const danger=p.find(x=>/^(prix|price|cost|cout|argent|money|cash|coins?|montant|amount|damage|degats?|reward|gain|recompense)$/i.test(x)); if(danger) out.push(`[${b.nom}] le client envoie « ${danger} » : un tricheur peut mettre n'importe quelle valeur → le serveur doit la calculer lui-même.`);
      if(!/\b(typeof|type|tonumber|assert)\s*\(|Garde\.|table\.find|\bt\./.test(corps)) out.push(`[${b.nom}] argument « ${p[0]} » reçu du client et non vérifié (type, valeur permise) avant usage.`); } } return [...new Set(out)].slice(0,4); }
async function luauLintPlus(ans){ const blocs=blocsLua(ans); let l=[...luauLint(ans),...lintSecurite(ans)]; const r=blocs.length?await Luau.demander({op:"compile",blocs:blocs.map(b=>b.code)},6000):null;
  if(r){ l=l.filter(x=>!/déséquilibrés|« repeat » sans/.test(x)); r.forEach((e,i)=>{ if(e) l.unshift(`[${blocs[i].nom}] erreur de syntaxe Luau, ${e}`); }); }
  l.push(...await lancerTests(blocs)); if(l.length) compterErreurs(l); return [...new Set(l)].slice(0,20); }
const gameTestF=gameTest; gameTest=async a=>{ const l=await gameTestF(a); if(l.length) compterErreurs(l); return l; };
/* La relecture ne bloque jamais longtemps : si le vrai Luau a compilé et testé le code, elle est inutile ; sinon elle a un temps limité */
let etatRevue="";
const reviewCodeF=reviewCode; reviewCode=async(c,t,signal,lint)=>{ etatRevue=""; const max=effort==="max", gros=niv==="difficile";
  if(!max&&!gros&&!lint?.length&&testsBilan&&testsBilan[0]===testsBilan[1]&&!blocsLua(t).some(b=>!b.module)){ etatRevue="Compilé et testé avec le vrai Luau"; return null; }
  const k=new AbortController(), stop=()=>k.abort(); signal?.addEventListener("abort",stop,{once:true}); const tm=setTimeout(()=>{ etatRevue="Relecture trop lente : passée"; k.abort(); },max?120e3:gros?75e3:40e3);
  let r=null; try{ r=await reviewCodeF(c,t,k.signal,lint); }finally{ clearTimeout(tm); signal?.removeEventListener("abort",stop); }
  return r?sortirTests(await appliquerPatch(c,r,null)):r; };
/* petite demande (un module, une fonction…) : pas de plan d'architecte ni de relectures en série */
const petite=c=>{ const u=dernierUser(c), x=sansFichiers(textOf(u?.content||"")).toLowerCase(); return effort!=="max"&&x.length<260&&/\b(module ?script|module|fonction|petit|simple|juste|script qui)\b/.test(x)&&!/\bjeu\b|complet|syst[eè]me|tycoon|simulator/.test(x); };
const boostedF=boosted; boosted=c=>boostedF(c)&&!petite(c);
function forceChips(z){ if(testsBilan) z.append(puce(`🧪 Tests exécutés : ${testsBilan[0]}/${testsBilan[1]} réussis`,testsBilan[0]===testsBilan[1]?"ok":"err")); }

/* ---------- 25. modifications ciblées ---------- */
function versions(c,saufDernier){ const M=new Map(); for(const m of c.messages){ if(m.role!=="assistant"||!m.content||m===saufDernier) continue; let fin=0; const re=/```([\w+-]*)\n([\s\S]*?)```/g; let k; while((k=re.exec(m.content))){ const lang=k[1].toLowerCase(), n=titreBloc(m.content.slice(Math.max(fin,k.index-260),k.index),lang,k[2]); fin=k.index+k[0].length; if(n&&lang!=="modif") M.set(n.toLowerCase(),{nom:n,lang,code:k[2]}); } } return M; }
function remplacerUn(code,av,ap){ if(!av.trim()) return null; const i=code.indexOf(av); if(i>=0) return code.indexOf(av,i+1)<0?code.slice(0,i)+ap+code.slice(i+av.length):null; // exactement une fois
  const L=code.split("\n"), A=av.replace(/^\n+|\n+$/g,"").split("\n"), n=s=>s.trim().replace(/\s+/g," "); const ou=[]; for(let k=0;k+A.length<=L.length;k++) if(A.every((x,j)=>n(x)===n(L[k+j]))) ou.push(k); if(ou.length!==1) return null; // mêmes lignes, espaces différents
  const ind=s=>s.match(/^\s*/)[0], cor=new Map(); A.forEach((x,j)=>{ if(x.trim()&&!cor.has(ind(x))) cor.set(ind(x),ind(L[ou[0]+j])); }); const cles=[...cor.keys()].sort((x,y)=>y.length-x.length), tab=[...cor.values()].some(v=>v.includes("\t")); // on garde les tabulations du script
  L.splice(ou[0],A.length,...ap.replace(/^\n+|\n+$/g,"").split("\n").map(x=>{ if(!x.trim()) return x; const i=ind(x), k=cles.find(q=>i.startsWith(q)); if(k===undefined) return x; let r=i.slice(k.length); if(tab) r=r.replace(/ {4}/g,"\t"); return cor.get(k)+r+x.trimStart(); })); return L.join("\n"); }
async function appliquerPatch(c,txt,sauf,signal){ if(!/```modif/.test(txt)) return txt; const V=versions(c,sauf), rates=[]; let fin=0;
  let out=txt.replace(/```modif[^\n]*\n([\s\S]*?)```/g,(tout,corps,pos,src)=>{ const n=titreBloc(src.slice(Math.max(fin,pos-260),pos),"","").toLowerCase()||(V.size===1?[...V.keys()][0]:""); fin=pos+tout.length; const v=V.get(n)||V.get("jeu html"); let code=v?.code; const P=[...corps.matchAll(/<{5,}[^\n]*\n([\s\S]*?)\n?={5,}[^\n]*\n([\s\S]*?)\n?>{5,}[^\n]*/g)]; if(code&&P.length) for(const p of P){ code=code&&remplacerUn(code,p[1],p[2]); } else code=null;
    if(!code){ rates.push(v?.nom||n||"le script"); return tout; } V.set(n,{...v,code}); return "```"+v.lang+"\n"+code.replace(/\n$/,"")+"\n```"; });
  if(rates.length&&signal!==undefined&&!LOCAL_MODE){ compterErreurs(["patch"]); const r=await quickCall({mode:c.mode,tier,effort:"normal",light:"auto",lang:replyLang(),messages:[...forApi(c),...(sauf?[]:[{role:"assistant",content:txt}]),{role:"user",content:`Tes blocs « modif » ne correspondent pas au code actuel de : ${rates.join(", ")}. Renvoie la même réponse, mais avec ces scripts COMPLETS (modifications incluses) dans des blocs de code normaux, nom en gras juste avant.`}]},signal).catch(()=>null); if(r&&/```(?!modif)/.test(r)&&!/```modif/.test(r)) out=r; }
  return out; }

/* ---------- 7. effort automatique, 50. questions simples ---------- */
let effChoix=store.get("llmms3-effort","auto"), niv="normal", sansCache=false, placeTxt="", essaisRevue=0, dernierAuteur="";
EFFORTS.unshift(["auto","🧠","Auto","Rapide pour les petites questions, plus poussé pour les grosses (recommandé)."]);
if(!EFFORTS.some(e=>e[0]===effChoix)) effChoix="auto"; effort=effChoix==="auto"?"normal":effChoix;
effortUI=function(){ const e=EFFORTS.find(x=>x[0]===effChoix); $("effIc").textContent=e[1]; $("effLbl").textContent=e[2]; $("effBtn").classList.toggle("max",effChoix==="max"); $("effMenu").innerHTML=`<div class="eh">Effort de réflexion</div>`+EFFORTS.map(x=>`<button type="button" class="eo${x[0]===effChoix?" on":""}" data-eff="${x[0]}"><span class="ei">${x[1]}</span><span><b>${x[2]}</b><small>${x[0]==="max"?"2 réponses comparées, plan critiqué, réponse notée et corrigée. Plus lent, utilise plus de quota.":x[3]}</small></span></button>`).join("");
  $("effMenu").querySelectorAll("[data-eff]").forEach(b=>b.onclick=()=>{ effChoix=b.dataset.eff; store.set("llmms3-effort",effChoix); effort=effChoix==="auto"?"normal":effChoix; $("effMenu").classList.remove("open"); effortUI(); }); };
effortUI();
function niveau(c){ const u=dernierUser(c); if(!u) return "normal"; const brut=textOf(u.content), t=sansFichiers(brut), x=t.toLowerCase(), media=Array.isArray(u.content), code=/\b(cr[ée]e|code|script|jeu|site|page|bot|bug|erreur|syst[eè]me|interface|map|gui|corrige|programme)\b/.test(x);
  if(c.mode==="chat"&&!media&&brut===t&&t.length<140&&!code&&!/roblox|luau|studio|aujourd|actu|m[ée]t[ée]o|prix|derni[èe]r|r[ée]cen|score|cherche|https?:|d[ée]tail|compl[eè]t|d[ée]montre|exercice|r[ée]sou|calcul|[=%]|\d\s*[x×*+\/]/.test(x)&&["1","2","3","4","5.5"].includes(tier)&&!/```/.test(c.messages.at(-2)?.content||"")) return "facile";
  const liens=(x.match(/\b(et|avec|puis|aussi|plus|ainsi que)\b|,|\n-/g)||[]).length; if((c.mode!=="chat"||code)&&(t.length>420||(t.length>160&&liens>=6)||/\bcomplet\b.*\b(jeu|syst[eè]me)|\b(jeu|syst[eè]me)\b.*\bcomplet\b/.test(x)&&t.length>90)) return "difficile"; return "normal"; }

/* ---------- ce qui part en plus avec chaque message ---------- */
const plusBodyF=plusBody; plusBody=function(c){ const b=plusBodyF(c); if(!c||c.mode==="image") return b; const u=textOf(dernierUser(c)?.content||""), M=motsDe(sansFichiers(u)), code=c.mode!=="chat"||/roblox|luau|script|code|jeu/i.test(u);
  niv=niveau(c); if(niv==="facile"&&effort!=="max"){ b.facile=true; if(c.messages.length===1&&!sansCache&&!P.about()&&!c.project&&!c.jeu) b.cache=true; } if(niv==="difficile") b.difficile=true; if(boosted(c)&&niv!=="difficile"&&effort==="normal") b.ecrivain="rapide";
  if([...versions(c).values()].some(v=>v.code.split("\n").length>60)) b.patch=true; if(placeTxt&&c.mode==="roblox") b.place=placeTxt; if(c._synth&&c.messages.some(m=>m._deb)) b.resume=c._synth;
  const top=(l,f,n,min)=>l.map(x=>[proche(f(x),M),x]).filter(x=>x[0]>=min).sort((a,z)=>z[0]-a[0]).slice(0,n).map(x=>x[1]);
  if(code){ const B=ST.biblio(), s=top(B,x=>x.nom+" "+x.code.slice(0,1500),2,1); b.prefs.scripts=(s.length?s:/mon style|comme mes scripts|ma fa[çc]on/i.test(u)?B.slice(-2):[]).map(x=>({nom:x.nom,code:x.code.slice(0,3500)})); }
  b.prefs.bugs=top(ST.bugs(),x=>x.sig,2,2).map(x=>`${x.sig.slice(0,160)} → ${x.fix}`); b.prefs.reussites=top(ST.bons(),x=>x.q,1,2).map(x=>`Demande : ${x.q}\nRéponse aimée : ${x.r}`);
  const j=ST.jeux()[c.jeu]; if(j) b.prefs.jeu={nom:j.nom,notes:j.notes||"",decisions:j.decisions||[],taches:(j.taches||[]).filter(t=>!t.ok).map(t=>t.t),scripts:j.scripts||[]};
  const pire=Object.entries(ST.duels()).map(([k,v])=>[k,(v.d||0)-(v.g||0)]).sort((a,z)=>z[1]-a[1])[0]; if(pire&&pire[1]>=3) b.auteur=pire[0]; // 47 : le modèle qui perd tes duels passe en dernier
  return b; };
const apiFetchF=apiFetch; apiFetch=async o=>{ let b={}; try{ b=JSON.parse(o.body||"{}"); }catch{} if(b.mode==="review"){ b.essai=++essaisRevue; if(dernierAuteur) b.auteur=dernierAuteur; o={...o,body:JSON.stringify(b)}; } // 9 et 14
  const r=await apiFetchF(o); if(["chat","dev","roblox"].includes(b.mode)) dernierAuteur=r.headers?.get("x-llmms-auteur")||dernierAuteur; return r; };

/* ---------- 42 à 44. résumé, décisions et tâches ---------- */
const forApiF=forApi; forApi=c=>{ const i=c._synth?c.messages.findLastIndex(m=>m._deb):-1; if(i<1||c.mode==="image") return forApiF(c); const reste=forApiF({...c,messages:c.messages.slice(i)}); const V=[...versions({messages:c.messages.slice(0,i)}).values()], R=versions({messages:c.messages.slice(i)}); let n=0; const anonymes=c.messages.slice(0,i).filter(m=>m.role==="assistant").flatMap(m=>{ let fin=0; return [...(m.content||"").matchAll(/```([\w+-]+)\n([\s\S]*?)```/g)].filter(k=>{ const av=m.content.slice(Math.max(fin,k.index-260),k.index); fin=k.index+k[0].length; return k[2].length>300&&!titreBloc(av,k[1].toLowerCase(),k[2]); }).map(k=>({nom:"code sans nom",lang:k[1],code:k[2]})); }).slice(-2); const s=[...anonymes,...V].filter(v=>!R.has(v.nom.toLowerCase())).reverse().filter(v=>(n+=v.code.length)<45000).reverse(); if(!s.length) return reste;
  return [{role:"user",content:"[Scripts à jour du début de la discussion]\n"+s.map(v=>`**${v.nom}**\n\`\`\`${v.lang}\n${v.code}\`\`\``).join("\n\n")},{role:"assistant",content:"Bien reçu, je pars de ces versions."},...reste]; };
let synthEnCours=false;
async function synthese(c){ if(synthEnCours||busy||LOCAL_MODE||c.mode==="image") return; const M=c.messages, deb=M.findLastIndex(m=>m._deb), depuis=M.slice(Math.max(0,deb)); if(depuis.length<22) return; let k=M.length-8; while(k>deb&&(M[k]?.role!=="user"||M[k]._auto)) k--; if(k<=deb+4) return; synthEnCours=true;
  try{ const t=M.slice(Math.max(0,deb),k).filter(m=>m.role!=="tool"&&!m._auto).map(m=>(m.role==="user"?"Utilisateur : ":"IA : ")+sansFichiers(textOf(m.content)).replace(/```[\s\S]*?```/g,"[code]").slice(0,1500)).join("\n").slice(-45000); const j=enJson(await mini("synthese",(c._synth?"Résumé précédent :\n"+c._synth+"\n\n":"")+"Discussion :\n"+t));
    if(!j||typeof j.resume!=="string"||j.resume.length<40) return; const L=(x,n)=>(Array.isArray(x)?x:[]).filter(y=>typeof y==="string").map(y=>y.slice(0,200)).slice(0,n); M.forEach(m=>delete m._deb); M[k]._deb=true; c._synth=j.resume.slice(0,3500);
    const G=ST.jeux(), g=G[c.jeu]; if(g){ g.decisions=[...new Set([...(g.decisions||[]),...L(j.decisions,8)])].slice(-20); const T=g.taches||[]; L(j.faites,12).forEach(f=>T.forEach(x=>{ if(proche(x.t,f)>=2) x.ok=true; })); L(j.taches,8).forEach(n=>{ if(!T.some(x=>x.t.toLowerCase()===n.toLowerCase()||proche(x.t,n)>=3)) T.push({t:n,ok:false}); }); g.taches=T.slice(-25); store.set("llmms3-jeux",G); } save(); }
  finally{ synthEnCours=false; } }

/* ---------- 5. calculs refaits ---------- */
function calculsFaux(t){ const out=[]; const x=String(t).replace(/```[\s\S]*?```/g,"").replace(/[\u00a0\u202f]/g," ").replace(/\\times|×/g,"*").replace(/÷/g,"/").replace(/−/g,"-").replace(/(\d) (?=\d{3}\b)/g,"$1").replace(/(\d),(\d)/g,"$1.$2");
  for(const m of x.matchAll(/(?<![\w.^)²³√\/*+-]\s?)((?:\(?-?\d+(?:\.\d+)?\)?\s*[*\/+-]\s*)+\(?\d+(?:\.\d+)?\)?)\s*=\s*(-?\d+(?:\.\d+)?)(?![\d.]*\s*(?:[*\/+^%a-z²³(-]|\.\d))/gi)){ if(/\d{4}-\d|\d\/\d+\/\d/.test(m[1])||(m[1].match(/\(/g)||[]).length!==(m[1].match(/\)/g)||[]).length||!/^[\d\s.()*\/+-]+$/.test(m[1])||/--|\*\*|\/\//.test(m[1].replace(/\s/g,""))) continue; let v; try{ v=Function(`"use strict";return(${m[1]})`)(); }catch{ continue; } const d=(m[2].split(".")[1]||"").length; if(Number.isFinite(v)&&Math.abs(v-m[2])>0.51*10**-d+Math.abs(v)*1e-9) out.push(`${m[1].trim()} = ${m[2]} est un calcul faux (résultat exact : ${+v.toPrecision(10)})`); }
  return [...new Set(out)].slice(0,5); }

/* ---------- 1 à 4 et 8 : avant et après la réponse principale ---------- */
async function forceAvant(c,x,signal,setStatus,bot,status){ essaisRevue=0; testsCourants=[]; testsBilan=null; placeTxt=""; sauvegardeFaite=false; decorVu=false; if(c.mode==="image") return null; niv=niveau(c); const fx={}, u=dernierUser(c), t=sansFichiers(textOf(u?.content||"")), max=effort==="max";
  if(mcp.connected&&autoStudio&&c.mode==="roblox"){ setStatus("Lit ta place Roblox…"); placeTxt=await lirePlace(); if(placeTxt) bot.txt.insertBefore((()=>{ const z=el("div","chips"); z.append(puce("📖 Place lue avant de coder","ok")); return z; })(),status); } // 24
  if((max||niv==="difficile")&&t.length>120){ setStatus("Liste tout ce que tu demandes…"); const j=enJson(await mini("analyse",t.slice(0,8000),signal)); const L=(z,n)=>(Array.isArray(z)?z:[]).filter(y=>typeof y==="string"&&y.trim()).map(y=>y.trim().slice(0,140)).slice(0,n); if(j){ fx.exi=L(j.exigences,12); const p=L(j.parties,4); if(p.length>1&&!mcp.connected&&!isGameReq(c)&&(c.mode==="roblox"||c.mode==="dev"||/roblox|script/i.test(t))) fx.parties=p; } }
  if(max&&x.plan){ setStatus("Critique le plan avant de coder…"); const st=Steps.add("Critique du plan"); const r=await mini("critique",`Demande :\n${t.slice(0,6000)}\n\nPlan :\n${x.plan.slice(0,14000)}`,signal); const ok=r&&!/^OK\.?$/i.test(r)&&r.length>x.plan.length*0.4; if(ok) fx.plan=r; Steps.end(st,true,ok?"Plan amélioré":"Rien à corriger"); }
  if(fx.exi?.length) fx.plan=(fx.plan||x.plan||"")+"\n\nTout ce qui est demandé (rien ne doit manquer) :\n"+fx.exi.map((e,i)=>`${i+1}. ${e}`).join("\n");
  if(fx.parties) fx.plan=(fx.plan||"")+`\n\nCe travail se fait en ${fx.parties.length} étapes : ${fx.parties.map((p,i)=>`${i+1}) ${p}`).join(" ; ")}. Dans CETTE réponse, livre seulement l'étape 1, complète. Les autres suivront.`;
  else if(max&&!mcp.connected&&!LOCAL_MODE){ fx.B=quickCall({mode:c.mode,tier,effort:"normal",variante:1,light:"auto",search:false,lang:replyLang(),plan:fx.plan||x.plan||"",spec:x.spec||"",messages:forApi(c),...plusBody(c),facile:false},signal).catch(()=>null); }
  return fx; }
async function forceApres(c,m,seg,setStatus,signal,fx){ if(!m?.content||c.mode==="image") return; const maj=t=>{ m.content=t; seg.innerHTML=md(t); toBottom(); }, u=sansFichiers(textOf(dernierUser(c)?.content||"")).slice(0,8000), z=el("div","chips"); fx=fx||{};
  if(/```modif/.test(m.content)){ setStatus("Applique les modifications…"); maj(await appliquerPatch(c,m.content,m,signal)); }
  if(/```luautest/i.test(m.content)) maj(sortirTests(m.content));
  for(let k=1;k<(fx.parties?.length||0);k++){ setStatus(`Étape ${k+1}/${fx.parties.length} : ${fx.parties[k]}…`); const st=Steps.add(`Étape ${k+1} : ${fx.parties[k]}`), avant=m.content; const r=await quickCall({mode:c.mode,tier,effort:"normal",light:"auto",search:false,lang:replyLang(),...plusBody(c),messages:[...forApi(c),{role:"user",content:`Étape ${k+1} sur ${fx.parties.length} : ${fx.parties[k]}. Livre cette étape complète, branchée sur ce que tu viens d'écrire (mêmes noms). N'écris pas à nouveau les scripts qui ne changent pas.`}]},signal,t=>{ seg.innerHTML=md(avant+`\n\n### Étape ${k+1} : ${fx.parties[k]}\n\n`+t); toBottom(); }).catch(e=>{ if(signal.aborted) throw e; return null; }); Steps.end(st,!!r); if(!r){ maj(avant+`\n\n*Il reste à faire : ${fx.parties.slice(k).join(" ; ")}. Écris « continue » pour la suite.*`); break; } const T=testsCourants; let r2=r; if(/```luautest/i.test(r)){ r2=sortirTests(r); testsCourants=[...T,...testsCourants]; } maj(avant+`\n\n### Étape ${k+1} : ${fx.parties[k]}\n\n`+(await appliquerPatch(c,r2,null,signal))); save(); }
  if(fx.B){ setStatus("Compare avec une deuxième réponse…"); const st=Steps.add("Compare deux réponses"); let B=await fx.B; if(B&&B.length>80&&!/```modif/.test(B)){ const T=testsCourants; const bT=sortirTests(B), tB=testsCourants; testsCourants=T; const inv=Math.random()<.5, j=enJson(await mini("choix",`Demande :\n${u}\n\n===== Réponse A =====\n${(inv?bT:m.content).slice(0,30000)}\n\n===== Réponse B =====\n${(inv?m.content:bT).slice(0,30000)}`,signal)); const g=j?.mieux==="A"?(inv?"b":"a"):j?.mieux==="B"?(inv?"a":"b"):"a"; if(g==="b"){ testsCourants=tB; maj(bT); } z.append(puce("⚖️ Meilleure de 2 réponses","ok")); Steps.end(st,true,j?.pourquoi||""); } else Steps.end(st,false,"Deuxième réponse indisponible"); }
  if(effort==="max"||fx.exi?.length>=2){ setStatus("Vérifie que tout y est…"); const st=Steps.add("Vérifie chaque demande"), E=fx.exi||[]; const j=enJson(await mini("juge",`Demande :\n${u}\n\nExigences :\n${E.map((e,i)=>`${i+1}. ${e}`).join("\n")||"(aucune liste)"}\n\nRéponse :\n${m.content.slice(0,60000)}`,signal)); if(j){ const manque=(Array.isArray(j.manques)?j.manques:[]).map(n=>E[n-1]).filter(Boolean), def=(Array.isArray(j.defauts)?j.defauts:[]).filter(d=>typeof d==="string").slice(0,6), note=Number(j.note); let refait=false;
      if(manque.length||(note<75&&def.length)){ setStatus("Complète ce qui manquait…"); const l=[...manque.map(x=>"Il manque : "+x),...def]; let r=null; if(/```/.test(m.content)) r=await reviewCode(c,m.content,signal,l); else r=await quickCall({mode:c.mode,tier,effort:"normal",light:"auto",search:false,lang:replyLang(),...plusBody(c),facile:false,messages:[...forApi(c),{role:"user",content:"Réécris ta réponse complète en corrigeant ceci, sans parler de la correction :\n- "+l.join("\n- ")}]},signal).catch(()=>null); if(r&&r.length>60){ maj(r); refait=true; } }
      if(E.length){ const d=el("details","plan",`<summary>${refait?"🔧":"✅"} Tes demandes : ${refait?`${E.length-manque.length}/${E.length}, puis ${manque.length?"complété":"amélioré"}`:`${E.length-manque.length}/${E.length}`}</summary><div class="pb"></div>`); d.querySelector(".pb").innerHTML=E.map(e=>`<div>${manque.includes(e)?(refait?"🔧":"✗"):"✓"} ${esc(e)}</div>`).join(""); seg.after(d); } Steps.end(st,true,`Note : ${note}/100`+(refait?" → corrigée":"")); } else Steps.end(st,false,"Vérification indisponible"); }
  if(!/```/.test(m.content)){ const f=calculsFaux(m.content); if(f.length){ compterErreurs(["calcul faux"]); setStatus("Refait les calculs…"); const r=await quickCall({mode:c.mode,tier,effort:"normal",light:"auto",search:false,lang:replyLang(),messages:[...forApi(c),{role:"user",content:"Une vérification automatique a trouvé des erreurs :\n- "+f.join("\n- ")+"\nRenvoie ta réponse complète avec tout le raisonnement corrigé, sans commenter la correction."}]},signal).catch(()=>null); if(r&&!calculsFaux(r).length){ maj(r); z.append(puce("🧮 Calculs corrigés","ok")); } else z.append(puce("⚠ Un calcul est à vérifier","err")); } else if(/\d\s*[x×*+\/÷−-]\s*\d[^=\n]*=\s*-?\d/.test(m.content)) z.append(puce("🧮 Calculs vérifiés","ok")); }
  if(z.children.length) seg.after(z); save(); }

/* ---------- 24, 26, 28, 29, 30 : Roblox Studio ---------- */
let sauvegardeFaite=false, decorVu=false;
const SERVICES='{"ServerScriptService","ReplicatedStorage","StarterGui","StarterPlayer","StarterPack","ReplicatedFirst","ServerStorage","Workspace"}';
const lancerLua=async code=>{ const rt=runToolOf(); if(!rt) return null; const r=await mcpCallF(rt.name,{[rt.key]:code}).catch(()=>null); return r&&!r.isError?String(r.text||""):null; };
const LUA_PLACE=`local out, n = {}, 0
for _, s in ${SERVICES} do
	for _, o in game:GetService(s):GetDescendants() do
		if n < 260 and not string.find(o:GetFullName(), "llmms_points", 1, true) then
			if o:IsA("LuaSourceContainer") then
				local ok, src = pcall(function() return o.Source end)
				local _, l = string.gsub(ok and src or "", "\\n", "")
				n += 1
				table.insert(out, "[" .. o.ClassName .. "] " .. o:GetFullName() .. " (" .. (l + 1) .. " lignes)")
			elseif o:IsA("RemoteEvent") or o:IsA("RemoteFunction") or o:IsA("ScreenGui") then
				n += 1
				table.insert(out, "[" .. o.ClassName .. "] " .. o:GetFullName())
			end
		end
	end
end
local w = {}
for i, o in workspace:GetChildren() do if i <= 40 then table.insert(w, o.Name) end end
print(table.concat(out, "\\n") .. "\\nWorkspace : " .. table.concat(w, ", "))`;
async function lirePlace(){ const r=await lancerLua(LUA_PLACE); return r&&r.length>12?r.slice(0,12000):""; }
const LUA_POINT=`local SS, HS = game:GetService("ServerStorage"), game:GetService("HttpService")
local racine = SS:FindFirstChild("llmms_points") or Instance.new("Folder")
racine.Name = "llmms_points"
racine.Parent = SS
local f = Instance.new("Folder")
f.Name = "point_" .. os.time()
local n = 0
for _, s in ${SERVICES} do
	for _, o in game:GetService(s):GetDescendants() do
		if o:IsA("LuaSourceContainer") and not o:IsDescendantOf(racine) then
			local ok, src = pcall(function() return o.Source end)
			if ok and #src < 190000 then
				local chemin, p = {}, o
				while p and p ~= game do table.insert(chemin, 1, p.Name); p = p.Parent end
				local v = Instance.new("StringValue")
				v.Name = o.Name
				v.Value = src
				v:SetAttribute("Chemin", HS:JSONEncode(chemin))
				v:SetAttribute("Classe", o.ClassName)
				v.Parent = f
				n += 1
			end
		end
	end
end
f.Parent = racine
local tous = racine:GetChildren()
table.sort(tous, function(a, b) return a.Name < b.Name end)
for i = 1, #tous - 3 do tous[i]:Destroy() end
pcall(function() game:GetService("ChangeHistoryService"):SetWaypoint("Avant llmms ia") end)
print("POINT " .. f.Name .. " " .. n)`;
const luaRetour=nom=>`local HS = game:GetService("HttpService")
local racine = game:GetService("ServerStorage"):FindFirstChild("llmms_points")
local f = racine and racine:FindFirstChild(${JSON.stringify(nom)})
assert(f, "point introuvable")
local gardes, n = {}, 0
for _, v in f:GetChildren() do
	local chemin, p = HS:JSONDecode(v:GetAttribute("Chemin")), game
	for i = 1, #chemin - 1 do p = p and p:FindFirstChild(chemin[i]) end
	if p then
		local s
		for _, o in p:GetChildren() do if o.Name == chemin[#chemin] and o.ClassName == v:GetAttribute("Classe") and not gardes[o] then s = o break end end
		if not s then s = Instance.new(v:GetAttribute("Classe")); s.Name = chemin[#chemin]; s.Parent = p end
		s.Source = v.Value
		gardes[s] = true
		n += 1
	end
end
local neufs = 0
for _, s in ${SERVICES} do
	for _, o in game:GetService(s):GetDescendants() do
		if o:IsA("BaseScript") and not gardes[o] and not o:IsDescendantOf(racine) and o.Enabled then o.Enabled = false; neufs += 1 end
	end
end
pcall(function() game:GetService("ChangeHistoryService"):SetWaypoint("Retour avant llmms ia") end)
print("RETOUR " .. n .. " " .. neufs)`;
const mcpCallF=mcp.call.bind(mcp);
mcp.call=async function(nom,args){ const rt=runToolOf(); if(!sauvegardeFaite&&(nom===rt?.name||/^(set_script|insert_model|create|write|edit|update|delete)/i.test(nom))){ sauvegardeFaite=true; const r=await lancerLua(LUA_POINT); const p=(r||"").match(/POINT (point_\d+) (\d+)/); if(p) pointCourant={nom:p[1],n:+p[2]}; }
  if(nom==="playtest"&&args?.players==null&&effort==="max"&&this.plugin) args={...args,players:2}; return mcpCallF(nom,args); };
let pointCourant=null;
function boutonRetour(){ if(!pointCourant) return; const p=pointCourant; pointCourant=null; const r=[...thread.querySelectorAll(".row")].pop()?.querySelector(".txt"); if(!r) return; const d=el("div","chips"), b=el("button","dbtn","↩︎ Remettre les scripts d'avant"); b.type="button"; b.onclick=async()=>{ if(!confirm("Remettre tous les scripts comme avant cette réponse ? Les nouveaux scripts seront désactivés, pas supprimés.")) return; b.disabled=true; const x=(await lancerLua(luaRetour(p.nom))||"").match(/RETOUR (\d+) (\d+)/); b.textContent=x?`✓ ${x[1]} scripts remis, ${x[2]} nouveaux désactivés`:"Impossible : utilise Ctrl+Z dans Studio"; }; d.append(b); r.append(d); }
const testerStudioF=testerStudio; testerStudio=async function(bot,status,setStatus){ const rep=await testerStudioF(bot,status,setStatus); if(!rep) return rep; const c=conv();
  const m=rep.text.match(/⏱ Serveur : ([\d.]+) ms/); if(m){ const cle="llmms3-perf", v=store.get(cle,null), n=+m[1]; if(v){ const z=el("div","chips"), pire=n>v*1.3&&n>8; z.append(puce(`⏱ Serveur : ${v} → ${n} ms par image${pire?" (plus lent)":""}`,pire?"err":"ok")); bot.txt.insertBefore(z,status); if(pire){ rep.bad=true; rep.text+=`\n⚠ Le serveur est plus lent qu'avant (${v} → ${n} ms par image) : trouve ce qui coûte cher et corrige-le.`; } } store.set(cle,n); }
  const u=c&&textOf(dernierUser(c)?.content||""); const im=[...(bot.txt.querySelectorAll(".studio-photo img")||[])].slice(-2).map(i=>i.src).filter(s=>s.startsWith("data:image")); if(!decorVu&&im.length&&effort!=="fast"&&/map|d[ée]cor|ville|maison|b[âa]ti|terrain|base|constru|lobby|[iî]le/i.test(u||"")){ decorVu=true; setStatus("Regarde les photos du décor…"); const r=await quickCall({mode:"mini",tache:"decor",tier:"5.5",light:"auto",messages:[{role:"user",content:[{type:"text",text:"Demande :\n"+u.slice(0,3000)},...im.map(s=>({type:"image_url",image_url:{url:s}}))]}]},ctl?.signal).catch(()=>null); if(r&&!/^\W*OK\b/i.test(r)&&r.length>15){ rep.bad=true; rep.text+="\n❌ Défauts vus sur les photos du décor :\n"+r.slice(0,2000); } }
  return rep; };

/* ---------- 6. une question avant de coder, seulement si c'est vraiment trop flou ---------- */
const FLOU=[[/^(?:fai[st]|cr[ée]e[rz]?|fabrique)(?:[- ]?moi)?\s+(?:un|une)?\s*(?:nouveau |petit |bon )?jeu(?: vid[ée]o)?(?: roblox| sur roblox)?\s*[.!?]*$/i,"Quel genre de jeu ?",["de vol, style Steal a…","tycoon","obby","de combat","d'horreur"]],[/^(?:fai[st]|cr[ée]e[rz]?)(?:[- ]?moi)?\s+un\s+script\s*[.!?]*$/i,"Un script pour quoi ?",["qui sauvegarde l'argent","de boutique","de téléportation","d'ennemi qui poursuit"]],[/^(?:fai[st]|cr[ée]e[rz]?)(?:[- ]?moi)?\s+un\s+site\s*[.!?]*$/i,"Quel genre de site ?",["pour présenter mon jeu","portfolio","boutique","pour mon serveur Discord"]]];
const sendF=send; send=async function(){ const t=input.value.trim(); if(!busy&&!textFiles.length&&!attachments.length){ const f=FLOU.find(x=>x[0].test(t)); if(f){ thread.querySelector(".empty")?.remove(); thread.querySelector(".flou")?.remove(); const d=el("div","note flou"); d.append(f[1]); const z=el("div","suites"); [...f[2],"Choisis pour moi"].forEach(o=>{ const b=el("button"); b.type="button"; b.textContent=o; b.onclick=()=>{ d.remove(); input.value=t.replace(/[.!?\s]+$/,"")+(o==="Choisis pour moi"?" (choisis toi-même le genre et surprends-moi)":" "+o); grow(); send(); }; z.append(b); }); d.append(z); thread.append(d); toBottom(true); return; } }
  if(effChoix==="auto"&&!busy) effort="normal"; if(t&&!busy) noterReussite(t); return sendF(); };
const boostedEffort=()=>{ if(effChoix!=="auto") return; const c=conv(); if(c) effort=niveau(c)==="facile"?"fast":"normal"; };
const runAgentF=runAgent; runAgent=async c=>{ boostedEffort(); try{ return await runAgentF(c); }finally{ if(effChoix==="auto") effort="normal"; sansCache=false; if(conv()===c){ boutonRetour(); try{ certitudes(); }catch{} } memoriserScripts(c); setTimeout(()=>synthese(c).catch(()=>{}),2500); } };

/* ---------- 10. niveau de certitude ---------- */
function certitudes(){ thread.querySelectorAll(".row .txt p,.row .txt li").forEach(p=>{ const m=p.textContent.match(/(?:^|\n)\s*Certitude\s*:\s*(élevée|moyenne|faible)\s*(?:[—–-]\s*(.*))?$/i); if(!m) return; const n=m[1].toLowerCase(), s=puce(`${n==="élevée"?"🟢":n==="moyenne"?"🟡":"🟠"} Certitude ${n}${m[2]?" : "+m[2]:""}`); s.style.cssText="white-space:normal;font-family:inherit"; if(p.textContent.trim().toLowerCase().startsWith("certitude")) p.replaceWith(s); else { p.innerHTML=p.innerHTML.replace(/(<br>)?\s*Certitude\s*:[^<]*$/i,""); p.after(s); } }); }

/* ---------- 32. tes scripts, 35. bugs résolus, 36. réponses aimées ---------- */
const ajouterLimite=(cle,x,n)=>store.set(cle,[...store.get(cle,[]),x].slice(-n));
const estErreur=t=>/erreur|error|bug|marche pas|fonctionne pas|attempt to|is not a valid|infinite yield|plante/i.test(t);
function noterReussite(t){ if(!/^(oui |ok |super |merci,? )?((c'est|c est) (bon|parfait|r[ée]gl[ée])|[çc]a (marche|fonctionne)(?! pas)|nickel|parfait)\b/i.test(t)||t.length>80) return; const c=conv(), g=c&&groupes(c); if(g?.length>1) garder(g[g.length-2],g[g.length-1]); }
function garder(u,b){ if(!u?.u||!b?.m) return; const q=sansFichiers(textOf(u.m.content)).trim(), r=b.m.content; if(estErreur(q)){ const fix=r.replace(/```[\s\S]*?```/g,"").replace(/\s+/g," ").trim().slice(0,300); if(fix.length>20&&!ST.bugs().some(x=>x.sig===q.slice(0,300))) ajouterLimite("llmms3-bugs",{sig:q.slice(0,300),fix},40); } else if(q.length>12&&!ST.bons().some(x=>x.q===q.slice(0,160))) ajouterLimite("llmms3-reussites",{q:q.slice(0,160),r:r.replace(/```(\w*)\n([\s\S]*?)```/g,(_,l,k)=>"```"+l+"\n"+k.slice(0,500)+(k.length>500?"\n…":"")+"\n```").slice(0,1500)},25); }
thread.addEventListener("click",e=>{ if(!e.target.closest('.ansacts [data-a="up"]')) return; const c=conv(), rows=[...thread.children].filter(x=>x.classList.contains("row")), k=rows.indexOf(e.target.closest(".row")), G=groupes(c); if(k>0&&rows.length===G.length) garder(G[k-1],G[k]); });
const decorerF=decorer; decorer=function(){ decorerF(); try{ certitudes(); }catch{} thread.querySelectorAll(".pre[data-plus]:not([data-etoile])").forEach(p=>{ p.dataset.etoile="1"; const l=(p.querySelector(".head span")?.textContent||"").toLowerCase(); if(!/^(lua|luau|js|javascript|html|py|python)$/.test(l)) return; const b=el("button","","☆"); b.type="button"; b.title="Garder dans mes scripts : l'IA s'en inspirera"; b.setAttribute("aria-label",b.title); b.onclick=()=>{ let q=p.previousElementSibling; const code=p.querySelector("pre code").textContent; if(ST.biblio().some(x=>x.code===code)){ toastP("Déjà dans tes scripts."); return; } const nom=(prompt("Nom de ce script",titreBloc("`"+(q?.querySelector("strong,code")?.textContent||"")+"` Script",l,code)||"MonScript")||"").trim().slice(0,60); if(!nom) return; ajouterLimite("llmms3-biblio",{nom,code:code.slice(0,20000),lang:l},30); b.textContent="★"; toastP("Gardé : l'IA s'en servira comme modèle de style."); }; p.querySelector(".hbtns")?.prepend(b); }); };

/* ---------- 41, 43, 44. projets communs à plusieurs discussions ---------- */
function memoriserScripts(c){ const G=ST.jeux(), g=G[c?.jeu]; if(!g) return; const n=[...versions(c).values()].filter(v=>/^luau?$/.test(v.lang)).map(v=>v.nom); if(n.length){ g.scripts=[...new Set([...(g.scripts||[]),...n])].slice(-60); store.set("llmms3-jeux",G); } }
{ const box=mp.querySelector(".dbox"), z=el("div","",`<label class="dlab" for="jeuSel">Projet</label><select id="jeuSel" class="dsel"></select><div class="dhint">Un projet partage sa mémoire entre toutes ses discussions.</div>`), bas=el("div"); box.querySelector(".dhead").after(z); box.querySelector(".drow2").before(bas); const sel=$("jeuSel"); let choix="";
  const dessiner=()=>{ const G=ST.jeux(); sel.innerHTML=`<option value="">Cette discussion seulement</option>`+Object.entries(G).map(([k,g])=>`<option value="${esc(k)}">${esc(g.nom)}</option>`).join("")+`<option value="+">＋ Nouveau projet…</option>`; sel.value=choix; const g=G[choix]; $("projTxt").value=g?g.notes||"":conv()?.project||""; bas.innerHTML=""; if(!g) return;
    const liste=(titre,arr,fn)=>{ if(!arr?.length) return; bas.append(el("div","dlab",titre)); arr.forEach((x,i)=>bas.append(fn(x,i))); };
    liste("À faire",g.taches,(x,i)=>{ const l=el("label","dtog"), k=el("input"), s=el("span"); k.type="checkbox"; k.checked=!!x.ok; s.textContent=x.t; k.onchange=()=>{ const H=ST.jeux(); H[choix].taches[i].ok=k.checked; store.set("llmms3-jeux",H); }; l.append(k,s); l.style.marginTop="8px"; return l; });
    liste("Décisions",g.decisions,(x,i)=>{ const d=el("div","q"), s=el("span"), b=el("button","","Retirer"); s.textContent=x; s.style.whiteSpace="normal"; b.type="button"; b.onclick=()=>{ const H=ST.jeux(); H[choix].decisions.splice(i,1); store.set("llmms3-jeux",H); dessiner(); }; d.append(s,b); const w=el("div","file"); w.style.paddingBottom="4px"; w.append(d); return w; });
    const s=el("button","dbtn","Supprimer ce projet"); s.type="button"; s.style.marginTop="14px"; s.onclick=()=>{ if(!confirm(`Supprimer le projet « ${g.nom} » ? Tes discussions restent.`)) return; const H=ST.jeux(); delete H[choix]; store.set("llmms3-jeux",H); convs.forEach(c=>{ if(c.jeu===choix) delete c.jeu; }); save(); choix=""; dessiner(); }; bas.append(s); };
  sel.onchange=()=>{ if(sel.value==="+"){ const n=(prompt("Nom du projet (ex. Steal a Noflex)")||"").trim().slice(0,60); if(n){ const G=ST.jeux(), id="p"+Date.now().toString(36); G[id]={nom:n,notes:conv()?.project||"",decisions:[],taches:[],scripts:[]}; store.set("llmms3-jeux",G); choix=id; } } else choix=sel.value; dessiner(); };
  ouvrirProjet=()=>{ choix=conv()?.jeu||""; if(!ST.jeux()[choix]) choix=""; dessiner(); mp.classList.add("open"); };
  mp.onclick=e=>{ if(e.target===mp||e.target.closest(".dx")) mp.classList.remove("open"); if(e.target.closest(".main")){ const c=conv()||newConv(), v=$("projTxt").value.trim(); if(choix){ const G=ST.jeux(); G[choix].notes=v; store.set("llmms3-jeux",G); c.jeu=choix; } else { delete c.jeu; c.project=v; } save(); mp.classList.remove("open"); toastP(choix?`Cette discussion fait partie de « ${ST.jeux()[choix].nom} ».`:"Fiche enregistrée."); memoriserScripts(c); } }; }
{ const z=el("div","",'<div class="dlab">Mes scripts modèles</div><div class="file" id="bibZone"></div><div class="dhint">Appuie sur ☆ au-dessus d\'un code pour l\'ajouter. L\'IA reprend ton style.</div>'); $("repZone").after(z); const o=openSettings; openSettings=()=>{ const B=ST.biblio(), b=$("bibZone"); b.innerHTML=B.length?"":'<div class="dhint">Aucun pour l\'instant.</div>'; B.forEach((x,i)=>{ const d=el("div","q"), s=el("span"), k=el("button","","Retirer"); s.textContent=x.nom; k.type="button"; k.onclick=()=>{ store.set("llmms3-biblio",ST.biblio().filter((_,j)=>j!==i)); d.remove(); }; d.append(s,k); b.append(d); }); o(); }; }
const restaurerF=restaurer; restaurer=o=>{ const n=restaurerF(o), p=o.prefs||{}, T=(v,k)=>typeof v==="string"?v.slice(0,k):"", A=v=>Array.isArray(v)?v:[]; const f=(cle,nb,net)=>{ const l=A(p[cle]).map(net).filter(Boolean); if(l.length) store.set(cle,[...l,...store.get(cle,[])].slice(-nb)); };
  f("llmms3-biblio",30,x=>x&&T(x.nom,60)&&T(x.code,20000)?{nom:T(x.nom,60),code:T(x.code,20000),lang:/^[a-z]{1,12}$/.test(x.lang)?x.lang:"lua"}:null); f("llmms3-bugs",40,x=>x&&T(x.sig,300)?{sig:T(x.sig,300),fix:T(x.fix,300)}:null); f("llmms3-reussites",25,x=>x&&T(x.q,160)?{q:T(x.q,160),r:T(x.r,1500)}:null);
  const G=ST.jeux(); for(const [k,g] of Object.entries(p["llmms3-jeux"]||{})) if(/^p[a-z0-9]{4,12}$/.test(k)&&g&&!G[k]&&T(g.nom,60)) G[k]={nom:T(g.nom,60),notes:T(g.notes,4000),decisions:A(g.decisions).map(x=>T(x,200)).filter(Boolean).slice(0,20),taches:A(g.taches).filter(x=>x&&T(x.t,200)).map(x=>({t:T(x.t,200),ok:!!x.ok})).slice(0,25),scripts:A(g.scripts).map(x=>T(x,60)).filter(Boolean).slice(0,60)}; store.set("llmms3-jeux",G); return n; };
const refaireF=refaire; refaire=(...a)=>{ sansCache=true; return refaireF(...a); };

/* ---------- 47. duel à l'aveugle ---------- */
async function duel(c){ if(busy) return; let j=c.messages.length-1; while(j>=0&&(c.messages[j].role!=="user"||c.messages[j]._auto)) j--; if(j<0) return; const cible=c.messages.slice(j+1).reverse().find(m=>m.role==="assistant"&&(m.content||"").trim()); if(!cible) return; busy=true; ctl=new AbortController(); setSend(); const sig=ctl.signal;
  const r=[...thread.querySelectorAll(".row")].pop().querySelector(".txt"), z=el("div","duel",'<p class="dt">⚔️ Deux modèles répondent à la même question. Vote sans savoir lequel est lequel.</p><div class="dcols"><div class="dc"><b>Réponse 1</b><div class="dr">…</div></div><div class="dc"><b>Réponse 2</b><div class="dr">…</div></div></div>'); r.append(z); toBottom(true); const zone=[...z.querySelectorAll(".dr")];
  const jouer=async(v,cible2,x)=>{ const rep=await apiFetch({method:"POST",headers:headers(),signal:sig,body:JSON.stringify({...plusBody(c),mode:c.mode,tier,effort:"normal",light:"auto",search:false,lang:replyLang(),messages:forApi({...c,messages:c.messages.slice(0,j+1)}),facile:false,cache:false,variante:v,...x})}); const a=rep.headers.get("x-llmms-auteur")||""; let t=""; await readLlmms(rep,ev=>{ if(ev.t==="text"){ t+=ev.v; cible2.innerHTML=md(t); } }); return {a,t}; };
  try{ const inv=Math.random()<.5, A=await jouer(0,zone[inv?1:0]), B=await jouer(1,zone[inv?0:1],{auteur:A.a}); const L=inv?[B,A]:[A,B]; if(!A.t||!B.t||(A.a&&A.a===B.a)){ z.append(el("p","dt","Un seul modèle est disponible pour l'instant : réessaie plus tard.")); return; }
    const w=el("div","suites"); ["La 1 est mieux","La 2 est mieux","Égalité"].forEach((n,i)=>{ const b=el("button"); b.type="button"; b.textContent=n; b.onclick=()=>{ const D=ST.duels(), g=k=>D[k]=D[k]||{g:0,d:0}; if(i<2){ g(L[i].a).g++; g(L[1-i].a).d++; store.set("llmms3-duels",D); cible.content=sortirTests(L[i].t); save(); render(); toastP(`Réponse ${i+1} gardée. Son modèle : ${D[L[i].a].g} victoire${D[L[i].a].g>1?"s":""}, ${D[L[i].a].d} défaite${D[L[i].a].d>1?"s":""}.`); } else { z.remove(); toastP("Égalité : je garde la réponse d'origine."); } }; w.append(b); }); z.append(w); }
  catch(e){ z.append(el("p","dt",sig.aborted?"Duel arrêté.":"Le duel a échoué, réessaie dans une minute.")); } finally{ busy=false; ctl=null; setSend(); } }

/* ---------- 38. PDF ---------- */
$("file").accept+=",.pdf,application/pdf";
const addFilesF=addFiles; addFiles=files=>{ const reste=[]; for(const f of files){ if(!/\.pdf$/i.test(f.name)&&f.type!=="application/pdf"){ reste.push(f); continue; } if(f.size>40e6){ toastP("PDF trop lourd (40 Mo maximum)."); continue; } lirePdf(f); } if(reste.length) addFilesF(reste); };
async function lirePdf(f){ toastP(`Je lis « ${f.name} »…`); try{ const L=await import("./vendor/pdf/pdf.min.mjs"); L.GlobalWorkerOptions.workerSrc=new URL("vendor/pdf/pdf.worker.min.mjs",document.baseURI).href; const d=await L.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise; let t=""; const N=Math.min(d.numPages,80);
    for(let i=1;i<=N&&t.length<110000;i++){ const k=await (await d.getPage(i)).getTextContent(); let y=null, s=""; for(const it of k.items){ if(y!==null&&Math.abs(it.transform[5]-y)>4) s+="\n"; y=it.transform[5]; s+=it.str+(it.hasEOL?"\n":""); } t+=`\n--- page ${i} ---\n${s.replace(/\n{2,}/g,"\n").trim()}`; }
    if(t.replace(/--- page \d+ ---|\s/g,"").length<N*15){ const n=Math.min(d.numPages,4); for(let i=1;i<=n;i++){ const pg=await d.getPage(i), v0=pg.getViewport({scale:1}), v=pg.getViewport({scale:Math.min(2,1500/Math.max(v0.width,v0.height))}), cv=el("canvas"); cv.width=v.width; cv.height=v.height; await pg.render({canvasContext:cv.getContext("2d"),viewport:v}).promise; const u=cv.toDataURL("image/jpeg",.85); attachments.push({kind:"image",name:`${f.name} p.${i}`,frames:[u],thumb:u,info:`${f.name} · page ${i}`,ready:Promise.resolve()}); } toastP(d.numPages>n?`PDF scanné : je regarde les ${n} premières pages.`:"PDF scanné : je le regarde en images."); }
    else { const place=120000-textFiles.reduce((n,x)=>n+x.txt.length,0); if(place<500){ toastP("Trop de texte d'un coup : envoie ce PDF dans un autre message."); return; } textFiles.push({name:f.name.replace(/[\[\]\n]/g," "),txt:t.trim().slice(0,place)}); if(d.numPages>N||t.length>place) toastP("PDF très long : je lis seulement le début."); } drawAtt(); }
  catch(e){ console.error(e); toastP(e?.name==="PasswordException"?"Ce PDF est protégé par un mot de passe.":`Impossible de lire « ${f.name} ».`); } }

/* ---------- Labo (propriétaire) ---------- */
{ const a=el("button","","🧪 Labo des modèles"); a.type="button"; a.hidden=true; a.onclick=()=>location.href="/labo.html"; $("exportChat").before(a); const o=loadBilling; loadBilling=async()=>{ await o(); a.hidden=billing?.plan!=="owner"; }; loadBilling(); }
if(!busy) render();
