-- Echange : échange sûr entre deux joueurs (modules Inventaire). Tout se passe côté serveur.
local Echange = {}
Echange.__index = Echange
local ATTENTE = 3 -- secondes entre la double acceptation et l'échange

function Echange.new(invA, invB)
	return setmetatable({ Inv = { A = invA, B = invB }, Offre = { A = {}, B = {} }, Ok = { A = false, B = false }, Depuis = nil, Fini = false }, Echange)
end

-- Ajoute ou retire un objet de l'offre. Toute modification annule les acceptations.
function Echange:Proposer(cote: string, uid: string): (boolean, string?)
	if self.Fini or not self.Inv[cote] then
		return false, "Échange terminé"
	end
	if not self.Inv[cote].Objets[uid] then
		return false, "Objet inconnu"
	end
	self.Offre[cote][uid] = if self.Offre[cote][uid] then nil else true
	self.Ok.A, self.Ok.B, self.Depuis = false, false, nil
	return true
end

function Echange:Accepter(cote: string, maintenant: number)
	if self.Fini or self.Ok[cote] == nil then
		return
	end
	self.Ok[cote] = true
	if self.Ok.A and self.Ok.B then
		self.Depuis = self.Depuis or maintenant
	end
end

function Echange:Annuler()
	self.Fini = true
end

local function nombre(t): number
	local n = 0
	for _ in t do
		n += 1
	end
	return n
end

-- À appeler après l'attente. Aucun task.wait ici : tout ou rien.
function Echange:Conclure(maintenant: number): (boolean, string?)
	if self.Fini or not self.Depuis or maintenant - self.Depuis < ATTENTE then
		return false, "Pas encore"
	end
	local a, b = self.Inv.A, self.Inv.B
	for cote, offre in self.Offre do
		for uid in offre do
			if not self.Inv[cote].Objets[uid] then
				self.Fini = true
				return false, "Un objet n'est plus là"
			end
		end
	end
	local donneA, donneB = nombre(self.Offre.A), nombre(self.Offre.B)
	if nombre(a.Objets) - donneA + donneB > a.Capacite or nombre(b.Objets) - donneB + donneA > b.Capacite then
		return false, "Inventaire plein"
	end
	self.Fini = true
	local versB, versA = {}, {}
	for uid in self.Offre.A do
		table.insert(versB, a.Objets[uid])
		a.Objets[uid] = nil
		a.Equipes[uid] = nil
	end
	for uid in self.Offre.B do
		table.insert(versA, b.Objets[uid])
		b.Objets[uid] = nil
		b.Equipes[uid] = nil
	end
	for inv, objets in { [a] = versA, [b] = versB } do
		for _, objet in objets do
			inv.Objets["o" .. inv.Prochain] = objet
			inv.Prochain += 1
		end
	end
	return true
end

return Echange
