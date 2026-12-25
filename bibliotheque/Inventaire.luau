-- Inventaire : objets uniques, place limitée, équipement
local Inventaire = {}

function Inventaire.new(capacite: number, maxEquipes: number)
	return { Capacite = capacite, MaxEquipes = maxEquipes, Prochain = 1, Objets = {}, Equipes = {} }
end

local function compter(t): number
	local n = 0
	for _ in t do
		n += 1
	end
	return n
end

function Inventaire.Nombre(inv): number
	return compter(inv.Objets)
end

function Inventaire.Ajouter(inv, id: string, infos: { [string]: any }?): (string?, string?)
	if compter(inv.Objets) >= inv.Capacite then
		return nil, "Inventaire plein"
	end
	local uid = "o" .. inv.Prochain
	inv.Prochain += 1
	local objet = { Id = id }
	for k, v in infos or {} do
		objet[k] = v
	end
	inv.Objets[uid] = objet
	return uid
end

function Inventaire.Retirer(inv, uid: string): any?
	local objet = inv.Objets[uid]
	inv.Objets[uid] = nil
	inv.Equipes[uid] = nil
	return objet
end

function Inventaire.Equiper(inv, uid: string): (boolean, string?)
	if not inv.Objets[uid] then
		return false, "Objet inconnu"
	end
	if inv.Equipes[uid] then
		inv.Equipes[uid] = nil
		return true
	end
	if compter(inv.Equipes) >= inv.MaxEquipes then
		return false, "Trop d'objets équipés"
	end
	inv.Equipes[uid] = true
	return true
end

-- valeur(objet) → nombre ; équipe automatiquement les meilleurs
function Inventaire.EquiperMeilleurs(inv, valeur: (any) -> number)
	local liste = {}
	for uid, objet in inv.Objets do
		table.insert(liste, { uid = uid, v = valeur(objet) })
	end
	table.sort(liste, function(a, b)
		return if a.v == b.v then a.uid < b.uid else a.v > b.v
	end)
	inv.Equipes = {}
	for i = 1, math.min(inv.MaxEquipes, #liste) do
		inv.Equipes[liste[i].uid] = true
	end
end

return Inventaire
