import { Asset, DiagramQuestion, Goal } from "./types";

export const seedGoals: Goal[] = [
  { type: "acoes_nacionais", percentage: 25 },
  { type: "acoes_internacionais", percentage: 15 },
  { type: "fiis", percentage: 25 },
  { type: "reits", percentage: 10 },
  { type: "cripto", percentage: 10 },
  { type: "renda_fixa", percentage: 15 },
];

export const seedQuestions: DiagramQuestion[] = [
  { id: "q1", text: "A empresa possui lucros consistentes nos últimos 5 anos?", category: "acoes", createdAt: new Date().toISOString() },
  { id: "q2", text: "A dívida líquida / EBITDA é menor que 3?", category: "acoes", createdAt: new Date().toISOString() },
  { id: "q3", text: "A empresa é líder ou vice-líder no seu setor?", category: "acoes", createdAt: new Date().toISOString() },
  { id: "q4", text: "A empresa tem crescimento de receita nos últimos 5 anos?", category: "acoes", createdAt: new Date().toISOString() },
  { id: "q5", text: "O ROE é consistentemente acima de 10%?", category: "acoes", createdAt: new Date().toISOString() },
  { id: "q6", text: "A empresa paga dividendos regularmente?", category: "acoes", createdAt: new Date().toISOString() },
  { id: "q7", text: "O fundo possui vacância inferior a 10%?", category: "fiis", createdAt: new Date().toISOString() },
  { id: "q8", text: "O fundo distribui dividendos consistentemente?", category: "fiis", createdAt: new Date().toISOString() },
  { id: "q9", text: "O P/VP está próximo ou abaixo de 1?", category: "fiis", createdAt: new Date().toISOString() },
  { id: "q10", text: "O fundo possui diversificação de inquilinos?", category: "fiis", createdAt: new Date().toISOString() },
  { id: "q11", text: "A localização dos imóveis é premium?", category: "fiis", createdAt: new Date().toISOString() },
];

export const seedAssets: Asset[] = [
  {
    id: "a1", ticker: "WEGE3", name: "WEGE3", type: "acoes_nacionais",
    quantity: 50, averagePrice: 42.8, currentPrice: 42.8,
    diagramAnswers: { q1: true, q2: true, q3: true, q4: true, q5: true, q6: false },
    score: 4, createdAt: new Date().toISOString(),
  },
  {
    id: "a2", ticker: "ITUB4", name: "ITUB4", type: "acoes_nacionais",
    quantity: 100, averagePrice: 31.2, currentPrice: 31.2,
    diagramAnswers: { q1: true, q2: false, q3: true, q4: true, q5: true, q6: true },
    score: 4, createdAt: new Date().toISOString(),
  },
  {
    id: "a3", ticker: "AAPL", name: "AAPL", type: "acoes_internacionais",
    quantity: 10, averagePrice: 178.5, currentPrice: 178.5,
    diagramAnswers: { q1: true, q2: true, q3: true, q4: true, q5: true, q6: true },
    score: 6, createdAt: new Date().toISOString(),
  },
  {
    id: "a4", ticker: "HGLG11", name: "HGLG11", type: "fiis",
    quantity: 30, averagePrice: 158.3, currentPrice: 158.3,
    diagramAnswers: { q7: true, q8: true, q9: false, q10: true, q11: true },
    score: 3, createdAt: new Date().toISOString(),
  },
  {
    id: "a5", ticker: "XPML11", name: "XPML11", type: "fiis",
    quantity: 20, averagePrice: 105.5, currentPrice: 105.5,
    diagramAnswers: { q7: true, q8: true, q9: true, q10: true, q11: true },
    score: 5, createdAt: new Date().toISOString(),
  },
  {
    id: "a6", ticker: "O", name: "O", type: "reits",
    quantity: 15, averagePrice: 58.2, currentPrice: 58.2,
    diagramAnswers: { q7: true, q8: true, q9: false, q10: true, q11: false },
    score: 1, createdAt: new Date().toISOString(),
  },
  {
    id: "a7", ticker: "BTC", name: "BTC", type: "cripto",
    quantity: 0.05, averagePrice: 62000, currentPrice: 62000,
    diagramAnswers: {},
    score: 8, createdAt: new Date().toISOString(),
  },
  {
    id: "a8", ticker: "ETH", name: "ETH", type: "cripto",
    quantity: 0.5, averagePrice: 3400, currentPrice: 3400,
    diagramAnswers: {},
    score: 6, createdAt: new Date().toISOString(),
  },
  {
    id: "a9", ticker: "Tesouro Selic 2029", name: "Tesouro Selic 2029", type: "renda_fixa",
    quantity: 1, averagePrice: 14200, currentPrice: 14200,
    diagramAnswers: {},
    score: 7, createdAt: new Date().toISOString(),
  },
];
