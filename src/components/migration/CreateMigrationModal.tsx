import { useState } from 'react'
import { Alert, Checkbox, Switch, Button, Input, InputNumber, Modal, Radio, Select, Steps } from 'antd'
import { ArrowRightLeft } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { getMigrationTables } from '@/services/api/databaseApi'
import type { DatabaseConnection } from '@/types/connection'
import { apiClient, apiConfig } from '@/services/api/client'
import { useSettings } from '@/hooks/useSettings'
import { useConnections } from '@/hooks/useConnections'
import { defaultConnectionPair } from '@/stores/useConnectionStore'
import type { MigrationDraft, MigrationTaskDetail, TableTransfer } from '@/types/migration'

interface Props {
  open: boolean
  submitting: boolean
  defaultSourceId?: string
  defaultTargetId?: string
  editing?: MigrationTaskDetail
  copying?: boolean
  onCancel: () => void
  onSubmit: (draft: MigrationDraft) => void
}

type Column = { name: string, type: string, generated: boolean, required: boolean, primary: boolean }
type Pair = { source: Column[], target: Column[] }
const strategies = [
  { value: 'append', label: '追加' }, { value: 'skip', label: '跳过重复' },
  { value: 'update', label: '更新重复' }, { value: 'truncate', label: '清空后写入' },
]

function qualified(value?: string) {
  return Boolean(value && /^[^.]+\.[^.]+$/.test(value) && value !== 'public._neonbridge_migration_commits')
}

function TablePicker({ connection, title, value, change }: {
  connection?: DatabaseConnection, title: string, value?: string, change: (value: string) => void
}) {
  const [manual, setManual] = useState(false)
  const catalog = useQuery({
    queryKey: ['migration-tables', connection?.id, connection?.host, connection?.port, connection?.database, connection?.username],
    queryFn: () => getMigrationTables(connection!.id),
    enabled: Boolean(connection),
    retry: false, // The server retries Neon logins within a single 30-second window.
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  })
  const options = (catalog.data?.tables ?? [])
    .filter(t => t.kind === 'table' && !(t.schema === 'public' && t.name === '_neonbridge_migration_commits'))
    .map(t => ({ value: t.schema + '.' + t.name }))
  const loading = catalog.isFetching
  const failure = catalog.error && (catalog.error.name === 'AbortError'
    ? '读取表名超时，请检查网络和代理后重试。' : catalog.error.message)
  const empty = !loading && !failure && catalog.isSuccess && !options.length
  const hint = loading ? '正在读取表名…' : failure ? '表名读取失败，请重试或手动输入' :
    empty ? '当前库没有可选的表' : '没有匹配的表'
  return <div>
    <div className="mb-1 flex flex-wrap items-center gap-2">
      <strong>{title}</strong>
      <span className="text-xs text-ink-3">{connection?.name} / {connection?.database}</span>
      <Button type="link" size="small" className="ml-auto" onClick={() => setManual(!manual)}>
        {manual ? '从列表选择' : '手动输入'}
      </Button>
      <Button size="small" disabled={loading || !connection} onClick={() => catalog.refetch()}>
        {failure ? '重试' : '刷新表名'}
      </Button>
    </div>
    {manual ? <Input autoFocus aria-label={title + '名称'} value={value ?? ''} placeholder="例如 zhiyu.document"
      onChange={e => change(e.target.value.trim())} /> :
      <Select showSearch allowClear aria-label={title} className="w-full" loading={loading} value={value}
        notFoundContent={<div role="status" className="p-2 text-sm text-ink-3">{hint}</div>}
        onChange={change} placeholder={loading && !options.length ? '正在读取表名…' : '搜索 schema.table'} options={options} />}
    {loading && <p role="status" className="mt-1 text-xs text-ink-3">
      {connection?.engine === 'neon' ? '正在读取 Neon 表名，连接可能需要 30 秒。' : '正在读取表名…'}
    </p>}
    {!loading && failure && <Alert type="error" showIcon message={title + '读取失败 · ' + failure}
      description="可以重试，或手动输入 schema.table 后读取字段。" />}
    {empty && <p className="mt-1 text-xs text-ink-3">当前库没有可选的表，请核对数据库名和账号权限。</p>}
    {manual && value && !qualified(value) && <p className="mt-1 text-xs text-warning">请输入完整的 schema.table</p>}
  </div>
}

