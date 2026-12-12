/** Margem sobre o preço de venda, em %. null se o preço de venda não for positivo. */
export const marginPct = (cost: number, sale: number): number | null => (sale > 0 ? ((sale - cost) / sale) * 100 : null)

/** Preço de venda necessário para atingir a margem desejada (0 ≤ margem < 100), arredondado a centavos. */
export const priceForMargin = (cost: number, marginPercent: number): number | null =>
  marginPercent >= 0 && marginPercent < 100 ? Math.round((cost / (1 - marginPercent / 100)) * 100) / 100 : null
