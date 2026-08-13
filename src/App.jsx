import { useState, useEffect, useCallback } from "react";
import {
  Calculator, Building2, MapPin, Layers, Save, Trash2, Plus,
  ArrowLeft, LogIn, Ruler, HardHat, ChevronRight, X, FolderOpen,
  Loader2, AlertTriangle
} from "lucide-react";

/* ------------------------------------------------------------------ */
/* DADOS DE REFERÊNCIA (estimativas de mercado — ajuste conforme sua  */
/* praça e fornecedores. Não substitui orçamento de engenheiro.)      */
/* ------------------------------------------------------------------ */

const PADROES = {
  popular:  { label: "Popular",      valor: 1500, desc: "Acabamento simples, projeto padrão" },
  medio:    { label: "Médio",        valor: 2100, desc: "Acabamento intermediário, bom padrão" },
  alto:     { label: "Alto padrão",  valor: 3000, desc: "Acabamento superior, projeto elaborado" },
  luxo:     { label: "Luxo",         valor: 4500, desc: "Materiais nobres, projeto personalizado" },
};

const MATERIAIS = {
  alvenaria:  { label: "Alvenaria convencional", mult: 1.00, desc: "Tijolo/bloco cerâmico — método tradicional" },
  estrutural: { label: "Alvenaria estrutural",   mult: 0.95, desc: "Blocos estruturais — menos fôrma e armação" },
  concreto:   { label: "Concreto armado",        mult: 1.15, desc: "Estrutura robusta, vãos maiores" },
  steel:      { label: "Steel Frame",            mult: 0.90, desc: "Estrutura metálica leve, obra rápida" },
  wood:       { label: "Wood Frame",              mult: 0.80, desc: "Estrutura de madeira, obra rápida" },
};

const ESTADOS = {
  AC: { label: "Acre", mult: 0.90 }, AL: { label: "Alagoas", mult: 0.85 },
  AP: { label: "Amapá", mult: 0.92 }, AM: { label: "Amazonas", mult: 0.93 },
  BA: { label: "Bahia", mult: 0.92 }, CE: { label: "Ceará", mult: 0.88 },
  DF: { label: "Distrito Federal", mult: 1.10 }, ES: { label: "Espírito Santo", mult: 1.00 },
  GO: { label: "Goiás", mult: 0.95 }, MA: { label: "Maranhão", mult: 0.84 },
  MT: { label: "Mato Grosso", mult: 0.94 }, MS: { label: "Mato Grosso do Sul", mult: 0.95 },
  MG: { label: "Minas Gerais", mult: 0.98 }, PA: { label: "Pará", mult: 0.90 },
  PB: { label: "Paraíba", mult: 0.85 }, PR: { label: "Paraná", mult: 1.02 },
  PE: { label: "Pernambuco", mult: 0.90 }, PI: { label: "Piauí", mult: 0.84 },
  RJ: { label: "Rio de Janeiro", mult: 1.12 }, RN: { label: "Rio Grande do Norte", mult: 0.86 },
  RS: { label: "Rio Grande do Sul", mult: 1.05 }, RO: { label: "Rondônia", mult: 0.89 },
  RR: { label: "Roraima", mult: 0.93 }, SC: { label: "Santa Catarina", mult: 1.08 },
  SP: { label: "São Paulo", mult: 1.15 }, SE: { label: "Sergipe", mult: 0.85 },
  TO: { label: "Tocantins", mult: 0.87 },
};

const CATEGORIAS = [
  { key: "fundacao",     label: "Fundação",                    pct: 0.10 },
  { key: "estrutura",    label: "Estrutura",                   pct: 0.20 },
  { key: "alvenaria",    label: "Alvenaria e Vedações",         pct: 0.12 },
  { key: "cobertura",    label: "Cobertura",                    pct: 0.06 },
  { key: "eletrica",     label: "Instalações Elétricas",        pct: 0.06 },
  { key: "hidraulica",   label: "Instalações Hidráulicas",      pct: 0.07 },
  { key: "esquadrias",   label: "Esquadrias (portas/janelas)",  pct: 0.08 },
  { key: "revestimento", label: "Revestimentos e Acabamentos",  pct: 0.20 },
  { key: "pintura",      label: "Pintura",                      pct: 0.05 },
  { key: "loucas",       label: "Louças e Metais",              pct: 0.04 },
  { key: "bdi",          label: "Administração / BDI",           pct: 0.02 },
];

