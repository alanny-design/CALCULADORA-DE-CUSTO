import { useState, useEffect, useCallback, useRef } from "react";
import {
  Calculator, Building2, MapPin, Layers, Save, Trash2, Plus,
  ArrowLeft, LogIn, Ruler, HardHat, ChevronRight, X, FolderOpen,
  Loader2, AlertTriangle, Store, Crosshair, Info
} from "lucide-react";
import { ESTADOS, FONTE, ATUALIZADO_EM } from "./data/regioes.js";
import { buscarLojasProximas } from "./lib/overpass.js";
import MapaLocalizacao from "./components/MapaLocalizacao.jsx";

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
/* UI — estilo "planta de engenharia": uma única folha azul-blueprint */
/* (#0b1d2e) do login ao resultado, com painéis translúcidos, cantos  */
/* de canto marcados em laranja e rótulos em mono, como anotações de  */
/* prancheta técnica.                                                 */
/* ------------------------------------------------------------------ */

const BLUEPRINT_BG = {
  backgroundColor: "#0b1d2e",
  backgroundImage:
    "linear-gradient(rgba(255,255,255,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.06) 1px, transparent 1px)",
  backgroundSize: "28px 28px",
};

const INPUT_CLS =
  "w-full px-3 py-2.5 border-2 border-white/15 focus:border-[#ff6b35] outline-none bg-white/5 text-white placeholder:text-white/30 transition-colors";
const BTN_PRIMARY =
  "flex items-center justify-center gap-2 bg-[#ff6b35] text-white font-semibold hover:bg-[#e5541f] transition-colors";
const BTN_SECONDARY =
  "flex items-center gap-1.5 text-xs font-semibold bg-white/5 border border-white/15 text-white px-3 py-2 hover:border-[#ff6b35] hover:text-[#ff6b35] transition-colors disabled:opacity-50";

function Corner({ pos }) {
  const posClass = {
    tl: "top-1 left-1 border-t-2 border-l-2",
    tr: "top-1 right-1 border-t-2 border-r-2",
    bl: "bottom-1 left-1 border-b-2 border-l-2",
    br: "bottom-1 right-1 border-b-2 border-r-2",
  }[pos];
  return <span className={`absolute w-3 h-3 ${posClass} border-[#ff6b35]/60`} />;
}

