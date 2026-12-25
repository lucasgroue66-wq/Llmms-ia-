-- Economie : prix qui montent, achats en gros, rebirth
local Economie = {}

-- Prix du prochain achat quand on en possède déjà n
function Economie.Prix(base: number, n: number, facteur: number?): number
	return math.floor(base * (facteur or 1.15) ^ n)
end

function Economie.PrixTotal(base: number, n: number, quantite: number, facteur: number?): number
	local total = 0
	for i = 0, quantite - 1 do
		total += Economie.Prix(base, n + i, facteur)
	end
	return total
end

-- Combien peut-on en acheter avec cet argent ? Renvoie la quantité et le coût exact
function Economie.AchatMax(argent: number, base: number, n: number, facteur: number?, plafond: number?): (number, number)
	local quantite, cout = 0, 0
	local limite = plafond or 1000
	while quantite < limite do
		local prix = Economie.Prix(base, n + quantite, facteur)
		if prix <= 0 or cout + prix > argent then
			break
		end
		cout += prix
		quantite += 1
	end
	return quantite, cout
end

function Economie.CoutRebirth(rebirths: number, base: number?, facteur: number?): number
	return math.floor((base or 10000) * (facteur or 3) ^ rebirths)
end

function Economie.Multiplicateur(rebirths: number, bonus: number?): number
	return 1 + rebirths * (bonus or 0.5)
end

-- donnees = { Argent, Rebirths, Achats } ; modifie la table seulement si c'est possible
function Economie.Rebirth(donnees, base: number?, facteur: number?): (boolean, string?)
	if donnees.Argent < Economie.CoutRebirth(donnees.Rebirths, base, facteur) then
		return false, "Pas assez d'argent"
	end
	donnees.Rebirths += 1
	donnees.Argent = 0
	donnees.Achats = {}
	return true
end

return Economie
