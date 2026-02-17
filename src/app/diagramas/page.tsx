"use client";

import { useEffect, useState } from "react";
import { DiagramQuestion, DIAGRAM_CATEGORY_LABELS } from "@/lib/types";
import { fetchDiagramQuestions, createDiagramQuestion, updateDiagramQuestion, deleteDiagramQuestion } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Modal } from "@/components/Modal";

type Category = "acoes" | "fiis";

export default function Diagramas() {
  const [questions, setQuestions] = useState<DiagramQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Category>("acoes");
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<DiagramQuestion | null>(null);
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "az" | "za">("newest");

  useEffect(() => {
    fetchDiagramQuestions().then((q) => {
      setQuestions(q);
      setLoading(false);
    });
  }, []);

  const refresh = async () => {
    const q = await fetchDiagramQuestions();
    setQuestions(q);
  };

  const filtered = questions.filter((q) => q.category === tab).sort((a, b) => {
    switch (sortBy) {
      case "newest": return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      case "oldest": return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      case "az": return a.text.localeCompare(b.text);
      case "za": return b.text.localeCompare(a.text);
      default: return 0;
    }
  });

  const handleDelete = async (id: string) => {
    await deleteDiagramQuestion(id);
    await refresh();
    setEditing(null);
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
        <h1 className="text-2xl font-bold text-text">Diagramas</h1>
        <p className="text-sm text-text-secondary mt-1">
          Perguntas do Diagrama do Cerrado
        </p>
      </div>

      {/* Info card */}
      <div className="bg-primary/5 rounded-2xl p-4 border border-primary/10 mb-5">
        <div className="flex gap-3">
          <div className="shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--color-primary)" strokeWidth="2.5" strokeLinecap="round">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 16v-4" />
              <path d="M12 8h.01" />
            </svg>
          </div>
          <p className="text-xs text-text-secondary leading-relaxed">
            As perguntas cadastradas aqui serão exibidas ao adicionar um novo ativo. Cada <strong>Sim</strong> vale <span className="text-success font-semibold">+1 ponto</span> e cada <strong>Não</strong> vale <span className="text-danger font-semibold">-1 ponto</span>. O total define a nota do ativo no cálculo de aporte.
          </p>
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex gap-2 mb-5">
        {(["acoes", "fiis"] as Category[]).map((cat) => {
          const count = questions.filter((q) => q.category === cat).length;
          return (
            <button
              key={cat}
              onClick={() => setTab(cat)}
              className={cn(
                "flex-1 py-3 rounded-xl text-sm font-medium transition-all relative",
                tab === cat
                  ? "bg-primary text-primary-fg shadow-md shadow-primary/25"
                  : "bg-card text-text-secondary border border-border"
              )}
            >
              {DIAGRAM_CATEGORY_LABELS[cat]}
              <span className={cn(
                "ml-1.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold",
                tab === cat ? "bg-white/20" : "bg-bg"
              )}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Sort controls */}
      <div className="flex items-center gap-1.5 mb-4 overflow-x-auto scrollbar-hide">
        <span className="text-[10px] text-text-muted font-medium shrink-0 mr-1">Ordenar:</span>
        {([
          ["newest", "Recentes"],
          ["oldest", "Antigas"],
          ["az", "A → Z"],
          ["za", "Z → A"],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setSortBy(key)}
            className={cn(
              "px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-all",
              sortBy === key ? "bg-primary/10 text-primary-dark" : "text-text-muted hover:bg-bg"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Questions list */}
      <div className="space-y-3">
        {filtered.map((q, i) => (
          <div
            key={q.id}
            onClick={() => setEditing(q)}
            className="bg-card rounded-2xl p-4 shadow-sm border border-border/50 active:scale-[0.98] transition-transform cursor-pointer"
          >
            <div className="flex items-start gap-3">
              <span className="shrink-0 w-7 h-7 rounded-lg bg-primary-light text-primary-dark text-xs font-bold flex items-center justify-center mt-0.5">
                {i + 1}
              </span>
              <p className="text-sm text-text leading-relaxed flex-1">{q.text}</p>
              <svg className="shrink-0 text-text-muted mt-0.5" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="text-center py-12 text-text-muted">
            <p className="text-sm">Nenhuma pergunta cadastrada</p>
            <p className="text-xs mt-1">Toque no + para adicionar</p>
          </div>
        )}
      </div>

      {/* FAB */}
      <button
        onClick={() => setShowAdd(true)}
        className="fixed bottom-20 right-4 sm:right-auto sm:left-1/2 sm:translate-x-[calc(256px-28px)] w-14 h-14 rounded-full bg-primary text-white shadow-lg shadow-primary/30 flex items-center justify-center active:scale-90 transition-transform z-40"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      </button>

      {/* Add modal */}
      <AddQuestionModal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        category={tab}
        onCreated={refresh}
      />

      {/* Edit modal */}
      {editing && (
        <EditQuestionModal
          question={editing}
          open={!!editing}
          onClose={() => setEditing(null)}
          onUpdated={refresh}
          onDeleted={() => handleDelete(editing.id)}
        />
      )}
    </div>
  );
}

function AddQuestionModal({ open, onClose, category, onCreated }: {
  open: boolean;
  onClose: () => void;
  category: Category;
  onCreated: () => Promise<void>;
}) {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!text.trim()) return;
    setSaving(true);
    await createDiagramQuestion({ text: text.trim(), category });
    await onCreated();
    setText("");
    setSaving(false);
    onClose();
  };

  return (
    <Modal open={open} onClose={() => { setText(""); onClose(); }} title="Nova Pergunta">
      <div className="space-y-4">
        <div className="px-3 py-2 rounded-lg bg-primary-light text-primary-dark text-xs font-medium inline-block">
          {DIAGRAM_CATEGORY_LABELS[category]}
        </div>
        <div>
          <label className="text-xs font-medium text-text-secondary mb-1.5 block">Pergunta</label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ex: A empresa possui lucros consistentes nos últimos 5 anos?"
            rows={3}
            className="w-full px-3 py-2.5 bg-bg rounded-xl border border-border text-sm focus:outline-none focus:border-primary resize-none"
          />
        </div>
        <button
          onClick={handleSave}
          disabled={saving || !text.trim()}
          className="w-full py-3 rounded-xl bg-primary text-primary-fg font-semibold text-sm disabled:opacity-40 active:scale-[0.98] transition-all"
        >
          {saving ? "Salvando..." : "Adicionar Pergunta"}
        </button>
      </div>
    </Modal>
  );
}

function EditQuestionModal({ question, open, onClose, onUpdated, onDeleted }: {
  question: DiagramQuestion;
  open: boolean;
  onClose: () => void;
  onUpdated: () => Promise<void>;
  onDeleted: () => void;
}) {
  const [text, setText] = useState(question.text);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSave = async () => {
    if (!text.trim()) return;
    setSaving(true);
    await updateDiagramQuestion(question.id, { text: text.trim() });
    await onUpdated();
    setSaving(false);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Editar Pergunta">
      <div className="space-y-4">
        <div className="px-3 py-2 rounded-lg bg-primary-light text-primary-dark text-xs font-medium inline-block">
          {DIAGRAM_CATEGORY_LABELS[question.category]}
        </div>
        <div>
          <label className="text-xs font-medium text-text-secondary mb-1.5 block">Pergunta</label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            className="w-full px-3 py-2.5 bg-bg rounded-xl border border-border text-sm focus:outline-none focus:border-primary resize-none"
          />
        </div>
        <button
          onClick={handleSave}
          disabled={saving || !text.trim()}
          className="w-full py-3 rounded-xl bg-primary text-primary-fg font-semibold text-sm disabled:opacity-40 active:scale-[0.98] transition-all"
        >
          {saving ? "Salvando..." : "Salvar Alterações"}
        </button>

        {!confirmDelete ? (
          <button
            onClick={() => setConfirmDelete(true)}
            className="w-full py-3 rounded-xl bg-danger-light text-danger font-semibold text-sm active:scale-[0.98] transition-all"
          >
            Remover Pergunta
          </button>
        ) : (
          <div className="flex gap-3">
            <button onClick={() => setConfirmDelete(false)} className="flex-1 py-3 rounded-xl bg-bg text-text-secondary font-semibold text-sm">
              Cancelar
            </button>
            <button onClick={onDeleted} className="flex-1 py-3 rounded-xl bg-danger text-white font-semibold text-sm">
              Confirmar
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