function Panel({ children, className = "" }) {
  return (
    <div className={`relative bg-white/[0.04] border border-white/15 ${className}`}>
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
    lat: ESTADOS.SP.lat, lng: ESTADOS.SP.lng, raioKm: 5,
  });
  const [lojas, setLojas] = useState([]);
  const [lojasLoading, setLojasLoading] = useState(false);
  const [lojasError, setLojasError] = useState("");
  const buscaLojasRef = useRef(null);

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
    setFormState({
      nome: "", area: "", padrao: "medio", material: "alvenaria", estado: "SP",
      lat: ESTADOS.SP.lat, lng: ESTADOS.SP.lng, raioKm: 5,
    });
    setLojas([]);
    setLojasError("");
    setCurrent(null);
    setStage("form");
  }

  function openEditForm(proj) {
    const estadoRef = ESTADOS[proj.estado];
    setFormState({
      nome: proj.nome, area: String(proj.area), padrao: proj.padrao,
      material: proj.material, estado: proj.estado,
      lat: proj.lat ?? estadoRef.lat, lng: proj.lng ?? estadoRef.lng, raioKm: proj.raioKm ?? 5,
    });
    setLojas([]);
    setLojasError("");
    setCurrent(proj);
    setStage("form");
  }

  function handleEstadoChange(uf) {
    setFormState((s) => ({ ...s, estado: uf, lat: ESTADOS[uf].lat, lng: ESTADOS[uf].lng }));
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
      lat: formState.lat,
      lng: formState.lng,
      raioKm: formState.raioKm,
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

  useEffect(() => {
    if (stage === "result") {
      setLojas([]);
      setLojasError("");
    }
  }, [current, stage]);

  function handleUsarMinhaLocalizacao() {
    if (!navigator.geolocation) {
      setError("Geolocalização não disponível neste navegador.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFormState((s) => ({ ...s, lat: pos.coords.latitude, lng: pos.coords.longitude }));
      },
      () => setError("Não foi possível obter sua localização.")
    );
  }

  async function handleBuscarLojas(lat, lng, raioKm) {
    buscaLojasRef.current?.abort();
    const controller = new AbortController();
    buscaLojasRef.current = controller;
    setLojasLoading(true);
    setLojasError("");
    try {
      const resultado = await buscarLojasProximas(lat, lng, raioKm * 1000, controller.signal);
      setLojas(resultado);
    } catch (err) {
      if (err.name !== "AbortError") {
        setLojasError("Não foi possível buscar lojas próximas agora. Tente novamente.");
      }
    } finally {
      setLojasLoading(false);
    }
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
        style={BLUEPRINT_BG}
      >
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-orange-500/10 blur-3xl" />
        <div className="absolute bottom-0 left-0 w-72 h-72 rounded-full bg-sky-400/10 blur-3xl" />

        <div className="relative w-full max-w-sm p-8 backdrop-blur-sm bg-white/[0.04] border border-white/15">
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
              className={INPUT_CLS}
            />
            <button
              type="submit"
              className={`w-full py-3 ${BTN_PRIMARY}`}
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
    <header className="sticky top-0 z-10 bg-[#0b1d2e] text-white px-5 py-4 flex items-center justify-between border-b border-white/10">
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
      <div className="min-h-screen" style={BLUEPRINT_BG}>
        {headerBar}

        <main className="max-w-3xl mx-auto p-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-xl font-bold text-white" style={{ fontFamily: "'Oswald', sans-serif" }}>
                SEUS ORÇAMENTOS
              </h2>
              <p className="text-sm text-white/55">
                {projects.length} projeto{projects.length !== 1 ? "s" : ""} salvo{projects.length !== 1 ? "s" : ""}
              </p>
            </div>
            <button
              onClick={openNewForm}
              className={`px-4 py-2.5 ${BTN_PRIMARY}`}
              style={{ fontFamily: "'Oswald', sans-serif" }}
            >
              <Plus className="w-4 h-4" /> NOVO
            </button>
          </div>

          {error && (
            <div className="mb-4 flex items-center gap-2 text-sm text-red-300 bg-red-500/10 border border-red-500/30 px-3 py-2">
              <AlertTriangle className="w-4 h-4" /> {error}
            </div>
          )}

          {loading ? (
            <div className="flex items-center gap-2 text-white/50 py-10 justify-center">
              <Loader2 className="w-5 h-5 animate-spin" /> Carregando...
            </div>
          ) : projects.length === 0 ? (
            <Panel className="p-10 text-center">
              <FolderOpen className="w-10 h-10 mx-auto text-white/25 mb-3" />
              <p className="text-white/60 mb-4">Nenhum orçamento salvo ainda.</p>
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
                      <p className="font-semibold text-white truncate">{p.nome}</p>
                      <p className="text-xs text-white/55 flex items-center gap-3 mt-1" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                        <span className="flex items-center gap-1"><Ruler className="w-3 h-3" />{p.area} m²</span>
                        <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{p.estado}</span>
                        <span className="flex items-center gap-1"><Layers className="w-3 h-3" />{PADROES[p.padrao]?.label}</span>
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="font-bold text-white" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                        {fmtBRL(total)}
                      </p>
                      <p className="text-[11px] text-white/45">{fmtBRL(precoM2)}/m²</p>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDelete(p.id); }}
                      className="text-white/30 hover:text-red-400 transition-colors flex-shrink-0"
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
      <div className="min-h-screen" style={BLUEPRINT_BG}>
        {headerBar}
        <main className="max-w-lg mx-auto p-5">
          <button
            onClick={() => setStage("dashboard")}
            className="flex items-center gap-1 text-sm text-white/60 hover:text-[#ff6b35] mb-4"
          >
            <ArrowLeft className="w-4 h-4" /> voltar
          </button>

          <Panel className="p-6">
            <h2 className="text-xl font-bold text-white mb-5 flex items-center gap-2" style={{ fontFamily: "'Oswald', sans-serif" }}>
              <Calculator className="w-5 h-5 text-[#ff6b35]" />
              {current ? "EDITAR ORÇAMENTO" : "NOVO ORÇAMENTO"}
            </h2>

            <form onSubmit={handleSaveProject} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-white/70 mb-1" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                  NOME DO PROJETO
                </label>
                <input
                  value={formState.nome}
                  onChange={(e) => setFormState((s) => ({ ...s, nome: e.target.value }))}
                  placeholder="ex.: Casa térrea 120m²"
                  className={INPUT_CLS}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-white/70 mb-1 flex items-center gap-1" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                  <Ruler className="w-3 h-3" /> ÁREA CONSTRUÍDA (m²)
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.1"
                  value={formState.area}
                  onChange={(e) => setFormState((s) => ({ ...s, area: e.target.value }))}
                  placeholder="ex.: 120"
                  className={INPUT_CLS}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-white/70 mb-1.5 flex items-center gap-1" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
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
                          ? "border-[#ff6b35] bg-[#ff6b35]/10"
                          : "border-white/12 hover:border-white/30"
                      }`}
                    >
                      <p className="font-semibold text-sm text-white">{p.label}</p>
                      <p className="text-[11px] text-white/55">{fmtBRL(p.valor)}/m²</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-white/70 mb-1.5 flex items-center gap-1" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                  <Building2 className="w-3 h-3" /> SISTEMA CONSTRUTIVO
                </label>
                <select
                  value={formState.material}
                  onChange={(e) => setFormState((s) => ({ ...s, material: e.target.value }))}
                  className={INPUT_CLS}
                >
                  {Object.entries(MATERIAIS).map(([key, m]) => (
                    <option key={key} value={key} className="bg-[#12283c] text-white">{m.label} — {m.desc}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-white/70 mb-1.5 flex items-center gap-1" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                  <MapPin className="w-3 h-3" /> ESTADO DA OBRA
                </label>
                <select
                  value={formState.estado}
                  onChange={(e) => handleEstadoChange(e.target.value)}
                  className={INPUT_CLS}
                >
                  {Object.entries(ESTADOS)
                    .sort((a, b) => a[1].label.localeCompare(b[1].label))
                    .map(([key, e]) => (
                      <option key={key} value={key} className="bg-[#12283c] text-white">{e.label}</option>
                    ))}
                </select>
                <p className="mt-1.5 text-[11px] text-white/40 flex items-start gap-1">
                  <Info className="w-3 h-3 mt-0.5 flex-shrink-0" />
                  {FONTE} Última revisão: {ATUALIZADO_EM}.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-white/70 flex items-center gap-1" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                    <MapPin className="w-3 h-3" /> LOCALIZAÇÃO DA OBRA (opcional)
                  </label>
                  <button
                    type="button"
                    onClick={handleUsarMinhaLocalizacao}
                    className="flex items-center gap-1 text-[11px] font-semibold text-[#ff6b35] hover:underline"
                  >
                    <Crosshair className="w-3 h-3" /> usar minha localização
                  </button>
                </div>
                <p className="text-[11px] text-white/50 mb-2">
                  Clique no mapa ou arraste o marcador para posicionar a obra. Isso habilita a
                  busca de lojas de material de construção próximas no resultado.
                </p>
                <MapaLocalizacao
                  lat={formState.lat}
                  lng={formState.lng}
                  raioKm={formState.raioKm}
                  onSelecionar={(lat, lng) => setFormState((s) => ({ ...s, lat, lng }))}
                />
                <div className="mt-2 flex items-center gap-3">
                  <label className="text-[11px] text-white/60 whitespace-nowrap" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                    RAIO: {formState.raioKm} km
                  </label>
                  <input
                    type="range"
                    min="1"
                    max="15"
                    step="1"
                    value={formState.raioKm}
                    onChange={(e) => setFormState((s) => ({ ...s, raioKm: Number(e.target.value) }))}
                    className="flex-1 accent-[#ff6b35]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className={`w-full py-3.5 ${BTN_PRIMARY}`}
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
      <div className="min-h-screen" style={BLUEPRINT_BG}>
        {headerBar}
        <main className="max-w-2xl mx-auto p-5">
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={() => setStage("dashboard")}
              className="flex items-center gap-1 text-sm text-white/60 hover:text-[#ff6b35]"
            >
              <ArrowLeft className="w-4 h-4" /> voltar
            </button>
            <div className="flex gap-3 text-sm">
              <button onClick={() => openEditForm(current)} className="text-white/60 hover:text-[#ff6b35] font-medium">editar</button>
              <button onClick={() => { handleDelete(current.id); setStage("dashboard"); }} className="text-white/60 hover:text-red-400 font-medium">excluir</button>
            </div>
          </div>

          <Panel className="p-6 mb-4">
            <p className="text-xs tracking-widest text-[#ff6b35] font-semibold mb-1" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
              ESTIMATIVA DE CUSTO
            </p>
            <h2 className="text-2xl font-bold text-white mb-4" style={{ fontFamily: "'Oswald', sans-serif" }}>
              {current.nome}
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5 text-sm">
              <div className="border border-white/10 p-3">
                <p className="text-white/45 text-[11px]">ÁREA</p>
                <p className="font-semibold text-white">{current.area} m²</p>
              </div>
              <div className="border border-white/10 p-3">
                <p className="text-white/45 text-[11px]">PADRÃO</p>
                <p className="font-semibold text-white">{PADROES[current.padrao].label}</p>
              </div>
              <div className="border border-white/10 p-3">
                <p className="text-white/45 text-[11px]">SISTEMA</p>
                <p className="font-semibold text-white">{MATERIAIS[current.material].label}</p>
              </div>
              <div className="border border-white/10 p-3">
                <p className="text-white/45 text-[11px]">ESTADO</p>
                <p className="font-semibold text-white">{ESTADOS[current.estado].label}</p>
              </div>
            </div>

            <div className="flex items-end justify-between border-t-2 border-dashed border-white/15 pt-4">
              <div>
                <p className="text-white/50 text-sm">Custo estimado por m²</p>
                <p className="text-lg font-semibold text-white" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                  {fmtBRL(precoM2)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-white/50 text-sm">Custo total estimado</p>
                <p className="text-3xl font-bold text-[#ff6b35]" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                  {fmtBRL(total)}
                </p>
              </div>
            </div>
          </Panel>

          <Panel className="p-6">
            <h3 className="text-sm font-bold text-white mb-4 tracking-wide" style={{ fontFamily: "'Oswald', sans-serif" }}>
              DETALHAMENTO POR ETAPA
            </h3>
            <div className="space-y-2.5">
              {breakdown.map((b) => (
                <div key={b.key}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-white/75">{b.label}</span>
                    <span className="font-semibold text-white" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                      {fmtBRL(b.valor)}
                    </span>
                  </div>
                  <div className="h-2 bg-white/10">
                    <div
                      className="h-full bg-[#ff6b35]"
                      style={{ width: `${(b.valor / maxVal) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-white/40 mt-5 leading-relaxed">
              * Valores estimados com base em médias de mercado, padrão construtivo,
              sistema construtivo e região. Não substitui orçamento detalhado de
              engenheiro/arquiteto responsável pela obra.
            </p>
          </Panel>

          {current.lat != null && current.lng != null && (
            <Panel className="p-6 mt-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-white tracking-wide flex items-center gap-2" style={{ fontFamily: "'Oswald', sans-serif" }}>
                  <Store className="w-4 h-4 text-[#ff6b35]" /> LOJAS DE MATERIAL DE CONSTRUÇÃO PRÓXIMAS
                </h3>
                <button
                  onClick={() => handleBuscarLojas(current.lat, current.lng, current.raioKm || 5)}
                  disabled={lojasLoading}
                  className={BTN_SECONDARY}
                >
                  {lojasLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Store className="w-3.5 h-3.5" />}
                  {lojasLoading ? "buscando..." : "buscar lojas"}
                </button>
              </div>

              <MapaLocalizacao
                lat={current.lat}
                lng={current.lng}
                raioKm={current.raioKm || 5}
                onSelecionar={() => {}}
                lojas={lojas}
              />

              {lojasError && (
                <div className="mt-3 flex items-center gap-2 text-sm text-red-300 bg-red-500/10 border border-red-500/30 px-3 py-2">
                  <AlertTriangle className="w-4 h-4" /> {lojasError}
                </div>
              )}

              {!lojasLoading && !lojasError && lojas.length === 0 && (
                <p className="text-sm text-white/45 mt-3">
                  Clique em "buscar lojas" para ver fornecedores num raio de {current.raioKm || 5} km,
                  usando dados do OpenStreetMap.
                </p>
              )}

              {lojas.length > 0 && (
                <div className="mt-4 divide-y divide-white/10">
                  {lojas.map((l) => (
                    <div key={l.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-white truncate">{l.nome}</p>
                        <p className="text-[11px] text-white/50 truncate">
                          {l.tipo}{l.endereco ? ` — ${l.endereco}` : ""}
                        </p>
                      </div>
                      <span
                        className="text-xs font-semibold text-[#ff6b35] flex-shrink-0"
                        style={{ fontFamily: "'JetBrains Mono', monospace" }}
                      >
                        {l.distanciaKm.toFixed(1)} km
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <p className="text-[11px] text-white/40 mt-4 leading-relaxed">
                * Dados de lojas via OpenStreetMap (Overpass API) — cobertura varia por região e
                pode estar incompleta ou desatualizada.
              </p>
            </Panel>
          )}
        </main>
      </div>
    );
  }

  return null;
}
