/* =========================================================
   llmms ia — améliorations du chat (chargé après le script principal de index.html)
   ========================================================= */
const P={
  about:()=>store.get("llmms3-about",""), len:()=>store.get("llmms3-len","normal"), niv:()=>store.get("llmms3-niv","normal"),
  rep:()=>store.get("llmms3-reproches",[]), prompts:()=>store.get("llmms3-prompts",[])
};
// une version précédente écrasait par erreur le réglage « Modifier directement Studio » : on le remet une fois
if(!store.get("llmms3-fixauto",0)){ store.set("llmms3-fixauto",1); if(store.get("llmms3-auto",true)===false){ store.del("llmms3-auto"); autoStudio=true; $("devAuto").checked=true; } }
let autoTier=store.get("llmms3-autotier",false), textFiles=[], file=[], edition=null;
const el=(tag,cls,html)=>{ const e=document.createElement(tag); if(cls) e.className=cls; if(html!=null) e.innerHTML=html; return e; };
let toastT=null;
function toastP(txt,action,fn){ $("toastP")?.remove(); clearTimeout(toastT); const d=el("div"); d.id="toastP"; d.setAttribute("role","status"); d.append(txt); if(action){ const b=el("button",""); b.type="button"; b.textContent=action; b.onclick=()=>{ d.remove(); fn(); }; d.append(b); } document.body.append(d); toastT=setTimeout(()=>d.remove(),action?8000:3500); }

/* ---------- Ce qui part avec chaque message : réglages, mémoire, fiche projet ---------- */
function plusBody(c){
  const rep={}; P.rep().slice(-12).forEach(x=>rep[x]=(rep[x]||0)+1);
  let tz=""; try{ tz=Intl.DateTimeFormat().resolvedOptions().timeZone||""; }catch{}
  return {tz,prefs:{about:P.about(),length:P.len(),level:P.niv(),project:c?.project||"",feedback:Object.entries(rep).sort((a,b)=>b[1]-a[1]).slice(0,3).map(x=>x[0]).join(" ; ")}};
}
/* Longues discussions : on n'envoie que la DERNIÈRE version de chaque script, les anciennes sont résumées */
const titreBloc=(avant,lang,code)=>{ const l=avant.split("\n").reverse().find(x=>/[\w]+[\/>][\s\w]|\.(lua|luau|html|js|py|css|json)\b|Script\b/.test(x))||""; const n=(l.match(/`([^`]+)`/)||l.match(/\*\*([^*]+)\*\*/)||(avant.trim().split("\n").pop()||"").match(/^[#\s]*(?:\*\*|`)([\w.-]{2,40})(?:\*\*|`)/)||[])[1]; if(n) return n.replace(/\s*\((Local|Module)?Script\)/i,"").split(/[\/>›]/).pop().trim(); return lang==="html"&&isGameCode(code)?"jeu html":""; };
function compacter(msgs){
  const vus=new Set(); const out=msgs.slice();
  for(let i=out.length-1;i>=0;i--){ const m=out[i]; if(m.role!=="assistant"||typeof m.content!=="string"||!m.content.includes("```")) continue;
    const ici=[]; let fin=0;
    const txt=m.content.replace(/```([\w+-]*)\n([\s\S]*?)```/g,(tout,lang,code,pos,src)=>{ lang=lang.toLowerCase(); const n=titreBloc(src.slice(Math.max(fin,pos-260),pos),lang,code); fin=pos+tout.length; if(!n||code.length<400) return tout; const k=lang+":"+n.toLowerCase(); if(vus.has(k)) return `[ancienne version de « ${n} » retirée : la version à jour est plus bas dans la discussion]`; ici.push(k); return tout; });
    ici.forEach(k=>vus.add(k)); if(txt!==m.content) out[i]={...m,content:txt}; }
  return out;
}
const forApi0=forApi; forApi=c=>{ const l=forApi0(c); return c.mode==="image"?l:compacter(l); };