const fmtBRL = (v) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);

function calcular({ area, padrao, material, estado }) {
  const base = PADROES[padrao].valor;
  const m = MATERIAIS[material].mult;
  const r = ESTADOS[estado].mult;
  const precoM2 = base * m * r;
  const total = precoM2 * area;
  const breakdown = CATEGORIAS.map((c) => ({ ...c, valor: total * c.pct }));
  return { precoM2, total, breakdown };
}

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ------------------------------------------------------------------ */
/* UI — estilo "planta de engenharia": azul projeto + papel concreto  */
/* ------------------------------------------------------------------ */

const Blueprint = ({ className = "" }) => (
  <svg className={className} width="0" height="0">
    <defs>
      <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
        <path d="M 24 0 L 0 0 0 24" fill="none" stroke="currentColor" strokeWidth="0.5" />
      </pattern>
    </defs>
  </svg>
);

function Corner({ pos }) {
  const posClass = {
    tl: "top-1 left-1 border-t-2 border-l-2",
    tr: "top-1 right-1 border-t-2 border-r-2",
    bl: "bottom-1 left-1 border-b-2 border-l-2",
    br: "bottom-1 right-1 border-b-2 border-r-2",
  }[pos];
  return <span className={`absolute w-3 h-3 ${posClass} border-[var(--accent)]/60`} />;
}

function Panel({ children, className = "" }) {
  return (
    <div className={`relative bg-[var(--paper)] border border-[var(--ink)]/15 ${className}`}>
      <Corner pos="tl" /><Corner pos="tr" /><Corner pos="bl" /><Corner pos="br" />
      {children}
    </div>
  );
}

