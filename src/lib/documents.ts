/** Validação de CPF e CNPJ (inclui o CNPJ alfanumérico, adotado para novos registros a partir de julho/2026). */
export function isValidCpf(input: string): boolean {
  const s = input.replace(/\D/g, '')
  if (s.length !== 11 || /^(\d)\1{10}$/.test(s)) return false
  const dv = (len: number) => {
    let sum = 0
    for (let i = 0; i < len; i++) sum += Number(s[i]) * (len + 1 - i)
    const r = (sum * 10) % 11
    return r === 10 ? 0 : r
  }
  return dv(9) === Number(s[9]) && dv(10) === Number(s[10])
}

export function isValidCnpj(input: string): boolean {
  const s = input.toUpperCase().replace(/[.\-/\s]/g, '')
  if (!/^[0-9A-Z]{12}\d{2}$/.test(s) || /^(.)\1{13}$/.test(s)) return false
  const val = (c: string) => c.charCodeAt(0) - 48 // dígitos 0-9; letras A=17...
  const dv = (len: number) => {
    const w = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    let sum = 0
    for (let i = 0; i < len; i++) sum += val(s[i]) * w[i]
    const r = sum % 11
    return r < 2 ? 0 : 11 - r
  }
  return dv(12) === Number(s[12]) && dv(13) === Number(s[13])
}
