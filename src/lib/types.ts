export type AssetType =
  | "acoes_nacionais"
  | "acoes_internacionais"
  | "fiis"
  | "reits"
  | "cripto"
  | "renda_fixa";

export interface Asset {
  id: string;
  ticker: string;
  name: string;
  type: AssetType;
  quantity: number;
  averagePrice: number;
  currentPrice: number;
  diagramAnswers: Record<string, boolean>;
  score: number;
  createdAt: string;
}

export interface Goal {
  type: AssetType;
  percentage: number;
  minQuantity?: number;  // Minimum quantity per asset for stocks/FIIs/REITs/crypto
  minValue?: number;     // Minimum value in R$ per asset for renda_fixa
}

export interface DiagramQuestion {
  id: string;
  text: string;
  category: "acoes" | "fiis";
  createdAt: string;
}

export interface AporteResult {
  asset: Asset;
  suggestedAmount: number;
  suggestedQuantity: number;
  reason: string;
}

export interface UserData {
  assets: Asset[];
  goals: Goal[];
  diagramQuestions: DiagramQuestion[];
}

export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  acoes_nacionais: "Ações Nacionais",
  acoes_internacionais: "Ações Internacionais",
  fiis: "FIIs",
  reits: "REITs",
  cripto: "Criptomoedas",
  renda_fixa: "Renda Fixa",
};

export const ASSET_TYPE_COLORS: Record<AssetType, string> = {
  acoes_nacionais: "var(--color-acoes-nacionais)",
  acoes_internacionais: "var(--color-acoes-internacionais)",
  fiis: "var(--color-fiis)",
  reits: "var(--color-reits)",
  cripto: "var(--color-cripto)",
  renda_fixa: "var(--color-renda-fixa)",
};

export const ASSET_TYPE_CSS: Record<AssetType, string> = {
  acoes_nacionais: "bg-[var(--color-acoes-nacionais)]",
  acoes_internacionais: "bg-[var(--color-acoes-internacionais)]",
  fiis: "bg-[var(--color-fiis)]",
  reits: "bg-[var(--color-reits)]",
  cripto: "bg-[var(--color-cripto)]",
  renda_fixa: "bg-[var(--color-renda-fixa)]",
};

export const DIAGRAM_CATEGORY_LABELS: Record<string, string> = {
  acoes: "Ações",
  fiis: "Investimentos Imobiliários",
};

export const ASSET_TYPE_TO_DIAGRAM: Record<AssetType, "acoes" | "fiis" | null> = {
  acoes_nacionais: "acoes",
  acoes_internacionais: "acoes",
  fiis: "fiis",
  reits: "fiis",
  cripto: null,
  renda_fixa: null,
};
