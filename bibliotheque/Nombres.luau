-- Nombres : 1.5K, 2.3M… et durées 1 h 05
local Nombres = {}
local SUFFIXES = { "", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No", "Dc" }

function Nombres.Court(n: number): string
	if n ~= n then
		return "0"
	end
	if n == math.huge or n == -math.huge then
		return if n > 0 then "∞" else "-∞"
	end
	local signe = if n < 0 then "-" else ""
	n = math.abs(n)
	local i = 1
	while n >= 1000 and i < #SUFFIXES do
		n /= 1000
		i += 1
	end
	if i == 1 then
		return signe .. tostring(math.floor(n))
	end
	-- on coupe sans arrondir : 999 999 donne 999.9K et jamais 1000K
	local coupe = math.floor(n * 10 + 1e-6) / 10
	local texte = if coupe % 1 == 0 then string.format("%d", coupe) else string.format("%.1f", coupe)
	return signe .. texte .. SUFFIXES[i]
end

function Nombres.Duree(secondes: number): string
	local s = math.max(0, math.floor(secondes))
	local h, m = s // 3600, s % 3600 // 60
	if h > 0 then
		return string.format("%d h %02d", h, m)
	end
	return string.format("%d:%02d", m, s % 60)
end

return Nombres
