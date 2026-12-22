import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, App, Button, Input, Modal, Popconfirm, Select, Tag } from 'antd'
import { Layers, Play, Save, Trash2 } from 'lucide-react'
import dayjs from 'dayjs'
import { batchesApi, type Batch, type BatchStep } from '@/services/api/migrationBatchApi'
import type { MigrationTask } from '@/types/migration'
import { batchBusy } from './migrationMeta'

const labels: Record<BatchStep['status'], string> = {
  pending: '等待执行', running: '执行中', paused: '已暂停', success: '已完成',
  failed: '失败', cancelled: '已取消', warning: '警告', skipped: '未执行',
}

function active(batch: Batch) {
  return batch.steps.some(s => ['pending', 'running', 'paused'].includes(s.status))
}

function BatchProgress({ batch, openTask }: { batch: Batch; openTask: (id: string) => void }) {
  const [expanded, setExpanded] = useState(() => active(batch))
  const done = batch.steps.filter(s => s.status === 'success').length
  const percent = Math.floor(batch.steps.reduce((sum, step) =>
    sum + (step.status === 'success' ? 100 : ['paused', 'running'].includes(step.status) ? step.progress : 0),
  0) / batch.steps.length)
  const paused = batch.steps.some(s => s.status === 'paused')
  const stopped = batch.steps.some(s => ['failed', 'cancelled', 'warning', 'skipped'].includes(s.status))
  const label = paused ? '已暂停' : active(batch) ? '进行中' : stopped ? '已停止' : '已完成'
  return (
    <div className="mt-2 rounded-md border border-line px-3 py-2 text-xs">
      <button className="flex w-full flex-wrap items-center gap-2 text-left" aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}>
        <span className="font-medium">批次 · {dayjs(batch.createdAt).format('MM-DD HH:mm:ss')}</span>
        <Tag color={active(batch) ? 'blue' : stopped ? 'orange' : 'green'}>{label}</Tag>
        <span>成功 {done} / {batch.steps.length}</span>
        <span className="h-1.5 w-28 overflow-hidden rounded-full bg-hover" role="progressbar"
          aria-label="批次进度" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
          <span className="block h-full bg-accent" style={{ width: percent + '%' }} />
        </span>
        <span className="ml-auto text-accent">{expanded ? '收起' : '查看结果'}</span>
      </button>
      {expanded && <ol className="mt-2 max-h-60 space-y-1.5 overflow-auto">
        {batch.steps.map((step, i) => <li key={step.taskId}>
          <div className="flex items-center justify-between gap-2">
            <button className="truncate text-left text-accent" onClick={() => openTask(step.taskId)}>
              {i + 1}. {step.name}
            </button>
            <span className="shrink-0">{labels[step.status]}{step.status === 'running' && ' ' + step.progress + '%'}</span>
          </div>
          {step.error && step.status !== 'skipped' && <pre className="whitespace-pre-wrap break-all text-danger">{step.error}</pre>}
        </li>)}
      </ol>}
    </div>
  )
}

type Mode = 'start' | 'delete' | 'save'
const titles = { start: '确认批量执行', delete: '确认批量删除', save: '保存任务组合' }

function operation(task: MigrationTask) {
  if (task.cleaningStatus === 'failed' || (task.cleaningOnly && ['cancelled', 'failed'].includes(task.status)))
    return '仅重试清洗 · ' + task.cleaningName
  const strategy = task.tables[0]?.strategy
  const write = task.options.truncateTarget ? '先清空目标表' :
    strategy === 'update' ? '更新重复行' : strategy === 'skip' ? '跳过重复行' :
      task.tables.some(t => t.customWrite) ? '历史自定义写入' : '追加，可能重复'
  return [task.runId ? '从头执行' : '首次执行', write, task.cleaningName && '自动清洗 ' + task.cleaningName]
    .filter(Boolean).join(' · ')
}

interface Props {
  tasks: MigrationTask[]
  selected: string[]
  clear: () => void
  openTask: (id: string) => void
}

