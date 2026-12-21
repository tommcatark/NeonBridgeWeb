import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { App as AntdApp, Button, Drawer, Input, Select, Segmented, Switch, Table, Tag, Tooltip } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { Copy, RefreshCw, ScrollText, Search } from 'lucide-react'
import dayjs from 'dayjs'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/common/EmptyState'
import { useLogs } from '@/hooks/useLogs'
import { useMigrations } from '@/hooks/useMigrations'
import type { ExecutionLog, LogCategory, LogLevel } from '@/types/log'

const levelMeta: Record<LogLevel, { label: string; className: string }> = {
  debug: { label: 'DEBUG', className: 'border-line bg-surface-2 text-ink-3' },
  info: { label: 'INFO', className: 'border-accent/25 bg-accent-soft text-accent' },
  warn: { label: 'WARN', className: 'border-warning/25 bg-warning/10 text-warning' },
  error: { label: 'ERROR', className: 'border-danger/25 bg-danger/10 text-danger' },
}

const categoryLabels: Record<LogCategory, string> = {
  schema: '结构',
  data: '数据',
  index: '索引',
  validate: '校验',
  sql: 'SQL',
  system: '系统',
}

export default function LogsPage() {
  const { message } = AntdApp.useApp()
  const { data: tasks = [] } = useMigrations()
  const [params, setParams] = useSearchParams()
  const requestedLevel = params.get('level')
  const level: LogLevel | 'all' = requestedLevel && Object.hasOwn(levelMeta, requestedLevel) ? requestedLevel as LogLevel : 'all'
  const taskId = params.get('taskId') || 'all'
  const initialKeyword = params.get('keyword') ?? ''
  const [keywordInput, setKeywordInput] = useState(initialKeyword)
  const [keyword, setKeyword] = useState(initialKeyword)
  useEffect(() => { setKeywordInput(initialKeyword) }, [initialKeyword])
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [selectedLog, setSelectedLog] = useState<ExecutionLog>()
  const setFilter = (key: 'level' | 'taskId', value: string) => {
    const next = new URLSearchParams(params)
    if (value === 'all') next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
    setSelectedLog(undefined)
  }

  useEffect(() => {
    const timer = window.setTimeout(() => setKeyword(keywordInput), 300)
    return () => window.clearTimeout(timer)
  }, [keywordInput])

  const filter = useMemo(
    () => ({ level, taskId, keyword, limit: 200 }),
    [level, taskId, keyword],
  )
  const { data: logs = [], isLoading, isFetching, error, refetch } = useLogs(filter, autoRefresh)

  const columns: ColumnsType<ExecutionLog> = [
    {
      title: '时间',
      key: 'at',
      width: 92,
      render: (_, record) => (
        <span className="font-mono text-2xs text-ink-3">
          {dayjs(record.at).format('HH:mm:ss')}
        </span>
      ),
    },
    {
      title: '级别',
      key: 'level',
      width: 80,
      render: (_, record) => (
        <span
          className={`inline-flex h-5 items-center rounded border px-1.5 font-mono text-2xs ${levelMeta[record.level].className}`}
        >
          {levelMeta[record.level].label}
        </span>
      ),
    },
    {
      title: '分类',
      key: 'category',
      width: 72,
      render: (_, record) => (
        <span className="text-2xs text-ink-3">{categoryLabels[record.category]}</span>
      ),
    },
    {
      title: '任务',
      key: 'task',
      width: 168,
      render: (_, record) => (
        <span className="truncate text-2xs text-ink-2">{record.taskName || record.taskId || '—'}</span>
      ),
    },
    {
      title: '内容',
      key: 'message',
      render: (_, record) => (
        <span
          className={`mono block truncate text-xs ${
            record.level === 'error' ? 'text-danger' : record.level === 'warn' ? 'text-warning' : 'text-ink-2'
          }`}
          title={record.message}
        >
          {record.message}
        </span>
      ),
    },
    {
      title: '详情',
      key: 'detail',
      width: 80,
      render: (_, record) => (
        <Button size="small" type="link" onClick={() => setSelectedLog(record)}>查看</Button>
      ),
    },
  ]

  const copyDetail = async () => {
    if (!selectedLog) return
    const payload = [
      `[${dayjs(selectedLog.at).format('YYYY-MM-DD HH:mm:ss')}] ${levelMeta[selectedLog.level].label} ${selectedLog.message}`,
      selectedLog.taskName && `任务：${selectedLog.taskName}`,
      selectedLog.taskId && `任务 ID：${selectedLog.taskId}`,
      selectedLog.detail ?? '',
    ].filter(Boolean).join('\n')
    try {
      await navigator.clipboard.writeText(payload.trim())
      message.success('日志详情已复制')
    } catch {
      message.error('复制失败，请手动选择文本')
    }
  }

  return (
    <div className="flex min-h-full flex-col px-3 py-3 sm:px-5 sm:py-4">
      <PageHeader
        title="执行日志"
        description="集中查看迁移、校验与系统事件，快速定位失败原因"
        actions={
          <Tooltip title="刷新日志">
            <Button
              icon={<RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} />}
              onClick={() => void refetch()}
              aria-label="刷新日志"
            />
          </Tooltip>
        }
      />

      <section className="panel flex min-h-[420px] min-w-0 flex-1 flex-col overflow-hidden">
        <div className="panel-header h-auto flex-wrap gap-2 py-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Segmented
              size="small"
              value={level}
              onChange={(value) => setFilter('level', String(value))}
              options={[
                { label: '全部', value: 'all' },
                { label: 'INFO', value: 'info' },
                { label: 'WARN', value: 'warn' },
                { label: 'ERROR', value: 'error' },
                { label: 'DEBUG', value: 'debug' },
              ]}
            />
            <Select
              size="small"
              value={taskId}
              onChange={(value) => setFilter('taskId', value)}
              className="w-[190px]"
              aria-label="按任务筛选日志"
              options={[
                { value: 'all', label: '全部任务' },
                ...(taskId !== 'all' && !tasks.some(task => task.id === taskId)
                  ? [{ value: taskId, label: taskId }] : []),
                ...tasks.map((task) => ({ value: task.id, label: task.name })),
              ]}
            />
            <Input
              value={keywordInput}
              onChange={(event) => setKeywordInput(event.target.value)}
              allowClear
              size="small"
              className="w-[220px]"
              prefix={<Search size={12} className="text-ink-3" />}
              maxLength={200}
              placeholder="表名、列名、错误码或运行编号"
              aria-label="搜索日志"
            />
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-2xs text-ink-3">{logs.length} 条</span>
            <label className="flex items-center gap-1.5 text-2xs text-ink-3">
              <Switch size="small" checked={autoRefresh} onChange={setAutoRefresh} />
              实时刷新
            </label>
          </div>
        </div>

        {error ? (
          <EmptyState
            icon={ScrollText}
            title="日志加载失败"
            description={error.message}
            action={<Button size="small" onClick={() => void refetch()}>重试</Button>}
          />
        ) : (
          <Table<ExecutionLog>
            rowKey="id"
            size="small"
            tableLayout="fixed"
            columns={columns}
            dataSource={logs}
            loading={isLoading}
            scroll={{ x: 900 }}
            onRow={(record) => ({
              tabIndex: 0,
              'aria-label': `查看 ${dayjs(record.at).format('HH:mm:ss')} 的${levelMeta[record.level].label}日志`,
              onClick: () => setSelectedLog(record),
              onKeyDown: (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  setSelectedLog(record)
                }
              },
              style: { cursor: 'pointer' },
            })}
            rowClassName={(record) => (record.level === 'error' ? 'bg-danger/[0.03]' : '')}
            pagination={{
              pageSize: 50,
              showSizeChanger: false,
              showTotal: (total) => `共 ${total} 条`,
              size: 'small',
            }}
            locale={{
              emptyText: (
                <EmptyState
                  icon={ScrollText}
                  title="没有匹配的日志"
                  description="调整级别、任务或搜索关键字后再试"
                />
              ),
            }}
          />
        )}
      </section>

      <Drawer
        title="日志详情"
        open={Boolean(selectedLog)}
        width="min(520px, 100vw)"
        onClose={() => setSelectedLog(undefined)}
        styles={{ body: { padding: 16 } }}
        extra={
          <div className="flex items-center gap-2">
            {selectedLog?.taskId && selectedLog.taskId !== taskId && (
              <Button size="small" onClick={() => setFilter('taskId', selectedLog.taskId!)}>筛选此任务</Button>
            )}
            <Button size="small" icon={<Copy size={12} />} onClick={copyDetail}>
              复制完整日志
            </Button>
          </div>
        }
      >
        {selectedLog && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 rounded-md border border-line bg-surface-2/50 p-3">
              {[
                ['时间', dayjs(selectedLog.at).format('YYYY-MM-DD HH:mm:ss')],
                ['级别', levelMeta[selectedLog.level].label],
                ['分类', categoryLabels[selectedLog.category]],
                ['任务', selectedLog.taskName || '—'],
                ...(selectedLog.taskId ? [['任务 ID', selectedLog.taskId]] : []),
              ].map(([label, value]) => (
                <div key={label}>
                  <div className="text-2xs text-ink-3">{label}</div>
                  <div className="mono mt-0.5 select-text break-all text-xs text-ink-2">
                    {value}
                  </div>
                </div>
              ))}
            </div>

            <div>
              <div className="mb-1 flex items-center gap-2">
                <span className="text-2xs text-ink-3">消息</span>
                <Tag bordered={false} className={`!m-0 !text-2xs ${levelMeta[selectedLog.level].className}`}>
                  {levelMeta[selectedLog.level].label}
                </Tag>
              </div>
              <p
                className={`mono whitespace-pre-wrap break-all rounded-md border border-line p-3 text-xs leading-5 ${
                  selectedLog.level === 'error'
                    ? 'text-danger'
                    : selectedLog.level === 'warn'
                      ? 'text-warning'
                      : 'text-ink-2'
                }`}
              >
                {selectedLog.message}
              </p>
            </div>

            {selectedLog.detail && (
              <div>
                <div className="mb-1 text-2xs text-ink-3">详细信息</div>
                <pre className="mono select-text whitespace-pre-wrap break-all rounded-md border border-line bg-surface-2 p-3 text-xs leading-5 text-ink-2">
                  {selectedLog.detail}
                </pre>
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  )
}
