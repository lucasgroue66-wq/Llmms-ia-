-- Raretes : tirage au sort pondéré, avec chance (luck) et pourcentages affichables
local Raretes = {}

export type Entree = { id: string, poids: number, rare: boolean? }

-- La chance multiplie seulement le poids des entrées rares
local function poidsDe(e: Entree, chance: number): number
	return if e.rare then e.poids * chance else e.poids
end

function Raretes.Total(liste: { Entree }, chance: number?): number
	local total = 0
	for _, e in liste do
		total += poidsDe(e, chance or 1)
	end
	return total
end

-- alea : nombre entre 0 et 1 (Random.new():NextNumber()), toujours tiré par le SERVEUR
function Raretes.Tirer(liste: { Entree }, alea: number, chance: number?): string
	assert(#liste > 0, "liste vide")
	local c = math.max(chance or 1, 0)
	local reste = math.clamp(alea, 0, 1) * Raretes.Total(liste, c)
	for _, e in liste do
		reste -= poidsDe(e, c)
		if reste < 0 then
			return e.id
		end
	end
	for i = #liste, 1, -1 do -- alea = 1 exactement : dernière entrée possible
		if poidsDe(liste[i], c) > 0 then
			return liste[i].id
		end
	end
	return liste[#liste].id
end

function Raretes.Pourcentages(liste: { Entree }, chance: number?): { [string]: number }
	local total, res = Raretes.Total(liste, chance), {}
	for _, e in liste do
		res[e.id] = if total > 0 then poidsDe(e, chance or 1) / total * 100 else 0
	end
	return res
end

return Raretes
