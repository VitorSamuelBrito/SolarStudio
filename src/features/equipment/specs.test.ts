import { expect, it } from 'vitest'
import { formatSpecs, parseSpecs } from './specs'

it('lê e escreve especificações, ignorando linhas inválidas', () => {
  const s = parseSpecs('Potência: 100 W\nsem separador\n: sem nome\nNota: a: b\nVazio:')
  expect(s).toEqual({ 'Potência': '100 W', Nota: 'a: b' })
  expect(parseSpecs(formatSpecs(s))).toEqual(s)
})
