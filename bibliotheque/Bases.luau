-- Bases : le cœur d'un jeu « Steal a … » (emplacements, revenus, verrou, vol)
local Bases = {}
Bases.__index = Bases

-- cfg = { places = 8, verrou = 60, distance = 12 }
function Bases.new(cfg)
	return setmetatable({ Cfg = cfg, Joueurs = {} }, Bases)
end

function Bases:Arrivee(joueur: any, argent: number?)
	self.Joueurs[joueur] = { Argent = argent or 0, Places = {}, VerrouJusqua = 0, Porte = nil }
end

function Bases:_libre(j): number?
	for i = 1, self.Cfg.places do
		if not j.Places[i] then
			return i
		end
	end
	return nil
end

-- objet = { Id, Prix, Revenu } venant du CATALOGUE du serveur, jamais du client
function Bases:Acheter(joueur: any, objet): (boolean, string?)
	local j = self.Joueurs[joueur]
	if not j then
		return false, "Joueur inconnu"
	end
	local place = self:_libre(j)
	if not place then
		return false, "Base pleine"
	end
	if j.Argent < objet.Prix then
		return false, "Pas assez d'argent"
	end
	j.Argent -= objet.Prix
	j.Places[place] = { Id = objet.Id, Revenu = objet.Revenu }
	return true
end

function Bases:Verrouiller(joueur: any, maintenant: number)
	self.Joueurs[joueur].VerrouJusqua = maintenant + self.Cfg.verrou
end

function Bases:Revenus(dt: number)
	for _, j in self.Joueurs do
		for _, o in j.Places do
			if not o.Vole then
				j.Argent += o.Revenu * dt
			end
		end
	end
end

-- distance : mesurée par le SERVEUR entre le voleur et l'objet
function Bases:CommencerVol(voleur: any, victime: any, place: number, distance: number, maintenant: number): (boolean, string?)
	local v, w = self.Joueurs[voleur], self.Joueurs[victime]
	if not v or not w or voleur == victime then
		return false, "Vol impossible"
	end
	if v.Porte then
		return false, "Tu portes déjà un objet"
	end
	if maintenant < w.VerrouJusqua then
		return false, "Base verrouillée"
	end
	if distance > self.Cfg.distance then
		return false, "Trop loin"
	end
	local objet = w.Places[place]
	if not objet or objet.Vole then
		return false, "Objet absent"
	end
	objet.Vole = true
	v.Porte = { Victime = victime, Place = place }
	return true
end

-- Mort, coup reçu ou départ : l'objet revient à son propriétaire
function Bases:LacherVol(voleur: any)
	local v = self.Joueurs[voleur]
	local p = v and v.Porte
	if not p then
		return
	end
	v.Porte = nil
	local w = self.Joueurs[p.Victime]
	local objet = w and w.Places[p.Place]
	if objet then
		objet.Vole = nil
	end
end

function Bases:LivrerVol(voleur: any): (boolean, string?)
	local v = self.Joueurs[voleur]
	local p = v and v.Porte
	if not p then
		return false, "Tu ne portes rien"
	end
	local place = self:_libre(v)
	if not place then
		self:LacherVol(voleur)
		return false, "Base pleine"
	end
	local w = self.Joueurs[p.Victime]
	local objet = w and w.Places[p.Place]
	v.Porte = nil
	if not objet then
		return false, "Le propriétaire est parti"
	end
	w.Places[p.Place] = nil
	objet.Vole = nil
	v.Places[place] = objet
	return true
end

-- Renvoie les données à sauvegarder
function Bases:Depart(joueur: any)
	self:LacherVol(joueur)
	local j = self.Joueurs[joueur]
	for autre, a in self.Joueurs do
		if a.Porte and a.Porte.Victime == joueur then
			a.Porte = nil
			for _, o in j.Places do
				o.Vole = nil
			end
		end
	end
	self.Joueurs[joueur] = nil
	return j
end

return Bases
