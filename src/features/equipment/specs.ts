/** Especificações técnicas livres, uma por linha no formato "nome: valor". */
export function parseSpecs(text: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const line of text.split('\n')) {
    const i = line.indexOf(':')
    const key = line.slice(0, i).trim(), value = line.slice(i + 1).trim()
    if (i > 0 && key && value) out[key] = value
  }
  return out
}
export const formatSpecs = (s: Record<string, string>) => Object.entries(s).map(([k, v]) => `${k}: ${v}`).join('\n')
