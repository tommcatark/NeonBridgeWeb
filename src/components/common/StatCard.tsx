import type { LucideIcon } from 'lucide-react'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'

interface StatCardProps {
  title: string
  value: string
  unit?: string
  hint: string
  icon: LucideIcon
  delta?: { value: string; direction: 'up' | 'down'; positive: boolean }
}

export function StatCard({ title, value, unit, hint, icon: Icon, delta }: StatCardProps) {
  return (
    <div className="panel px-4 py-3">
      <div className="flex items-center justify-between">
        <span className="text-xs text-ink-3">{title}</span>
        <span className="flex h-6 w-6 items-center justify-center rounded border border-line bg-surface-2 text-ink-3">
          <Icon size={13} />
        </span>
      </div>
      <div className="mt-1.5 flex items-baseline gap-1">
        <span className="font-mono text-2xl font-semibold tracking-tight text-ink">{value}</span>
        {unit && <span className="text-xs text-ink-3">{unit}</span>}
      </div>
      <div className="mt-1 flex items-center gap-1.5 text-2xs">
        {delta && (
          <span
            className={`flex items-center gap-0.5 font-medium ${
              delta.positive ? 'text-success' : 'text-danger'
            }`}
          >
            {delta.direction === 'up' ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}
            {delta.value}
          </span>
        )}
        <span className="text-ink-3">{hint}</span>
      </div>
    </div>
  )
}
