"use client";

import { useState, useCallback, useEffect } from "react";
import { Goal, AssetType, AporteResult, ASSET_TYPE_LABELS, ASSET_TYPE_COLORS } from "@/lib/types";
import { calculateAporte, updateAsset, fetchGoals, updateGoals } from "@/lib/api";
import { formatCurrency, formatCurrencyMask, parseCurrencyMask, cn } from "@/lib/utils";
import { Modal } from "@/components/Modal";

interface EditableResult extends AporteResult {
  removed: boolean;
  customQuantity: number;
}

const APORTE_STORAGE_KEY = "carteira_auvp_aporte";

function saveAporteState(amount: string, results: EditableResult[] | null, aportedIds: string[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(APORTE_STORAGE_KEY, JSON.stringify({ amount, results, aportedIds }));
}

function loadAporteState(): { amount: string; results: EditableResult[] | null; aportedIds: string[] } | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(APORTE_STORAGE_KEY);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

export default function NovoAporte() {
  const [amount, setAmount] = useState("");
  const [results, setResults] = useState<EditableResult[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [sortBy, setSortBy] = useState<"amount" | "name" | "score" | "type">("amount");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [aporteTarget, setAporteTarget] = useState<EditableResult | null>(null);
  const [aporteQty, setAporteQty] = useState("");
  const [aporteSaving, setAporteSaving] = useState(false);
  const [aportedIds, setAportedIds] = useState<Set<string>>(new Set());
  const [hydrated, setHydrated] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [configGoals, setConfigGoals] = useState<Goal[]>([]);
  const [configSaving, setConfigSaving] = useState(false);

  // Restore state on mount
  useEffect(() => {
    const saved = loadAporteState();
    if (saved) {
      setAmount(saved.amount);
      setResults(saved.results);
      setAportedIds(new Set(saved.aportedIds));
    }
    setHydrated(true);
  }, []);

  // Persist state on changes
  useEffect(() => {
    if (!hydrated) return;
    saveAporteState(amount, results, [...aportedIds]);
  }, [amount, results, aportedIds, hydrated]);

  const activeResults = results?.filter((r) => !r.removed) || [];
  const totalSuggested = activeResults.reduce((s, r) => s + r.customQuantity * r.asset.currentPrice, 0);
  const totalAmount = parseCurrencyMask(amount);
  const remaining = totalAmount - totalSuggested;

  const sorted = [...activeResults].sort((a, b) => {
    let cmp = 0;
    switch (sortBy) {
      case "amount": cmp = (a.customQuantity * a.asset.currentPrice) - (b.customQuantity * b.asset.currentPrice); break;
      case "name": cmp = a.asset.ticker.localeCompare(b.asset.ticker); break;
      case "score": cmp = a.asset.score - b.asset.score; break;
      case "type": cmp = a.asset.type.localeCompare(b.asset.type); break;
    }
    return sortDir === "asc" ? cmp : -cmp;
  });

  const toggleSort = (key: typeof sortBy) => {
    if (sortBy === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortBy(key); setSortDir("desc"); }
  };

  const handleCalculate = async () => {
    const val = parseCurrencyMask(amount);
    if (!val || val <= 0) return;
    setLoading(true);
    setAportedIds(new Set());
    const res = await calculateAporte(val);
    setResults(res.map((r) => ({ ...r, removed: false, customQuantity: r.suggestedQuantity })));
    setLoading(false);
  };

  const handleReset = () => {
    setAmount("");
    setResults(null);
    setAportedIds(new Set());
    localStorage.removeItem(APORTE_STORAGE_KEY);
  };

  const handleRemoveItem = useCallback((assetId: string) => {
    setResults((prev) => {
      if (!prev) return prev;
      const updated = prev.map((r) => r.asset.id === assetId ? { ...r, removed: true } : r);
      const remaining2 = updated.filter((r) => !r.removed);
      if (remaining2.length === 0) return updated;
      const removedItem = prev.find((r) => r.asset.id === assetId);
      if (!removedItem) return updated;
      const freedMoney = removedItem.customQuantity * removedItem.asset.currentPrice;
      const totalWeight = remaining2.reduce((s, r) => s + r.customQuantity * r.asset.currentPrice, 0);
      if (totalWeight === 0) return updated;
      return updated.map((r) => {
        if (r.removed) return r;
        const share = (r.customQuantity * r.asset.currentPrice) / totalWeight;
        const extraMoney = freedMoney * share;
        const extraQty = Math.floor(extraMoney / r.asset.currentPrice);
        return { ...r, customQuantity: r.customQuantity + extraQty };
      });
    });
  }, []);

  const handleUpdateQuantity = useCallback((assetId: string, qty: number) => {
    setResults((prev) => {
      if (!prev) return prev;
      return prev.map((r) => r.asset.id === assetId ? { ...r, customQuantity: Math.max(0, qty) } : r);
    });
  }, []);

  const handleOpenAporte = (result: EditableResult) => {
    setAporteTarget(result);
    setAporteQty(String(result.customQuantity));
  };

  const handleConfirmAporte = async () => {
    if (!aporteTarget) return;
    setAporteSaving(true);
    const qty = parseInt(aporteQty) || 0;
    if (qty > 0) {
      const asset = aporteTarget.asset;
      const newQty = asset.quantity + qty;
      const totalCost = asset.quantity * asset.averagePrice + qty * asset.currentPrice;
      const newAvg = totalCost / newQty;
      await updateAsset(asset.id, { quantity: newQty, averagePrice: parseFloat(newAvg.toFixed(2)) });
      setAportedIds((prev) => new Set(prev).add(asset.id));
    }
    setAporteSaving(false);
    setAporteTarget(null);
  };

  const handleOpenConfig = async () => {
    setShowConfig(true);
    const goals = await fetchGoals();
    setConfigGoals(goals);
  };

  const handleConfigMinChange = (type: AssetType, value: number, field: "minQuantity" | "minValue") => {
    setConfigGoals((prev) =>
      prev.map((g) => (g.type === type ? { ...g, [field]: value } : g))
    );
  };

  const handleSaveConfig = async () => {
    setConfigSaving(true);
    await updateGoals(configGoals);
    setConfigSaving(false);
    setShowConfig(false);
  };

  return (
    <div className="px-4 pt-6">
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-text">Novo Aporte</h1>
          <button onClick={handleOpenConfig} className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-bg border border-border/50 transition-colors" title="Configurações de Aporte">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
        </div>
        <p className="text-sm text-text-secondary mt-1">Calcule como distribuir seu investimento</p>
      </div>

      <div className="bg-card rounded-2xl p-5 shadow-sm border border-border/50 mb-6">
        <label className="text-xs font-medium text-text-secondary mb-2 block">Quanto deseja aportar?</label>
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted font-medium">R$</span>
          <input type="text" inputMode="numeric" value={amount} onChange={(e) => { const formatted = formatCurrencyMask(e.target.value); setAmount(formatted); setResults(null); setAportedIds(new Set()); }} placeholder="0,00" className="w-full pl-12 pr-4 py-4 bg-bg rounded-xl border border-border text-2xl font-bold text-text focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition-all" />
        </div>
        <button onClick={handleCalculate} disabled={loading || !amount || parseCurrencyMask(amount) <= 0} className="w-full mt-4 py-3.5 rounded-xl bg-primary text-primary-fg font-semibold text-sm disabled:opacity-40 active:scale-[0.98] transition-all shadow-md shadow-primary/20">
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <div className="w-4 h-4 border-2 border-primary-fg border-t-transparent rounded-full animate-spin" />
              Calculando...
            </span>
          ) : "Calcular Aporte"}
        </button>
      </div>

      {results !== null && (
        <div className="space-y-4">
          {activeResults.length > 0 ? (
            <>
              <div className="bg-primary/5 rounded-2xl p-4 border border-primary/10">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm text-text-secondary">Valor distribuído</span>
                  <span className="text-sm font-bold text-primary-dark">{formatCurrency(totalSuggested)}</span>
                </div>
                {remaining > 0.01 && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-text-secondary">Restante (frações)</span>
                    <span className="text-sm font-medium text-accent">{formatCurrency(remaining)}</span>
                  </div>
                )}
                {remaining < -0.01 && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-text-secondary">Excedente</span>
                    <span className="text-sm font-medium text-danger">{formatCurrency(Math.abs(remaining))}</span>
                  </div>
                )}
              </div>

              <div className="bg-card rounded-2xl p-4 shadow-sm border border-border/50">
                <p className="text-xs font-medium text-text-secondary mb-3">Distribuição</p>
                {/* Mobile: distribution bar */}
                <div className="sm:hidden flex h-3 rounded-full overflow-hidden gap-0.5">
                  {activeResults.map((r) => {
                    const val = r.customQuantity * r.asset.currentPrice;
                    const pct = totalSuggested > 0 ? (val / totalSuggested) * 100 : 0;
                    return <div key={r.asset.id} className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: ASSET_TYPE_COLORS[r.asset.type], minWidth: pct > 0 ? "4px" : 0 }} />;
                  })}
                </div>
                {/* Desktop: donut + type breakdown */}
                <div className="hidden sm:flex items-center gap-6">
                  <svg viewBox="0 0 120 120" className="w-28 h-28 shrink-0">
                    <g transform="rotate(-90, 60, 60)">
                      {(() => {
                        const typeAmounts: Record<string, number> = {};
                        activeResults.forEach(r => { typeAmounts[r.asset.type] = (typeAmounts[r.asset.type] || 0) + r.customQuantity * r.asset.currentPrice; });
                        const r = 44; const sw = 16; const circ = 2 * Math.PI * r; let off = 0;
                        return Object.entries(typeAmounts).filter(([, v]) => v > 0).map(([type, val]) => {
                          const len = (val / totalSuggested) * circ;
                          const dash = `${len} ${circ - len}`;
                          const o = -off; off += len;
                          return <circle key={type} cx="60" cy="60" r={r} fill="none" stroke={ASSET_TYPE_COLORS[type as keyof typeof ASSET_TYPE_COLORS]} strokeWidth={sw} strokeDasharray={dash} strokeDashoffset={o} className="transition-all duration-500" />;
                        });
                      })()}
                    </g>
                  </svg>
                  <div className="flex-1 space-y-2">
                    {(() => {
                      const typeAmounts: Record<string, number> = {};
                      activeResults.forEach(r => { typeAmounts[r.asset.type] = (typeAmounts[r.asset.type] || 0) + r.customQuantity * r.asset.currentPrice; });
                      return Object.entries(typeAmounts).filter(([, v]) => v > 0).map(([type, val]) => (
                        <div key={type} className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: ASSET_TYPE_COLORS[type as keyof typeof ASSET_TYPE_COLORS] }} />
                            <span className="text-xs text-text-secondary">{ASSET_TYPE_LABELS[type as keyof typeof ASSET_TYPE_LABELS]}</span>
                          </div>
                          <span className="text-xs font-semibold">{formatCurrency(val)}</span>
                        </div>
                      ));
                    })()}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide">
                <span className="text-[10px] text-text-muted font-medium shrink-0 mr-1">Ordenar:</span>
                {([["amount", "Valor"], ["name", "Nome"], ["score", "Score"], ["type", "Tipo"]] as const).map(([key, label]) => (
                  <button key={key} onClick={() => toggleSort(key)} className={cn("flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-all", sortBy === key ? "bg-primary/10 text-primary-dark" : "text-text-muted hover:bg-bg")}>
                    {label}
                    {sortBy === key && (
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className={cn("transition-transform", sortDir === "asc" && "rotate-180")}><path d="M12 5v14" /><path d="M19 12l-7 7-7-7" /></svg>
                    )}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                {sorted.map((r, i) => {
                  const isAported = aportedIds.has(r.asset.id);
                  const itemValue = r.customQuantity * r.asset.currentPrice;
                  return (
                    <div key={r.asset.id} className={cn("bg-card rounded-2xl shadow-sm border transition-all", isAported ? "border-success/30 bg-success-light/30" : "border-border/50")}>
                      <div className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="relative">
                              <div className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-bold text-xs" style={{ backgroundColor: ASSET_TYPE_COLORS[r.asset.type] }}>{r.asset.ticker.slice(0, 2)}</div>
                              <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-primary text-primary-fg text-[9px] font-bold flex items-center justify-center border-2 border-white">{i + 1}</div>
                            </div>
                            <div>
                              <p className="font-semibold text-sm">{r.asset.ticker}</p>
                              <p className="text-xs text-text-muted">{ASSET_TYPE_LABELS[r.asset.type]}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-sm text-primary-dark">{formatCurrency(itemValue)}</p>
                            <p className="text-xs text-text-muted">{r.reason}</p>
                          </div>
                        </div>

                        {!isAported && (
                          <div className="mt-3 pt-3 border-t border-border/50">
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-text-muted">Qtd:</span>
                              <div className="flex items-center bg-bg rounded-lg border border-border">
                                <button onClick={() => handleUpdateQuantity(r.asset.id, r.customQuantity - 1)} className="w-8 h-8 flex items-center justify-center text-text-muted hover:text-text transition-colors">
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="5" y1="12" x2="19" y2="12" /></svg>
                                </button>
                                <input type="number" value={r.customQuantity} onChange={(e) => handleUpdateQuantity(r.asset.id, parseInt(e.target.value) || 0)} className="w-12 text-center text-sm font-semibold bg-transparent border-x border-border py-1 focus:outline-none" />
                                <button onClick={() => handleUpdateQuantity(r.asset.id, r.customQuantity + 1)} className="w-8 h-8 flex items-center justify-center text-text-muted hover:text-text transition-colors">
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                                </button>
                              </div>
                              <span className="text-xs text-text-muted">× {formatCurrency(r.asset.currentPrice)}</span>
                            </div>
                          </div>
                        )}

                        <div className="flex gap-2 mt-3">
                          {isAported ? (
                            <div className="flex-1 py-2.5 rounded-xl bg-success-light text-success font-semibold text-sm text-center flex items-center justify-center gap-2">
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12" /></svg>
                              Aportado
                            </div>
                          ) : (
                            <>
                              <button onClick={() => handleOpenAporte(r)} className="flex-1 py-2.5 rounded-xl bg-primary text-primary-fg font-semibold text-sm active:scale-[0.98] transition-all">Aportar</button>
                              <button onClick={() => handleRemoveItem(r.asset.id)} className="px-3 py-2.5 rounded-xl bg-danger-light text-danger active:scale-[0.98] transition-all" title="Remover e redistribuir">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button onClick={handleReset} className="w-full py-3 rounded-xl bg-bg text-text-secondary font-semibold text-sm active:scale-[0.98] transition-all mt-2 mb-4">Novo Cálculo</button>
            </>
          ) : (
            <div className="bg-card rounded-2xl p-8 shadow-sm border border-border/50 text-center">
              <div className="w-16 h-16 rounded-full bg-accent-light mx-auto mb-4 flex items-center justify-center">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--color-primary-dark)" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
              </div>
              <p className="font-semibold text-text mb-1">Nenhuma sugestão</p>
              <p className="text-sm text-text-muted">Adicione ativos e configure suas metas para receber sugestões de aporte.</p>
            </div>
          )}
        </div>
      )}

      <Modal open={showConfig} onClose={() => setShowConfig(false)} title="Configurações de Aporte">
        <div className="space-y-3">
          <p className="text-xs text-text-muted">Defina o mínimo por tipo de ativo no cálculo do aporte.</p>
          {configGoals.map((goal) => (
            <div key={goal.type} className="flex items-center justify-between bg-bg rounded-xl px-3.5 py-3">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: ASSET_TYPE_COLORS[goal.type] }} />
                <span className="text-sm font-medium text-text">{ASSET_TYPE_LABELS[goal.type]}</span>
              </div>
              {goal.type === "renda_fixa" ? (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-text-muted">Min R$</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={goal.minValue ? formatCurrencyMask(String(goal.minValue).replace(".", ",")) : ""}
                    onChange={(e) => {
                      const val = parseCurrencyMask(formatCurrencyMask(e.target.value));
                      handleConfigMinChange(goal.type, val, "minValue");
                    }}
                    placeholder="0,00"
                    className="w-24 text-right text-sm font-medium bg-card rounded-lg border border-border px-2 py-1.5 focus:outline-none focus:border-primary"
                  />
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-text-muted">Min qtd</span>
                  <input
                    type="number"
                    value={goal.minQuantity || ""}
                    onChange={(e) => handleConfigMinChange(goal.type, parseInt(e.target.value) || 0, "minQuantity")}
                    placeholder="0"
                    min="0"
                    className="w-20 text-right text-sm font-medium bg-card rounded-lg border border-border px-2 py-1.5 focus:outline-none focus:border-primary"
                  />
                </div>
              )}
            </div>
          ))}
          {configGoals.length === 0 && (
            <p className="text-sm text-text-muted text-center py-4">Nenhuma meta configurada.</p>
          )}
          <button
            onClick={handleSaveConfig}
            disabled={configSaving}
            className="w-full py-3 rounded-xl bg-primary text-primary-fg font-semibold text-sm disabled:opacity-40 active:scale-[0.98] transition-all shadow-md shadow-primary/20"
          >
            {configSaving ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </Modal>

      <Modal open={!!aporteTarget} onClose={() => setAporteTarget(null)} title={aporteTarget ? `Aportar ${aporteTarget.asset.ticker}` : ""}>
        {aporteTarget && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-sm" style={{ backgroundColor: ASSET_TYPE_COLORS[aporteTarget.asset.type] }}>{aporteTarget.asset.ticker.slice(0, 2)}</div>
              <div>
                <p className="font-semibold">{aporteTarget.asset.ticker}</p>
                <p className="text-sm text-text-muted">{ASSET_TYPE_LABELS[aporteTarget.asset.type]}</p>
              </div>
            </div>

            <div className="bg-bg rounded-xl p-3.5 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-text-muted">Preço atual</span>
                <span className="font-medium">{formatCurrency(aporteTarget.asset.currentPrice)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-text-muted">Quantidade atual</span>
                <span className="font-medium">{aporteTarget.asset.quantity} un</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-text-muted">Sugestão do diagrama</span>
                <span className="font-medium text-primary-dark">{aporteTarget.suggestedQuantity} un</span>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-text-secondary mb-1.5 block">Quantidade a aportar</label>
              <div className="flex items-center bg-bg rounded-xl border border-border">
                <button onClick={() => setAporteQty(String(Math.max(0, (parseInt(aporteQty) || 0) - 1)))} className="w-12 h-12 flex items-center justify-center text-text-muted hover:text-text transition-colors">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="5" y1="12" x2="19" y2="12" /></svg>
                </button>
                <input type="number" value={aporteQty} onChange={(e) => setAporteQty(e.target.value)} className="flex-1 text-center text-xl font-bold bg-transparent border-x border-border py-3 focus:outline-none" />
                <button onClick={() => setAporteQty(String((parseInt(aporteQty) || 0) + 1))} className="w-12 h-12 flex items-center justify-center text-text-muted hover:text-text transition-colors">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                </button>
              </div>
              <p className="text-xs text-text-muted mt-2 text-center">
                Total: <span className="font-semibold text-primary-dark">{formatCurrency((parseInt(aporteQty) || 0) * aporteTarget.asset.currentPrice)}</span>
              </p>
            </div>

            <button onClick={handleConfirmAporte} disabled={aporteSaving || !aporteQty || parseInt(aporteQty) <= 0} className="w-full py-3.5 rounded-xl bg-primary text-primary-fg font-semibold text-sm disabled:opacity-40 active:scale-[0.98] transition-all shadow-md shadow-primary/20">
              {aporteSaving ? "Registrando..." : `Confirmar Aporte de ${parseInt(aporteQty) || 0} unidade${(parseInt(aporteQty) || 0) !== 1 ? "s" : ""}`}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
