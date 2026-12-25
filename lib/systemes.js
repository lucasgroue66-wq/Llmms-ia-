// Généré depuis bibliotheque/*.luau (testés avec le vrai Luau, voir bibliotheque/tests.luau)
export const SYSTEMES = [
 {
  "nom": "Raretes",
  "k": [
   "rarete",
   "raret",
   "chance",
   "luck",
   "tirage",
   "probab",
   "loot",
   "gacha",
   "oeuf",
   "egg",
   "brainrot"
  ],
  "code": "-- Raretes : tirage au sort pondéré, avec chance (luck) et pourcentages affichables\nlocal Raretes = {}\n\nexport type Entree = { id: string, poids: number, rare: boolean? }\n\n-- La chance multiplie seulement le poids des entrées rares\nlocal function poidsDe(e: Entree, chance: number): number\n\treturn if e.rare then e.poids * chance else e.poids\nend\n\nfunction Raretes.Total(liste: { Entree }, chance: number?): number\n\tlocal total = 0\n\tfor _, e in liste do\n\t\ttotal += poidsDe(e, chance or 1)\n\tend\n\treturn total\nend\n\n-- alea : nombre entre 0 et 1 (Random.new():NextNumber()), toujours tiré par le SERVEUR\nfunction Raretes.Tirer(liste: { Entree }, alea: number, chance: number?): string\n\tassert(#liste > 0, \"liste vide\")\n\tlocal c = math.max(chance or 1, 0)\n\tlocal reste = math.clamp(alea, 0, 1) * Raretes.Total(liste, c)\n\tfor _, e in liste do\n\t\treste -= poidsDe(e, c)\n\t\tif reste < 0 then\n\t\t\treturn e.id\n\t\tend\n\tend\n\tfor i = #liste, 1, -1 do -- alea = 1 exactement : dernière entrée possible\n\t\tif poidsDe(liste[i], c) > 0 then\n\t\t\treturn liste[i].id\n\t\tend\n\tend\n\treturn liste[#liste].id\nend\n\nfunction Raretes.Pourcentages(liste: { Entree }, chance: number?): { [string]: number }\n\tlocal total, res = Raretes.Total(liste, chance), {}\n\tfor _, e in liste do\n\t\tres[e.id] = if total > 0 then poidsDe(e, chance or 1) / total * 100 else 0\n\tend\n\treturn res\nend\n\nreturn Raretes\n"
 },
 {
  "nom": "Nombres",
  "k": [
   "format",
   "argent",
   "cash",
   "suffixe",
   "million",
   "1k",
   "tycoon",
   "simulator",
   "simulateur",
   "brainrot"
  ],
  "code": "-- Nombres : 1.5K, 2.3M… et durées 1 h 05\nlocal Nombres = {}\nlocal SUFFIXES = { \"\", \"K\", \"M\", \"B\", \"T\", \"Qa\", \"Qi\", \"Sx\", \"Sp\", \"Oc\", \"No\", \"Dc\" }\n\nfunction Nombres.Court(n: number): string\n\tif n ~= n then\n\t\treturn \"0\"\n\tend\n\tif n == math.huge or n == -math.huge then\n\t\treturn if n > 0 then \"∞\" else \"-∞\"\n\tend\n\tlocal signe = if n < 0 then \"-\" else \"\"\n\tn = math.abs(n)\n\tlocal i = 1\n\twhile n >= 1000 and i < #SUFFIXES do\n\t\tn /= 1000\n\t\ti += 1\n\tend\n\tif i == 1 then\n\t\treturn signe .. tostring(math.floor(n))\n\tend\n\t-- on coupe sans arrondir : 999 999 donne 999.9K et jamais 1000K\n\tlocal coupe = math.floor(n * 10 + 1e-6) / 10\n\tlocal texte = if coupe % 1 == 0 then string.format(\"%d\", coupe) else string.format(\"%.1f\", coupe)\n\treturn signe .. texte .. SUFFIXES[i]\nend\n\nfunction Nombres.Duree(secondes: number): string\n\tlocal s = math.max(0, math.floor(secondes))\n\tlocal h, m = s // 3600, s % 3600 // 60\n\tif h > 0 then\n\t\treturn string.format(\"%d h %02d\", h, m)\n\tend\n\treturn string.format(\"%d:%02d\", m, s % 60)\nend\n\nreturn Nombres\n"
 },
 {
  "nom": "Economie",
  "k": [
   "prix",
   "rebirth",
   "renaissance",
   "tycoon",
   "idle",
   "clicker",
   "multiplicateur",
   "economie",
   "acheter max"
  ],
  "code": "-- Economie : prix qui montent, achats en gros, rebirth\nlocal Economie = {}\n\n-- Prix du prochain achat quand on en possède déjà n\nfunction Economie.Prix(base: number, n: number, facteur: number?): number\n\treturn math.floor(base * (facteur or 1.15) ^ n)\nend\n\nfunction Economie.PrixTotal(base: number, n: number, quantite: number, facteur: number?): number\n\tlocal total = 0\n\tfor i = 0, quantite - 1 do\n\t\ttotal += Economie.Prix(base, n + i, facteur)\n\tend\n\treturn total\nend\n\n-- Combien peut-on en acheter avec cet argent ? Renvoie la quantité et le coût exact\nfunction Economie.AchatMax(argent: number, base: number, n: number, facteur: number?, plafond: number?): (number, number)\n\tlocal quantite, cout = 0, 0\n\tlocal limite = plafond or 1000\n\twhile quantite < limite do\n\t\tlocal prix = Economie.Prix(base, n + quantite, facteur)\n\t\tif prix <= 0 or cout + prix > argent then\n\t\t\tbreak\n\t\tend\n\t\tcout += prix\n\t\tquantite += 1\n\tend\n\treturn quantite, cout\nend\n\nfunction Economie.CoutRebirth(rebirths: number, base: number?, facteur: number?): number\n\treturn math.floor((base or 10000) * (facteur or 3) ^ rebirths)\nend\n\nfunction Economie.Multiplicateur(rebirths: number, bonus: number?): number\n\treturn 1 + rebirths * (bonus or 0.5)\nend\n\n-- donnees = { Argent, Rebirths, Achats } ; modifie la table seulement si c'est possible\nfunction Economie.Rebirth(donnees, base: number?, facteur: number?): (boolean, string?)\n\tif donnees.Argent < Economie.CoutRebirth(donnees.Rebirths, base, facteur) then\n\t\treturn false, \"Pas assez d'argent\"\n\tend\n\tdonnees.Rebirths += 1\n\tdonnees.Argent = 0\n\tdonnees.Achats = {}\n\treturn true\nend\n\nreturn Economie\n"
 },
 {
  "nom": "Codes",
  "k": [
   "code",
   "codes",
   "redeem"
  ],
  "code": "-- Codes : codes cadeaux à usage unique. La liste reste dans ServerStorage ou ServerScriptService.\nlocal Codes = {}\n\nfunction Codes.Nettoyer(texte: any): string?\n\tif type(texte) ~= \"string\" or #texte > 40 then\n\t\treturn nil\n\tend\n\tlocal code = string.upper((string.gsub(texte, \"%s\", \"\")))\n\treturn if code ~= \"\" then code else nil\nend\n\n-- liste = { RELEASE = { recompense = { Argent = 500 }, expire = 1780000000, max = 1000 } }\n-- utilises = données sauvegardées du joueur ; compteurs = { [code] = nombre d'utilisations }\nfunction Codes.Utiliser(liste, utilises, compteurs, texte: any, maintenant: number): (any?, string)\n\tlocal code = Codes.Nettoyer(texte)\n\tlocal def = code and liste[code]\n\tif not code or not def then\n\t\treturn nil, \"Code invalide\"\n\tend\n\tif utilises[code] then\n\t\treturn nil, \"Code déjà utilisé\"\n\tend\n\tif def.expire and maintenant >= def.expire then\n\t\treturn nil, \"Code expiré\"\n\tend\n\tif def.max and (compteurs[code] or 0) >= def.max then\n\t\treturn nil, \"Code épuisé\"\n\tend\n\tutilises[code] = true\n\tcompteurs[code] = (compteurs[code] or 0) + 1\n\treturn def.recompense, \"Code accepté !\"\nend\n\nreturn Codes\n"
 },
 {
  "nom": "Quetes",
  "k": [
   "quest",
   "quete",
   "mission",
   "daily",
   "quotidien",
   "jour",
   "serie"
  ],
  "code": "-- Quetes : progression de quêtes + récompense quotidienne avec série\nlocal Quetes = {}\nlocal JOUR = 86400\n\n-- defs = { { id = \"tuer10\", evenement = \"Tuer\", but = 10, recompense = 100 } }\n-- etat = { Progres = {}, Finies = {}, Reclamees = {} } (sauvegardé)\nfunction Quetes.NouvelEtat()\n\treturn { Progres = {}, Finies = {}, Reclamees = {} }\nend\n\nfunction Quetes.Avancer(defs, etat, evenement: string, quantite: number?): { string }\n\tlocal terminees = {}\n\tfor _, q in defs do\n\t\tif q.evenement == evenement and not etat.Finies[q.id] then\n\t\t\tlocal p = math.min((etat.Progres[q.id] or 0) + math.max(quantite or 1, 0), q.but)\n\t\t\tetat.Progres[q.id] = p\n\t\t\tif p >= q.but then\n\t\t\t\tetat.Finies[q.id] = true\n\t\t\t\ttable.insert(terminees, q.id)\n\t\t\tend\n\t\tend\n\tend\n\treturn terminees\nend\n\nfunction Quetes.Reclamer(defs, etat, id: string): (any?, string?)\n\tif not etat.Finies[id] then\n\t\treturn nil, \"Quête pas terminée\"\n\tend\n\tif etat.Reclamees[id] then\n\t\treturn nil, \"Récompense déjà prise\"\n\tend\n\tfor _, q in defs do\n\t\tif q.id == id then\n\t\t\tetat.Reclamees[id] = true\n\t\t\treturn q.recompense\n\t\tend\n\tend\n\treturn nil, \"Quête inconnue\"\nend\n\n-- jour = { Dernier = -1, Serie = 0 } ; maintenant = os.time() du SERVEUR\nfunction Quetes.Quotidien(jour, maintenant: number, recompenses: { number }): (number?, number)\n\tlocal aujourdhui = maintenant // JOUR\n\tif jour.Dernier >= aujourdhui then\n\t\treturn nil, jour.Serie\n\tend\n\tjour.Serie = if jour.Dernier == aujourdhui - 1 then jour.Serie + 1 else 1\n\tjour.Dernier = aujourdhui\n\treturn recompenses[(jour.Serie - 1) % #recompenses + 1], jour.Serie\nend\n\nreturn Quetes\n"
 },
 {
  "nom": "Garde",
  "k": [
   "remote",
   "securite",
   "securis",
   "anti-spam",
   "exploit",
   "triche",
   "cooldown",
   "anticheat"
  ],
  "code": "-- Garde : protège les RemoteEvents (types, bornes, anti-spam)\nlocal Garde = {}\nGarde.__index = Garde\n\n-- 5 demandes d'un coup au maximum, puis `parSeconde` demandes par seconde\nfunction Garde.new(parSeconde: number, rafale: number?)\n\treturn setmetatable({ taux = parSeconde, max = rafale or parSeconde, joueurs = {} }, Garde)\nend\n\nfunction Garde:Autorise(cle: any, maintenant: number): boolean\n\tlocal j = self.joueurs[cle]\n\tif not j then\n\t\tj = { jetons = self.max, t = maintenant }\n\t\tself.joueurs[cle] = j\n\tend\n\tj.jetons = math.min(self.max, j.jetons + math.max(0, maintenant - j.t) * self.taux)\n\tj.t = maintenant\n\tif j.jetons < 1 then\n\t\treturn false\n\tend\n\tj.jetons -= 1\n\treturn true\nend\n\n-- À appeler dans Players.PlayerRemoving\nfunction Garde:Oublier(cle: any)\n\tself.joueurs[cle] = nil\nend\n\n-- Nombre fini, dans les bornes, entier si demandé\nfunction Garde.Nombre(v: any, min: number, max: number, entier: boolean?): boolean\n\treturn type(v) == \"number\" and v == v and v >= min and v <= max and (not entier or v % 1 == 0)\nend\n\nfunction Garde.Texte(v: any, max: number): boolean\n\treturn type(v) == \"string\" and #v > 0 and #v <= max\nend\n\nreturn Garde\n"
 },
 {
  "nom": "Inventaire",
  "k": [
   "inventaire",
   "inventory",
   "equip",
   "pet",
   "sac",
   "objets"
  ],
  "code": "-- Inventaire : objets uniques, place limitée, équipement\nlocal Inventaire = {}\n\nfunction Inventaire.new(capacite: number, maxEquipes: number)\n\treturn { Capacite = capacite, MaxEquipes = maxEquipes, Prochain = 1, Objets = {}, Equipes = {} }\nend\n\nlocal function compter(t): number\n\tlocal n = 0\n\tfor _ in t do\n\t\tn += 1\n\tend\n\treturn n\nend\n\nfunction Inventaire.Nombre(inv): number\n\treturn compter(inv.Objets)\nend\n\nfunction Inventaire.Ajouter(inv, id: string, infos: { [string]: any }?): (string?, string?)\n\tif compter(inv.Objets) >= inv.Capacite then\n\t\treturn nil, \"Inventaire plein\"\n\tend\n\tlocal uid = \"o\" .. inv.Prochain\n\tinv.Prochain += 1\n\tlocal objet = { Id = id }\n\tfor k, v in infos or {} do\n\t\tobjet[k] = v\n\tend\n\tinv.Objets[uid] = objet\n\treturn uid\nend\n\nfunction Inventaire.Retirer(inv, uid: string): any?\n\tlocal objet = inv.Objets[uid]\n\tinv.Objets[uid] = nil\n\tinv.Equipes[uid] = nil\n\treturn objet\nend\n\nfunction Inventaire.Equiper(inv, uid: string): (boolean, string?)\n\tif not inv.Objets[uid] then\n\t\treturn false, \"Objet inconnu\"\n\tend\n\tif inv.Equipes[uid] then\n\t\tinv.Equipes[uid] = nil\n\t\treturn true\n\tend\n\tif compter(inv.Equipes) >= inv.MaxEquipes then\n\t\treturn false, \"Trop d'objets équipés\"\n\tend\n\tinv.Equipes[uid] = true\n\treturn true\nend\n\n-- valeur(objet) → nombre ; équipe automatiquement les meilleurs\nfunction Inventaire.EquiperMeilleurs(inv, valeur: (any) -> number)\n\tlocal liste = {}\n\tfor uid, objet in inv.Objets do\n\t\ttable.insert(liste, { uid = uid, v = valeur(objet) })\n\tend\n\ttable.sort(liste, function(a, b)\n\t\treturn if a.v == b.v then a.uid < b.uid else a.v > b.v\n\tend)\n\tinv.Equipes = {}\n\tfor i = 1, math.min(inv.MaxEquipes, #liste) do\n\t\tinv.Equipes[liste[i].uid] = true\n\tend\nend\n\nreturn Inventaire\n"
 },
 {
  "nom": "Echange",
  "k": [
   "trade",
   "trading",
   "echange"
  ],
  "code": "-- Echange : échange sûr entre deux joueurs (modules Inventaire). Tout se passe côté serveur.\nlocal Echange = {}\nEchange.__index = Echange\nlocal ATTENTE = 3 -- secondes entre la double acceptation et l'échange\n\nfunction Echange.new(invA, invB)\n\treturn setmetatable({ Inv = { A = invA, B = invB }, Offre = { A = {}, B = {} }, Ok = { A = false, B = false }, Depuis = nil, Fini = false }, Echange)\nend\n\n-- Ajoute ou retire un objet de l'offre. Toute modification annule les acceptations.\nfunction Echange:Proposer(cote: string, uid: string): (boolean, string?)\n\tif self.Fini or not self.Inv[cote] then\n\t\treturn false, \"Échange terminé\"\n\tend\n\tif not self.Inv[cote].Objets[uid] then\n\t\treturn false, \"Objet inconnu\"\n\tend\n\tself.Offre[cote][uid] = if self.Offre[cote][uid] then nil else true\n\tself.Ok.A, self.Ok.B, self.Depuis = false, false, nil\n\treturn true\nend\n\nfunction Echange:Accepter(cote: string, maintenant: number)\n\tif self.Fini or self.Ok[cote] == nil then\n\t\treturn\n\tend\n\tself.Ok[cote] = true\n\tif self.Ok.A and self.Ok.B then\n\t\tself.Depuis = self.Depuis or maintenant\n\tend\nend\n\nfunction Echange:Annuler()\n\tself.Fini = true\nend\n\nlocal function nombre(t): number\n\tlocal n = 0\n\tfor _ in t do\n\t\tn += 1\n\tend\n\treturn n\nend\n\n-- À appeler après l'attente. Aucun task.wait ici : tout ou rien.\nfunction Echange:Conclure(maintenant: number): (boolean, string?)\n\tif self.Fini or not self.Depuis or maintenant - self.Depuis < ATTENTE then\n\t\treturn false, \"Pas encore\"\n\tend\n\tlocal a, b = self.Inv.A, self.Inv.B\n\tfor cote, offre in self.Offre do\n\t\tfor uid in offre do\n\t\t\tif not self.Inv[cote].Objets[uid] then\n\t\t\t\tself.Fini = true\n\t\t\t\treturn false, \"Un objet n'est plus là\"\n\t\t\tend\n\t\tend\n\tend\n\tlocal donneA, donneB = nombre(self.Offre.A), nombre(self.Offre.B)\n\tif nombre(a.Objets) - donneA + donneB > a.Capacite or nombre(b.Objets) - donneB + donneA > b.Capacite then\n\t\treturn false, \"Inventaire plein\"\n\tend\n\tself.Fini = true\n\tlocal versB, versA = {}, {}\n\tfor uid in self.Offre.A do\n\t\ttable.insert(versB, a.Objets[uid])\n\t\ta.Objets[uid] = nil\n\t\ta.Equipes[uid] = nil\n\tend\n\tfor uid in self.Offre.B do\n\t\ttable.insert(versA, b.Objets[uid])\n\t\tb.Objets[uid] = nil\n\t\tb.Equipes[uid] = nil\n\tend\n\tfor inv, objets in { [a] = versA, [b] = versB } do\n\t\tfor _, objet in objets do\n\t\t\tinv.Objets[\"o\" .. inv.Prochain] = objet\n\t\t\tinv.Prochain += 1\n\t\tend\n\tend\n\treturn true\nend\n\nreturn Echange\n"
 },
 {
  "nom": "Manches",
  "k": [
   "manche",
   "round",
   "lobby",
   "mini-jeu",
   "minijeu",
   "battle",
   "partie"
  ],
  "code": "-- Manches : attente → décompte → partie → fin, sans boucle bloquante\nlocal Manches = {}\nManches.__index = Manches\n\n-- cfg = { min = 2, decompte = 15, duree = 120, fin = 6 }\nfunction Manches.new(cfg)\n\treturn setmetatable({ Cfg = cfg, Phase = \"Attente\", Reste = 0, Vivants = {}, Gagnant = nil, Numero = 0 }, Manches)\nend\n\nfunction Manches:_aller(phase: string, reste: number)\n\tself.Phase, self.Reste = phase, reste\nend\n\n-- À appeler chaque seconde côté serveur. joueurs = liste des clés présentes. Renvoie la nouvelle phase si elle change.\nfunction Manches:Avancer(dt: number, joueurs: { any }): string?\n\tlocal avant = self.Phase\n\tself.Reste = math.max(0, self.Reste - dt)\n\tif self.Phase == \"Attente\" then\n\t\tif #joueurs >= self.Cfg.min then\n\t\t\tself:_aller(\"Decompte\", self.Cfg.decompte)\n\t\tend\n\telseif self.Phase == \"Decompte\" then\n\t\tif #joueurs < self.Cfg.min then\n\t\t\tself:_aller(\"Attente\", 0)\n\t\telseif self.Reste <= 0 then\n\t\t\tself.Vivants, self.Gagnant = {}, nil\n\t\t\tfor _, j in joueurs do\n\t\t\t\tself.Vivants[j] = true\n\t\t\tend\n\t\t\tself.Numero += 1\n\t\t\tself:_aller(\"Partie\", self.Cfg.duree)\n\t\tend\n\telseif self.Phase == \"Partie\" then\n\t\tif self:NombreVivants() <= 1 or self.Reste <= 0 then\n\t\t\tself.Gagnant = if self:NombreVivants() == 1 then next(self.Vivants) else nil\n\t\t\tself:_aller(\"Fin\", self.Cfg.fin)\n\t\tend\n\telseif self.Reste <= 0 then\n\t\tself:_aller(\"Attente\", 0)\n\tend\n\treturn if self.Phase ~= avant then self.Phase else nil\nend\n\nfunction Manches:NombreVivants(): number\n\tlocal n = 0\n\tfor _ in self.Vivants do\n\t\tn += 1\n\tend\n\treturn n\nend\n\n-- Mort OU départ du joueur\nfunction Manches:Eliminer(joueur: any)\n\tself.Vivants[joueur] = nil\nend\n\nreturn Manches\n"
 },
 {
  "nom": "Bases",
  "k": [
   "steal",
   "voler",
   "vol ",
   "voleur",
   "brainrot",
   "base"
  ],
  "code": "-- Bases : le cœur d'un jeu « Steal a … » (emplacements, revenus, verrou, vol)\nlocal Bases = {}\nBases.__index = Bases\n\n-- cfg = { places = 8, verrou = 60, distance = 12 }\nfunction Bases.new(cfg)\n\treturn setmetatable({ Cfg = cfg, Joueurs = {} }, Bases)\nend\n\nfunction Bases:Arrivee(joueur: any, argent: number?)\n\tself.Joueurs[joueur] = { Argent = argent or 0, Places = {}, VerrouJusqua = 0, Porte = nil }\nend\n\nfunction Bases:_libre(j): number?\n\tfor i = 1, self.Cfg.places do\n\t\tif not j.Places[i] then\n\t\t\treturn i\n\t\tend\n\tend\n\treturn nil\nend\n\n-- objet = { Id, Prix, Revenu } venant du CATALOGUE du serveur, jamais du client\nfunction Bases:Acheter(joueur: any, objet): (boolean, string?)\n\tlocal j = self.Joueurs[joueur]\n\tif not j then\n\t\treturn false, \"Joueur inconnu\"\n\tend\n\tlocal place = self:_libre(j)\n\tif not place then\n\t\treturn false, \"Base pleine\"\n\tend\n\tif j.Argent < objet.Prix then\n\t\treturn false, \"Pas assez d'argent\"\n\tend\n\tj.Argent -= objet.Prix\n\tj.Places[place] = { Id = objet.Id, Revenu = objet.Revenu }\n\treturn true\nend\n\nfunction Bases:Verrouiller(joueur: any, maintenant: number)\n\tself.Joueurs[joueur].VerrouJusqua = maintenant + self.Cfg.verrou\nend\n\nfunction Bases:Revenus(dt: number)\n\tfor _, j in self.Joueurs do\n\t\tfor _, o in j.Places do\n\t\t\tif not o.Vole then\n\t\t\t\tj.Argent += o.Revenu * dt\n\t\t\tend\n\t\tend\n\tend\nend\n\n-- distance : mesurée par le SERVEUR entre le voleur et l'objet\nfunction Bases:CommencerVol(voleur: any, victime: any, place: number, distance: number, maintenant: number): (boolean, string?)\n\tlocal v, w = self.Joueurs[voleur], self.Joueurs[victime]\n\tif not v or not w or voleur == victime then\n\t\treturn false, \"Vol impossible\"\n\tend\n\tif v.Porte then\n\t\treturn false, \"Tu portes déjà un objet\"\n\tend\n\tif maintenant < w.VerrouJusqua then\n\t\treturn false, \"Base verrouillée\"\n\tend\n\tif distance > self.Cfg.distance then\n\t\treturn false, \"Trop loin\"\n\tend\n\tlocal objet = w.Places[place]\n\tif not objet or objet.Vole then\n\t\treturn false, \"Objet absent\"\n\tend\n\tobjet.Vole = true\n\tv.Porte = { Victime = victime, Place = place }\n\treturn true\nend\n\n-- Mort, coup reçu ou départ : l'objet revient à son propriétaire\nfunction Bases:LacherVol(voleur: any)\n\tlocal v = self.Joueurs[voleur]\n\tlocal p = v and v.Porte\n\tif not p then\n\t\treturn\n\tend\n\tv.Porte = nil\n\tlocal w = self.Joueurs[p.Victime]\n\tlocal objet = w and w.Places[p.Place]\n\tif objet then\n\t\tobjet.Vole = nil\n\tend\nend\n\nfunction Bases:LivrerVol(voleur: any): (boolean, string?)\n\tlocal v = self.Joueurs[voleur]\n\tlocal p = v and v.Porte\n\tif not p then\n\t\treturn false, \"Tu ne portes rien\"\n\tend\n\tlocal place = self:_libre(v)\n\tif not place then\n\t\tself:LacherVol(voleur)\n\t\treturn false, \"Base pleine\"\n\tend\n\tlocal w = self.Joueurs[p.Victime]\n\tlocal objet = w and w.Places[p.Place]\n\tv.Porte = nil\n\tif not objet then\n\t\treturn false, \"Le propriétaire est parti\"\n\tend\n\tw.Places[p.Place] = nil\n\tobjet.Vole = nil\n\tv.Places[place] = objet\n\treturn true\nend\n\n-- Renvoie les données à sauvegarder\nfunction Bases:Depart(joueur: any)\n\tself:LacherVol(joueur)\n\tlocal j = self.Joueurs[joueur]\n\tfor autre, a in self.Joueurs do\n\t\tif a.Porte and a.Porte.Victime == joueur then\n\t\t\ta.Porte = nil\n\t\t\tfor _, o in j.Places do\n\t\t\t\to.Vole = nil\n\t\t\tend\n\t\tend\n\tend\n\tself.Joueurs[joueur] = nil\n\treturn j\nend\n\nreturn Bases\n"
 }
];