/* ---------- Réponse coupée → l'IA continue toute seule et on recolle ---------- */
function recoller(a,b){
  const ouvert=(a.match(/```/g)||[]).length%2===1; b=b.replace(/^\s*\n/,"");
  if(ouvert) b=b.replace(/^\s*```[\w+-]*[ \t]*\n/,"");
  for(let n=Math.min(600,a.length,b.length);n>=16;n--) if(a.endsWith(b.slice(0,n))) return a+b.slice(n);
  const der=a.slice(a.lastIndexOf("\n")+1); // dernière ligne coupée puis réécrite en entier
  if(der.trim().length>=4&&b.trimStart().startsWith(der.trim())) return a.slice(0,a.length-der.length)+der.match(/^\s*/)[0]+b.trimStart();
  const mot=(a.match(/[\wÀ-ÿ]{3,}$/)||[])[0]; if(mot&&b.trimStart().startsWith(mot)) return a+b.trimStart().slice(mot.length); // dernier mot répété
  return a+b;
}
async function plusContinue(c,done,seg,setStatus,signal,extra){
  const m=done?.message, marque="\n\n*(réponse coupée par la connexion — écris « continue » pour la suite)*";
  if(!m||m.tool_calls?.length||!m.content||c.mode==="image") return;
  let txt=m.content.replace(marque,""), fin=done.finish, coupe=!!done.cut;
  for(let k=1;k<=4;k++){
    const ouvert=(txt.match(/```/g)||[]).length%2===1;
    if(!(fin==="length"||fin==="MAX_TOKENS"||coupe||ouvert)) break;
    setStatus(`Réponse longue : j'écris la suite (${k})…`); const st=Steps.add("Écrit la suite de la réponse");
    let suite="", d=null;
    try{
      const r=await apiFetch({method:"POST",headers:headers(),signal,body:JSON.stringify({...extra,...plusBody(c),messages:[...forApi(c),{role:"assistant",content:txt},{role:"user",content:"Ta réponse a été coupée. Continue EXACTEMENT au caractère où elle s'arrête : aucune introduction, aucune répétition"+(ouvert?", et tu es encore à l'intérieur du bloc de code (ne le rouvre pas, ferme-le quand il est fini).":".")}],mode:c.mode,tier,effort:effort==="max"?"normal":effort,lang:replyLang(),light:"auto",tools:[]})});
      if(r.ok&&r.body) d=await readLlmms(r,ev=>{ if(ev.t==="text"){ suite+=ev.v; seg.innerHTML=md(recoller(txt,suite)); toBottom(); } });
    }catch(e){ if(e.name==="AbortError"){ m.content=txt; throw e; } }
    Steps.end(st,!!suite.trim()); if(!suite.trim()) break;
    txt=recoller(txt,suite); fin=d?.finish; coupe=!d||!!d.cut; m.content=txt; done.cut=coupe;
  }
  seg.innerHTML=md(m.content);
}
/* ---------- IA gratuite saturée → on patiente et on réessaie tout seul ---------- */
const essais=new WeakMap();
async function plusAttente(err,c,setStatus,signal){
  if(!/satur|429|rate.?limit|quota|overload|surcharg/i.test(String(err||""))) return false;
  const cle=c.messages.at(-1); if(!cle) return false; const n=essais.get(cle)||0; if(n>=2) return false; essais.set(cle,n+1);
  for(let s=n?75:40;s>0;s--){ setStatus(`Beaucoup de monde en ce moment : nouvel essai dans ${s} s…`); await sleep(1000); if(signal?.aborted) throw Object.assign(new Error("stop"),{name:"AbortError"}); }
  return true;
}

/* ---------- Vérifications du code ---------- */
function jsLint(ans){ const out=[]; const re=/```html\s*\n([\s\S]*?)```/gi; let m;
  while((m=re.exec(ans))) for(const s of m[1].matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){ if(/\bsrc\s*=|type\s*=\s*["']?(module|application|text\/(?!javascript)|importmap|x-)/i.test(s[1])) continue; try{ new Function(s[2]); }catch(e){ if(e instanceof SyntaxError) out.push(`Erreur de syntaxe JavaScript (le script entier ne démarre pas) : ${e.message}`); } }
  return out; }
const gameTest0=gameTest; gameTest=async ans=>{ const s=jsLint(ans); return s.length?s:gameTest0(ans); };
const nettoyerLua=s=>s.replace(/--\[(=*)\[[\s\S]*?\]\1\]|--[^\n]*|\[(=*)\[[\s\S]*?\]\2\]|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/g,x=>x.startsWith("--")?"":'""');
const REGLES=[
  [/!=/,"« != » n'existe pas en Luau → « ~= »."],[/&&|\|\|/,"« && » / « || » n'existent pas en Luau → « and » / « or »."],[/\b(null|undefined)\b/,"« null / undefined » n'existent pas en Luau → « nil »."],
  [/(^|\n)\s*(let|var)\s+[A-Za-z_]\w*\s*=/,"« let / var » n'existent pas en Luau → « local »."],[/\w\+\+/,"« ++ » n'existe pas en Luau → « += 1 »."],
  [/:SetPrimaryPartCFrame\s*\(/,"SetPrimaryPartCFrame est obsolète → Model:PivotTo()."],[/:FindPartOnRay\w*\s*\(/,"FindPartOnRay est obsolète → workspace:Raycast()."],
  [/[Hh]umanoid:LoadAnimation\s*\(/,"Humanoid:LoadAnimation est obsolète → Animator:LoadAnimation."],[/\.(Velocity|RotVelocity)\s*=/,".Velocity est obsolète → AssemblyLinearVelocity / AssemblyAngularVelocity."],
  [/:InvokeClient\s*\(/,"InvokeClient peut bloquer le serveur pour toujours si le joueur quitte → FireClient."],[/(^|[^.\w])tick\s*\(/,"tick() est obsolète → os.clock() pour une durée, os.time() pour une date."],[/\bloadstring\s*\(/,"loadstring est désactivé dans un vrai jeu → n'en dépends pas."]
];
function plusLint(ans){ const out=[], blocs=[]; const re=/```(lua|luau)\s*\n([\s\S]*?)```/gi; let m,n=0;
  while((m=re.exec(ans))) blocs.push({brut:m[2],src:nettoyerLua(m[2]),n:++n});
  let avant=""; try{ avant=(conv()?.messages||[]).filter(x=>x.role==="assistant").map(x=>x.content||"").join("\n"); }catch{}
  for(const b of blocs){ REGLES.forEach(([r,t])=>{ if(r.test(b.src)) out.push(`[bloc ${b.n}] ${t}`); });
    for(const v of b.brut.matchAll(/local\s+(\w+)\s*(?::[^=\n]+)?=\s*[^\n]*WaitForChild\(\s*["']([^"']+)["']/g)){ if(!new RegExp("\\b"+v[1]+"(:FireServer|:InvokeServer|\\.OnClientEvent)").test(b.brut)) continue;
      const nom='["\'`]?\\b'+v[2].replace(/[^\w]/g,"\\$&")+"\\b"; const ailleurs=ans.replace(b.brut,""); if(!new RegExp(nom).test(ailleurs)&&!new RegExp(nom).test(avant.replace(b.brut,""))) out.push(`[bloc ${b.n}] le client attend « ${v[2]} » mais aucun script ne le crée → le jeu restera bloqué (crée le RemoteEvent côté serveur, ou indique où le mettre).`); } }
  return out; }
const luauLint0=luauLint; luauLint=ans=>[...new Set([...luauLint0(ans),...plusLint(ans)])].slice(0,20);

/* ---------- Blocs de code : couleurs, repli, téléchargement, comparaison ---------- */
const MOTS={lua:"and break continue do else elseif end false for function if in local nil not or repeat return then true type export until while self",js:"async await break case catch class const continue default delete do else export extends false finally for from function if import in instanceof let new null of return static super switch this throw true try typeof undefined var void while yield",py:"and as async await break class continue def del elif else except False finally for from if import in is lambda None not or pass raise return self True try while with yield"};
MOTS.luau=MOTS.lua; MOTS.javascript=MOTS.ts=MOTS.typescript=MOTS.tsx=MOTS.jsx=MOTS.html=MOTS.js; MOTS.python=MOTS.py; const JEUX={}; for(const k in MOTS) JEUX[k]=new Set(MOTS[k].split(" "));
function colorer(code,lang){ const mots=JEUX[lang]; if(!mots||code.length>150000) return null;
  const com=lang.startsWith("lu")?"--\\[(?:=*)\\[[\\s\\S]*?\\]=*\\]|--[^\\n]*":lang.startsWith("py")?"#[^\\n]*":"\\/\\*[\\s\\S]*?\\*\\/|(?<!:)\\/\\/[^\\n]*|<!--[\\s\\S]*?-->";
  const re=new RegExp(`(${com})|("(?:\\\\.|[^"\\\\\\n])*"|'(?:\\\\.|[^'\\\\\\n])*'|\`(?:\\\\.|[^\`\\\\])*\`)|(\\b\\d[\\d_.]*\\b)|([A-Za-z_]\\w*)(?=(\\s*\\()?)`,"g"); let out="", i=0, m;
  while((m=re.exec(code))){ const k=m[1]?"hc":m[2]?"hs":m[3]?"hn":mots.has(m[4])?"hk":m[5]?"hf":""; if(!k) continue; out+=esc(code.slice(i,m.index))+`<span class="${k}">${esc(m[0])}</span>`; i=m.index+m[0].length; }
  return out+esc(code.slice(i)); }
function diffLignes(a,b){ a=a.split("\n"); b=b.split("\n"); let d=0,fa=a.length,fb=b.length; while(d<fa&&d<fb&&a[d]===b[d]) d++; while(fa>d&&fb>d&&a[fa-1]===b[fb-1]){ fa--; fb--; }
  const x=a.slice(d,fa), y=b.slice(d,fb), out=a.slice(0,d).map(l=>[" ",l]);
  if(x.length*y.length>4e6) out.push(...x.map(l=>["-",l]),...y.map(l=>["+",l]));
  else { const W=y.length+1, T=new Uint16Array((x.length+1)*W); for(let i=x.length-1;i>=0;i--) for(let j=y.length-1;j>=0;j--) T[i*W+j]=x[i]===y[j]?T[(i+1)*W+j+1]+1:Math.max(T[(i+1)*W+j],T[i*W+j+1]);
    let i=0,j=0; while(i<x.length||j<y.length){ if(i<x.length&&j<y.length&&x[i]===y[j]){ out.push([" ",x[i]]); i++; j++; } else if(i<x.length&&(j>=y.length||T[(i+1)*W+j]>=T[i*W+j+1])) out.push(["-",x[i++]]); else out.push(["+",y[j++]]); } }
  return out.concat(a.slice(fa).map(l=>[" ",l])); }
function vueDiff(a,b){ const L=diffLignes(a,b), g=new Set(); L.forEach((l,i)=>{ if(l[0]!==" ") for(let k=-2;k<=2;k++) g.add(i+k); }); let h="", saut=false;
  L.forEach((l,i)=>{ if(!g.has(i)){ if(!saut) h+='<div class="g">⋯</div>'; saut=true; return; } saut=false; h+=`<div class="${l[0]==="+"?"a":l[0]==="-"?"d":""}">${l[0]} ${esc(l[1])}</div>`; });
  return {html:h,plus:L.filter(l=>l[0]==="+").length,moins:L.filter(l=>l[0]==="-").length}; }
function decorer(){
  const vus=new Map();
  thread.querySelectorAll(".row .av.b").forEach(av=>av.closest(".row").querySelectorAll(".txt .pre").forEach(p=>{
    if(p.closest("details")) return; const codeEl=p.querySelector("pre code"); if(!codeEl) return; const code=codeEl.textContent, lang=(p.querySelector(".head span")?.textContent||"").toLowerCase();
    let av2=""; for(let q=p.previousElementSibling,k=0;q&&k<3&&!q.classList.contains("pre");q=q.previousElementSibling,k++) av2=[...q.querySelectorAll("code,strong")].map(x=>"`"+x.textContent+"`").join(" ")+" "+q.textContent+"\n"+av2;
    const nom=titreBloc(av2,lang,code), cle=lang+":"+nom.toLowerCase(), prec=nom?vus.get(cle):null; if(nom) vus.set(cle,code);
    if(p.dataset.plus) return; p.dataset.plus="1"; const btns=p.querySelector(".hbtns"), copie=btns?.querySelector("[data-copy]"); if(!btns) return;
    const c=colorer(code,lang); if(c!=null) codeEl.innerHTML=c;
    const dl=el("button","","⬇"); dl.type="button"; dl.title="Télécharger"; dl.setAttribute("aria-label","Télécharger ce code"); dl.onclick=async()=>{ const ext=EXT[lang]||"txt", b=(nom||"code").replace(/\.\w{1,5}$/,"").replace(/[^\wÀ-ÿ.-]+/g,"_").slice(0,40)||"code"; dl.textContent=await saveFile(`${b}.${ext}`,new Blob([code],{type:"text/plain"}))?"✓":"✗"; setTimeout(()=>dl.textContent="⬇",1500); }; btns.insertBefore(dl,copie);
    if(prec&&prec!==code){ const b=el("button","","↔ Changements"); b.type="button"; let vue=null; b.onclick=()=>{ const pr=p.querySelector("pre"); if(vue){ vue.remove(); vue=null; pr.hidden=false; b.textContent="↔ Changements"; return; } const r=vueDiff(prec,code); vue=el("div","diff",r.html); pr.hidden=true; pr.after(vue); b.textContent=`Voir le code (+${r.plus} −${r.moins})`; }; btns.insertBefore(b,copie); }
    const n=code.split("\n").length; if(n>45){ const pr=p.querySelector("pre"); pr.classList.add("plie"); const b=el("button","deplier"); b.type="button"; const maj=()=>b.textContent=pr.classList.contains("plie")?`Afficher les ${n} lignes`:"Replier"; b.onclick=()=>{ pr.classList.toggle("plie"); maj(); }; maj(); p.append(b); }
  }));
}
/* Export Roblox Studio : tous les scripts dans un seul fichier .rbxmx, chacun dans son dossier */
function rbxmx(c){
  const X=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,"").replace(/[&<>"]/g,k=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[k]));
  const racine={d:new Map(),s:new Map()}; let n=0, i=0;
  for(const m of c.messages){ if(m.role!=="assistant"||!m.content) continue; const re=/```(?:lua|luau)[^\n]*\n([\s\S]*?)```/gi; let k,fin=0;
    while((k=re.exec(m.content))){ const ctx=m.content.slice(Math.max(fin,k.index-500),k.index).split("\n").slice(-5).join("\n"); fin=k.index+k[0].length; const j=installerFor(k[1],ctx,i++);
      const ch=j.kind==="script"?j.path:["À lancer dans la barre de commande"], nom=j.kind==="script"?j.name:"Construction_"+i; let d=racine; for(const x of ch){ if(!d.d.has(x)) d.d.set(x,{d:new Map(),s:new Map()}); d=d.d.get(x); } d.s.set(nom,{cls:j.cls||"Script",code:k[1],off:j.kind!=="script"}); } }
  const ecrire=(d,nom)=>`<Item class="Folder" referent="R${n++}"><Properties><string name="Name">${X(nom)}</string></Properties>${[...d.d].map(([x,v])=>ecrire(v,x)).join("")}${[...d.s].map(([x,v])=>`<Item class="${v.cls}" referent="R${n++}"><Properties>${v.off?'<bool name="Disabled">true</bool>':""}<string name="Name">${X(x)}</string><ProtectedString name="Source">${X(v.code)}</ProtectedString></Properties></Item>`).join("")}</Item>`;
  if(!racine.d.size) return null; return `<roblox version="4">${ecrire(racine,"llmms ia - "+(c.title||"jeu"))}</roblox>`;
}
const drawFiles0=drawFiles; drawFiles=()=>{ drawFiles0(); $("rbxBtn")?.remove(); const c=conv(); if(fTab!=="code"||!c||!c.messages.some(m=>m.role==="assistant"&&/```(lua|luau)\b/i.test(m.content||""))) return;
  const w=el("div","fitem",`<div class="fn">📦 Tout pour Roblox Studio</div><div class="fm">Un seul fichier avec tous les scripts à jour. Dans Studio : clic droit sur Workspace, « Insert from File… », puis glisse chaque script dans le service du même nom.</div><div class="fa"><button type="button" class="pv">Télécharger le .rbxmx</button></div>`); w.id="rbxBtn";
  w.querySelector("button").onclick=async e=>{ const x=rbxmx(c); e.target.textContent=x&&await saveFile("llmms-ia-studio.rbxmx",new Blob([x],{type:"application/xml"}))?"Téléchargé ✓":"Impossible ici"; }; $("filesList").prepend(w); };

/* ---------- Fichiers texte joints (.lua, .txt, .json…) ---------- */
const TXT=/\.(lua|luau|txt|md|json|csv|html?|css|jsx?|tsx?|py|xml|rbxmx|rbxlx|log|ya?ml|ini|cfg|sql|java|cs|c|cpp|h|sh|bat|svg)$/i;
$("file").accept="image/*,video/*,.lua,.luau,.txt,.md,.json,.csv,.html,.css,.js,.ts,.jsx,.tsx,.py,.xml,.rbxmx,.rbxlx,.log,.yml,.yaml,.ini,.sql,.java,.cs,.c,.cpp,.h,.sh,.bat,text/*";
$("pick").title="Ajouter une image, une vidéo ou un fichier"; $("pick").setAttribute("aria-label",$("pick").title);
const addFiles0=addFiles; addFiles=files=>{ const med=[];
  for(const f of files){ if(/^(image|video)\//.test(f.type)&&!/\.svg$/i.test(f.name)){ med.push(f); continue; }
    if(!TXT.test(f.name)&&!/^text\//.test(f.type)){ toastP(`« ${f.name} » : je lis les images, les vidéos et les fichiers texte ou code.`); continue; }
    if(textFiles.length>=8){ toastP("8 fichiers maximum par message."); break; }
    f.text().then(s=>{ if(s.includes("\u0000")){ toastP(`« ${f.name} » n'est pas un fichier texte.`); return; } const reste=120000-textFiles.reduce((n,x)=>n+x.txt.length,0); if(reste<200){ toastP("Trop de texte d'un coup : envoie ce fichier dans un autre message."); return; } const coupe=s.length>reste; textFiles.push({name:f.name.replace(/[\[\]\n]/g," "),txt:coupe?s.slice(0,reste)+"\n…(fichier coupé ici)":s}); if(coupe) toastP(`« ${f.name} » est très long : je lis seulement le début.`); drawAtt(); }).catch(()=>toastP(`Impossible de lire « ${f.name} ».`)); }
  if(med.length) addFiles0(med); };
const drawAtt0=drawAtt; drawAtt=()=>{ drawAtt0(); textFiles.forEach((f,i)=>{ const d=el("div","it",`<span aria-hidden="true">📄</span><span class="nm">${esc(f.name)}</span><button class="x" type="button" aria-label="Retirer">×</button>`); d.querySelector(".x").onclick=()=>{ textFiles.splice(i,1); drawAtt(); }; $("att").append(d); }); };
const userRow0=userRow; userRow=(text,media)=>{ const noms=[...String(text).matchAll(/\[Fichier joint : ([^\]]*)\]/g)].map(m=>m[1]); userRow0(sansFichiers(text),media); if(noms.length){ const tx=[...thread.querySelectorAll(".txt.user")].pop(); tx.prepend(...noms.map(n=>{ const s=el("span","fj"); s.textContent="📄 "+n; return s; })); } };

/* ---------- Modèle automatique ---------- */
function choisirTier(txt,m){ const x=sansFichiers(txt).toLowerCase(); if(m==="image") return tier==="dessin"?"dessin":"5.5"; if(m==="roblox") return "studio"; if(m==="dev") return "5.5";
  if(/roblox|luau|studio|script lua/.test(x)) return "5"; if(isGameReq({messages:[{role:"user",content:txt}]})) return "5.5";
  if(/\b(tradui[ts]?|traduire|traduction|translate)\b|en (anglais|espagnol|allemand|italien)\b/.test(x)) return "traduction";
  if(/\b(équation|théorème|pythagore|thalès|fonction affine|dérivée|fraction|probabilité|aire|périmètre)s?\b|\d\s*[x×*+÷/]\s*\d.*=/.test(x)) return "maths";
  if(/\b(exercice|devoir|leçon|brevet|contrôle|dissertation|révis\w*)s?\b/.test(x)) return "devoirs"; if(/\b(rédige|rédaction|histoire|poème|lettre|scénario|discours)\b/.test(x)) return "ecriture";
  if(/\b(idées?|concept|nom (de|pour)|trouve[- ]moi un nom)\b/.test(x)) return "idees"; if(/\b(actu\w*|aujourd'hui|dernière?s? (info|nouvelle)s?|prix de|sorti[er]?|météo|score)\b/.test(x)) return "recherche"; return "5.5"; }
const modelUI0=modelUI; modelUI=()=>{ modelUI0(); const m=$("mmenu"), b=el("button",autoTier?"on":"",`<span class="ic">✨</span><span><div class="nm">Auto</div><div class="ds">Choisit le bon modèle à chaque message</div></span><span class="ck">✓</span>`); b.type="button"; b.setAttribute("role","option"); b.setAttribute("aria-selected",String(autoTier));
  b.onclick=e=>{ e.stopPropagation(); setAuto(true); closeModels(); input.focus(); }; m.querySelector(".hd").after(b); if(autoTier){ m.querySelectorAll("[data-tier].on").forEach(x=>{ x.classList.remove("on"); x.setAttribute("aria-selected","false"); }); $("modelLbl").textContent="Auto · "+tierName(tier); } };
function setAuto(v){ autoTier=v; store.set("llmms3-autotier",v); modelUI(); }
$("mmenu").addEventListener("click",e=>{ if(e.target.closest("[data-tier]")&&autoTier){ autoTier=false; store.set("llmms3-autotier",false); } },true);

/* ---------- Envoi : mémoire, fichiers, modification, file d'attente ---------- */
function retenir(txt){ let m=txt.match(/^(?:retiens(?: bien)?|souviens[- ]toi|rappelle[- ]toi|mémorise|note(?: bien)?)\s*(?:que |qu['’]|:\s*)([\s\S]{3,400})$/i);
  if(m){ const l=m[1].trim().replace(/\s+/g," "); store.set("llmms3-about",(P.about()+"\n- "+l).trim().slice(-2000)); note(`🧠 C'est retenu pour toutes tes discussions : ${l}`,"ok"); return true; }
  m=txt.match(/^oublie(?: que| qu['’]|\s*:)\s*([\s\S]{3,300})$/i);
  if(m){ const n=s=>s.toLowerCase().replace(/^[-\s]+/,"").replace(/[.\s]+$/,""), l=P.about().split("\n"), r=l.filter(x=>!(n(x)&&(n(x).includes(n(m[1]))||n(m[1]).includes(n(x))))); if(r.length!==l.length){ store.set("llmms3-about",r.join("\n")); note("🧠 C'est oublié.","ok"); return true; } }
  return false; }
const send0=send; send=async function(){
  if(busy) return plusQueue(); let txt=input.value.trim(); fermerCmds();
  if(txt&&!textFiles.length&&!attachments.length&&retenir(txt)){ input.value=""; grow(); brouillon(); return; }
  if(!txt&&!textFiles.length&&!attachments.length&&!voiceNote) return;
  if(edition){ const e=edition; edition=null; drawFile(); if(conv()===e.c&&e.c.messages[e.i]===e.m){ e.c.messages.splice(e.i); save(); render(); } }
  if(autoTier){ let t2=choisirTier(txt,mode); if(t2==="studio"&&mode!=="roblox") t2="5"; tier=t2; modelUI(); save(); }
  if(textFiles.length){ const f=textFiles.splice(0); input.value=(txt||"Lis ce fichier et dis-moi ce que tu en penses.")+f.map(x=>`\n\n[Fichier joint : ${x.name}]\n${x.txt.replace(/\[\/Fichier\]/g,"[/ Fichier]")}\n[/Fichier]`).join(""); }
  store.del("llmms3-brouillon"); return send0(); };
function plusQueue(){ const v=input.value.trim(); if(!v) return false; if(textFiles.length||attachments.length){ toastP("Attends la fin de la réponse pour envoyer des fichiers."); return true; } file.push({conv:curId,txt:v}); input.value=""; grow(); brouillon(); drawFile(); majEnvoi(); return true; }
const zoneFile=el("div","file"); form.before(zoneFile);
function drawFile(){ zoneFile.innerHTML=""; const ligne=(t,b,fn)=>{ const d=el("div","q"), s=el("span"), x=el("button"); s.textContent=t; x.type="button"; x.textContent=b; x.onclick=fn; d.append(s,x); zoneFile.append(d); };
  if(edition) ligne("✏️ Tu modifies un message : la suite sera remplacée","Annuler",()=>{ edition=null; input.value=""; attachments.length=0; drawAtt(); grow(); drawFile(); });
  file.forEach((f,i)=>{ if(f.conv===curId) ligne("⏳ Ensuite : "+f.txt,"Retirer",()=>{ file.splice(i,1); drawFile(); }); }); }
function suivant(){ if(busy) return; const i=file.findIndex(f=>f.conv===curId); if(i<0||input.value.trim()||edition) return; const [f]=file.splice(i,1); drawFile(); input.value=f.txt; send(); }
const FLECHE='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
function majEnvoi(){ setSend(); if(busy&&input.value.trim()){ sendBtn.innerHTML=FLECHE; sendBtn.setAttribute("aria-label","Envoyer ensuite"); } }
input.addEventListener("input",()=>{ if(busy) majEnvoi(); });
const titre0=document.title;
document.addEventListener("visibilitychange",()=>{ if(!document.hidden) document.title=titre0; });
function apresReponse(c,annule){
  if(conv()===c){ try{ addActs(c); suites(c); decorer(); improveUI2(c); }catch(e){ console.error(e); } }
  if(document.hidden&&!annule){ document.title="✅ Réponse prête — llmms ia"; if(store.get("llmms3-notif",false)&&window.Notification?.permission==="granted"){ try{ new Notification("llmms ia",{body:"Ta réponse est prête : "+(c.title||""),icon:"/icon-192.png",tag:"llmms"}); }catch{ navigator.serviceWorker?.ready?.then(r=>r.showNotification("llmms ia",{body:"Ta réponse est prête"})).catch(()=>{}); } } }
  if(annule){ const f=file.filter(x=>x.conv===c.id); if(f.length){ file=file.filter(x=>x.conv!==c.id); if(!input.value.trim()){ input.value=f.map(x=>x.txt).join("\n"); grow(); } drawFile(); } } else setTimeout(suivant,300); }
function improveUI2(c){ if(!thread.querySelector(".row:last-child .improve")) improveUI(c); }
const emballer=fn=>async(c,...a)=>{ const p=fn(c,...a), k=ctl; try{ return await p; }finally{ apresReponse(c,!!k?.signal.aborted); } };
runAgent=emballer(runAgent); runHomework=emballer(runHomework);

/* ---------- Boutons sous les messages ---------- */
function groupes(c){ const g=[]; let bot=null; c.messages.forEach((m,i)=>{ if(m.role==="user"&&!m._auto){ bot=null; g.push({u:true,m,i}); } else if(m.role==="user"||m.role==="assistant"){ if(!bot){ bot={u:false,i,fin:i,m:null}; g.push(bot); } bot.fin=i; if(m.role==="assistant"&&(m.content||"").trim()) bot.m=m; } }); return g; }
function refaire(c,t2){ if(busy) return; let j=c.messages.length-1; while(j>=0&&(c.messages[j].role!=="user"||c.messages[j]._auto)) j--; if(j<0) return; const anc=c.messages.splice(j+1); if(t2){ setAuto(false); tier=t2; modelUI(); } save(); render(); toastP("Je refais la réponse.","Garder l'ancienne",()=>{ ctl?.abort(); setTimeout(()=>{ c.messages.splice(j+1,Infinity,...anc); save(); render(); },300); }); runAgent(c); }
const RAISONS=["trop long","trop court","le code ne marchait pas","ce n'était pas ce qu'il demandait","trop compliqué à comprendre"];
addActs=function(c){ const rows=[...thread.children].filter(x=>x.classList.contains("row")), G=groupes(c); if(rows.length!==G.length) return;
  rows.forEach((r,k)=>{ const g=G[k], tx=r.querySelector(".txt"), der=k===rows.length-1; if(!tx) return;
    if(g.u){ if(r.querySelector(".uacts")) return; const d=el("div","uacts",'<button type="button" data-a="mod">✏️ Modifier</button><button type="button" data-a="cop">Copier</button>'); tx.after(d); d.onclick=async e=>{ const a=e.target.closest("button")?.dataset.a; if(a==="cop"){ try{ await navigator.clipboard.writeText(textOf(g.m.content)); e.target.textContent="Copié ✓"; setTimeout(()=>e.target.textContent="Copier",1400); }catch{} } if(a==="mod"&&!busy) modifier(c,g); }; return; }
    r.querySelector(".ansacts")?.remove(); if(!g.m) return; const m=g.m;
    const d=el("div","ansacts",`<button type="button" data-a="speak">🔊 Écouter</button><button type="button" data-a="copy">📋 Copier</button>${der?'<button type="button" data-a="redo">↻ Refaire</button>':""}<button type="button" data-a="up" aria-label="Bonne réponse" class="${m._fb===1?"on":""}">👍</button><button type="button" data-a="down" aria-label="Mauvaise réponse" class="${m._fb===-1?"on":""}">👎</button><button type="button" data-a="plus" aria-expanded="false">⋯ Plus</button><div class="plusacts" hidden></div>`);
    tx.append(d); const z=d.querySelector(".plusacts"); const montrer=(html)=>{ z.innerHTML=html; z.hidden=false; z.scrollIntoView({block:"nearest"}); };
    d.onclick=async e=>{ const b=e.target.closest("button"); if(!b) return; const a=b.dataset.a;
      if(a==="speak") speak(m.content,b);
      else if(a==="copy"){ try{ await navigator.clipboard.writeText(m.content); b.textContent="✓ Copié"; setTimeout(()=>b.textContent="📋 Copier",1500); }catch{} }
      else if(a==="up"||a==="down"){ m._fb=a==="up"?1:-1; save(); d.querySelectorAll('[data-a="up"],[data-a="down"]').forEach(x=>x.classList.toggle("on",x===b)); if(a==="down") montrer(RAISONS.map((x,i)=>`<button type="button" data-r="${i}">${esc(x[0].toUpperCase()+x.slice(1))}</button>`).join("")); else z.hidden=true; }
      else if(b.dataset.r){ store.set("llmms3-reproches",[...P.rep(),RAISONS[+b.dataset.r]].slice(-30)); z.hidden=true; toastP("Noté, j'en tiens compte dès la prochaine réponse."); }
      else if(a==="plus"){ if(!z.hidden){ z.hidden=true; b.setAttribute("aria-expanded","false"); return; } b.setAttribute("aria-expanded","true"); montrer((der?'<button type="button" data-t="0">✂️ Plus court</button><button type="button" data-t="1">🔍 Plus détaillé</button><button type="button" data-t="2">🧒 Plus simple</button><button type="button" data-a="autre">🔀 Autre modèle</button>':"")+(der&&window.duel?'<button type="button" data-a="duel">⚔️ Duel à l\'aveugle</button>':"")+'<button type="button" data-a="branche">🌿 Continuer dans une copie</button>'); }
      else if(b.dataset.t&&!busy) sendText(["Refais ta dernière réponse en beaucoup plus court, en gardant l'essentiel.","Développe ta dernière réponse : plus de détails, des exemples concrets et les pièges à éviter.","Réexplique ta dernière réponse avec des mots très simples et un exemple, comme à quelqu'un qui débute."][+b.dataset.t]);
      else if(a==="duel"){ z.hidden=true; duel(c); } else if(a==="autre") montrer(["5.5","4","3","propria","studio"].filter(x=>x!==m._tag&&(x!=="studio"||c.mode==="roblox")).map(x=>`<button type="button" data-m="${x}">llmms ia ${esc(tierName(x))}</button>`).join(""));
      else if(b.dataset.m) refaire(c,b.dataset.m); else if(a==="redo") refaire(c);
      else if(a==="branche"&&!busy){ const n=JSON.parse(JSON.stringify({...c,id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),title:("🌿 "+c.title.replace(/^🌿 /,"")).slice(0,60),messages:c.messages.slice(0,g.fin+1),t:Date.now(),pin:false,_job:undefined,_running:false,_resume:false})); convs.unshift(n); curId=n.id; save(); render(); drawRecents(); toastP("Copie créée : l'originale n'a pas bougé."); } }; }); };
function modifier(c,g){ const m=g.m; edition={c,i:g.i,m}; attachments.length=0; const T=textOf(m.content); input.value=sansFichiers(T).replace(/\n\n\[Vidéo[\s\S]*$/,"").replace(/\n\n\((?:Image précédente)[\s\S]*$/,"").replace(/\n\n\[(?:Style demandé|Message vocal joint)[\s\S]*$/,"").trim();
  textFiles=[...T.matchAll(/\[Fichier joint : ([^\]]*)\]\n([\s\S]*?)\n\[\/Fichier\]/g)].map(x=>({name:x[1],txt:x[2]}));
  if(Array.isArray(m.content)&&!m._video&&c.mode!=="image") m.content.filter(p=>p.type==="image_url").forEach((p,i)=>attachments.push({kind:"image",name:"image "+(i+1),frames:[p.image_url.url],thumb:p.image_url.url,info:"",ready:Promise.resolve()}));
  drawAtt(); drawFile(); grow(); input.focus(); }
function suites(c){ thread.querySelectorAll(".suites").forEach(x=>x.remove()); const m=c?.messages.at(-1); if(busy||!m||m.role!=="assistant"||!(m.content||"").trim()||c.mode==="image") return; const x=m.content; let s;
  if(/```html/i.test(x)&&lastGameCode(c)) return; const u=textOf([...c.messages].reverse().find(y=>y.role==="user"&&!y._auto)?.content||"");
  if(/```(lua|luau)\b/i.test(x)) s=/erreur|bug|marche pas|error/i.test(u)?["Ça ne marche toujours pas, voici ce que dit la console : ","Explique-moi pourquoi ça plantait","Vérifie qu'il n'y a pas d'autre bug dans ces scripts"]:["Comment je teste ça dans Studio, étape par étape ?","Rends l'interface plus belle et adaptée au mobile","Vérifie la sécurité contre les tricheurs"];
  else if(/```/.test(x)) s=["Explique ce code simplement","Améliore ce code","Comment je l'utilise ?"]; else if(x.length>500) s=["Résume en 3 points","Donne-moi un exemple concret","Par quoi je commence ?"]; else return;
  const r=[...thread.querySelectorAll(".row")].pop()?.querySelector(".txt"); if(!r) return; const d=el("div","suites"); s.forEach(q=>{ const b=el("button"); b.type="button"; b.textContent=q.replace(/ : $/,"…"); b.onclick=()=>{ if(/ : $/.test(q)){ input.value=q; grow(); input.focus(); } else sendText(q); }; d.append(b); }); r.append(d); }
const render0=render; render=()=>{ render0(); decorer(); suites(conv()); drawFile(); };

/* ---------- Discussions : épingler, renommer, supprimer avec retour ---------- */
let menuConv=null;
function supprimer(ids){ const s=new Set(ids), av=convs, cur=curId; convs=convs.filter(c=>!s.has(c.id)); if(s.has(curId)) curId=null; save(); drawRecents(); render(); toastP(ids.length>1?"Discussions effacées.":"Discussion supprimée.","Annuler",()=>{ const l=new Set(convs.map(c=>c.id)); convs=[...convs,...av.filter(c=>!l.has(c.id))]; if(!conv()) curId=cur; save(); drawRecents(); render(); }); }
drawRecents=function(){ const box=$("recents"); box.innerHTML=""; const list=convs.filter(c=>c.messages.length&&(!filter||(c.title+" "+c.messages.map(m=>textOf(m.content)).join(" ")).toLowerCase().includes(filter)));
  if(!list.length){ box.innerHTML=`<div class="none">${esc(filter?t("noRes"):t("none"))}</div>`; return; }
  list.sort((a,b)=>(!!b.pin)-(!!a.pin)||b.t-a.t).forEach(c=>{ const b=el("button","r"+(c.id===curId?" on":""),`<span>${c.pin?"📌 ":""}${esc(c.title)}</span><i class="plusm" role="button" aria-label="Options">⋯</i>`); b.type="button";
    b.onclick=e=>{ if(e.target.closest(".plusm")){ menuConv=menuConv===c.id?null:c.id; drawRecents(); return; } if(busy) return; curId=c.id; edition=null; setMode(c.mode||"chat"); render(); drawRecents(); closeSide(); }; box.append(b);
    if(menuConv===c.id){ const d=el("div","rm",`<button type="button" data-x="pin">${c.pin?"Désépingler":"📌 Épingler"}</button><button type="button" data-x="nom">✏️ Renommer</button><button type="button" data-x="sup" class="danger">Supprimer</button>`); d.onclick=e=>{ const x=e.target.dataset.x; if(!x) return; menuConv=null; if(x==="pin") c.pin=!c.pin; if(x==="nom"){ const n=prompt("Nouveau nom de la discussion",c.title); if(n&&n.trim()) c.title=n.trim().slice(0,60); } if(x==="sup"){ if(busy&&c.id===curId) ctl?.abort(); supprimer([c.id]); return; } save(); drawRecents(); }; box.append(d); } }); };
$("clearAll").onclick=()=>{ $("menu").classList.remove("open"); if(!convs.length||!confirm("Effacer toutes tes discussions ?")) return; if(busy) ctl?.abort(); supprimer(convs.map(c=>c.id)); };
/* Sauvegarde complète dans un fichier */
const CLES=["llmms3-about","llmms3-len","llmms3-niv","llmms3-prompts","llmms3-reproches"];
function restaurer(o){ if(!o||o.app!=="llmms-ia"||!Array.isArray(o.convs)) throw 0; const l=new Set(convs.map(c=>c.id)); let n=0; const str=(s,k)=>String(s??"").slice(0,k);
  for(const c of o.convs.slice(0,60)){ if(!c||!/^[\w-]{4,40}$/.test(c.id)||l.has(c.id)||!Array.isArray(c.messages)) continue; const ms=c.messages.filter(m=>m&&["user","assistant","tool"].includes(m.role)).map(m=>{ const r={role:m.role,content:typeof m.content==="string"?m.content:m.content==null?null:textOf(m.content)}; if(m.role==="tool") r.tool_call_id=str(m.tool_call_id,80); if(Array.isArray(m.tool_calls)) r.tool_calls=m.tool_calls.map(x=>({id:str(x?.id,80),type:"function",function:{name:str(x?.function?.name,80),arguments:str(x?.function?.arguments,2e5)}})); if(m._auto) r._auto=true; if(TIER_KEYS.has(m._tag)||m._tag==="Image") r._tag=m._tag; if(Number.isFinite(m._secs)) r._secs=m._secs; if(Array.isArray(m._images)) r._images=m._images.filter(u=>/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(u)); return r; });
    convs.push({id:c.id,title:str(c.title,60)||"Discussion",mode:["chat","dev","roblox","image"].includes(c.mode)?c.mode:"chat",messages:ms,t:Number(c.t)||Date.now(),pin:!!c.pin,project:str(c.project,4000)}); n++; }
  const p=o.prefs||{}; if(typeof p["llmms3-about"]==="string"&&!P.about()) store.set("llmms3-about",p["llmms3-about"].slice(0,2000)); if(Array.isArray(p["llmms3-prompts"])) store.set("llmms3-prompts",[...new Set([...P.prompts(),...p["llmms3-prompts"].filter(x=>typeof x==="string").map(x=>x.slice(0,4000))])].slice(0,40)); return n; }
{ const a=el("button","","💾 Sauvegarder toutes mes discussions"), b=el("button","","📂 Restaurer une sauvegarde"), f=el("input"); a.type=b.type="button"; f.type="file"; f.accept=".json,application/json"; f.hidden=true; $("exportChat").after(a,b,f);
  a.onclick=async()=>{ const o={app:"llmms-ia",v:1,date:new Date().toISOString(),convs,prefs:Object.fromEntries(CLES.map(k=>[k,store.get(k,null)]))}; toastP(await saveFile(`llmms-ia-sauvegarde-${new Date().toISOString().slice(0,10)}.json`,new Blob([JSON.stringify(o)],{type:"application/json"}))?"Sauvegarde téléchargée.":"Téléchargement impossible ici."); };
  b.onclick=()=>f.click(); f.onclick=e=>e.stopPropagation(); f.onchange=async()=>{ try{ const n=restaurer(JSON.parse(await f.files[0].text())); save(); drawRecents(); toastP(n?`${n} discussion${n>1?"s":""} restaurée${n>1?"s":""}.`:"Tout était déjà là."); }catch{ toastP("Ce fichier n'est pas une sauvegarde llmms ia."); } f.value=""; }; }

/* ---------- Barre au-dessus du message : prompts, amélioration, fiche projet ---------- */
const PRETS=[["bug","🔧 Réparer un bug","Mon jeu a un bug. Ce qui se passe : \nCe qui devrait se passer : \nErreur de la console (F9) : "],["idees","💡 10 idées de jeux","Donne-moi 10 idées de jeux Roblox originales, classées de la plus facile à la plus dure à créer, avec ce qui ferait revenir les joueurs."],["vol","🥷 Jeu de vol complet","Crée un jeu Roblox complet où on achète des objets sur un tapis, ils rapportent de l'argent dans notre base et on peut voler ceux des autres : bases, tapis, raretés, vol, verrou, rebirth, sauvegarde et interface."],["sauvegarde","💾 Système de sauvegarde","Ajoute un système de sauvegarde fiable à mon jeu Roblox : argent, inventaire et rebirths, sans perte si Roblox plante."],["boutique","🛒 Boutique Game Pass","Crée une boutique Roblox avec Game Pass et produits : interface moderne, achats sécurisés et un module Config pour mettre mes identifiants."],["admin","👑 Panneau admin","Crée un panneau admin sécurisé pour mon jeu Roblox : donner de l'argent, téléporter, annonce, kick, lancer un event."],["event","⚡ Event en direct","Crée un système d'events pour mon jeu Roblox, que je lance depuis un panneau admin, avec bannière et chrono pour tous les joueurs."],["opti","🚀 Enlever le lag","Mon jeu Roblox lag. Analyse mes scripts, dis-moi ce qui ralentit, du plus grave au moins grave, et donne les versions corrigées : "],["relis","🔎 Relire mon script","Relis ce script comme un expert, liste les vrais problèmes puis donne la version corrigée complète : "],["maj","📣 Annonce de mise à jour","Écris une annonce Discord et une description Roblox pour ma mise à jour. Nouveautés : "],["fiche","📚 Fiche de révision","Fais-moi une fiche de révision claire avec l'essentiel, puis 5 questions pour me tester, sur : "],["jeu","🎮 Jeu à jouer ici","Fais-moi un jeu jouable directement ici, au doigt et au clavier, sur le thème : "]];
const barre=el("div","pbar",'<button type="button" data-b="prompts">⚡ Prompts</button><button type="button" data-b="mieux">✨ Améliorer ma demande</button><button type="button" data-b="projet">📌 Fiche projet</button>'), cmds=el("div","cmds"); cmds.hidden=true; zoneFile.before(barre,cmds);
let selC=0;
function fermerCmds(){ cmds.hidden=true; barre.querySelector('[data-b="prompts"]').classList.remove("on"); }
function ouvrirCmds(q=""){ q=q.toLowerCase(); cmds.innerHTML=""; const L=[]; const ajout=(tit,sous,fn,sup)=>{ const d=el("div","c"), b=el("button"); b.type="button"; b.textContent=tit; const s=el("small"); s.textContent=sous; b.append(s); b.onclick=fn; d.append(b); if(sup){ const x=el("button","x","×"); x.type="button"; x.setAttribute("aria-label","Supprimer ce prompt"); x.onclick=sup; d.append(x); } cmds.append(d); L.push(d); };
  const mettre=t0=>()=>{ input.value=t0; fermerCmds(); grow(); input.focus(); input.setSelectionRange(t0.length,t0.length); };
  const miens=P.prompts().filter(x=>!q||x.toLowerCase().includes(q)); if(miens.length||!q) cmds.append(el("div","ct","Mes prompts")); miens.forEach(x=>ajout(x.slice(0,50),x.length>50?x.slice(50,140):"",mettre(x),()=>{ store.set("llmms3-prompts",P.prompts().filter(y=>y!==x)); ouvrirCmds(q); }));
  if(!q) ajout("＋ Enregistrer le texte que j'ai écrit","Pour le réutiliser en un appui",()=>{ const v=input.value.trim(); if(!v||v==="/"){ toastP("Écris d'abord ton prompt dans la zone de message."); return; } store.set("llmms3-prompts",[v.slice(0,4000),...P.prompts().filter(x=>x!==v)].slice(0,40)); toastP("Prompt enregistré."); fermerCmds(); });
  const prets=PRETS.filter(x=>!q||x[0].startsWith(q)||x[1].toLowerCase().includes(q)); if(prets.length) cmds.append(el("div","ct","Prêts à l'emploi (ou tape / dans le message)")); prets.forEach(x=>ajout(x[1],"/"+x[0]+" · "+x[2].split("\n")[0],mettre(x[2])));
  if(!L.length){ fermerCmds(); return; } selC=0; if(q) L[0].classList.add("on"); cmds.hidden=false; cmds.scrollTop=0; }
input.addEventListener("input",()=>{ const m=input.value.match(/^\/([\wÀ-ÿ]*)$/); if(m) ouvrirCmds(m[1]); else if(!barre.querySelector(".on")) fermerCmds(); brouillon(); });
input.addEventListener("keydown",e=>{ if(cmds.hidden||!input.value.startsWith("/")) return; const L=[...cmds.querySelectorAll(".c")]; if(e.key==="ArrowDown"||e.key==="ArrowUp"){ e.preventDefault(); L[selC]?.classList.remove("on"); selC=(selC+(e.key==="ArrowDown"?1:-1)+L.length)%L.length; L[selC].classList.add("on"); L[selC].scrollIntoView({block:"nearest"}); } else if(e.key==="Enter"||e.key==="Tab"){ e.preventDefault(); e.stopImmediatePropagation(); L[selC]?.querySelector("button").click(); } else if(e.key==="Escape") fermerCmds(); },true);
barre.onclick=async e=>{ const b=e.target.closest("button"); if(!b) return; const a=b.dataset.b;
  if(a==="prompts"){ if(!cmds.hidden){ fermerCmds(); return; } ouvrirCmds(); b.classList.add("on"); }
  if(a==="projet") ouvrirProjet();
  if(a==="mieux"){ const v=input.value.trim(); if(v.length<4||busy){ toastP(busy?"Attends la fin de la réponse.":"Écris d'abord ta demande, même en quelques mots."); return; } b.disabled=true; b.textContent="✨ J'améliore…";
    let r=null; try{ r=await quickCall({mode:"chat",tier:"2",effort:"fast",light:"auto",search:false,lang:replyLang(),messages:[{role:"user",content:`Réécris la demande ci-dessous pour qu'une IA la réussisse du premier coup : précise le but, les éléments attendus, le style et les contraintes utiles, sans changer l'idée ni inventer d'exigences lourdes. Garde le tutoiement et la même langue, 120 mots maximum. Réponds uniquement avec la demande réécrite, sans guillemets ni commentaire.\n\nDemande :\n${v}`}]},AbortSignal.timeout(45000)); }catch{}
    b.disabled=false; b.textContent="✨ Améliorer ma demande"; if(!r){ toastP("Impossible pour le moment, réessaie."); return; } if(input.value.trim()!==v) return; input.value=r; grow(); brouillon(); toastP("Demande améliorée.","Revenir à la mienne",()=>{ input.value=v; grow(); }); } };

/* ---------- Fiche projet + réglages ---------- */
const mp=el("div","modal",`<div class="dbox"><div class="dhead"><div><div class="dtitle">Fiche projet</div><div class="dsub">L'IA la relit à chaque message de cette discussion.</div></div><button class="dx" type="button" aria-label="Fermer">×</button></div><label class="dlab" for="projTxt">Nom du jeu, règles, noms des scripts, style…</label><textarea id="projTxt" class="ta" maxlength="4000" placeholder="Ex. Jeu : Steal a Noflex. L'argent s'appelle Cash. Les remotes sont dans ReplicatedStorage.Remotes. Interface rouge et noire."></textarea><div class="drow2"><button type="button" class="dbtn main">Enregistrer</button></div></div>`); mp.setAttribute("role","dialog"); mp.setAttribute("aria-modal","true"); mp.setAttribute("aria-label","Fiche projet"); document.body.append(mp);
function ouvrirProjet(){ $("projTxt").value=conv()?.project||""; mp.classList.add("open"); $("projTxt").focus(); }
mp.onclick=e=>{ if(e.target===mp||e.target.closest(".dx")) mp.classList.remove("open"); if(e.target.closest(".main")){ let c=conv(); if(!c){ c=newConv(); } c.project=$("projTxt").value.trim(); save(); mp.classList.remove("open"); toastP(c.project?"Fiche projet enregistrée.":"Fiche projet vidée."); } };
addEventListener("keydown",e=>{ if(e.key==="Escape") mp.classList.remove("open"); });
{ const z=el("div","",`<label class="dlab" for="aboutTxt">Ce que l'IA doit savoir sur toi</label><textarea id="aboutTxt" class="ta" maxlength="2000" placeholder="Ex. Je code sur tablette. Mes jeux sont en français."></textarea><div class="dhint">Tu peux aussi écrire « retiens que… » ou « oublie que… » dans le chat. N'y mets pas de mot de passe.</div>
<div class="dlab">Longueur des réponses</div><div class="seg3" data-k="llmms3-len"><button type="button" data-v="court">Courtes</button><button type="button" data-v="normal">Normales</button><button type="button" data-v="detaille">Détaillées</button></div>
<div class="dlab">Niveau d'explication</div><div class="seg3" data-k="llmms3-niv"><button type="button" data-v="debutant">Débutant</button><button type="button" data-v="normal">Normal</button><button type="button" data-v="pro">Pro</button></div>
<div class="dlab">Taille du texte</div><div class="seg3" data-k="llmms3-ts"><button type="button" data-v="15px">Petit</button><button type="button" data-v="normal">Normal</button><button type="button" data-v="21px">Grand</button></div>
<label class="dtog"><input type="checkbox" id="setNotif"><span><b>Me prévenir quand la réponse est prête</b><br>Une notification si tu as changé d'onglet ou d'appli.</span></label><div class="drow2" id="repZone"><button type="button" class="dbtn" id="repOff">Oublier mes 👎</button></div>`);
  $("setWeb").closest("label").after(z); const maj=()=>{ $("aboutTxt").value=P.about(); $("setNotif").checked=store.get("llmms3-notif",false)&&window.Notification?.permission==="granted"; $("repZone").hidden=!P.rep().length; z.querySelectorAll(".seg3").forEach(s=>s.querySelectorAll("button").forEach(b=>{ const on=b.dataset.v===store.get(s.dataset.k,"normal"); b.classList.toggle("on",on); b.setAttribute("aria-pressed",String(on)); })); const ts=store.get("llmms3-ts","normal"); if(ts==="normal") document.documentElement.style.removeProperty("--ts"); else document.documentElement.style.setProperty("--ts",ts); }; maj();
  z.addEventListener("click",e=>{ const b=e.target.closest(".seg3 button"); if(b){ store.set(b.parentNode.dataset.k,b.dataset.v); maj(); } });
  $("aboutTxt").oninput=()=>store.set("llmms3-about",$("aboutTxt").value); $("repOff").onclick=()=>{ store.del("llmms3-reproches"); maj(); };
  $("setNotif").onchange=async()=>{ let ok=$("setNotif").checked; if(ok){ ok=!!window.Notification&&await Notification.requestPermission()==="granted"; if(!ok) toastP("Ton navigateur bloque les notifications de ce site."); } store.set("llmms3-notif",ok); $("setNotif").checked=ok; };
  const o=openSettings; openSettings=()=>{ maj(); o(); }; }

/* ---------- Brouillon + bouton « tout en bas » ---------- */
let brT=null; function brouillon(){ clearTimeout(brT); brT=setTimeout(()=>{ const v=input.value; if(v.trim()&&!edition) store.set("llmms3-brouillon",v.slice(0,20000)); else store.del("llmms3-brouillon"); },400); }
{ const v=store.get("llmms3-brouillon",""); if(v&&!input.value){ input.value=v; grow(); } }
{ const b=el("button","",'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12l7 7 7-7"/></svg>'); b.id="versBas"; b.type="button"; b.hidden=true; b.setAttribute("aria-label","Aller tout en bas"); document.querySelector(".composer-wrap").append(b); b.onclick=()=>toBottom(true); scroller.addEventListener("scroll",()=>{ b.hidden=scroller.scrollHeight-scroller.scrollTop-scroller.clientHeight<320; },{passive:true}); }

modelUI(); drawRecents(); if(!busy) render();
