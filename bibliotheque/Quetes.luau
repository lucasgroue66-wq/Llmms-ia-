-- Quetes : progression de quêtes + récompense quotidienne avec série
local Quetes = {}
local JOUR = 86400

-- defs = { { id = "tuer10", evenement = "Tuer", but = 10, recompense = 100 } }
-- etat = { Progres = {}, Finies = {}, Reclamees = {} } (sauvegardé)
function Quetes.NouvelEtat()
	return { Progres = {}, Finies = {}, Reclamees = {} }
end

function Quetes.Avancer(defs, etat, evenement: string, quantite: number?): { string }
	local terminees = {}
	for _, q in defs do
		if q.evenement == evenement and not etat.Finies[q.id] then
			local p = math.min((etat.Progres[q.id] or 0) + math.max(quantite or 1, 0), q.but)
			etat.Progres[q.id] = p
			if p >= q.but then
				etat.Finies[q.id] = true
				table.insert(terminees, q.id)
			end
		end
	end
	return terminees
end

function Quetes.Reclamer(defs, etat, id: string): (any?, string?)
	if not etat.Finies[id] then
		return nil, "Quête pas terminée"
	end
	if etat.Reclamees[id] then
		return nil, "Récompense déjà prise"
	end
	for _, q in defs do
		if q.id == id then
			etat.Reclamees[id] = true
			return q.recompense
		end
	end
	return nil, "Quête inconnue"
end

-- jour = { Dernier = -1, Serie = 0 } ; maintenant = os.time() du SERVEUR
function Quetes.Quotidien(jour, maintenant: number, recompenses: { number }): (number?, number)
	local aujourdhui = maintenant // JOUR
	if jour.Dernier >= aujourdhui then
		return nil, jour.Serie
	end
	jour.Serie = if jour.Dernier == aujourdhui - 1 then jour.Serie + 1 else 1
	jour.Dernier = aujourdhui
	return recompenses[(jour.Serie - 1) % #recompenses + 1], jour.Serie
end

return Quetes
