import { describe, expect, it } from 'vitest'
import { isValidCnpj, isValidCpf } from './documents'

describe('isValidCpf', () => {
  it('aceita CPF válido, com ou sem máscara', () => {
    expect(isValidCpf('529.982.247-25')).toBe(true)
    expect(isValidCpf('52998224725')).toBe(true)
  })
  it('rejeita dígito errado, sequência repetida e tamanho incorreto', () => {
    expect(isValidCpf('529.982.247-26')).toBe(false)
    expect(isValidCpf('111.111.111-11')).toBe(false)
    expect(isValidCpf('1234')).toBe(false)
  })
})

describe('isValidCnpj', () => {
  it('aceita CNPJ numérico válido', () => { expect(isValidCnpj('11.222.333/0001-81')).toBe(true) })
  it('aceita CNPJ alfanumérico (exemplo da Receita)', () => { expect(isValidCnpj('12.ABC.345/01DE-35')).toBe(true) })
  it('rejeita dígito errado e sequência repetida', () => {
    expect(isValidCnpj('11.222.333/0001-82')).toBe(false)
    expect(isValidCnpj('00.000.000/0000-00')).toBe(false)
  })
})
