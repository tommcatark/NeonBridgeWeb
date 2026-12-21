import { useEffect, useMemo, useRef, useState } from 'react'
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
  ArrowRightLeft,
  CheckCircle2,
  Database,
  ListChecks,
  Search,
  Table2,
} from 'lucide-react'
import { EmptyState } from '@/components/common/EmptyState'
import { useCatalog } from '@/hooks/useDatabase'
import { apiConfig } from '@/services/api/client'
import { useSettings } from '@/hooks/useSettings'
import { useConnections } from '@/hooks/useConnections'
import { defaultConnectionPair } from '@/stores/useConnectionStore'
import type { MigrationDraft, MigrationOptions, MigrationQuery, MigrationTaskDetail } from '@/types/migration'
import { formatRows } from './migrationMeta'

interface CreateMigrationModalProps {
  open: boolean
  submitting: boolean
  defaultSourceId?: string
  defaultTargetId?: string
  editing?: MigrationTaskDetail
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
  editing,
  onCancel,
  onSubmit,
}: CreateMigrationModalProps) {
  const { data: connections = [], isLoading: connectionsLoading } = useConnections()
  const [step, setStep] = useState(0)
  const [sourceId, setSourceId] = useState<string>()
  const [targetId, setTargetId] = useState<string>()
  const [selected, setSelected] = useState<string[]>([])
  const [queries, setQueries] = useState<(MigrationQuery & { key: number })[]>([])
  const [writes, setWrites] = useState<(MigrationQuery & { key: number })[]>([])
  const destinations = [...new Set([...selected, ...queries.map(q => q.targetTable.trim()).filter(Boolean)])]
  const nextDestination = destinations.find(name => !writes.some(w => w.targetTable === name))
  const nextQueryKey = useRef(0)
  const [keyword, setKeyword] = useState('')
  const [name, setName] = useState('')
  const mode = 'full' as const
  const { data: settings } = useSettings()
  const [selectedBatchSize, setBatchSize] = useState<number>()
  const batchSize = selectedBatchSize ?? settings?.defaultBatchSize ?? 5000
  const [truncateTarget, setTruncateTarget] = useState(false)
  const [stepError, setStepError] = useState('')

  const initialized = useRef(false)
  const catalogQuery = useCatalog(open ? sourceId : undefined, 0)
  const catalog = !catalogQuery.isFetching && !catalogQuery.isError && catalogQuery.data?.connectionId === sourceId
    ? catalogQuery.data : undefined
  const sourceConnection = connections.find((item) => item.id === sourceId)
  const targetConnection = connections.find((item) => item.id === targetId)

  useEffect(() => {
    if (!open) {
      initialized.current = false
      setStep(0)
      setSourceId(undefined)
      setTargetId(undefined)
      return
    }
    if (initialized.current || !connections.length) return
    initialized.current = true
    const pair = defaultConnectionPair(connections, defaultSourceId, defaultTargetId)
    setStep(0)
    setSourceId(editing?.task.sourceConnectionId ?? pair.activeSourceId)
    setTargetId(editing?.task.targetConnectionId ?? pair.activeTargetId)
    setSelected(editing?.task.tables.filter(table => !table.customSql).map(table => `${table.schema}.${table.table}`) ?? [])
    setQueries((editing?.queries ?? []).map(query => ({ ...query, key: nextQueryKey.current++ })))
    setWrites((editing?.writes ?? []).map(write => ({ ...write, key: nextQueryKey.current++ })))
    setKeyword('')
    setName(editing?.task.name ?? '')
    setBatchSize(editing?.task.options.batchSize)
    setTruncateTarget(editing?.task.options.truncateTarget ?? false)
    setStepError('')
  }, [open, defaultSourceId, defaultTargetId, connections, editing])

  const changeDirection = (source?: string, target?: string) => {
    if (source !== sourceId) {
      if ((queries.length || writes.length) && !window.confirm('更换源库会移除表单中的查询、写入 SQL 和已选表，确定更换？')) return
      setSelected([])
      setQueries([])
      setWrites([])
      setKeyword('')
    }
    setSourceId(source)
    setTargetId(target)
    if (!editing) setName('')
    setTruncateTarget(false)
    setStepError('')
  }

  const availableTables = useMemo(() => (catalog?.tables ?? []).filter(table =>
    table.kind === 'table' && !(table.schema === 'public' && table.name === '_neonbridge_migration_commits')
  ), [catalog])

  const tables = useMemo(
    () =>
      availableTables.filter(
        (table) =>
          `${table.schema}.${table.name} ${table.comment ?? ''}`
            .toLowerCase()
            .includes(keyword.trim().toLowerCase()),
      ),
    [availableTables, keyword],
  )

  const selectedRows = useMemo(
    () =>
      availableTables.filter(
        (table) => selected.includes(`${table.schema}.${table.name}`),
      ),
    [availableTables, selected],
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

  const changeQuery = (key: number, update: Partial<MigrationQuery>) =>
    setQueries(current => current.map(item => item.key === key ? { ...item, ...update } : item))

  const goNext = () => {
    setStepError('')
    if (!sourceConnection || !targetConnection) {
      setStep(0)
      setStepError('请选择源库与目标库连接')
      return
    }
    if (sourceId === targetId || (sourceConnection.host.toLowerCase() === targetConnection.host.toLowerCase()
      && sourceConnection.port === targetConnection.port && sourceConnection.database === targetConnection.database)) {
      setStep(0)
      setStepError('请选择两个不同的数据库')
      return
    }
    if (step === 0) {
      setStep(1)
      return
    }
    if (selected.length && (!catalog || selectedRows.length !== selected.length)) {
      setStep(1)
      setStepError('请根据当前源库目录重新选择迁移表')
      return
    }
    if (!selected.length && !queries.length) {
      setStep(1)
      setStepError('请选择迁移表或添加自定义 SQL')
      return
    }
    const targets = new Set(selected)
    const queryPlans = queries.map(({ targetTable, sql }) => ({ targetTable: targetTable.trim(), sql: sql.trim() }))
    for (const [index, query] of queryPlans.entries()) {
      const parts = query.targetTable.split('.')
      let problem = ''
      if (parts.length !== 2 || parts.some(part => !part.trim())) problem = '请填写 schema.table 格式的目标表'
      else if (query.targetTable === 'public._neonbridge_migration_commits') problem = '目标表是内部检查点表'
      else if (targets.has(query.targetTable)) problem = '目标表重复，每张目标表只能写入一次'
      else if (!query.sql) problem = '请输入只读查询'
      if (problem) {
        setStep(1)
        setStepError(`SQL ${index + 1}：${problem}`)
        return
      }
      targets.add(query.targetTable)
    }
    for (const write of writes) {
      if (!targets.delete(write.targetTable) || !write.sql.trim()) {
        setStep(1)
        setStepError('请选择已配置且不重复的目标表，并填写 INSERT。使用自动写入时请移除对应配置。')
        return
      }
    }
    if (step === 1) {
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
      queries: queryPlans,
      writes: writes.map(({ targetTable, sql }) => ({ targetTable, sql: sql.trim() })),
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
      {step === 2 ? (editing ? '保存修改' : '创建迁移任务') : '下一步'}
    </Button>,
  ]

  return (
    <Modal
      title={editing ? '编辑迁移任务' : '新建迁移任务'}
      open={open}
      width={780}
      style={{ top: 24 }}
      styles={{ body: { maxHeight: 'calc(100vh - 200px)', overflowY: 'auto' } }}
      onCancel={() => { if (!submitting) onCancel() }}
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
              <label className="mb-1 block text-xs text-ink-2">源库（读取）</label>
              <Select
                value={sourceId}
                loading={connectionsLoading}
                onChange={(value) => changeDirection(value, value === targetId ? sourceId : targetId)}
                className="w-full"
                aria-label="选择源库连接"
                placeholder="选择源库连接"
                options={connections.map((connection) => ({
                  value: connection.id,
                  label: `${connection.name} · ${connection.database}`,
                }))}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-ink-2">目标库（写入）</label>
              <Select
                value={targetId}
                loading={connectionsLoading}
                onChange={(value) => changeDirection(sourceId, value)}
                className="w-full"
                aria-label="选择目标库连接"
                placeholder="选择目标库连接"
                options={connections
                  .filter((connection) => connection.id !== sourceId)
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
              <Button size="small" icon={<ArrowRightLeft size={13} />} disabled={!sourceConnection || !targetConnection}
                onClick={() => changeDirection(targetId, sourceId)}>
                交换方向
              </Button>
            </div>
            <p className="mt-1.5 text-2xs leading-5 text-ink-3">
              {apiConfig.connectionsUseMock ? '当前使用模拟连接。' : ''}
              交换方向或更换源库会清除选表与自定义查询。更换连接后默认保留目标表数据。
            </p>
          </div>
        </div>
      )}

      {step === 1 && (
        <div>
          <p className="mb-2 text-xs text-ink-3">可选整表、自定义 SQL，或同时配置两者。整表先复制，查询按下方顺序执行。</p>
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
              {selected.length > 0 && <Button size="small" onClick={() => setSelected([])}>清除选表</Button>}
            </div>
          </div>

          <div className="h-[300px] overflow-y-auto rounded-md border border-line">
            {catalogQuery.isFetching ? (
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
            整表复制仅列出普通表。查询可以读取视图，查询结果行数在提交后统计。
          </p>
          <div className="mt-4 flex items-center justify-between">
            <span className="text-xs font-medium text-ink-2">源库查询 SQL</span>
            <Button size="small" onClick={() => {
              const entry = { key: nextQueryKey.current++, targetTable: '', sql: '' }
              setQueries(current => [...current, entry])
            }}>添加 SQL</Button>
          </div>
          <p className="my-2 text-2xs text-ink-3">每项执行一条只读 SELECT 或 WITH 查询。默认按列名写入，也可在下方单独配置 INSERT。</p>
          {queries.map((query, index) => (
            <div key={query.key} className="mt-2 space-y-2 rounded-md border border-line p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">SQL {index + 1}</span>
                <div className="flex gap-2">
                  {index > 0 && <Button size="small" onClick={() => {
                    setQueries(current => {
                      const next = [...current]
                      const [moving] = next.splice(index, 1)
                      next.splice(index - 1, 0, moving)
                      return next
                    })
                  }}>上移</Button>}
                  <Button size="small" onClick={() => setQueries(current => current.filter(item => item.key !== query.key))}>移除</Button>
                </div>
              </div>
              <Input value={query.targetTable} aria-label={`SQL ${index + 1} 目标表`} placeholder="目标表，例如 public.orders"
                onChange={e => changeQuery(query.key, { targetTable: e.target.value })} />
              <Input.TextArea value={query.sql} aria-label={`SQL ${index + 1} 查询`} rows={4} maxLength={65000} spellCheck={false} className="font-mono"
                placeholder="SELECT id, total AS amount FROM public.orders"
                onChange={e => changeQuery(query.key, { sql: e.target.value })} />
            </div>
          ))}
          <div className="mt-4 flex items-center justify-between">
            <span className="text-xs font-medium text-ink-2">目标库写入 SQL（可选）</span>
            <Button size="small" disabled={!nextDestination} onClick={() => {
              if (!nextDestination) return
              const item = { key: nextQueryKey.current++, targetTable: nextDestination, sql: '' }
              setWrites(current => [...current, item])
            }}>添加写入 SQL</Button>
          </div>
          <p className="my-2 text-2xs text-ink-3">先选整表或填写查询的目标表。每行执行一次 INSERT，使用 :列名 引用源列或查询别名，可用 ON CONFLICT 处理重复记录。</p>
          {writes.map((write, index) => (
            <div key={write.key} className="mt-2 space-y-2 rounded-md border border-line p-3">
              <div className="flex items-center gap-2">
                <Select aria-label={`写入目标表 ${index + 1}`} value={write.targetTable} className="min-w-0 flex-1"
                  status={destinations.includes(write.targetTable) ? undefined : 'error'}
                  options={destinations.map(value => ({ value, label: value, disabled: writes.some(w => w.key !== write.key && w.targetTable === value) }))}
                  onChange={targetTable => setWrites(current => current.map(w => w.key === write.key ? { ...w, targetTable } : w))} />
                <Button size="small" onClick={() => setWrites(current => current.filter(w => w.key !== write.key))}>移除写入 SQL</Button>
              </div>
              <Input.TextArea aria-label={`写入 SQL ${index + 1}`} value={write.sql} rows={5} maxLength={65000}
                spellCheck={false} className="font-mono"
                placeholder={`INSERT INTO ${write.targetTable} (id, name)\nVALUES (:id, :name)\nON CONFLICT (id) DO NOTHING`}
                onChange={e => {
                  const sql = e.target.value
                  setWrites(current => current.map(w => w.key === write.key ? { ...w, sql } : w))
                }} />
            </div>
          ))}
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
                  {selected.length} 张整表 · {queries.length} 条查询 · {writes.length} 条自定义写入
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
              {queries.map((query, i) => <Tag key={query.key}>SQL {i + 1} → {query.targetTable.trim()}</Tag>)}
              {writes.map(write => <Tag key={write.key}>自定义写入 → {write.targetTable}</Tag>)}
            </div>
          </div>

          <Alert
            type="warning"
            showIcon
            icon={<CheckCircle2 size={14} />}
            message="保存迁移任务配置"
            description={(editing ? '保存后任务回到待启动，已写入的数据保留。' : '')
              + (truncateTarget
                ? '启动后会先清空各目标表，再写入数据。'
                : '启动后会追加数据，重新运行可能重复写入或触发唯一约束。')
              + '请先建好兼容的目标表和索引。'}
          />
        </div>
      )}
    </Modal>
  )
}