export function MigrationBatchPanel({ tasks, selected, clear, openTask }: Props) {
  const { message } = App.useApp()
  const client = useQueryClient()
  const [groupId, setGroupId] = useState<string>()
  const [name, setName] = useState('')
  const [dialog, setDialog] = useState<{ mode: Mode; tasks: MigrationTask[]; label?: string }>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [showHistory, setShowHistory] = useState(false)
  const overview = useQuery({
    queryKey: ['migrations', 'batches'],
    queryFn: batchesApi.overview,
    refetchInterval: q => q.state.data?.batches.some(active) ? 2000 : false,
  })
  const groups = overview.data?.groups ?? []
  const batches = overview.data?.batches ?? []
  const group = groups.find(g => g.id === groupId)
  const byId = new Map(tasks.map(t => [t.id, t]))
  const missing = group?.members.filter(m => !m.id || !byId.has(m.id))
  const refresh = async () => {
    await Promise.all(['migrations', 'dashboard', 'monitor'].map(key => client.invalidateQueries({ queryKey: [key] })))
  }

  async function prepare(mode: Mode, useGroup = false) {
    const ids = useGroup ? group?.members.map(m => m.id) ?? [] : selected
    const picked = ids.map(id => id && byId.get(id)).filter((t): t is MigrationTask => Boolean(t))
    if (!picked.length || picked.length !== ids.length || picked.some(t => !t.version)) {
      message.error('任务已删除或版本缺失，请刷新后重新选择')
      return
    }
    const blocked = picked.filter(batchBusy)
    if (mode !== 'save' && blocked.length) {
      message.warning('以下任务正在排队、运行或暂停，不能批量操作：' + blocked.map(t => t.name).join('、'))
      return
    }
    setError('')
    setName('')
    setBusy(true)
    try {
      const ordered = mode === 'start'
        ? (await batchesApi.preview(picked)).map(ref => byId.get(ref.id)!)
        : picked
      setDialog({ mode, tasks: ordered, label: useGroup ? group?.name : undefined })
    } catch (e) {
      message.error((e as Error).message)
      await refresh()
    } finally { setBusy(false) }
  }

  async function confirm() {
    if (!dialog || busy) return
    setBusy(true)
    try {
      if (dialog.mode === 'save') {
        const saved = await batchesApi.saveGroup(name.trim(), dialog.tasks)
        setGroupId(saved.id)
        message.success('已保存任务组合')
      } else if (dialog.mode === 'delete') {
        await batchesApi.remove(dialog.tasks)
        message.success('已删除 ' + dialog.tasks.length + ' 个任务')
      } else {
        await batchesApi.start(dialog.tasks)
        message.success('已提交批次，关闭页面后将继续执行')
      }
      setDialog(undefined)
      clear()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      await refresh()
      setBusy(false)
    }
  }

  return (
    <div className="border-b border-line px-4 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-ink-2">已选 {selected.length} 项</span>
        <Button size="small" type="primary" icon={<Play size={13} />} disabled={!selected.length || busy}
          onClick={() => void prepare('start')}>批量执行</Button>
        <Button size="small" danger icon={<Trash2 size={13} />} disabled={!selected.length || busy}
          onClick={() => void prepare('delete')}>批量删除</Button>
        <Button size="small" icon={<Save size={13} />} disabled={!selected.length || busy}
          onClick={() => void prepare('save')}>保存组合</Button>
        {!!selected.length && <Button size="small" type="link" onClick={clear}>取消选择</Button>}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Layers size={14} className="text-ink-3" />
          <Select size="small" aria-label="任务组合" placeholder="已保存的组合" className="w-44" allowClear
            value={group?.id} onChange={setGroupId} loading={overview.isLoading}
            options={groups.map(g => ({ value: g.id, label: g.name + '（' + g.members.length + '）' }))} />
          <Button size="small" disabled={!group || !!missing?.length || busy}
            onClick={() => void prepare('start', true)}>执行组合</Button>
          {group && <Popconfirm title={'删除组合「' + group.name + '」？'} description="只删除组合，保留任务和数据。"
            okText="删除组合" cancelText="取消" onConfirm={async () => {
              try {
                await batchesApi.removeGroup(group.id)
                setGroupId(undefined)
                await overview.refetch()
              } catch (e) { message.error((e as Error).message) }
            }}>
            <Button size="small" danger type="text" disabled={busy}>删除组合</Button>
          </Popconfirm>}
        </div>
      </div>
      {busy && !dialog && <div role="status" className="mt-2 text-xs text-ink-2">正在处理任务，请稍候…</div>}
      {overview.error && <Alert type="error" message={overview.error.message}
        action={<Button size="small" onClick={() => void overview.refetch()}>重新加载</Button>} />}
      {!!missing?.length && <Alert type="warning" message={'组合缺少任务，请重新保存组合：' + missing.map(m => m.name).join('、')} />}
      {batches.filter((b, i) => active(b) || i === 0 || showHistory).map(b =>
        <BatchProgress key={b.id} batch={b} openTask={openTask} />)}
      {batches.length > 1 && <Button type="link" size="small" onClick={() => setShowHistory(!showHistory)}>
        {showHistory ? '收起历史批次' : '查看最近批次'}
      </Button>}

      {dialog && <Modal open title={titles[dialog.mode] + ' · ' + dialog.tasks.length + ' 个任务'}
        okText={dialog.mode === 'save' ? '保存组合' : dialog.mode === 'delete' ? '确认删除' : '确认执行'}
        cancelText="取消" onOk={confirm} onCancel={() => !busy && setDialog(undefined)} confirmLoading={busy}
        maskClosable={false} okButtonProps={{ danger: dialog.mode === 'delete', disabled: dialog.mode === 'save' && !name.trim() }}>
        {dialog.label && <p className="mb-2 break-all">组合 · {dialog.label}</p>}
        {dialog.mode === 'save' && <>
          <Input aria-label="组合名称" placeholder="组合名称，例如 知屿全量同步" value={name}
            maxLength={100} onChange={e => setName(e.target.value)} />
          <p className="mt-2 text-xs text-ink-2">保存任务引用，每次执行前都将使用最新配置重新排序。</p>
        </>}
        {dialog.mode === 'start' && <Alert type="warning" showIcon message="按以下顺序逐个执行，失败或取消后停止，已提交的数据保留。"
          description="优先执行被外键引用的表，其余按创建时间排序。清洗 SQL 中的依赖无法完全识别，请核对顺序和写入方式。" />}
        {dialog.mode === 'delete' && <Alert type="warning" showIcon message="任务及其执行历史将永久删除，目标库中的数据保留。"
          description="包含这些任务的组合将无法执行，需重新保存组合。" />}
        <ol className="my-3 max-h-[45vh] space-y-2 overflow-y-auto">
          {dialog.tasks.map((task, i) => <li key={task.id} className="break-all rounded border border-line p-2">
            <strong>{i + 1}. {task.name}</strong>
            <div className="text-xs text-ink-2">{task.sourceName} → {task.targetName} · {task.tables.map(t => t.schema + '.' + t.table).join('、')}</div>
            {dialog.mode === 'start' && <div className="mt-1 text-xs">{operation(task)}</div>}
          </li>)}
        </ol>
        {error && <Alert message={error} type="error" />}
      </Modal>}
    </div>
  )
}
