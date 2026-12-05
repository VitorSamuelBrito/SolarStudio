import { useMemo } from 'react'
import { compareWithPrevious, type MonthStatus } from '../../lib/energyAverage'
import type { EnergyBill } from '../../database/db'

const label = (m: string) => `${m.slice(5)}/${m.slice(2, 4)}`

function Chart({ months }: { months: MonthStatus[] }) {
  const max = Math.max(1, ...months.map(m => m.kwh ?? 0))
  const w = 480 / 12
  return (
    <svg viewBox="0 0 480 150" role="img" aria-label="Consumo mensal em kWh" className="w-full">
      {months.map((m, i) => {
        const h = m.kwh !== undefined ? (m.kwh / max) * 90 : 0
        const x = i * w + 4
        return (
          <g key={m.month}>
            {m.status === 'ok'
              ? <rect x={x} y={110 - h} width={w - 8} height={h} fill="#FF8A24" />
              : <rect x={x} y={20} width={w - 8} height={90} fill="none" stroke={m.status === 'missing' ? '#B8B8B8' : '#FF8A24'} strokeDasharray="4 3" />}
            {m.kwh !== undefined && <text x={x + (w - 8) / 2} y={106 - h} textAnchor="middle" fontSize="9" fill="#fff">{Math.round(m.kwh)}</text>}
            <text x={x + (w - 8) / 2} y={126} textAnchor="middle" fontSize="9" fill="#B8B8B8">{label(m.month)}</text>
          </g>
        )
      })}
    </svg>
  )
}

export default function Summary({ bills }: { bills: EnergyBill[] }) {
  const { current: r, previous: prev, variationPct } = useMemo(() => compareWithPrevious(bills), [bills])
  if (r.kind === 'none' || !r.windowEnd || r.average === null) return <p className="text-sm text-muted">Cadastre contas para ver a média e o gráfico.</p>
  return (
    <div className="rounded-lg border border-line bg-panel p-4 space-y-3">
      <div><span className="text-3xl text-accent">{r.average.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</span> <span className="text-sm text-muted">kWh/mês</span></div>
      <p className="text-sm">
        {r.kind === 'complete' ? 'Média de 12 meses completos.' : `Média PARCIAL: ${r.validMonths} de 12 meses válidos.`}{' '}
        <span className="text-muted">Janela: {label(r.months[0].month)} a {label(r.windowEnd)}. Meses ausentes não contam como zero.</span>
      </p>
      <Chart months={r.months} />
      <p className="text-xs text-muted">Tracejado cinza = mês ausente · tracejado laranja = mês duplicado (fora do cálculo).</p>
      {r.missingMonths.length > 0 && <p className="text-sm">Meses ausentes: {r.missingMonths.map(label).join(', ')}</p>}
      {r.duplicateMonths.length > 0 && <p role="alert" className="text-sm text-accent">Meses com duplicidade: {r.duplicateMonths.map(label).join(', ')}</p>}
      {prev && prev.average !== null && prev.windowEnd && (
        <p className="text-sm">
          Janela anterior ({label(prev.months[0].month)} a {label(prev.windowEnd)}): {prev.average.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kWh/mês
          {prev.kind === 'partial' && ` (parcial: ${prev.validMonths}/12)`}
          {variationPct !== null && <> · variação <strong>{variationPct > 0 ? '+' : ''}{variationPct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</strong></>}
          {(prev.kind === 'partial' || r.kind === 'partial') && <span className="text-muted"> — médias parciais: interprete com cautela.</span>}
        </p>
      )}
      <code className="block text-xs text-muted break-words">{r.formula}</code>
    </div>
  )
}
