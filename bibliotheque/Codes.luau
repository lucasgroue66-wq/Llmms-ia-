-- Codes : codes cadeaux à usage unique. La liste reste dans ServerStorage ou ServerScriptService.
local Codes = {}

function Codes.Nettoyer(texte: any): string?
	if type(texte) ~= "string" or #texte > 40 then
		return nil
	end
	local code = string.upper((string.gsub(texte, "%s", "")))
	return if code ~= "" then code else nil
end

-- liste = { RELEASE = { recompense = { Argent = 500 }, expire = 1780000000, max = 1000 } }
-- utilises = données sauvegardées du joueur ; compteurs = { [code] = nombre d'utilisations }
function Codes.Utiliser(liste, utilises, compteurs, texte: any, maintenant: number): (any?, string)
	local code = Codes.Nettoyer(texte)
	local def = code and liste[code]
	if not code or not def then
		return nil, "Code invalide"
	end
	if utilises[code] then
		return nil, "Code déjà utilisé"
	end
	if def.expire and maintenant >= def.expire then
		return nil, "Code expiré"
	end
	if def.max and (compteurs[code] or 0) >= def.max then
		return nil, "Code épuisé"
	end
	utilises[code] = true
	compteurs[code] = (compteurs[code] or 0) + 1
	return def.recompense, "Code accepté !"
end

return Codes
