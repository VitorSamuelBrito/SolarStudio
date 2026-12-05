import type { ReactNode } from 'react'

export const input = 'w-full rounded-md bg-surface border border-line px-3 py-2 text-sm'
export const btn = 'rounded-md px-3 py-2 text-sm border border-line hover:bg-surface'
export const primary = 'rounded-md bg-accent text-black font-medium px-4 py-2 text-sm'

export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="text-muted">{label}</span>
      {children}
      {error && <span role="alert" className="text-xs text-accent">{error}</span>}
    </label>
  )
}
