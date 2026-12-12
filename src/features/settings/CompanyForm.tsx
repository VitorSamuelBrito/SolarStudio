import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { isValidCnpj, isValidCpf } from '../../lib/documents'
import { input, primary } from '../../lib/ui'
import { loadCompany, saveCompany, type CompanyProfile } from './company'

const TEXT: [keyof CompanyProfile, string][] = [['name', 'Razão social / nome'], ['document', 'CNPJ ou CPF'], ['phone', 'Telefone'], ['email', 'E-mail'], ['address', 'Endereço'], ['responsible', 'Responsável técnico']]

export default function CompanyForm() {
  const stored = useLiveQuery(loadCompany, [])
  const [c, setC] = useState<CompanyProfile | null>(null)
  const [msg, setMsg] = useState('')
  useEffect(() => { if (stored && !c) setC(stored) }, [stored, c])
  if (!c) return null
  const set = <K extends keyof CompanyProfile>(k: K, v: CompanyProfile[K]) => setC({ ...c, [k]: v })

  const save = async () => {
    const doc = c.document.trim()
    if (doc && !isValidCnpj(doc) && !isValidCpf(doc)) { setMsg('CNPJ/CPF inválido.'); return }
    if (!(c.defaultTaxPct >= 0 && c.defaultTaxPct < 100)) { setMsg('A alíquota padrão deve estar entre 0 e 99,99%.'); return }
    if (!Number.isInteger(c.defaultValidityDays) || c.defaultValidityDays < 0) { setMsg('Validade padrão inválida.'); return }
    await saveCompany(c); setMsg('Dados da empresa salvos.')
  }

  return (
    <div className="space-y-3 border-t border-line pt-4">
      <h2 className="font-medium">Dados da empresa (cabeçalho da proposta)</h2>
      <div className="grid gap-3 md:grid-cols-2">
        {TEXT.map(([k, label]) => (
          <label key={k} className="block text-sm"><span className="text-muted">{label}</span>
            <input className={input} value={c[k] as string} onChange={e => set(k, e.target.value as never)} /></label>
        ))}
        <label className="block text-sm"><span className="text-muted">Impostos padrão (%)</span>
          <input type="number" step="0.01" className={input} value={c.defaultTaxPct} onChange={e => set('defaultTaxPct', Number(e.target.value))} /></label>
        <label className="block text-sm"><span className="text-muted">Aplicação dos impostos</span>
          <select className={input} value={c.defaultTaxMode} onChange={e => set('defaultTaxMode', e.target.value as CompanyProfile['defaultTaxMode'])}>
            <option value="added">Somados ao valor (por fora)</option><option value="on-total">Incidem sobre o total (por dentro)</option></select></label>
        <label className="block text-sm"><span className="text-muted">Validade padrão (dias)</span>
          <input type="number" className={input} value={c.defaultValidityDays} onChange={e => set('defaultValidityDays', Number(e.target.value))} /></label>
        <label className="block text-sm md:col-span-2"><span className="text-muted">Condições de pagamento padrão</span>
          <textarea rows={2} className={input} value={c.defaultPaymentTerms} onChange={e => set('defaultPaymentTerms', e.target.value)} /></label>
      </div>
      <button className={primary} onClick={() => void save()}>Salvar dados da empresa</button>
      {msg && <p role="status" className="text-sm">{msg}</p>}
    </div>
  )
}
