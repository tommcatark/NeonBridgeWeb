import { apiConfig } from '@/services/api/client'

const mode = {
  dot: 'bg-success',
  label: '真实后端模式',
  detail: '全部数据来自后端 API',
} as const

export function StatusBar() {
  return (
    <footer className="flex h-6 shrink-0 items-center gap-2 border-t border-line bg-surface px-3 text-2xs text-ink-3">
      <span className="flex items-center gap-1.5">
        <span className={`h-1.5 w-1.5 rounded-full ${mode.dot}`} />
        {mode.label}
      </span>
      <span className="text-line-strong">|</span>
      <span>{mode.detail}</span>

      <span className="ml-auto hidden items-center gap-2 sm:flex">
        <span className="font-mono">api {apiConfig.baseUrl}</span>
        <span className="text-line-strong">|</span>
        <span className="font-mono">v0.1.0</span>
      </span>
    </footer>
  )
}
