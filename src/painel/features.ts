/**
 * Recursos do painel que podem ser ligados depois.
 * `importar`: trazer matérias de WordPress/CSV/JSON. Fica desligado nesta primeira fase
 * (o código continua em views/importer.ts; basta trocar para `true`).
 */
export const FEATURES = {
  importar: false,
} as const;
