import { useEffect, useMemo, useState } from 'react'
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

type LevelFilter = LogLevel | 'all'

export default function LogsPage() {
  const { message } = AntdApp.useApp()
  const { data: tasks = [] } = useMigrations()
  const [level, setLevel] = useState<LevelFilter>('all')
  const [taskId, setTaskId] = useState<string>('all')
  const [keywordInput, setKeywordInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [selectedLog, setSelectedLog] = useState<ExecutionLog>()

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
        <span className="truncate text-2xs text-ink-2">{record.taskName ?? '—'}</span>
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
  ]

  const copyDetail = async () => {
    if (!selectedLog) return
    const payload = [
      `[${dayjs(selectedLog.at).format('YYYY-MM-DD HH:mm:ss')}] ${levelMeta[selectedLog.level].label} ${selectedLog.message}`,
      selectedLog.detail ?? '',
    ].join('\n')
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
              onChange={(value) => setLevel(value as LevelFilter)}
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
              onChange={setTaskId}
              className="w-[190px]"
              aria-label="按任务筛选日志"
              options={[
                { value: 'all', label: '全部任务' },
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
              placeholder="搜索日志内容或任务"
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
          <Button size="small" icon={<Copy size={12} />} onClick={copyDetail}>
            复制
          </Button>
        }
      >
        {selectedLog && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 rounded-md border border-line bg-surface-2/50 p-3">
              {[
                ['时间', dayjs(selectedLog.at).format('YYYY-MM-DD HH:mm:ss')],
                ['级别', levelMeta[selectedLog.level].label],
                ['分类', categoryLabels[selectedLog.category]],
                ['任务', selectedLog.taskName ?? '—'],
              ].map(([label, value]) => (
                <div key={label}>
                  <div className="text-2xs text-ink-3">{label}</div>
                  <div className="mono mt-0.5 truncate text-xs text-ink-2" title={value}>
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
                <div className="mb-1 text-2xs text-ink-3">堆栈 / 上下文</div>
                <pre className="mono max-h-[320px] overflow-auto whitespace-pre-wrap break-all rounded-md border border-line bg-surface-2 p-3 text-2xs leading-5 text-ink-2">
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
