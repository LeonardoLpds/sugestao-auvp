"use client";

import { useEffect, useState, useMemo } from "react";
import { Asset, AssetType, ASSET_TYPE_LABELS, ASSET_TYPE_COLORS, ASSET_TYPE_TO_DIAGRAM, DiagramQuestion } from "@/lib/types";
import { fetchAssets, createAsset, updateAsset, deleteAsset, fetchDiagramQuestions, getMockPrice } from "@/lib/api";
import { formatCurrency, formatPercent, cn } from "@/lib/utils";
import { Modal } from "@/components/Modal";

const ALL_TYPES: AssetType[] = ["acoes_nacionais", "acoes_internacionais", "fiis", "reits", "cripto", "renda_fixa"];
const NEEDS_MOCK_PRICE: AssetType[] = ["acoes_nacionais", "acoes_internacionais", "fiis", "reits"];
const HAS_FORCE_SCORE: AssetType[] = ["cripto", "renda_fixa"];

export default function MeusAtivos() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [questions, setQuestions] = useState<DiagramQuestion[]>([]);
  const [filter, setFilter] = useState<AssetType | "all">("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"name" | "value" | "pnl" | "score" | "percent" | "type">("value");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);

  useEffect(() => {
    Promise.all([fetchAssets(), fetchDiagramQuestions()]).then(([a, q]) => {
      setAssets(a);
      setQuestions(q);
      setLoading(false);
    });
  }, []);

  const totalValue = useMemo(() => assets.reduce((s, a) => s + a.quantity * a.currentPrice, 0), [assets]);

  const filtered = useMemo(() => {
    let list = assets;
    if (filter !== "all") list = list.filter((a) => a.type === filter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((a) => a.ticker.toLowerCase().includes(q));
    }
    const sorted = [...list].sort((a, b) => {
      let cmp = 0;
      switch (sortBy) {
        case "name": cmp = a.ticker.localeCompare(b.ticker); break;
        case "value": cmp = (a.quantity * a.currentPrice) - (b.quantity * b.currentPrice); break;
        case "pnl": cmp = ((a.currentPrice - a.averagePrice) / (a.averagePrice || 1)) - ((b.currentPrice - b.averagePrice) / (b.averagePrice || 1)); break;
        case "score": cmp = a.score - b.score; break;
        case "type": cmp = a.type.localeCompare(b.type); break;
        case "percent": {
          const tv = totalValue || 1;
          cmp = (a.quantity * a.currentPrice / tv) - (b.quantity * b.currentPrice / tv);
          break;
        }
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return sorted;
  }, [assets, filter, search, sortBy, sortDir, totalValue]);

  const toggleSort = (key: typeof sortBy) => {
    if (sortBy === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortBy(key); setSortDir("desc"); }
  };

  const typeValues = useMemo(() => {
    const map: Record<string, number> = {};
    assets.forEach((a) => { map[a.type] = (map[a.type] || 0) + a.quantity * a.currentPrice; });
    return map;
  }, [assets]);

  const refresh = async () => { setAssets(await fetchAssets()); };

  const handleDelete = async (id: string) => { await deleteAsset(id); await refresh(); };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="px-4 pt-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-text">Meus Ativos</h1>
        <p className="text-sm text-text-secondary mt-1">Patrimônio total</p>
        <p className="text-3xl font-bold text-primary-dark mt-1">{formatCurrency(totalValue)}</p>
      </div>

      {totalValue > 0 && (
        <>
          {/* Mobile: distribution bar */}
          <div className="sm:hidden flex h-2.5 rounded-full overflow-hidden mb-5 gap-0.5">
            {ALL_TYPES.map((type) => {
              const pct = ((typeValues[type] || 0) / totalValue) * 100;
              if (pct === 0) return null;
              return <div key={type} className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: ASSET_TYPE_COLORS[type] }} />;
            })}
          </div>
          {/* Desktop: donut chart with legend */}
          <div className="hidden sm:flex items-center gap-8 bg-card rounded-2xl p-6 border border-border/50 mb-5">
            <svg viewBox="0 0 140 140" className="w-36 h-36 shrink-0">
              <g transform="rotate(-90, 70, 70)">
                {(() => {
                  const r = 52;
                  const sw = 20;
                  const circ = 2 * Math.PI * r;
                  let off = 0;
                  return ALL_TYPES.filter(t => (typeValues[t] || 0) > 0).map(t => {
                    const len = ((typeValues[t] || 0) / totalValue) * circ;
                    const dash = `${len} ${circ - len}`;
                    const o = -off;
                    off += len;
                    return <circle key={t} cx="70" cy="70" r={r} fill="none" stroke={ASSET_TYPE_COLORS[t]} strokeWidth={sw} strokeDasharray={dash} strokeDashoffset={o} className="transition-all duration-500" />;
                  });
                })()}
              </g>
            </svg>
            <div className="flex-1 space-y-2.5">
              {ALL_TYPES.filter(t => (typeValues[t] || 0) > 0).map(t => {
                const val = typeValues[t] || 0;
                const pct = (val / totalValue) * 100;
                return (
                  <div key={t} className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: ASSET_TYPE_COLORS[t] }} />
                      <span className="text-sm text-text-secondary">{ASSET_TYPE_LABELS[t]}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold">{formatPercent(pct)}</span>
                      <span className="text-xs text-text-muted w-24 text-right">{formatCurrency(val)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      <div className="relative mb-4">
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
        <input type="text" placeholder="Buscar ativo..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full pl-10 pr-4 py-3 bg-card rounded-xl border border-border text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition-all" />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-3 mb-2 scrollbar-hide">
        <button onClick={() => setFilter("all")} className={cn("px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all", filter === "all" ? "bg-primary text-primary-fg shadow-md shadow-primary/25" : "bg-card text-text-secondary border border-border")}>Todos</button>
        {ALL_TYPES.map((type) => (
          <button key={type} onClick={() => setFilter(type)} className={cn("px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all", filter === type ? "text-white shadow-md" : "bg-card text-text-secondary border border-border")} style={filter === type ? { backgroundColor: ASSET_TYPE_COLORS[type], boxShadow: `0 4px 12px ${ASSET_TYPE_COLORS[type]}40` } : undefined}>
            {ASSET_TYPE_LABELS[type]}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1.5 mt-3 mb-3 overflow-x-auto scrollbar-hide">
        <span className="text-[10px] text-text-muted font-medium shrink-0 mr-1">Ordenar:</span>
        {([["value", "Valor"], ["name", "Nome"], ["pnl", "Retorno"], ["score", "Score"], ["percent", "%"], ["type", "Tipo"]] as const).map(([key, label]) => (
          <button key={key} onClick={() => toggleSort(key)} className={cn("flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-all", sortBy === key ? "bg-primary/10 text-primary-dark" : "text-text-muted hover:bg-bg")}>
            {label}
            {sortBy === key && (
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className={cn("transition-transform", sortDir === "asc" && "rotate-180")}><path d="M12 5v14" /><path d="M19 12l-7 7-7-7" /></svg>
            )}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.map((asset) => {
          const value = asset.quantity * asset.currentPrice;
          const pnl = (asset.currentPrice - asset.averagePrice) * asset.quantity;
          const pnlPct = asset.averagePrice > 0 ? ((asset.currentPrice - asset.averagePrice) / asset.averagePrice) * 100 : 0;
          const pct = totalValue > 0 ? (value / totalValue) * 100 : 0;
          const isRendaFixa = asset.type === "renda_fixa";
          return (
            <div key={asset.id} className="bg-card rounded-2xl p-4 shadow-sm border border-border/50 active:scale-[0.98] transition-transform cursor-pointer" onClick={() => setEditingAsset(asset)}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-xs" style={{ backgroundColor: ASSET_TYPE_COLORS[asset.type] }}>
                    {asset.ticker.slice(0, 2)}
                  </div>
                  <div>
                    <p className="font-semibold text-sm">{asset.ticker}</p>
                    <p className="text-xs text-text-muted">{ASSET_TYPE_LABELS[asset.type]}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-sm">{formatCurrency(value)}</p>
                  {!isRendaFixa && pnlPct !== 0 && (
                    <p className={cn("text-xs font-medium", pnl >= 0 ? "text-success" : "text-danger")}>
                      {pnl >= 0 ? "+" : ""}{formatPercent(pnlPct)}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between text-xs text-text-muted">
                <span>{isRendaFixa ? "Valor atual" : `${asset.quantity} un`}</span>
                <div className="flex items-center gap-2">
                  {asset.score !== 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-primary-light text-primary-dark font-medium">
                      {asset.score > 0 ? "+" : ""}{asset.score} pts
                    </span>
                  )}
                  <span className="font-medium">{formatPercent(pct)}</span>
                </div>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="text-center py-12 text-text-muted"><p className="text-sm">Nenhum ativo encontrado</p></div>
        )}
      </div>

      <button onClick={() => setShowAdd(true)} className="fixed bottom-20 right-4 sm:right-auto sm:left-1/2 sm:translate-x-[calc(256px-28px)] w-14 h-14 rounded-full bg-primary text-primary-fg shadow-lg shadow-primary/30 flex items-center justify-center active:scale-90 transition-transform z-40">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
      </button>

      <AddAssetModal open={showAdd} onClose={() => setShowAdd(false)} questions={questions} onCreated={refresh} />
      {editingAsset && (
        <EditAssetModal asset={editingAsset} open={!!editingAsset} onClose={() => setEditingAsset(null)} questions={questions} onUpdated={refresh} onDeleted={() => { handleDelete(editingAsset.id); setEditingAsset(null); }} />
      )}
    </div>
  );
}

function AddAssetModal({ open, onClose, questions, onCreated }: { open: boolean; onClose: () => void; questions: DiagramQuestion[]; onCreated: () => Promise<void> }) {
  const [ticker, setTicker] = useState("");
  const [type, setType] = useState<AssetType>("acoes_nacionais");
  const [quantity, setQuantity] = useState("");
  const [valorAtual, setValorAtual] = useState("");
  const [forceScore, setForceScore] = useState("");
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [step, setStep] = useState<"info" | "diagram">("info");
  const [saving, setSaving] = useState(false);

  const diagCat = ASSET_TYPE_TO_DIAGRAM[type];
  const relevantQuestions = diagCat ? questions.filter((q) => q.category === diagCat) : [];
  const needsMockPrice = NEEDS_MOCK_PRICE.includes(type);
  const hasForceScore = HAS_FORCE_SCORE.includes(type);
  const isRendaFixa = type === "renda_fixa";
  const isCripto = type === "cripto";

  const reset = () => {
    setTicker(""); setType("acoes_nacionais"); setQuantity(""); setValorAtual("");
    setForceScore(""); setAnswers({}); setStep("info"); setSaving(false);
  };
  const handleClose = () => { reset(); onClose(); };

  const handleNext = () => {
    if (relevantQuestions.length > 0 && !hasForceScore) setStep("diagram");
    else handleSave();
  };

  const handleSave = async () => {
    setSaving(true);
    const tickerVal = ticker.toUpperCase().trim();
    let qty: number, avgPrice: number, curPrice: number;

    if (isRendaFixa) {
      qty = 1;
      avgPrice = parseFloat(valorAtual) || 0;
      curPrice = avgPrice;
    } else if (needsMockPrice) {
      qty = parseFloat(quantity) || 0;
      const mock = getMockPrice(type, tickerVal);
      avgPrice = mock;
      curPrice = mock;
    } else {
      qty = parseFloat(quantity) || 0;
      avgPrice = 0;
      curPrice = 0;
    }

    await createAsset({
      ticker: tickerVal,
      type,
      quantity: qty,
      averagePrice: avgPrice,
      currentPrice: curPrice,
      diagramAnswers: answers,
      forceScore: hasForceScore ? (parseInt(forceScore) || 0) : undefined,
    });
    await onCreated();
    handleClose();
  };

  const infoValid = ticker.trim() && (
    isRendaFixa ? !!valorAtual :
    isCripto ? !!quantity :
    !!quantity
  );

  return (
    <Modal open={open} onClose={handleClose} title={step === "info" ? "Novo Ativo" : "Diagrama do Cerrado"}>
      {step === "info" ? (
        <div className="space-y-4">
          <div>
            <label className="text-xs font-medium text-text-secondary mb-1.5 block">Tipo</label>
            <select value={type} onChange={(e) => { setType(e.target.value as AssetType); setAnswers({}); }} className="w-full px-3 py-2.5 bg-bg rounded-xl border border-border text-sm focus:outline-none focus:border-primary">
              {ALL_TYPES.map((t) => <option key={t} value={t}>{ASSET_TYPE_LABELS[t]}</option>)}
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-text-secondary mb-1.5 block">Ticker</label>
            <input value={ticker} onChange={(e) => setTicker(e.target.value)} placeholder={isRendaFixa ? "Tesouro Selic 2029" : "WEGE3"} className="w-full px-3 py-2.5 bg-bg rounded-xl border border-border text-sm focus:outline-none focus:border-primary" />
          </div>

          {!isRendaFixa && (
            <div>
              <label className="text-xs font-medium text-text-secondary mb-1.5 block">Quantidade</label>
              <input type="number" step={isCripto ? "0.0001" : "1"} value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder={isCripto ? "0.05" : "100"} className="w-full px-3 py-2.5 bg-bg rounded-xl border border-border text-sm focus:outline-none focus:border-primary" />
            </div>
          )}

          {isRendaFixa && (
            <div>
              <label className="text-xs font-medium text-text-secondary mb-1.5 block">Valor Atual</label>
              <input type="number" step="0.01" value={valorAtual} onChange={(e) => setValorAtual(e.target.value)} placeholder="14200.00" className="w-full px-3 py-2.5 bg-bg rounded-xl border border-border text-sm focus:outline-none focus:border-primary" />
            </div>
          )}

          {hasForceScore && (
            <div>
              <label className="text-xs font-medium text-text-secondary mb-1.5 block">Nota de Força</label>
              <input type="number" value={forceScore} onChange={(e) => setForceScore(e.target.value)} placeholder="0" className="w-full px-3 py-2.5 bg-bg rounded-xl border border-border text-sm focus:outline-none focus:border-primary" />
              <p className="text-[10px] text-text-muted mt-1">Pontuação manual para o cálculo de aporte</p>
            </div>
          )}

          <button onClick={handleNext} disabled={!infoValid} className="w-full py-3 rounded-xl bg-primary text-primary-fg font-semibold text-sm disabled:opacity-40 active:scale-[0.98] transition-all">
            {relevantQuestions.length > 0 && !hasForceScore ? "Próximo — Diagrama" : "Adicionar Ativo"}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-text-muted mb-4">Responda as perguntas do diagrama para classificar este ativo. Sim = +1 ponto, Não = -1 ponto.</p>
          {relevantQuestions.map((q) => (
            <div key={q.id} className="bg-bg rounded-xl p-3.5">
              <p className="text-sm text-text mb-3">{q.text}</p>
              <div className="flex gap-2">
                <button onClick={() => setAnswers((p) => ({ ...p, [q.id]: true }))} className={cn("flex-1 py-2 rounded-lg text-sm font-medium transition-all", answers[q.id] === true ? "bg-success text-white" : "bg-card border border-border text-text-secondary")}>Sim</button>
                <button onClick={() => setAnswers((p) => ({ ...p, [q.id]: false }))} className={cn("flex-1 py-2 rounded-lg text-sm font-medium transition-all", answers[q.id] === false ? "bg-danger text-white" : "bg-card border border-border text-text-secondary")}>Não</button>
              </div>
            </div>
          ))}
          <div className="flex gap-3 pt-2">
            <button onClick={() => setStep("info")} className="flex-1 py-3 rounded-xl bg-bg text-text-secondary font-semibold text-sm">Voltar</button>
            <button onClick={handleSave} disabled={saving} className="flex-1 py-3 rounded-xl bg-primary text-primary-fg font-semibold text-sm disabled:opacity-40 active:scale-[0.98] transition-all">{saving ? "Salvando..." : "Adicionar"}</button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function EditAssetModal({ asset, open, onClose, questions, onUpdated, onDeleted }: { asset: Asset; open: boolean; onClose: () => void; questions: DiagramQuestion[]; onUpdated: () => Promise<void>; onDeleted: () => void }) {
  const [quantity, setQuantity] = useState(String(asset.quantity));
  const [valorAtual, setValorAtual] = useState(String(asset.currentPrice));
  const [forceScore, setForceScore] = useState(String(asset.score));
  const [answers, setAnswers] = useState<Record<string, boolean>>(asset.diagramAnswers);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const diagCat = ASSET_TYPE_TO_DIAGRAM[asset.type];
  const relevantQuestions = diagCat ? questions.filter((q) => q.category === diagCat) : [];
  const hasForceScore = HAS_FORCE_SCORE.includes(asset.type);
  const isRendaFixa = asset.type === "renda_fixa";

  const handleSave = async () => {
    setSaving(true);
    if (isRendaFixa) {
      const val = parseFloat(valorAtual) || 0;
      await updateAsset(asset.id, { currentPrice: val, averagePrice: val, forceScore: parseInt(forceScore) || 0 });
    } else if (hasForceScore) {
      await updateAsset(asset.id, { quantity: parseFloat(quantity) || 0, forceScore: parseInt(forceScore) || 0 });
    } else {
      await updateAsset(asset.id, { quantity: parseFloat(quantity) || 0, diagramAnswers: answers });
    }
    await onUpdated();
    setSaving(false);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={asset.ticker}>
      <div className="space-y-4">
        <div className="flex items-center gap-2 mb-2">
          <span className="px-2.5 py-1 rounded-lg text-xs font-medium text-white" style={{ backgroundColor: ASSET_TYPE_COLORS[asset.type] }}>{ASSET_TYPE_LABELS[asset.type]}</span>
          {asset.score !== 0 && <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-primary-light text-primary-dark">Nota: {asset.score > 0 ? "+" : ""}{asset.score}</span>}
        </div>

        {!isRendaFixa && (
          <div>
            <label className="text-xs font-medium text-text-secondary mb-1.5 block">Quantidade</label>
            <input type="number" step={asset.type === "cripto" ? "0.0001" : "1"} value={quantity} onChange={(e) => setQuantity(e.target.value)} className="w-full px-3 py-2.5 bg-bg rounded-xl border border-border text-sm focus:outline-none focus:border-primary" />
          </div>
        )}

        {isRendaFixa && (
          <div>
            <label className="text-xs font-medium text-text-secondary mb-1.5 block">Valor Atual</label>
            <input type="number" step="0.01" value={valorAtual} onChange={(e) => setValorAtual(e.target.value)} className="w-full px-3 py-2.5 bg-bg rounded-xl border border-border text-sm focus:outline-none focus:border-primary" />
          </div>
        )}

        {hasForceScore && (
          <div>
            <label className="text-xs font-medium text-text-secondary mb-1.5 block">Nota de Força</label>
            <input type="number" value={forceScore} onChange={(e) => setForceScore(e.target.value)} className="w-full px-3 py-2.5 bg-bg rounded-xl border border-border text-sm focus:outline-none focus:border-primary" />
          </div>
        )}

        {relevantQuestions.length > 0 && !hasForceScore && (
          <>
            <div className="border-t border-border my-2" />
            <p className="text-xs font-medium text-text-secondary">Diagrama do Cerrado</p>
            <div className="space-y-3">
              {relevantQuestions.map((q) => (
                <div key={q.id} className="bg-bg rounded-xl p-3.5">
                  <p className="text-sm text-text mb-3">{q.text}</p>
                  <div className="flex gap-2">
                    <button onClick={() => setAnswers((p) => ({ ...p, [q.id]: true }))} className={cn("flex-1 py-2 rounded-lg text-sm font-medium transition-all", answers[q.id] === true ? "bg-success text-white" : "bg-card border border-border text-text-secondary")}>Sim</button>
                    <button onClick={() => setAnswers((p) => ({ ...p, [q.id]: false }))} className={cn("flex-1 py-2 rounded-lg text-sm font-medium transition-all", answers[q.id] === false ? "bg-danger text-white" : "bg-card border border-border text-text-secondary")}>Não</button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <button onClick={handleSave} disabled={saving} className="w-full py-3 rounded-xl bg-primary text-primary-fg font-semibold text-sm disabled:opacity-40 active:scale-[0.98] transition-all">{saving ? "Salvando..." : "Salvar Alterações"}</button>

        {!confirmDelete ? (
          <button onClick={() => setConfirmDelete(true)} className="w-full py-3 rounded-xl bg-danger-light text-danger font-semibold text-sm active:scale-[0.98] transition-all">Remover Ativo</button>
        ) : (
          <div className="flex gap-3">
            <button onClick={() => setConfirmDelete(false)} className="flex-1 py-3 rounded-xl bg-bg text-text-secondary font-semibold text-sm">Cancelar</button>
            <button onClick={onDeleted} className="flex-1 py-3 rounded-xl bg-danger text-white font-semibold text-sm">Confirmar</button>
          </div>
        )}
      </div>
    </Modal>
  );
}
