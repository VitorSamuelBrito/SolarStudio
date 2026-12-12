export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const qty = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 3 })
