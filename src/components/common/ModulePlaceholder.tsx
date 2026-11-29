import { Check, Circle, Route } from 'lucide-react'

interface ModulePlaceholderProps {
  phase: number
  capabilities: string[]
}

const readyItems = [
  '全局布局与侧边导航',
  '路由骨架（9 个模块）',
  '明暗双主题令牌',
  'API Service 层与 Mock 开关',
]

/**
 * Honest placeholder used while a module has not been implemented yet.
 * It never renders fake data or fake "connected" states.
 */
export function ModulePlaceholder({ phase, capabilities }: ModulePlaceholderProps) {
  return (
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_300px]">
      <section className="panel overflow-hidden">
        <div className="panel-header">
          <div className="flex items-center gap-2">
            <Route size={14} className="text-ink-3" />
            <span className="panel-title">模块规划</span>
          </div>
          <span className="rounded border border-accent/30 bg-accent-soft px-1.5 py-0.5 text-2xs font-medium text-accent">
            第 {phase} 阶段交付
          </span>
        </div>

        <div className="p-4">
          <p className="max-w-3xl text-sm leading-5 text-ink-2">
            当前已完成该模块的路由、布局容器与主题接入，业务能力将在第 {phase}{' '}
            阶段实现。所有后端交互将统一经由 API Service 层调用，前端不会直接连接数据库。
          </p>

          <ul className="mt-3 grid gap-2 xl:grid-cols-2">
            {capabilities.map((capability) => (
              <li
                key={capability}
                className="flex items-start gap-2 rounded-md border border-line bg-surface-2 px-3 py-2 text-sm text-ink-2"
              >
                <Circle size={5} className="mt-[7px] shrink-0 fill-current text-ink-3" />
                <span className="leading-5">{capability}</span>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3 text-2xs text-ink-3">
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-ink-3" />
              当前状态：布局与路由已就绪
            </span>
            <span className="text-line-strong">·</span>
            <span>数据未接入</span>
            <span className="text-line-strong">·</span>
            <span className="font-mono">mock: pending</span>
          </div>
        </div>
      </section>

      <section className="panel overflow-hidden">
        <div className="panel-header">
          <span className="panel-title">基础设施</span>
          <span className="flex items-center gap-1 text-2xs font-medium text-success">
            <span className="h-1.5 w-1.5 rounded-full bg-success" />
            已就绪
          </span>
        </div>
        <ul className="p-2">
          {readyItems.map((item) => (
            <li
              key={item}
              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-ink-2"
            >
              <Check size={12} className="shrink-0 text-success" strokeWidth={2.4} />
              {item}
            </li>
          ))}
        </ul>
        <div className="border-t border-line px-3 py-2.5 text-2xs leading-4 text-ink-3">
          下一步将交付第 {phase} 阶段模块，并保持与现有布局、主题和 Service 层一致。
        </div>
      </section>
    </div>
  )
}
