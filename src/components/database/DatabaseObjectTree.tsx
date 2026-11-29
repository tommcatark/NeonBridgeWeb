import { useMemo, useState } from 'react'
import { Button, Input, Spin, Tooltip } from 'antd'
import {
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Database,
  Folder,
  RefreshCw,
  Search,
  Table2,
  View,
} from 'lucide-react'
import { EmptyState } from '@/components/common/EmptyState'
import type { DatabaseCatalog, TableSummary } from '@/types/database'

interface DatabaseObjectTreeProps {
  catalog?: DatabaseCatalog
  loading: boolean
  refreshing: boolean
  error?: Error | null
  keyword: string
  selectedKey?: string
  onKeywordChange: (keyword: string) => void
  onSelect: (table: TableSummary) => void
  onRefresh: () => void
}

export const tableKey = (table: Pick<TableSummary, 'schema' | 'name'>) =>
  `${table.schema}.${table.name}`

export function DatabaseObjectTree({
  catalog,
  loading,
  refreshing,
  error,
  keyword,
  selectedKey,
  onKeywordChange,
  onSelect,
  onRefresh,
}: DatabaseObjectTreeProps) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})

  const groupedTables = useMemo(() => {
    const normalized = keyword.trim().toLowerCase()
    const tables = catalog?.tables.filter((table) =>
      `${table.schema}.${table.name} ${table.comment ?? ''}`.toLowerCase().includes(normalized),
    )
    return (catalog?.schemas ?? [])
      .map((schema) => ({
        ...schema,
        tables: (tables ?? []).filter((table) => table.schema === schema.name),
      }))
      .filter((schema) => schema.tables.length > 0)
  }, [catalog, keyword])

  return (
    <section className="panel flex min-h-[420px] min-w-0 flex-col overflow-hidden lg:min-h-0">
      <div className="panel-header">
        <div className="flex min-w-0 items-center gap-2">
          <Database size={15} className="shrink-0 text-accent" />
          <span className="panel-title">数据库对象</span>
          <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-2xs text-ink-3">
            {catalog?.tables.length ?? 0}
          </span>
        </div>
        <Tooltip title="刷新对象目录">
          <Button
            type="text"
            size="small"
            aria-label="刷新对象目录"
            icon={<RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />}
            onClick={onRefresh}
          />
        </Tooltip>
      </div>

      <div className="border-b border-line p-2.5">
        <Input
          value={keyword}
          onChange={(event) => onKeywordChange(event.target.value)}
          allowClear
          size="small"
          prefix={<Search size={13} className="text-ink-3" />}
          placeholder="搜索 schema、表或注释"
          aria-label="搜索数据库对象"
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {loading ? (
          <div className="flex h-full min-h-[240px] items-center justify-center">
            <Spin size="small" tip="正在读取对象目录">
              <div className="h-20 w-40" />
            </Spin>
          </div>
        ) : error ? (
          <EmptyState
            icon={CircleAlert}
            title="对象目录加载失败"
            description={error.message}
            action={<Button size="small" onClick={onRefresh}>重试</Button>}
          />
        ) : groupedTables.length === 0 ? (
          <EmptyState
            icon={Database}
            title={keyword ? '没有匹配的对象' : '当前连接暂无对象'}
            description={keyword ? '请调整搜索关键字' : '当前连接可能尚未配置 Mock 元数据'}
          />
        ) : (
          <div className="space-y-1">
            {groupedTables.map((schema) => {
              const isCollapsed = !keyword && collapsed[schema.name]
              return (
                <div key={schema.name}>
                  <button
                    type="button"
                    className="flex h-8 w-full items-center gap-1.5 rounded px-1.5 text-left text-xs font-medium text-ink-2 transition-colors hover:bg-hover"
                    onClick={() =>
                      setCollapsed((current) => ({
                        ...current,
                        [schema.name]: !current[schema.name],
                      }))
                    }
                    aria-expanded={!isCollapsed}
                  >
                    {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                    <Folder size={14} className="text-warning" />
                    <span className="mono flex-1 truncate">{schema.name}</span>
                    <span className="font-mono text-2xs text-ink-3">{schema.tables.length}</span>
                  </button>
                  {!isCollapsed && (
                    <div className="ml-[15px] border-l border-line pl-1.5">
                      {schema.tables.map((table) => {
                        const key = tableKey(table)
                        const selected = selectedKey === key
                        const Icon = table.kind === 'view' ? View : Table2
                        return (
                          <button
                            key={key}
                            type="button"
                            title={table.comment || key}
                            className={`group flex min-h-9 w-full items-center gap-2 rounded px-2 py-1 text-left transition-colors ${
                              selected
                                ? 'bg-accent-soft text-accent'
                                : 'text-ink-2 hover:bg-hover hover:text-ink'
                            }`}
                            onClick={() => onSelect(table)}
                            aria-pressed={selected}
                          >
                            <Icon size={13} className={`shrink-0 ${selected ? 'text-accent' : 'text-ink-3'}`} />
                            <span className="min-w-0 flex-1">
                              <span className="mono block truncate">{table.name}</span>
                              {table.comment && (
                                <span className="block truncate text-2xs text-ink-3">{table.comment}</span>
                              )}
                            </span>
                            {table.kind === 'view' && (
                              <span className="text-2xs uppercase text-ink-3">VIEW</span>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {catalog && (
        <div className="shrink-0 border-t border-line bg-surface-2/60 px-3 py-2 text-2xs text-ink-3">
          <div className="flex items-center justify-between gap-2">
            <span>数据库 <span className="mono text-ink-2">{catalog.database}</span></span>
            <span>{catalog.schemas.length} schemas</span>
          </div>
          <div className="mt-0.5 truncate" title={catalog.serverVersion}>{catalog.serverVersion}</div>
        </div>
      )}
    </section>
  )
}
