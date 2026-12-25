// Vrai moteur Luau (WebAssembly) dans un fil à part : compile les scripts et exécute les tests de logique pure.
const moteur = import("./vendor/luau/index.js"); // chargé après la mise en place de onmessage, sinon le premier message est perdu
const prelude = `local __def, __fait = {}, {}
local function __px(n) return setmetatable({}, { __index = function(_, k) if k == "WaitForChild" or k == "FindFirstChild" then return function(_, x) return __px(x) end end return __px(k) end, __tostring = function() return n end }) end
local script = __px("script")
local function require(m) local n = string.match(tostring(m), "[%w_]+$") if __fait[n] == nil then assert(__def[n], "module introuvable : " .. tostring(n)) __fait[n] = __def[n]() end return __fait[n] end
`;
const net = e => String(e?.message ?? e).replace(/\[string "([^"]*)"\]:(\d+): ?/g, "ligne $2 : ").slice(0, 300);
onmessage = async ({ data: d }) => {
  let r = null;
  try {
    const { LuauState } = await moteur, s = await LuauState.createAsync({});
    if (d.op === "compile") r = d.blocs.map(b => { const f = s.loadstring(b, "script"); return typeof f === "string" ? net(f) : null; });
    else {
      const src = prelude + Object.entries(d.modules).map(([n, c]) => `__def[${JSON.stringify(n)}] = function()\n${c.replace(/^(\s*)export type /gm, "$1type ")}\nend\n`).join("") + "do\n" + d.test + "\nend\nreturn true";
      const f = s.loadstring(src, "test"); if (typeof f === "string") r = { ok: false, err: net(f).replace(/ligne \d+ : /, "") };
      else try { await f(); r = { ok: true }; } catch (e) { r = { ok: false, err: net(e).replace(/^ligne \d+ : /, "") }; }
    }
    try { s.destroy(); } catch {}
    postMessage({ id: d.id, r });
  } catch (e) { postMessage({ id: d.id, panne: String(e?.message || e) }); }
};
