export type Changes = Record<string, [unknown, unknown]>
const IGNORED = new Set(['id', 'createdAt', 'updatedAt', 'deletedAt', 'version'])
const SENSITIVE = new Set(['document', 'roof', 'modules', 'moduleSpec', 'lines']) // o histórico registra que mudou, nunca os valores (dado pessoal ou volumoso)

/** Campos do patch cujo valor realmente muda em relação ao registro atual. */
export function diffRecord(before: object, patch: object): Changes {
  const out: Changes = {}
  for (const [k, v] of Object.entries(patch)) {
    if (IGNORED.has(k)) continue
    const old = (before as Record<string, unknown>)[k]
    if (JSON.stringify(old) === JSON.stringify(v)) continue
    out[k] = SENSITIVE.has(k) ? ['•••', '•••'] : [old, v]
  }
  return out
}
