/** Todo cálculo monetário de orçamentos usa centavos inteiros, para evitar erros de ponto flutuante. */
export const toCents = (reais: number) => Math.round((reais + Number.EPSILON) * 100)
export const brlCents = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
