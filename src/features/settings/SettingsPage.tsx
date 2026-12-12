import { useState } from 'react'
import CompanyForm from './CompanyForm'
import { exportBackup, parseBackup, restoreBackup, summarize } from '../../backup/backup'

export default function SettingsPage() {
  const [msg, setMsg] = useState('')
  const download = async () => {
    const url = URL.createObjectURL(await exportBackup())
    const a = Object.assign(document.createElement('a'), { href: url, download: `backup-${new Date().toISOString().slice(0, 10)}.json` })
    a.click(); URL.revokeObjectURL(url); setMsg('Backup exportado.')
  }
  const restore = async (file?: File) => {
    if (!file) return
    try {
      const b = await parseBackup(file)
      if (!confirm(`Restaurar vai SUBSTITUIR todos os dados atuais.\nConteúdo do backup — ${summarize(b)}\nContinuar?`)) return
      await restoreBackup(b); setMsg('Backup restaurado.')
    } catch (e) { setMsg((e as Error).message) }
  }
  const persist = async () => setMsg((await navigator.storage?.persist?.()) ? 'Armazenamento persistente concedido.' : 'O navegador não concedeu armazenamento persistente.')
  return (
    <section className="space-y-4 max-w-xl">
      <p className="text-sm text-muted">Os dados ficam apenas neste navegador/dispositivo. Limpar os dados do navegador ou perder o aparelho apaga tudo: faça backups regulares.</p>
      <div className="flex flex-wrap gap-2">
        <button className="rounded-md bg-accent text-black font-medium px-4 py-2 text-sm" onClick={download}>Exportar backup</button>
        <label className="rounded-md border border-line px-4 py-2 text-sm cursor-pointer hover:bg-surface">Restaurar backup
          <input type="file" accept="application/json" className="sr-only" onChange={e => { void restore(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <button className="rounded-md border border-line px-4 py-2 text-sm hover:bg-surface" onClick={persist}>Solicitar armazenamento persistente</button>
      </div>
      {msg && <p role="status" className="text-sm">{msg}</p>}
      <CompanyForm />
    </section>
  )
}
