import { useConnections } from '@/hooks/useConnections'
import { useEffect, useRef, useState, type DragEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, App, Button, Input, Segmented, Select, Spin } from 'antd'
import { GripVertical, Play, Plus, Save, SquareTerminal } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/common/EmptyState'
import { ApiError, apiClient, databaseConnectBudgetMs } from '@/services/api/client'

interface Draft {
  name: string
  connectionId: string
  sql: string
  version?: number
}

interface SavedOperation extends Draft {
  id: string
  version: number
  updatedAt: string
}

interface LogEntry {
  timestamp: string
  level: 'info' | 'success' | 'error'
  message: string
}

interface Execution {
  status: 'success' | 'error' | 'unknown'
  logs: LogEntry[]
}

const operationsKey = ['data-operations'] as const
const paletteType = 'application/neonbridge-execute-sql'
const logColor = {
  info: 'text-ink-2',
  success: 'text-success',
  error: 'text-danger',
}

export default function DataOperationsPage() {
  const { modal, message } = App.useApp()
  const queryClient = useQueryClient()
  const [selectedId, setSelectedId] = useState<string>()
  const [newIds, setNewIds] = useState<string[]>([])
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [logs, setLogs] = useState<Array<LogEntry & { id: string }>>([])
  const [dropActive, setDropActive] = useState(false)
  const [executionMode, setExecutionMode] = useState<'script' | 'sequential'>('script')
  const consoleRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const console = consoleRef.current
    if (console) console.scrollTop = console.scrollHeight
  }, [logs])

  const operationsQuery = useQuery({
    queryKey: operationsKey,
    queryFn: () => apiClient.get<SavedOperation[]>('/data-operations'),
  })
  const connectionsQuery = useConnections()
  const operations = operationsQuery.data ?? []
  const items = [...operations.map(({ id }) => id), ...newIds]
  const activeId = selectedId ?? items[0]
  const saved = operations.find(({ id }) => id === activeId)
  const activeDraft = activeId ? drafts[activeId] : undefined
  const current = activeDraft ?? saved
  const connection = connectionsQuery.data?.find(({ id }) => id === current?.connectionId)

  const appendLogs = (entries: LogEntry[]) => {
    const identified = entries.map((entry) => ({ ...entry, id: crypto.randomUUID() }))
    setLogs((previous) => [...previous, ...identified].slice(-200))
  }

  const save = useMutation({
    mutationFn: ({ id, draft }: { id: string; draft: Draft }) => {
      const { name, connectionId, sql, version } = draft
      const body = { name, connectionId, sql, version }
      return version === undefined
        ? apiClient.post<SavedOperation>('/data-operations', body)
        : apiClient.put<SavedOperation>('/data-operations/' + id, body)
    },
    onSuccess: (operation, { id }) => {
      queryClient.setQueryData<SavedOperation[]>(operationsKey, (previous = []) => {
        return previous.some((item) => item.id === operation.id)
          ? previous.map((item) => item.id === operation.id ? operation : item)
          : [...previous, operation]
      })
      setDrafts((previous) => {
        const next = { ...previous }
        delete next[id]
        return next
      })
      setNewIds((previous) => previous.filter((item) => item !== id))
      setSelectedId(operation.id)
      message.success('组件已保存')
    },
    onError: (error) => message.error(error.message),
  })

  const execute = useMutation({
    retry: false,
    mutationFn: ({ operation, sequential }: { operation: SavedOperation; sequential: boolean }) =>
      apiClient.post<Execution>(
        '/data-operations/' + operation.id + '/execute',
        { version: operation.version, sequential },
        { timeoutMs: databaseConnectBudgetMs + 65_000 },
      ),
    onMutate: ({ operation }) => {
      appendLogs([{ timestamp: new Date().toISOString(), level: 'info', message: '已提交「' + operation.name + '」的执行请求' }])
    },
    onSuccess: ({ logs: executionLogs }, { operation }) => {
      appendLogs(executionLogs)
      for (const key of ['catalog', 'table-detail']) {
        void queryClient.invalidateQueries({ queryKey: [key, operation.connectionId] })
      }
    },
    onError: (error) => {
      appendLogs([{
        timestamp: new Date().toISOString(),
        level: 'error',
        message: error instanceof ApiError && error.status >= 400 && error.status !== 408 && error.status < 500
          ? error.message
          : '未收到执行结果。请先在数据库核对变更，再决定是否重新执行。',
      }])
    },
  })

  const busy = save.isPending || execute.isPending

  const addComponent = () => {
    if (busy) return
    const id = crypto.randomUUID()
    setNewIds((previous) => [...previous, id])
    setDrafts((previous) => ({ ...previous, [id]: { name: '执行 SQL', connectionId: '', sql: '' } }))
    setSelectedId(id)
  }

  const updateDraft = (patch: Partial<Draft>) => {
    if (!activeId || !current) return
    setDrafts((previous) => ({ ...previous, [activeId]: { ...current, ...patch } }))
  }

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    setDropActive(false)
    if (!event.dataTransfer.types.includes(paletteType)) return
    event.preventDefault()
    addComponent()
  }

  const confirmExecution = () => {
    if (!saved || activeDraft || !connection || busy) return
    modal.confirm({
      title: '执行「' + saved.name + '」？',
      content: '将在 ' + connection.name + ' · ' + connection.database + ' 执行已保存的 SQL。'
        + (executionMode === 'sequential' ? '逐条执行时，发生错误前已提交的更改会保留。' : ''),
      okText: '执行 SQL',
      cancelText: '取消',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await execute.mutateAsync({ operation: saved, sequential: executionMode === 'sequential' })
        } catch {
          // The mutation reports the failure in the console.
        }
      },
    })
  }

  return (
    <div className="flex min-h-full flex-col gap-3 px-3 py-3 sm:px-5 sm:py-4">
      <PageHeader title="数据操作" />

      <div className="grid gap-3 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="panel flex flex-col gap-3 p-3" aria-label="组件库">
          <h2 className="text-xs font-semibold text-ink">组件库</h2>
          <button
            type="button"
            draggable={!busy}
            disabled={busy}
            onClick={addComponent}
            onDragStart={(event) => {
              event.dataTransfer.setData(paletteType, 'sql')
              event.dataTransfer.effectAllowed = 'copy'
            }}
            onDragEnd={() => setDropActive(false)}
            className="flex items-center gap-2 rounded-md border border-line bg-surface-2 px-3 py-2 text-left text-sm text-ink hover:border-accent disabled:opacity-50"
          >
            <GripVertical size={15} className="cursor-grab text-ink-3" />
            <SquareTerminal size={16} className="text-accent" />
            <span>执行 SQL</span>
            <Plus size={14} className="ml-auto text-ink-3" />
          </button>
        </aside>

        <section
          aria-label="组件编辑区"
          className={'panel flex min-h-[440px] min-w-0 flex-col gap-4 border p-4 ' + (dropActive ? 'border-accent' : 'border-line')}
          onDragOver={(event) => {
            if (!busy && event.dataTransfer.types.includes(paletteType)) {
              event.preventDefault()
              event.dataTransfer.dropEffect = 'copy'
              setDropActive(true)
            }
          }}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropActive(false)
          }}
          onDrop={handleDrop}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-ink">编辑区</h2>
            {items.length > 0 && (
              <Select
                aria-label="选择组件"
                className="min-w-[180px]"
                value={activeId}
                disabled={busy}
                onChange={setSelectedId}
                options={items.map((id) => ({
                  value: id,
                  label: (drafts[id]?.name || operations.find((item) => item.id === id)?.name || '执行 SQL')
                    + (drafts[id] ? ' · 未保存' : ''),
                }))}
              />
            )}
          </div>

          {operationsQuery.error && <Alert type="error" showIcon message={operationsQuery.error.message} />}
          {current ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-xs text-ink-2">
                  组件名称
                  <Input value={current.name} maxLength={100} disabled={busy} onChange={(event) => updateDraft({ name: event.target.value })} />
                </label>
                <label className="grid gap-1 text-xs text-ink-2">
                  数据源
                  <Select
                    aria-label="数据源"
                    value={current.connectionId || undefined}
                    placeholder="选择数据源"
                    loading={connectionsQuery.isLoading}
                    disabled={busy}
                    showSearch
                    optionFilterProp="label"
                    onChange={(connectionId) => updateDraft({ connectionId })}
                    options={connectionsQuery.data?.map((item) => ({
                      value: item.id,
                      label: item.name + ' · ' + item.database,
                    }))}
                  />
                </label>
              </div>
              {connectionsQuery.error && <Alert type="error" showIcon message={connectionsQuery.error.message} />}
              <label className="grid gap-1 text-xs text-ink-2">
                SQL 语句
                <Input.TextArea
                  className="font-mono"
                  value={current.sql}
                  onChange={(event) => updateDraft({ sql: event.target.value })}
                  disabled={busy}
                  maxLength={65000}
                  rows={9}
                  spellCheck={false}
                  placeholder={'CREATE TABLE public.example (id bigint PRIMARY KEY);\nCREATE TABLE public.example_items (id bigint PRIMARY KEY);'}
                />
              </label>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="grid gap-1">
                  <Segmented
                    size="small"
                    aria-label="SQL 执行方式"
                    value={executionMode}
                    onChange={setExecutionMode}
                    disabled={busy}
                    options={[
                      { label: '整段脚本', value: 'script' },
                      { label: '逐条执行', value: 'sequential' },
                    ]}
                  />
                  <p className="text-xs text-ink-3">
                    {executionMode === 'script' ? '由 PostgreSQL 处理脚本和事务。' : '按语句发送，出错即停止，已提交的更改会保留。'}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    icon={<Save size={14} />}
                    loading={save.isPending}
                    disabled={busy || !activeDraft || !current.name.trim() || !current.sql.trim() || !connection}
                    onClick={() => activeId && activeDraft && save.mutate({ id: activeId, draft: activeDraft })}
                  >
                    保存组件
                  </Button>
                  <Button
                    type="primary"
                    icon={<Play size={14} />}
                    loading={execute.isPending}
                    disabled={busy || !saved || !!activeDraft || !connection}
                    onClick={confirmExecution}
                  >
                    执行
                  </Button>
                </div>
              </div>
            </>
          ) : operationsQuery.isLoading ? (
            <div className="flex flex-1 items-center justify-center"><Spin /></div>
          ) : (
            <div className="flex flex-1 items-center justify-center rounded-md border border-dashed border-line">
              <EmptyState icon={SquareTerminal} title="将「执行 SQL」拖到这里" description="也可以点击组件库中的「执行 SQL」。" />
            </div>
          )}
        </section>
      </div>

      <section className="panel min-w-0" aria-label="执行控制台">
        <h2 className="border-b border-line px-4 py-3 text-sm font-semibold text-ink">执行控制台</h2>
        <div ref={consoleRef} className="max-h-[280px] min-h-[128px] overflow-auto px-4 py-3" aria-live="polite">
          {logs.length === 0 ? <p className="text-xs text-ink-3">暂无执行日志</p> : (
            <ol className="space-y-2 font-mono text-xs">
              {logs.map((entry) => (
                <li key={entry.id} className={'flex gap-3 ' + logColor[entry.level]}>
                  <time className="shrink-0 text-ink-3" dateTime={entry.timestamp}>
                    {new Date(entry.timestamp).toLocaleTimeString()}
                  </time>
                  <span className="min-w-0 break-words">{entry.message}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>
    </div>
  )
}