export function CreateMigrationModal(props: Props) {
  const { data, isLoading, error } = useConnections()
  if (!props.open) return null
  if (!data?.length) return <Modal open onCancel={props.onCancel} footer={null} title="单表迁移">
    {isLoading ? '正在读取连接…' : error?.message ?? '请先配置两个数据库连接'}
  </Modal>
  const pair = defaultConnectionPair(data, props.defaultSourceId, props.defaultTargetId)
  return <Editor {...props} defaultSourceId={pair.activeSourceId} defaultTargetId={pair.activeTargetId} />
}

function Editor({ submitting, editing, copying, defaultSourceId, defaultTargetId, onSubmit, onCancel }: Props) {
  const { data: connections = [] } = useConnections()
  const { data: settings } = useSettings()
  const task = editing?.task
  const saved = editing?.transfer
  const old = task?.tables[0]
  const fallback = old && old.schema + '.' + old.table
  const [step, setStep] = useState(0)
  const [name, setName] = useState(task?.name ?? '')
  const [from, setFrom] = useState(task?.sourceConnectionId ?? defaultSourceId)
  const [to, setTo] = useState(task?.targetConnectionId ?? defaultTargetId)
  const [clean, setClean] = useState(Boolean(editing?.cleaning))
  const [cleanId, setCleanId] = useState(editing?.cleaning?.connectionId ?? to)
  const [cleanSql, setCleanSql] = useState(editing?.cleaning?.sql ?? '')
  const [confirmed, setConfirmed] = useState(false)
  const cleaningDb = connections.find(c => c.id === cleanId)
  const cleaningLabel = cleaningDb ? cleaningDb.name + ' / ' + cleaningDb.database : ''
  const cleaningReady = !clean || (cleaningDb && cleanSql.trim() && confirmed)
  const [source, setSource] = useState(saved?.sourceTable ?? (old?.customSql ? undefined : fallback))
  const [target, setTarget] = useState(saved?.targetTable ?? fallback)
  const [sql, setSql] = useState(saved?.query ?? editing?.queries?.[0]?.sql ?? '')
  const [custom, setCustom] = useState(Boolean(sql))
  const [batch, setBatch] = useState<number | null | undefined>(task?.options.batchSize)
  const batchSize = batch === undefined ? settings?.defaultBatchSize ?? 5000 : batch
  const [strategy, setStrategy] = useState<TableTransfer['strategy']>(saved?.strategy ?? (task?.options.truncateTarget ? 'truncate' : 'append'))
  const [keys, setKeys] = useState(saved?.conflictColumns ?? [])
  const [columns, setColumns] = useState<Pair>()
  const [map, setMap] = useState(new Map(saved?.mappings.map(m => [m.source, m.target])))
  const [manual, setManual] = useState(Boolean(saved))
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  const busy = submitting || reading
  const a = connections.find(c => c.id === from)
  const b = connections.find(c => c.id === to)
  const distinct = a && b && (a.database !== b.database || a.port !== b.port || a.host.toLowerCase() !== b.host.toLowerCase())
  const choices = connections.map(c => ({ value: c.id, label: c.name + ' · ' + c.database }))
  const conflict = strategy === 'skip' || strategy === 'update'
  const mappings = [...map].map(([source, target]) => ({ source, target }))
  const mapped = mappings.map(m => m.target)
  const missing = columns?.target.filter(c => c.required && !mapped.includes(c.name))
  const issue = !map.size ? '请至少映射一个字段'
    : missing?.length ? '以下目标字段没有默认值，必须映射：' + missing.map(c => c.name).join('、')
    : conflict && !keys.length ? '请选择目标表主键或一组唯一字段'
    : strategy === 'update' && keys.length === map.size ? '请至少映射一个可更新的非冲突字段'
    : !batchSize || batchSize > 100000 || batchSize < 1 || !Number.isInteger(batchSize) ? '批大小应为 1 到 100000 的整数' : ''

  function reset() {
    setManual(false)
    setColumns(undefined)
    setError('')
    setKeys([])
    setStrategy('append')
  }
  function direction(left?: string, right?: string) {
    if (left !== from) { setSource(undefined); setSql('') }
    if (right !== to) setTarget(undefined)
    setFrom(left)
    setTo(right)
    if (right !== to) setCleanId(right)
    setConfirmed(false)
    reset()
  }
  async function read() {
    setReading(true)
    setError('')
    try {
      const fields = (body: object) => apiClient.post<Column[]>('/migrations/columns', body, { timeoutMs: 90000 })
      const [left, right] = await Promise.all([
        fields({ connectionId: from, ...(custom ? { query: sql.trim() } : { table: source }) }),
        fields({ connectionId: to, table: target }),
      ])
      const writable = right.filter(c => !c.generated)
      const auto = new Map<string, string>()
      for (const c of left) {
        const dest = manual ? map.get(c.name) : c.name
        if (dest && writable.some(r => r.name === dest)) auto.set(c.name, dest)
      }
      if (manual && auto.size !== map.size) throw new Error('字段已变更，请重新按同名匹配并检查映射。')
      setColumns({ source: left, target: writable })
      setMap(auto)
      setManual(true)
      setStep(2)
    } catch (e) { setError((e as Error).message) }
    finally { setReading(false) }
  }
  function next() {
    if (step === 0) return setStep(1)
    if (step === 1) return read()
    if (step === 2 && !issue) return setStep(3)
    if (step !== 3 || !from || !to || !target || issue || !batchSize || !cleaningReady) return
    onSubmit({ name: name.trim(), sourceConnectionId: from, targetConnectionId: to, mode: 'full', tables: [],
      cleaning: clean ? { connectionId: cleanId!, sql: cleanSql, confirmed } : undefined,
      transfer: { sourceTable: custom ? null : source, query: custom ? sql.trim() : null, targetTable: target,
        strategy, mappings, conflictColumns: conflict ? keys : [] },
      options: { concurrency: 1, batchSize, truncateTarget: strategy === 'truncate', createIndexes: false } })
  }
  const disabled = busy || (step === 0 ? !name.trim() || !distinct
    : step === 1 ? !qualified(target) || !(custom ? sql.trim() : qualified(source)) : Boolean(issue) || (step === 3 && !cleaningReady))
  return <Modal open width={820} title={copying ? '复制迁移任务' : editing ? '编辑单表迁移' : '新建单表迁移'}
    closable={!busy} maskClosable={false} keyboard={!busy} onCancel={onCancel}
    footer={<div className="flex justify-end gap-2">
      <Button disabled={busy} onClick={onCancel}>取消</Button>
      {step > 0 && <Button disabled={busy} onClick={() => { setError(''); setStep(step - 1) }}>上一步</Button>}
      <Button type="primary" disabled={disabled} loading={busy} onClick={next}>
        {step === 0 ? '下一步' : step === 1 ? '读取字段' : step === 2 ? '下一步' : copying ? '创建副本' : editing ? '保存修改' : '创建任务'}
      </Button>
    </div>}>
    <Steps size="small" current={step} items={['选择连接','选择表','字段映射与写入','数据清洗（可选）'].map(title => ({ title }))} />
    <fieldset inert={busy} disabled={busy} className="mt-5 min-w-0 space-y-4" style={{ maxHeight: '62vh', overflow: 'auto', padding: 2 }}>
      {step === 0 && <>
        <Input placeholder="任务名称" aria-label="任务名称" maxLength={255} value={name} onChange={e => setName(e.target.value)} />
        <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
          <div>源库（读取）<Select className="w-full" aria-label="源库" options={choices} value={from}
            onChange={v => direction(v, v === to ? from : to)} /></div>
          <Button onClick={() => direction(to, from)} icon={<ArrowRightLeft size={14} />}>交换方向</Button>
          <div>目标库（写入）<Select className="w-full" aria-label="目标库" options={choices.filter(c => c.value !== from)}
            value={to} onChange={v => direction(from, v)} /></div>
        </div>
        {!distinct && <Alert type="warning" message="请选择两个不同的数据库" />}
        {apiConfig.connectionsUseMock && <Alert type="warning" message="当前使用模拟连接，请切换到真实连接后读取字段。" />}
        <p className="text-ink-3">每次迁移一张表。更换连接会重置映射和写入策略，切换源库还会清空源查询。</p>
      </>}
      {step === 1 && <>
        <Radio.Group disabled={busy} value={custom} onChange={e => { reset(); setCustom(e.target.value) }}
          options={[{ value: false, label: '选择源表' }, { value: true, label: '自定义源库查询' }]} />
        <div className="space-y-3">
          {custom ? <Input.TextArea value={sql} rows={5} maxLength={65000} className="font-mono"
            placeholder="SELECT id, title AS name FROM public.document" onChange={e => { reset(); setSql(e.target.value) }} />
            : <TablePicker key={from} connection={a} title="源表" value={source} change={v => { reset(); setSource(v) }} />}
          <TablePicker key={to} connection={b} title="目标表" value={target} change={v => { reset(); setTarget(v) }} />
        </div>
        <p className="text-ink-3">目标表需要提前建好。源查询支持一条 SELECT 或 WITH，结果列名不能重复。</p>
        {error && <Alert type="error" message={error} action={<Button onClick={reset}>重置映射</Button>} />}
      </>}
      {step === 2 && columns && <>
        <div className="text-sm">{a?.name} / {custom ? '源查询' : source} → {b?.name} / {target} · 已映射 {map.size} / {columns.source.length}</div>
        <div className="space-y-2 rounded-md border border-line p-3">
          <div className="grid grid-cols-2 text-xs text-ink-3"><span>源字段和类型</span><span>目标字段和类型 · * 必填 · 计算列自动排除</span></div>
          {columns.source.map(c => <div key={c.name} className="grid grid-cols-2 items-center">
            <span className="break-all">{c.name} <small className="text-ink-3">{c.type}</small></span>
            <Select aria-label={c.name + ' 的目标字段'} allowClear showSearch optionFilterProp="label" placeholder="忽略此字段"
              value={map.get(c.name)} onChange={v => {
                const updated = new Map(map)
                if (v) updated.set(c.name, v)
                else updated.delete(c.name)
                setMap(updated)
                setKeys(keys.filter(k => [...updated.values()].includes(k)))
              }} options={columns.target.map(r => ({ value: r.name,
                label: r.name + ' · ' + r.type + (r.primary ? ' 主键' : '') + (r.required ? ' *' : ''),
                disabled: mapped.includes(r.name) && r.name !== map.get(c.name) }))} />
          </div>)}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Radio.Group optionType="button" value={strategy} options={strategies} onChange={e => setStrategy(e.target.value)} />
          批大小 <InputNumber value={batchSize} min={1} max={100000} precision={0} onChange={setBatch} />
        </div>
        {conflict && <Select mode="multiple" className="w-full" aria-label="冲突字段" placeholder="选择目标表主键或一组唯一字段"
          value={keys} onChange={setKeys} options={mapped.map(value => ({ value }))} />}
        {strategy === 'truncate' && <Alert type="warning" message="启动后将清空目标表，即使源数据为空。" />}
        {strategy === 'update' && <Alert type="warning" message="匹配到已有行时，将覆盖已映射的非冲突字段。" />}
        {issue && <Alert type="warning" message={issue} />}
      </>}
      {step === 3 && <>
        <div className="rounded-md border border-line p-3 text-sm">
          {a?.name} / {custom ? '源查询' : source} → {b?.name} / {target} · {map.size} 个字段 · {strategies.find(s => s.value === strategy)?.label}
        </div>
        <div className="flex items-center gap-3">
          <Switch aria-label="启用自动清洗" checked={clean} onChange={v => { setClean(v); setConfirmed(false) }} />
          <strong>迁移成功后自动清洗</strong>
        </div>
        {!clean && <p className="text-sm text-ink-3">当前只迁移数据。保存后可多次执行，也可以在编辑任务时开启清洗。</p>}
        {clean && <>
          <div>清洗数据库
            <Select aria-label="清洗数据库" className="mt-1 w-full" options={choices} value={cleanId}
              onChange={id => { setCleanId(id); setConfirmed(false) }} />
          </div>
          <div>清洗 SQL · 支持 UPDATE、DELETE、INSERT，最多 50 条
            <Input.TextArea aria-label="迁移后清洗 SQL" className="mt-1 font-mono" rows={6} maxLength={65000}
              placeholder="UPDATE public.document SET title = trim(title) WHERE title <> trim(title);"
              value={cleanSql} onChange={e => { setCleanSql(e.target.value); setConfirmed(false) }} />
          </div>
          <Alert type="warning" showIcon message={cleanId === from ? '你选择了源库，清洗会直接修改源数据' :
            cleanId === to ? '将修改目标库中的数据' : '将修改另一个数据库中的数据'}
            description="各条语句按顺序执行，失败会回滚整组清洗。已迁移的数据保留，可单独重试清洗。请确保 SQL 可以重复执行。" />
          <Checkbox checked={confirmed} disabled={!cleaningDb || !cleanSql.trim()} onChange={e => setConfirmed(e.target.checked)}>
            我确认每次迁移成功后，自动在「{cleaningLabel}」执行以上 SQL
          </Checkbox>
        </>}
      </>}
    </fieldset>
  </Modal>
}
