-- Garde : protège les RemoteEvents (types, bornes, anti-spam)
local Garde = {}
Garde.__index = Garde

-- 5 demandes d'un coup au maximum, puis `parSeconde` demandes par seconde
function Garde.new(parSeconde: number, rafale: number?)
	return setmetatable({ taux = parSeconde, max = rafale or parSeconde, joueurs = {} }, Garde)
end

function Garde:Autorise(cle: any, maintenant: number): boolean
	local j = self.joueurs[cle]
	if not j then
		j = { jetons = self.max, t = maintenant }
		self.joueurs[cle] = j
	end
	j.jetons = math.min(self.max, j.jetons + math.max(0, maintenant - j.t) * self.taux)
	j.t = maintenant
	if j.jetons < 1 then
		return false
	end
	j.jetons -= 1
	return true
end

-- À appeler dans Players.PlayerRemoving
function Garde:Oublier(cle: any)
	self.joueurs[cle] = nil
end

-- Nombre fini, dans les bornes, entier si demandé
function Garde.Nombre(v: any, min: number, max: number, entier: boolean?): boolean
	return type(v) == "number" and v == v and v >= min and v <= max and (not entier or v % 1 == 0)
end

function Garde.Texte(v: any, max: number): boolean
	return type(v) == "string" and #v > 0 and #v <= max
end

return Garde
