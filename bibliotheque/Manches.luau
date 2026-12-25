-- Manches : attente → décompte → partie → fin, sans boucle bloquante
local Manches = {}
Manches.__index = Manches

-- cfg = { min = 2, decompte = 15, duree = 120, fin = 6 }
function Manches.new(cfg)
	return setmetatable({ Cfg = cfg, Phase = "Attente", Reste = 0, Vivants = {}, Gagnant = nil, Numero = 0 }, Manches)
end

function Manches:_aller(phase: string, reste: number)
	self.Phase, self.Reste = phase, reste
end

-- À appeler chaque seconde côté serveur. joueurs = liste des clés présentes. Renvoie la nouvelle phase si elle change.
function Manches:Avancer(dt: number, joueurs: { any }): string?
	local avant = self.Phase
	self.Reste = math.max(0, self.Reste - dt)
	if self.Phase == "Attente" then
		if #joueurs >= self.Cfg.min then
			self:_aller("Decompte", self.Cfg.decompte)
		end
	elseif self.Phase == "Decompte" then
		if #joueurs < self.Cfg.min then
			self:_aller("Attente", 0)
		elseif self.Reste <= 0 then
			self.Vivants, self.Gagnant = {}, nil
			for _, j in joueurs do
				self.Vivants[j] = true
			end
			self.Numero += 1
			self:_aller("Partie", self.Cfg.duree)
		end
	elseif self.Phase == "Partie" then
		if self:NombreVivants() <= 1 or self.Reste <= 0 then
			self.Gagnant = if self:NombreVivants() == 1 then next(self.Vivants) else nil
			self:_aller("Fin", self.Cfg.fin)
		end
	elseif self.Reste <= 0 then
		self:_aller("Attente", 0)
	end
	return if self.Phase ~= avant then self.Phase else nil
end

function Manches:NombreVivants(): number
	local n = 0
	for _ in self.Vivants do
		n += 1
	end
	return n
end

-- Mort OU départ du joueur
function Manches:Eliminer(joueur: any)
	self.Vivants[joueur] = nil
end

return Manches
