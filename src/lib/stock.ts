export type MovementType = 'in' | 'out' | 'adjust' | 'reserve' | 'release'
export interface StockLevel { onHand: number; reserved: number; available: number }
interface MovementLike { type: MovementType; quantity: number; fromReservation?: boolean }

const r3 = (n: number) => Math.round(n * 1000) / 1000

/** O saldo é sempre DERIVADO das movimentações (nunca armazenado), para não haver divergência. */
export function stockLevel(movs: MovementLike[]): StockLevel {
  let onHand = 0, reserved = 0
  for (const m of movs) {
    switch (m.type) {
      case 'in': onHand += m.quantity; break
      case 'out': onHand -= m.quantity; if (m.fromReservation) reserved -= m.quantity; break
      case 'adjust': onHand += m.quantity; break // quantidade com sinal
      case 'reserve': reserved += m.quantity; break
      case 'release': reserved -= m.quantity; break
    }
  }
  return { onHand: r3(onHand), reserved: r3(reserved), available: r3(onHand - reserved) }
}

/** Retorna a mensagem de erro, ou null se a movimentação é permitida. */
export function validateMovement(level: StockLevel, m: MovementLike): string | null {
  const q = m.quantity
  if (!Number.isFinite(q)) return 'Quantidade inválida.'
  if (m.type === 'adjust') {
    if (q === 0) return 'O ajuste não pode ser zero.'
    if (level.onHand + q < 0) return 'O ajuste deixaria o estoque negativo.'
    if (level.onHand + q < level.reserved) return 'O ajuste deixaria o estoque menor que o reservado.'
    return null
  }
  if (q <= 0) return 'A quantidade deve ser maior que zero.'
  if (m.type === 'out') {
    if (m.fromReservation) return q > level.reserved ? 'Quantidade acima do reservado.' : q > level.onHand ? 'Quantidade acima do estoque.' : null
    return q > level.available ? 'Quantidade acima do disponível (parte do estoque está reservada).' : null
  }
  if (m.type === 'reserve') return q > level.available ? 'Quantidade acima do disponível.' : null
  if (m.type === 'release') return q > level.reserved ? 'Quantidade acima do reservado.' : null
  return null
}