export default function App() {
  const [stage, setStage] = useState("boot"); // boot | login | dashboard | form | result
  const [profile, setProfile] = useState(null);
  const [nameInput, setNameInput] = useState("");
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [current, setCurrent] = useState(null); // projeto sendo visto/editado
  const [formState, setFormState] = useState({
    nome: "", area: "", padrao: "medio", material: "alvenaria", estado: "SP",
  });

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const idx = await window.storage.list("project:");
      const keys = idx?.keys || [];
      const items = [];
      for (const k of keys) {
        try {
          const r = await window.storage.get(k, false);
          if (r?.value) items.push(JSON.parse(r.value));
        } catch { /* chave inválida, ignora */ }
      }
      items.sort((a, b) => b.createdAt - a.createdAt);
      setProjects(items);
    } catch {
      setError("Não foi possível carregar seus orçamentos agora.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const r = await window.storage.get("profile", false);
        if (r?.value) {
          const p = JSON.parse(r.value);
          setProfile(p);
          setStage("dashboard");
          return;
        }
      } catch { /* sem perfil salvo ainda */ }
      setStage("login");
    })();
  }, []);

  useEffect(() => {
    if (stage === "dashboard") loadProjects();
  }, [stage, loadProjects]);

  async function handleLogin(e) {
    e.preventDefault();
    const name = nameInput.trim();
    if (!name) return;
    const p = { name };
    try {
      await window.storage.set("profile", JSON.stringify(p), false);
    } catch { /* segue mesmo se falhar, mantém sessão local */ }
    setProfile(p);
    setStage("dashboard");
  }

  function handleLogout() {
    setProfile(null);
    setNameInput("");
    setProjects([]);
    setStage("login");
  }

  function openNewForm() {
    setFormState({ nome: "", area: "", padrao: "medio", material: "alvenaria", estado: "SP" });
    setCurrent(null);
    setStage("form");
  }

  function openEditForm(proj) {
    setFormState({
      nome: proj.nome, area: String(proj.area), padrao: proj.padrao,
      material: proj.material, estado: proj.estado,
    });
    setCurrent(proj);
    setStage("form");
  }

  async function handleSaveProject(e) {
    e.preventDefault();
    const area = parseFloat(formState.area);
    if (!formState.nome.trim() || !area || area <= 0) return;
    const id = current?.id || uid();
    const proj = {
      id,
      nome: formState.nome.trim(),
      area,
      padrao: formState.padrao,
      material: formState.material,
      estado: formState.estado,
      createdAt: current?.createdAt || Date.now(),
    };
    try {
      await window.storage.set(`project:${id}`, JSON.stringify(proj), false);
    } catch {
      setError("Não foi possível salvar. Tente novamente.");
      return;
    }
    setCurrent(proj);
    setStage("result");
  }

  async function handleDelete(id) {
    try {
      await window.storage.delete(`project:${id}`, false);
    } catch { /* ignora */ }
    setProjects((prev) => prev.filter((p) => p.id !== id));
  }

  /* ---------------------------- BOOT ---------------------------- */
  if (stage === "boot") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0b1d2e]">
        <Loader2 className="w-8 h-8 text-white/60 animate-spin" />
      </div>
    );
  }

  /* ---------------------------- LOGIN ---------------------------- */
  if (stage === "login") {
    return (
      <div
        className="min-h-screen flex items-center justify-center p-6 relative overflow-hidden"
        style={{
          background: "#0b1d2e",
          backgroundImage:
            "linear-gradient(rgba(255,255,255,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.06) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      >
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Oswald:wght@500;700&family=JetBrains+Mono:wght@400;600&display=swap');
        `}</style>
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-orange-500/10 blur-3xl" />
        <div className="absolute bottom-0 left-0 w-72 h-72 rounded-full bg-sky-400/10 blur-3xl" />

        <div
          className="relative w-full max-w-sm p-8 backdrop-blur-sm bg-white/[0.04] border border-white/15"
          style={{ ["--accent"]: "#ff6b35" }}
        >
          <Corner pos="tl" /><Corner pos="tr" /><Corner pos="bl" /><Corner pos="br" />
          <div className="flex items-center gap-2 mb-1" style={{ color: "#ff6b35" }}>
            <HardHat className="w-5 h-5" style={{ color: "#ff6b35" }} />
            <span className="text-xs tracking-[0.2em] font-semibold" style={{ fontFamily: "'JetBrains Mono', monospace", color: "#ff6b35" }}>
              PROJETO Nº 001
            </span>
          </div>
          <h1
            className="text-3xl font-bold text-white mb-1 leading-tight"
            style={{ fontFamily: "'Oswald', sans-serif" }}
          >
            CALCULADORA DE<br />CUSTO DE OBRA
          </h1>
          <p className="text-sm text-white/65 mb-6">
            Estimativas por área, padrão, material e região.
          </p>

          <form onSubmit={handleLogin} className="space-y-3">
            <label className="block text-xs font-semibold tracking-wide text-white/75" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
              SEU NOME / IDENTIFICAÇÃO
            </label>
            <input
              autoFocus
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="ex.: Alanne"
              className="w-full px-4 py-3 border-2 border-white/20 focus:border-[#ff6b35] outline-none bg-white/95 text-[#0b1d2e] transition-colors"
            />
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 bg-[#ff6b35] text-white font-semibold py-3 hover:bg-white hover:text-[#0b1d2e] transition-colors"
              style={{ fontFamily: "'Oswald', sans-serif", letterSpacing: "0.05em" }}
            >
              <LogIn className="w-4 h-4" /> ENTRAR NO PROJETO
            </button>
          </form>
          <p className="mt-4 text-[11px] text-white/45 leading-relaxed">
            Isso não é um login com senha — é só um identificador para organizar
            seus orçamentos salvos aqui neste app.
          </p>
        </div>
      </div>
    );
  }

  const headerBar = (
    <header className="sticky top-0 z-10 bg-[#0b1d2e] text-white px-5 py-4 flex items-center justify-between shadow-lg">
      <div className="flex items-center gap-2">
        <HardHat className="w-5 h-5 text-[#ff6b35]" />
        <span className="font-bold tracking-wide" style={{ fontFamily: "'Oswald', sans-serif" }}>
          CUSTO DE OBRA
        </span>
      </div>
      <div className="flex items-center gap-3 text-xs text-white/70" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
        <span>{profile?.name}</span>
        <button onClick={handleLogout} className="underline hover:text-[#ff6b35]">saír</button>
      </div>
    </header>
  );

  /* -------------------------- DASHBOARD -------------------------- */
  if (stage === "dashboard") {
    return (
      <div className="min-h-screen bg-[#f0ede4]" style={{ ["--accent"]: "#ff6b35", ["--paper"]: "#f0ede4", ["--ink"]: "#0b1d2e" }}>
        <style>{`@import url('https://fonts.googleapis.com/css2?family=Oswald:wght@500;700&family=JetBrains+Mono:wght@400;600&display=swap');`}</style>
        {headerBar}

        <main className="max-w-3xl mx-auto p-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-xl font-bold text-[#0b1d2e]" style={{ fontFamily: "'Oswald', sans-serif" }}>
                SEUS ORÇAMENTOS
              </h2>
              <p className="text-sm text-[#0b1d2e]/55">
                {projects.length} projeto{projects.length !== 1 ? "s" : ""} salvo{projects.length !== 1 ? "s" : ""}
              </p>
            </div>
            <button
              onClick={openNewForm}
              className="flex items-center gap-2 bg-[#ff6b35] text-white font-semibold px-4 py-2.5 hover:bg-[#e5541f] transition-colors"
              style={{ fontFamily: "'Oswald', sans-serif" }}
            >
              <Plus className="w-4 h-4" /> NOVO
            </button>
          </div>

          {error && (
            <div className="mb-4 flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 px-3 py-2">
              <AlertTriangle className="w-4 h-4" /> {error}
            </div>
          )}

          {loading ? (
            <div className="flex items-center gap-2 text-[#0b1d2e]/50 py-10 justify-center">
              <Loader2 className="w-5 h-5 animate-spin" /> Carregando...
            </div>
          ) : projects.length === 0 ? (
            <Panel className="p-10 text-center">
              <FolderOpen className="w-10 h-10 mx-auto text-[#0b1d2e]/25 mb-3" />
              <p className="text-[#0b1d2e]/60 mb-4">Nenhum orçamento salvo ainda.</p>
              <button
                onClick={openNewForm}
                className="inline-flex items-center gap-2 text-[#ff6b35] font-semibold underline"
              >
                Criar o primeiro orçamento <ChevronRight className="w-4 h-4" />
              </button>
            </Panel>
          ) : (
            <div className="grid gap-3">
              {projects.map((p) => {
                const { total, precoM2 } = calcular(p);
                return (
                  <Panel
                    key={p.id}
                    className="p-4 flex items-center justify-between gap-4 cursor-pointer hover:border-[#ff6b35]/50 transition-colors"
                    onClick={() => { setCurrent(p); setStage("result"); }}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#0b1d2e] truncate">{p.nome}</p>
                      <p className="text-xs text-[#0b1d2e]/55 flex items-center gap-3 mt-1" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                        <span className="flex items-center gap-1"><Ruler className="w-3 h-3" />{p.area} m²</span>
                        <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{p.estado}</span>
                        <span className="flex items-center gap-1"><Layers className="w-3 h-3" />{PADROES[p.padrao]?.label}</span>
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="font-bold text-[#0b1d2e]" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                        {fmtBRL(total)}
                      </p>
                      <p className="text-[11px] text-[#0b1d2e]/45">{fmtBRL(precoM2)}/m²</p>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDelete(p.id); }}
                      className="text-[#0b1d2e]/30 hover:text-red-600 transition-colors flex-shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </Panel>
                );
              })}
            </div>
          )}
        </main>
      </div>
    );
  }

  /* ---------------------------- FORM ---------------------------- */
  if (stage === "form") {
    return (
      <div className="min-h-screen bg-[#f0ede4]" style={{ ["--accent"]: "#ff6b35", ["--paper"]: "#ffffff", ["--ink"]: "#0b1d2e" }}>
        <style>{`@import url('https://fonts.googleapis.com/css2?family=Oswald:wght@500;700&family=JetBrains+Mono:wght@400;600&display=swap');`}</style>
        {headerBar}
        <main className="max-w-lg mx-auto p-5">
          <button
            onClick={() => setStage("dashboard")}
            className="flex items-center gap-1 text-sm text-[#0b1d2e]/60 hover:text-[#ff6b35] mb-4"
          >
            <ArrowLeft className="w-4 h-4" /> voltar
          </button>

          <Panel className="p-6">
            <h2 className="text-xl font-bold text-[#0b1d2e] mb-5 flex items-center gap-2" style={{ fontFamily: "'Oswald', sans-serif" }}>
              <Calculator className="w-5 h-5 text-[#ff6b35]" />
              {current ? "EDITAR ORÇAMENTO" : "NOVO ORÇAMENTO"}
            </h2>

            <form onSubmit={handleSaveProject} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-[#0b1d2e]/70 mb-1" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                  NOME DO PROJETO
                </label>
                <input
                  value={formState.nome}
                  onChange={(e) => setFormState((s) => ({ ...s, nome: e.target.value }))}
                  placeholder="ex.: Casa térrea 120m²"
                  className="w-full px-3 py-2.5 border-2 border-[#0b1d2e]/15 focus:border-[#ff6b35] outline-none transition-colors"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0b1d2e]/70 mb-1 flex items-center gap-1" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                  <Ruler className="w-3 h-3" /> ÁREA CONSTRUÍDA (m²)
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.1"
                  value={formState.area}
                  onChange={(e) => setFormState((s) => ({ ...s, area: e.target.value }))}
                  placeholder="ex.: 120"
                  className="w-full px-3 py-2.5 border-2 border-[#0b1d2e]/15 focus:border-[#ff6b35] outline-none transition-colors"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0b1d2e]/70 mb-1.5 flex items-center gap-1" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                  <Layers className="w-3 h-3" /> PADRÃO DE ACABAMENTO
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(PADROES).map(([key, p]) => (
                    <button
                      type="button"
                      key={key}
                      onClick={() => setFormState((s) => ({ ...s, padrao: key }))}
                      className={`text-left p-3 border-2 transition-colors ${
                        formState.padrao === key
                          ? "border-[#ff6b35] bg-[#ff6b35]/5"
                          : "border-[#0b1d2e]/12 hover:border-[#0b1d2e]/30"
                      }`}
                    >
                      <p className="font-semibold text-sm text-[#0b1d2e]">{p.label}</p>
                      <p className="text-[11px] text-[#0b1d2e]/55">{fmtBRL(p.valor)}/m²</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0b1d2e]/70 mb-1.5 flex items-center gap-1" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                  <Building2 className="w-3 h-3" /> SISTEMA CONSTRUTIVO
                </label>
                <select
                  value={formState.material}
                  onChange={(e) => setFormState((s) => ({ ...s, material: e.target.value }))}
                  className="w-full px-3 py-2.5 border-2 border-[#0b1d2e]/15 focus:border-[#ff6b35] outline-none bg-white transition-colors"
                >
                  {Object.entries(MATERIAIS).map(([key, m]) => (
                    <option key={key} value={key}>{m.label} — {m.desc}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0b1d2e]/70 mb-1.5 flex items-center gap-1" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                  <MapPin className="w-3 h-3" /> ESTADO DA OBRA
                </label>
                <select
                  value={formState.estado}
                  onChange={(e) => setFormState((s) => ({ ...s, estado: e.target.value }))}
                  className="w-full px-3 py-2.5 border-2 border-[#0b1d2e]/15 focus:border-[#ff6b35] outline-none bg-white transition-colors"
                >
                  {Object.entries(ESTADOS)
                    .sort((a, b) => a[1].label.localeCompare(b[1].label))
                    .map(([key, e]) => (
                      <option key={key} value={key}>{e.label}</option>
                    ))}
                </select>
              </div>

              <button
                type="submit"
                className="w-full flex items-center justify-center gap-2 bg-[#0b1d2e] text-white font-semibold py-3.5 hover:bg-[#ff6b35] transition-colors"
                style={{ fontFamily: "'Oswald', sans-serif", letterSpacing: "0.05em" }}
              >
                <Save className="w-4 h-4" /> CALCULAR E SALVAR
              </button>
            </form>
          </Panel>
        </main>
      </div>
    );
  }

  /* --------------------------- RESULT ---------------------------- */
  if (stage === "result" && current) {
    const { precoM2, total, breakdown } = calcular(current);
    const maxVal = Math.max(...breakdown.map((b) => b.valor));
    return (
      <div className="min-h-screen bg-[#f0ede4]" style={{ ["--accent"]: "#ff6b35", ["--paper"]: "#ffffff", ["--ink"]: "#0b1d2e" }}>
        <style>{`@import url('https://fonts.googleapis.com/css2?family=Oswald:wght@500;700&family=JetBrains+Mono:wght@400;600&display=swap');`}</style>
        {headerBar}
        <main className="max-w-2xl mx-auto p-5">
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={() => setStage("dashboard")}
              className="flex items-center gap-1 text-sm text-[#0b1d2e]/60 hover:text-[#ff6b35]"
            >
              <ArrowLeft className="w-4 h-4" /> voltar
            </button>
            <div className="flex gap-3 text-sm">
              <button onClick={() => openEditForm(current)} className="text-[#0b1d2e]/60 hover:text-[#ff6b35] font-medium">editar</button>
              <button onClick={() => { handleDelete(current.id); setStage("dashboard"); }} className="text-[#0b1d2e]/60 hover:text-red-600 font-medium">excluir</button>
            </div>
          </div>

          <Panel className="p-6 mb-4">
            <p className="text-xs tracking-widest text-[#ff6b35] font-semibold mb-1" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
              ESTIMATIVA DE CUSTO
            </p>
            <h2 className="text-2xl font-bold text-[#0b1d2e] mb-4" style={{ fontFamily: "'Oswald', sans-serif" }}>
              {current.nome}
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5 text-sm">
              <div className="border border-[#0b1d2e]/10 p-3">
                <p className="text-[#0b1d2e]/45 text-[11px]">ÁREA</p>
                <p className="font-semibold text-[#0b1d2e]">{current.area} m²</p>
              </div>
              <div className="border border-[#0b1d2e]/10 p-3">
                <p className="text-[#0b1d2e]/45 text-[11px]">PADRÃO</p>
                <p className="font-semibold text-[#0b1d2e]">{PADROES[current.padrao].label}</p>
              </div>
              <div className="border border-[#0b1d2e]/10 p-3">
                <p className="text-[#0b1d2e]/45 text-[11px]">SISTEMA</p>
                <p className="font-semibold text-[#0b1d2e]">{MATERIAIS[current.material].label}</p>
              </div>
              <div className="border border-[#0b1d2e]/10 p-3">
                <p className="text-[#0b1d2e]/45 text-[11px]">ESTADO</p>
                <p className="font-semibold text-[#0b1d2e]">{ESTADOS[current.estado].label}</p>
              </div>
            </div>

            <div className="flex items-end justify-between border-t-2 border-dashed border-[#0b1d2e]/15 pt-4">
              <div>
                <p className="text-[#0b1d2e]/50 text-sm">Custo estimado por m²</p>
                <p className="text-lg font-semibold text-[#0b1d2e]" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                  {fmtBRL(precoM2)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[#0b1d2e]/50 text-sm">Custo total estimado</p>
                <p className="text-3xl font-bold text-[#ff6b35]" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                  {fmtBRL(total)}
                </p>
              </div>
            </div>
          </Panel>

          <Panel className="p-6">
            <h3 className="text-sm font-bold text-[#0b1d2e] mb-4 tracking-wide" style={{ fontFamily: "'Oswald', sans-serif" }}>
              DETALHAMENTO POR ETAPA
            </h3>
            <div className="space-y-2.5">
              {breakdown.map((b) => (
                <div key={b.key}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-[#0b1d2e]/75">{b.label}</span>
                    <span className="font-semibold text-[#0b1d2e]" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                      {fmtBRL(b.valor)}
                    </span>
                  </div>
                  <div className="h-2 bg-[#0b1d2e]/8">
                    <div
                      className="h-full bg-[#ff6b35]"
                      style={{ width: `${(b.valor / maxVal) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[#0b1d2e]/40 mt-5 leading-relaxed">
              * Valores estimados com base em médias de mercado, padrão construtivo,
              sistema construtivo e região. Não substitui orçamento detalhado de
              engenheiro/arquiteto responsável pela obra.
            </p>
          </Panel>
        </main>
      </div>
    );
  }

  return null;
}
