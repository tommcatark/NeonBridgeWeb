import { useEffect, useMemo, useState } from 'react'
import {
  Alert,
  Button,
  Checkbox,
  Input,
  Modal,
  Radio,
  Select,
  Spin,
  Steps,
  Switch,
  Tag,
} from 'antd'
import {
  ArrowRight,
  CheckCircle2,
  Database,
  ListChecks,
  Search,
  Table2,
} from 'lucide-react'
import { EmptyState } from '@/components/common/EmptyState'
import { useCatalog } from '@/hooks/useDatabase'
import { useSettings } from '@/hooks/useSettings'
import { useConnections } from '@/hooks/useConnections'
import type { MigrationDraft, MigrationOptions } from '@/types/migration'
import { formatRows } from './migrationMeta'

interface CreateMigrationModalProps {
  open: boolean
  submitting: boolean
  defaultSourceId?: string
  defaultTargetId?: string
  onCancel: () => void
  onSubmit: (draft: MigrationDraft) => void
}

const stepItems = [
  { title: '选择连接' },
  { title: '选择对象' },
  { title: '执行策略' },
]

export function CreateMigrationModal({
  open,
  submitting,
  defaultSourceId,
  defaultTargetId,
  onCancel,
  onSubmit,
}: CreateMigrationModalProps) {
  const { data: connections = [], isLoading: connectionsLoading } = useConnections()
  const [step, setStep] = useState(0)
  const [sourceId, setSourceId] = useState<string>()
  const [targetId, setTargetId] = useState<string>()
  const [selected, setSelected] = useState<string[]>([])
  const [keyword, setKeyword] = useState('')
  const [name, setName] = useState('')
  const mode = 'full' as const
  const { data: settings } = useSettings()
  const [selectedBatchSize, setBatchSize] = useState<number>()
  const batchSize = selectedBatchSize ?? settings?.defaultBatchSize ?? 5000
  const [truncateTarget, setTruncateTarget] = useState(false)
  const [stepError, setStepError] = useState('')

  const sourceConnection = connections.find((item) => item.id === sourceId && item.role === 'source')
  const targetConnection = connections.find((item) => item.id === targetId && item.role === 'target')
  const catalogQuery = useCatalog(open ? sourceConnection?.id : undefined)
  const catalog = catalogQuery.data

  useEffect(() => {
    if (!open) return
    setStep(0)
    setSourceId(defaultSourceId)
    setTargetId(defaultTargetId)
    setSelected([])
    setKeyword('')
    setName('')
    setBatchSize(undefined)
    setTruncateTarget(false)
    setStepError('')
  }, [open, defaultSourceId, defaultTargetId])

  const tables = useMemo(
    () =>
      (catalog?.tables ?? []).filter(
        (table) =>
          table.kind === 'table' &&
          `${table.schema}.${table.name} ${table.comment ?? ''}`
            .toLowerCase()
            .includes(keyword.trim().toLowerCase()),
      ),
    [catalog, keyword],
  )

  const selectedRows = useMemo(
    () =>
      (catalog?.tables ?? []).filter(
        (table) => table.kind === 'table' && selected.includes(`${table.schema}.${table.name}`),
      ),
    [catalog, selected],
  )

  const selectedRowTotal = selectedRows.reduce((total, table) => total + table.estimatedRows, 0)
  const allVisibleSelected = tables.length > 0 && tables.every((table) => selected.includes(`${table.schema}.${table.name}`))
  const partiallySelected =
    !allVisibleSelected && tables.some((table) => selected.includes(`${table.schema}.${table.name}`))

  const toggleAll = () => {
    const visibleKeys = tables.map((table) => `${table.schema}.${table.name}`)
    if (allVisibleSelected) {
      setSelected((current) => current.filter((key) => !visibleKeys.includes(key)))
    } else {
      setSelected((current) => Array.from(new Set([...current, ...visibleKeys])))
    }
  }

  const goNext = () => {
    setStepError('')
    if (step === 0) {
      if (!sourceConnection || !targetConnection) {
        setStepError('请选择源库与目标库连接')
        return
      }
      if (sourceId === targetId) {
        setStepError('源库与目标库不能是同一个连接')
        return
      }
      setStep(1)
      return
    }
    if (step === 1) {
      if (selected.length === 0) {
        setStepError('请至少选择一个迁移对象')
        return
      }
      if (!name.trim()) {
        setName(`${sourceConnection?.name ?? '源库'} → ${targetConnection?.name ?? '目标库'} 迁移`)
      }
      setStep(2)
      return
    }
    if (!name.trim()) {
      setStepError('请输入任务名称')
      return
    }
    if (!sourceConnection || !targetConnection || selectedRows.length !== selected.length) {
      setStepError('连接或数据表已变化，请返回重新选择')
      return
    }
    const options: MigrationOptions = {
      concurrency: 1,
      batchSize,
      truncateTarget,
      createIndexes: false,
    }
    onSubmit({
      name: name.trim(),
      sourceConnectionId: sourceConnection.id,
      targetConnectionId: targetConnection.id,
      mode,
      tables: selected,
      options,
    })
  }

  const footer = [
    <Button key="cancel" onClick={onCancel} disabled={submitting}>
      取消
    </Button>,
    step > 0 ? (
      <Button
        key="prev"
        onClick={() => {
          setStepError('')
          setStep((current) => current - 1)
        }}
        disabled={submitting}
      >
        上一步
      </Button>
    ) : null,
    <Button key="next" type="primary" loading={submitting} onClick={goNext}>
      {step === 2 ? '创建迁移任务' : '下一步'}
    </Button>,
  ]

  return (
    <Modal
      title="新建迁移任务"
      open={open}
      width={780}
      style={{ top: 24 }}
      styles={{ body: { maxHeight: 'calc(100vh - 200px)', overflowY: 'auto' } }}
      onCancel={onCancel}
      destroyOnHidden
      maskClosable={!submitting}
      footer={footer}
    >
      <Steps size="small" current={step} items={stepItems} className="mb-4 mt-1" />

      {stepError && (
        <Alert className="mb-3" type="warning" showIcon message={stepError} />
      )}

      {step === 0 && (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-ink-2">源库 · PostgreSQL</label>
              <Select
                value={sourceId}
                loading={connectionsLoading}
                onChange={(value) => {
                  setSourceId(value)
                  setSelected([])
                }}
                className="w-full"
                aria-label="选择源库连接"
                placeholder="选择源库连接"
                options={connections
                  .filter((connection) => connection.role === 'source')
                  .map((connection) => ({
                    value: connection.id,
                    label: `${connection.name} · ${connection.database}`,
                  }))}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-ink-2">目标库 · Neon</label>
              <Select
                value={targetId}
                loading={connectionsLoading}
                onChange={setTargetId}
                className="w-full"
                aria-label="选择目标库连接"
                placeholder="选择目标库连接"
                options={connections
                  .filter((connection) => connection.role === 'target')
                  .map((connection) => ({
                    value: connection.id,
                    label: `${connection.name} · ${connection.database}`,
                  }))}
              />
            </div>
          </div>

          <div className="rounded-md border border-line bg-surface-2/50 p-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-2">
              <Database size={14} className="text-accent" />
              <span className="mono">{sourceConnection?.name ?? '未选择源库'}</span>
              <ArrowRight size={12} className="text-ink-3" />
              <span className="mono">{targetConnection?.name ?? '未选择目标库'}</span>
            </div>
            <p className="mt-1.5 text-2xs leading-5 text-ink-3">
              连接状态来自后端保存的数据库连接。
            </p>
          </div>
        </div>
      )}

      {step === 1 && (
        <div>
          <p className="mb-2 text-xs text-ink-3">可只勾选一张表，也可选择多张表。任务仅复制所选表的数据。</p>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <Input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              allowClear
              size="small"
              className="max-w-[240px]"
              prefix={<Search size={12} className="text-ink-3" />}
              placeholder="搜索表名或注释"
              aria-label="搜索迁移对象"
            />
            <div className="flex items-center gap-2 text-xs text-ink-3">
              <Checkbox
                checked={allVisibleSelected}
                indeterminate={partiallySelected}
                onChange={toggleAll}
              >
                全选当前列表
              </Checkbox>
              <span className="font-mono">
                已选 {selected.length} 张表 · {formatRows(selectedRowTotal)} 行
              </span>
            </div>
          </div>

          <div className="h-[300px] overflow-y-auto rounded-md border border-line">
            {catalogQuery.isLoading ? (
              <div className="flex h-full items-center justify-center">
                <Spin size="small" tip="正在读取源库对象">
                  <div className="h-16 w-40" />
                </Spin>
              </div>
            ) : catalogQuery.error ? (
              <EmptyState
                icon={Database}
                title="无法读取源库对象"
                description={catalogQuery.error.message}
              />
            ) : tables.length === 0 ? (
              <EmptyState
                icon={Table2}
                title="没有可迁移的表"
                description="当前连接没有返回表对象，或搜索条件没有匹配结果"
              />
            ) : (
              <div className="divide-y divide-line">
                {tables.map((table) => {
                  const key = `${table.schema}.${table.name}`
                  return (
                    <label
                      key={key}
                      className="flex cursor-pointer items-center gap-2.5 px-3 py-2 transition-colors hover:bg-hover"
                    >
                      <Checkbox
                        checked={selected.includes(key)}
                        onChange={(event) =>
                          setSelected((current) =>
                            event.target.checked
                              ? [...current, key]
                              : current.filter((item) => item !== key),
                          )
                        }
                      />
                      <span className="flex min-w-0 flex-1 items-center gap-2">
                        <span className="mono truncate text-xs text-ink">
                          <span className="text-ink-3">{table.schema}.</span>
                          {table.name}
                        </span>
                        {table.comment && (
                          <span className="hidden truncate text-2xs text-ink-3 sm:inline">
                            {table.comment}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 font-mono text-2xs text-ink-3">
                        {formatRows(table.estimatedRows)} 行 · {table.sizePretty}
                      </span>
                    </label>
                  )
                })}
              </div>
            )}
          </div>
          <p className="mt-2 text-2xs text-ink-3">
            视图不在迁移范围内。行数为 PostgreSQL 统计估算值，仅用于容量评估。
          </p>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-ink-2">任务名称</label>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={64}
              placeholder="例如 orders 核心库迁移"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
            <div>
              <label className="mb-1 block text-xs text-ink-2">迁移模式</label>
              <Radio.Group
                value={mode}
                optionType="button"
                buttonStyle="solid"
                className="w-full"
                options={[
                  { label: '全量迁移', value: 'full' },
                  { label: '增量同步', value: 'incremental', disabled: true },
                ]}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-ink-2">批量大小</label>
              <Select
                value={batchSize}
                onChange={setBatchSize}
                className="w-full"
                aria-label="批量大小"
                options={[1000, 2000, 5000, 10000, 20000].map((value) => ({
                  value,
                  label: `${value.toLocaleString('zh-CN')} 行/批`,
                }))}
              />
            </div>
          </div>

          <div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-ink-2">目标端写入前清空表</span>
                <Switch checked={truncateTarget} onChange={setTruncateTarget} size="small" />
              </div>
          </div>

          <div className="rounded-md border border-line bg-surface-2/50 p-3">
            <div className="flex items-center gap-2 text-xs font-medium text-ink-2">
              <ListChecks size={14} className="text-accent" />
              任务摘要
            </div>
            <div className="mt-2 space-y-1.5 text-2xs text-ink-3">
              <div className="flex justify-between gap-3">
                <span>迁移路径</span>
                <span className="mono truncate text-ink-2">
                  {sourceConnection?.name} → {targetConnection?.name}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span>迁移对象</span>
                <span className="mono text-ink-2">
                  {selected.length} 张表 · 预估 {formatRows(selectedRowTotal)} 行
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span>执行策略</span>
                <span className="text-ink-2">
                  全量迁移 ·{' '}
                  {batchSize.toLocaleString('zh-CN')} 行/批
                </span>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {selectedRows.slice(0, 6).map((table) => (
                <Tag key={`${table.schema}.${table.name}`} bordered={false} className="!m-0 !text-2xs">
                  {table.schema}.{table.name}
                </Tag>
              ))}
              {selectedRows.length > 6 && (
                <span className="text-2xs text-ink-3">等 {selectedRows.length} 个对象</span>
              )}
            </div>
          </div>

          <Alert
            type="warning"
            showIcon
            icon={<CheckCircle2 size={14} />}
            message="保存迁移任务配置"
            description="全量指复制所选表的全部数据。请预先在目标库创建兼容的同名表和所需索引。"
          />
        </div>
      )}
    </Modal>
  )
}
