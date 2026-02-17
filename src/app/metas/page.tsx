"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Goal, ASSET_TYPE_LABELS, ASSET_TYPE_COLORS, AssetType } from "@/lib/types";
import { fetchGoals, updateGoals } from "@/lib/api";
import { formatPercent } from "@/lib/utils";

const TYPE_ORDER: AssetType[] = ["acoes_nacionais", "acoes_internacionais", "fiis", "reits", "cripto", "renda_fixa"];

export default function MinhasMetas() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchGoals().then((g) => { setGoals(g); setLoading(false); });
  }, []);

  const total = goals.reduce((s, g) => s + g.percentage, 0);

  const handleChange = useCallback((type: AssetType, value: number) => {
    setGoals((prev) => {
      const othersTotal = prev.filter((g) => g.type !== type).reduce((s, g) => s + g.percentage, 0);
      const maxAllowed = 100 - othersTotal;
      const clamped = Math.min(value, Math.max(0, maxAllowed));
      return prev.map((g) => (g.type === type ? { ...g, percentage: clamped } : g));
    });
  }, []);

  const handleSave = async () => {
    setSaving(true);
    await updateGoals(goals);
    setSaving(false);
  };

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
        <h1 className="text-2xl font-bold text-text">Minhas Metas</h1>
        <p className="text-sm text-text-secondary mt-1">Defina a distribuição ideal da sua carteira</p>
      </div>

      <div className="flex flex-col items-center mb-4">
        <svg viewBox="0 0 140 140" className="w-36 h-36">
          <g transform="rotate(-90, 70, 70)">
            {(() => {
              const r = 52;
              const sw = 20;
              const circ = 2 * Math.PI * r;
              let off = 0;
              return TYPE_ORDER.filter(t => {
                const g = goals.find(g => g.type === t);
                return g && g.percentage > 0;
              }).map(t => {
                const pct = goals.find(g => g.type === t)!.percentage;
                const len = (pct / 100) * circ;
                const dash = `${len} ${circ - len}`;
                const o = -off;
                off += len;
                return <circle key={t} cx="70" cy="70" r={r} fill="none" stroke={ASSET_TYPE_COLORS[t]} strokeWidth={sw} strokeDasharray={dash} strokeDashoffset={o} className="transition-all duration-500" />;
              });
            })()}
          </g>
          {total > 0 && (
            <text x="70" y="70" textAnchor="middle" dominantBaseline="central" className="fill-text text-lg font-bold" style={{ fontSize: 18 }}>
              {total}%
            </text>
          )}
        </svg>
      </div>

      <div className="space-y-4">
        {TYPE_ORDER.map((type) => {
          const goal = goals.find((g) => g.type === type);
          const pct = goal?.percentage || 0;
          const othersTotal = goals.filter((g) => g.type !== type).reduce((s, g) => s + g.percentage, 0);
          const maxAllowed = 100 - othersTotal;
          return (
            <div key={type} className="bg-card rounded-2xl p-4 shadow-sm border border-border/50">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: ASSET_TYPE_COLORS[type] }} />
                  <span className="text-sm font-medium">{ASSET_TYPE_LABELS[type]}</span>
                </div>
                <span className="text-sm font-bold" style={{ color: ASSET_TYPE_COLORS[type] }}>
                  {formatPercent(pct)}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max={maxAllowed}
                value={pct}
                onChange={(e) => handleChange(type, parseInt(e.target.value))}
                className="w-full cursor-pointer"
                style={{
                  background: `linear-gradient(to right, ${ASSET_TYPE_COLORS[type]} 0%, ${ASSET_TYPE_COLORS[type]} ${maxAllowed > 0 ? (pct / maxAllowed) * 100 : 0}%, var(--color-border) ${maxAllowed > 0 ? (pct / maxAllowed) * 100 : 0}%, var(--color-border) 100%)`,
                }}
              />
            </div>
          );
        })}
      </div>

      <div className="mt-6 mb-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm text-text-secondary">Total</span>
          <span className={`text-lg font-bold ${total === 100 ? "text-success" : "text-primary-dark"}`}>
            {total}%
          </span>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full py-3.5 rounded-xl bg-primary text-primary-fg font-semibold text-sm disabled:opacity-40 active:scale-[0.98] transition-all shadow-md shadow-primary/20"
        >
          {saving ? "Salvando..." : "Salvar Metas"}
        </button>
      </div>
    </div>
  );
}
