import { Asset, AssetType, AporteResult, DiagramQuestion, Goal, UserData, ASSET_TYPE_TO_DIAGRAM } from "./types";
import { seedAssets, seedGoals, seedQuestions } from "./seed";

const STORAGE_KEY = "carteira_auvp_data";

function getStoredData(): UserData {
  if (typeof window === "undefined") {
    return { assets: seedAssets, goals: seedGoals, diagramQuestions: seedQuestions };
  }
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const initial: UserData = { assets: seedAssets, goals: seedGoals, diagramQuestions: seedQuestions };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }
  return JSON.parse(raw);
}

function saveData(data: UserData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function delay(ms = 150): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export function getMockPrice(type: AssetType, ticker: string): number {
  const hash = ticker.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  switch (type) {
    case "acoes_nacionais": return 15 + (hash % 80) + parseFloat(((hash % 100) / 100).toFixed(2));
    case "acoes_internacionais": return 50 + (hash % 300) + parseFloat(((hash % 100) / 100).toFixed(2));
    case "fiis": return 80 + (hash % 100) + parseFloat(((hash % 100) / 100).toFixed(2));
    case "reits": return 30 + (hash % 100) + parseFloat(((hash % 100) / 100).toFixed(2));
    default: return 100;
  }
}

// --- Assets ---

export async function fetchAssets(): Promise<Asset[]> {
  await delay();
  return getStoredData().assets;
}

interface CreateAssetInput {
  ticker: string;
  type: AssetType;
  quantity: number;
  averagePrice: number;
  currentPrice: number;
  diagramAnswers: Record<string, boolean>;
  forceScore?: number;
}

export async function createAsset(asset: CreateAssetInput): Promise<Asset> {
  await delay();
  const data = getStoredData();

  let score: number;
  if (asset.forceScore !== undefined) {
    score = asset.forceScore;
  } else if (Object.keys(asset.diagramAnswers).length === 0) {
    score = 0;
  } else {
    score = Object.values(asset.diagramAnswers).reduce((acc, v) => acc + (v ? 1 : -1), 0);
  }

  const newAsset: Asset = {
    ...asset,
    name: asset.ticker,
    id: `a${Date.now()}`,
    score,
    createdAt: new Date().toISOString(),
  };
  data.assets.push(newAsset);
  saveData(data);
  return newAsset;
}

export async function updateAsset(id: string, updates: Partial<Asset> & { forceScore?: number }): Promise<Asset> {
  await delay();
  const data = getStoredData();
  const idx = data.assets.findIndex((a) => a.id === id);
  if (idx === -1) throw new Error("Asset not found");

  if (updates.forceScore !== undefined) {
    updates.score = updates.forceScore;
  } else if (updates.diagramAnswers) {
    updates.score = Object.keys(updates.diagramAnswers).length === 0
      ? 0
      : Object.values(updates.diagramAnswers).reduce((acc, v) => acc + (v ? 1 : -1), 0);
  }

  const { forceScore: _, ...safeUpdates } = updates;
  data.assets[idx] = { ...data.assets[idx], ...safeUpdates };
  saveData(data);
  return data.assets[idx];
}

export async function deleteAsset(id: string): Promise<void> {
  await delay();
  const data = getStoredData();
  data.assets = data.assets.filter((a) => a.id !== id);
  saveData(data);
}

// --- Goals ---

export async function fetchGoals(): Promise<Goal[]> {
  await delay();
  return getStoredData().goals;
}

export async function updateGoals(goals: Goal[]): Promise<Goal[]> {
  await delay();
  const data = getStoredData();
  data.goals = goals;
  saveData(data);
  return goals;
}

// --- Diagram Questions ---

export async function fetchDiagramQuestions(): Promise<DiagramQuestion[]> {
  await delay();
  return getStoredData().diagramQuestions;
}

export async function createDiagramQuestion(question: Omit<DiagramQuestion, "id" | "createdAt">): Promise<DiagramQuestion> {
  await delay();
  const data = getStoredData();
  const newQ: DiagramQuestion = {
    ...question,
    id: `q${Date.now()}`,
    createdAt: new Date().toISOString(),
  };
  data.diagramQuestions.push(newQ);
  saveData(data);
  return newQ;
}

export async function updateDiagramQuestion(id: string, updates: Partial<DiagramQuestion>): Promise<DiagramQuestion> {
  await delay();
  const data = getStoredData();
  const idx = data.diagramQuestions.findIndex((q) => q.id === id);
  if (idx === -1) throw new Error("Question not found");
  data.diagramQuestions[idx] = { ...data.diagramQuestions[idx], ...updates };
  saveData(data);
  return data.diagramQuestions[idx];
}

export async function deleteDiagramQuestion(id: string): Promise<void> {
  await delay();
  const data = getStoredData();
  data.diagramQuestions = data.diagramQuestions.filter((q) => q.id !== id);
  saveData(data);
}

// --- Aporte Calculation ---

export async function calculateAporte(amount: number): Promise<AporteResult[]> {
  await delay(300);
  const data = getStoredData();
  const { assets, goals } = data;

  if (assets.length === 0 || amount <= 0) return [];

  const totalPortfolio = assets.reduce((sum, a) => sum + a.quantity * a.currentPrice, 0);
  const totalWithAporte = totalPortfolio + amount;

  const typeCurrentValues: Record<string, number> = {};
  for (const a of assets) {
    typeCurrentValues[a.type] = (typeCurrentValues[a.type] || 0) + a.quantity * a.currentPrice;
  }

  const typeDeficits: Record<string, number> = {};
  for (const g of goals) {
    const targetValue = totalWithAporte * (g.percentage / 100);
    const currentValue = typeCurrentValues[g.type] || 0;
    typeDeficits[g.type] = Math.max(0, targetValue - currentValue);
  }

  const totalDeficit = Object.values(typeDeficits).reduce((s, v) => s + v, 0);
  if (totalDeficit === 0) return [];

  const typeAllocations: Record<string, number> = {};
  for (const type of Object.keys(typeDeficits)) {
    typeAllocations[type] = (typeDeficits[type] / totalDeficit) * amount;
  }

  const goalsByType: Record<string, Goal> = {};
  for (const g of goals) {
    goalsByType[g.type] = g;
  }

  const results: AporteResult[] = [];

  for (const type of Object.keys(typeAllocations)) {
    const alloc = typeAllocations[type];
    if (alloc <= 0) continue;

    const typeAssets = assets.filter((a) => a.type === type);
    if (typeAssets.length === 0) continue;

    const hasScores = typeAssets.some((a) => a.score !== 0);

    if (hasScores) {
      const maxScore = Math.max(...typeAssets.map((a) => a.score));
      const minScore = Math.min(...typeAssets.map((a) => a.score));
      const range = maxScore - minScore || 1;

      const weights = typeAssets.map((a) => {
        const normalized = (a.score - minScore) / range;
        return 1 + normalized * 2;
      });
      const totalWeight = weights.reduce((s, w) => s + w, 0);

      const goal = goalsByType[type];
      typeAssets.forEach((asset, i) => {
        const assetAlloc = (weights[i] / totalWeight) * alloc;
        let qty = type === "renda_fixa"
          ? parseFloat((assetAlloc / asset.currentPrice).toFixed(4))
          : Math.floor(assetAlloc / asset.currentPrice);
        if (qty > 0) {
          if (type === "renda_fixa" && goal?.minValue && qty * asset.currentPrice < goal.minValue) {
            qty = parseFloat((goal.minValue / asset.currentPrice).toFixed(4));
          } else if (type !== "renda_fixa" && goal?.minQuantity && qty < goal.minQuantity) {
            qty = goal.minQuantity;
          }
          results.push({
            asset,
            suggestedAmount: qty * asset.currentPrice,
            suggestedQuantity: qty,
            reason: `Nota: ${asset.score} pts`,
          });
        }
      });
    } else {
      const goal = goalsByType[type];
      const perAsset = alloc / typeAssets.length;
      typeAssets.forEach((asset) => {
        let qty = type === "renda_fixa"
          ? parseFloat((perAsset / asset.currentPrice).toFixed(4))
          : Math.floor(perAsset / asset.currentPrice);
        if (qty > 0) {
          if (type === "renda_fixa" && goal?.minValue && qty * asset.currentPrice < goal.minValue) {
            qty = parseFloat((goal.minValue / asset.currentPrice).toFixed(4));
          } else if (type !== "renda_fixa" && goal?.minQuantity && qty < goal.minQuantity) {
            qty = goal.minQuantity;
          }
          results.push({
            asset,
            suggestedAmount: qty * asset.currentPrice,
            suggestedQuantity: qty,
            reason: "Distribuição igual",
          });
        }
      });
    }
  }

  results.sort((a, b) => b.suggestedAmount - a.suggestedAmount);

  // Enforce budget: if minimums pushed the total over the input amount,
  // drop the lowest-value assets until it fits.
  while (results.length > 0) {
    const total = results.reduce((s, r) => s + r.suggestedQuantity * r.asset.currentPrice, 0);
    if (total <= amount + 0.01) break;
    results.pop(); // remove smallest contribution (list is desc-sorted)
  }

  return results;
}
