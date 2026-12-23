import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, App, Button, Input, Modal, Popconfirm, Select, Tag } from 'antd'
import { Layers, Play, Save, Trash2 } from 'lucide-react'
import dayjs from 'dayjs'
import { batchesApi, type Batch, type BatchStep, type Planned, type RecoveryMode, type TaskGroup } from '@/services/api/migrationBatchApi'
import type { MigrationTask } from '@/types/migration'
import { batchBusy } from './migrationMeta'
import { MigrationGroupEditor } from './MigrationGroupEditor'

const labels: Record<BatchStep['status'], string> = {
  deleted: '任务已删除', pending: '等待执行', running: '执行中', paused: '已暂停', success: '已完成',
  failed: '失败', cancelled: '已取消', warning: '警告', skipped: '未执行',
}

function active(batch: Batch) {
  return batch.steps.some(s => ['pending', 'running', 'paused'].includes(s.status))
}

function interrupted(batch: Batch) {
  return !active(batch) && batch.steps.some(s => s.status !== 'success')
}

function membersChanged(group: TaskGroup | undefined, batch: Batch) {
  if (!group) return false
  const ids = new Set(batch.steps.map(step => step.taskId))
  return group.members.length !== batch.steps.length || group.members.some(member => !ids.has(member.id))
}

interface ProgressProps {
  batch: Batch
  group?: TaskGroup
  openTask: (id: string) => void
  busy: boolean
  recover: (batch: Batch, mode: RecoveryMode) => void
  cancel: (id: string) => Promise<void>
}

function BatchProgress({ batch, group, openTask, busy, recover, cancel }: ProgressProps) {
  const changed = membersChanged(group, batch)
  const [expanded, setExpanded] = useState(() => active(batch))
  const done = batch.steps.filter(s => s.status === 'success').length
  const percent = Math.floor(batch.steps.reduce((sum, step) =>
    sum + (step.status === 'success' ? 100 : ['paused', 'running'].includes(step.status) ? step.progress : 0),
  0) / batch.steps.length)
  const paused = batch.steps.some(s => s.status === 'paused')
  const stopped = interrupted(batch)
  const first = batch.steps.findIndex(s => s.status !== 'success')
  const cleaning = batch.steps.some(s => s.cleaningStatus === 'running')
  const unknown = batch.steps.some(s => s.cleaningStatus === 'unknown')
  const incomplete = batch.steps.some(s => !s.taskId)
  const label = paused ? '已暂停' : active(batch) ? '进行中' : stopped ? '已停止' : '已完成'
  return (
    <div className="mt-2 rounded-md border border-line px-3 py-2 text-xs">
      <button className="flex w-full flex-wrap items-center gap-2 text-left" aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}>
        <span className="font-medium">{group?.name ?? '批次'} · {dayjs(batch.createdAt).format('MM-DD HH:mm:ss')}</span>
        <Tag color={active(batch) ? 'blue' : stopped ? 'orange' : 'green'}>{label}</Tag>
        {changed && <Tag>原批次 · 成员已变更</Tag>}
        <span>成功 {done} / {batch.steps.length}</span>
        <span className="h-1.5 w-28 overflow-hidden rounded-full bg-hover" role="progressbar"
          aria-label="批次进度" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
          <span className="block h-full bg-accent" style={{ width: percent + '%' }} />
        </span>
        <span className="ml-auto text-accent">{expanded ? '收起' : '查看结果'}</span>
      </button>
      {active(batch) && <Popconfirm title="取消本批次？" description="已提交的数据保留，后续任务停止。清洗执行期间请等待清洗结束。"
        okText="确认取消" cancelText="返回" onConfirm={() => cancel(batch.id)}>
        <Button className="mt-2" size="small" disabled={busy || cleaning}>
          {cleaning ? '清洗中，暂不能取消' : '取消执行'}
        </Button>
      </Popconfirm>}
      {stopped && !batch.superseded && <div className="mt-2 flex flex-wrap items-center gap-2">
        {incomplete ? <span>任务已删除，无法恢复该批次</span>
          : unknown ? <span className="text-warning">清洗结果待核对，请先单独处理</span>
          : <>
            <span>中断于第 {first + 1} 项 · {batch.steps[first].name}</span>
            <Button size="small" type="primary" disabled={busy} onClick={() => recover(batch, 'continue')}>{changed ? '继续原批次' : '继续执行'}</Button>
            <Button size="small" disabled={busy} onClick={() => recover(batch, 'restart')}>{changed ? '从头执行原批次' : '从头执行'}</Button>
          </>}
      </div>}
      {batch.superseded && stopped && <div className="mt-1 text-ink-3">已有后续批次，保留本次执行记录</div>}
      {expanded && <ol className="mt-2 max-h-60 space-y-1.5 overflow-auto">
        {batch.steps.map((step, i) => <li key={step.taskId ?? i}>
          <div className="flex items-center justify-between gap-2">
            <button className="truncate text-left text-accent" disabled={!step.taskId} onClick={() => step.taskId && openTask(step.taskId)}>
              {i + 1}. {step.name ?? '已删除'}{i + 1 < (batch.startPosition ?? 1) && ' · 沿用上次结果'}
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
const titles = { continue: '确认继续执行', restart: '确认从头执行', start: '确认批量执行', delete: '确认批量删除', save: '保存任务组合' }

function operation(task: MigrationTask, action?: Planned['action']) {
  const failedCleaning = task.cleaningStatus === 'failed' || (task.cleaningOnly && ['cancelled', 'failed'].includes(task.status))
  if (action === 'cleaning' || (!action && failedCleaning))
    return '仅重试清洗 · ' + task.cleaningName
  const strategy = task.tables[0]?.strategy
  const write = task.options.truncateTarget ? '先清空目标表' :
    strategy === 'update' ? '更新重复行' : strategy === 'skip' ? '跳过重复行' :
      task.tables.some(t => t.customWrite) ? '历史自定义写入' : '追加，可能重复'
  return [action === 'retry' ? '重试未完成的迁移' : task.runId ? '从头执行' : '首次执行', write, task.cleaningName && '自动清洗 ' + task.cleaningName]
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
  const [editingGroup, setEditingGroup] = useState<TaskGroup>()
  const [dialog, setDialog] = useState<{
    mode: Mode | RecoveryMode; tasks: MigrationTask[]; label?: string; groupId?: string
    recovery?: { batchId: string; offset: number; plan: Planned[]; changed: boolean }
  }>()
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
  const latest = group && batches.find(b => b.groupId === group.id && !b.superseded)
  const byId = new Map(tasks.map(t => [t.id, t]))
  // 原批次的待核对记录永不自动重放。单独处理并成功后，可重新发起组合。
  const reviewed = latest?.steps.some(step => step.cleaningStatus === 'unknown'
    && step.taskId && byId.get(step.taskId)?.status === 'success')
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
      setDialog({ mode, tasks: ordered, label: useGroup ? group?.name : undefined, groupId: useGroup ? group?.id : undefined })
    } catch (e) {
      message.error((e as Error).message)
      await refresh()
    } finally { setBusy(false) }
  }

  async function recover(batch: Batch, mode: RecoveryMode) {
    setBusy(true)
    setError('')
    try {
      const plan = await batchesApi.recoveryPreview(batch.id, mode)
      const originalGroup = groups.find(g => g.id === batch.groupId)
      setDialog({
        mode, tasks: plan.map(item => item.task), label: originalGroup?.name,
        recovery: { batchId: batch.id, offset: batch.steps.length - plan.length, plan, changed: membersChanged(originalGroup, batch) },
      })
    } catch (e) {
      message.error((e as Error).message)
      await refresh()
    } finally { setBusy(false) }
  }

  async function cancel(id: string) {
    setBusy(true)
    try {
      await batchesApi.cancel(id)
      message.success('已请求取消本批次')
    } catch (e) {
      message.error((e as Error).message)
    } finally {
      await refresh()
      setBusy(false)
    }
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
        if (dialog.recovery && (dialog.mode === 'continue' || dialog.mode === 'restart')) {
          await batchesApi.recover(dialog.recovery.batchId, dialog.mode, dialog.tasks)
        } else {
          await batchesApi.start(dialog.tasks, dialog.groupId)
        }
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
          {group && <Button size="small" disabled={busy} onClick={() => setEditingGroup(group)}>编辑组合</Button>}
          {(!latest || !interrupted(latest) || reviewed || membersChanged(group, latest)) && <Button size="small" disabled={!group || !!missing?.length || busy || (latest && active(latest))}
            onClick={() => void prepare('start', true)}>执行组合</Button>}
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
      {!!missing?.length && <Alert type="warning" message={'组合缺少任务，请点「编辑组合」更新成员：' + missing.map(m => m.name).join('、')} />}
      {batches.filter((b, i) => active(b) || (latest ? b.id === latest.id : i === 0) || showHistory).map(b =>
        <BatchProgress key={b.id} batch={b} group={groups.find(g => g.id === b.groupId)}
          openTask={openTask} busy={busy} recover={recover} cancel={cancel} />)}
      {batches.length > 1 && <Button type="link" size="small" onClick={() => setShowHistory(!showHistory)}>
        {showHistory ? '收起历史批次' : '查看最近批次'}
      </Button>}

      {editingGroup && <MigrationGroupEditor group={editingGroup} tasks={tasks}
        onCancel={() => setEditingGroup(undefined)}
        onSaved={() => {
          setEditingGroup(undefined)
          message.success('已更新组合任务')
          void overview.refetch()
        }} />}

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
        {dialog.recovery?.changed && <Alert type="warning" showIcon className="mb-2"
          message="将按原批次的任务清单执行，可能包含已移出的任务。要使用新清单，请取消后点击「执行组合」。" />}
        {dialog.mode === 'continue' && dialog.recovery && <Alert type="info" showIcon
          message={`跳过已成功的 ${dialog.recovery.offset} 项，从第 ${dialog.recovery.offset + 1} 项继续`}
          description="沿用原执行顺序，使用最新配置。请核对修改后的目标表、清洗库和依赖关系。" />}
        {dialog.mode === 'restart' && <Alert type="warning" showIcon message="将从第一项重新迁移全部数据"
          description="使用最新配置，原先成功的任务也会执行。清空写入会覆盖数据，追加写入可能重复，清洗也会重新执行。" />}
        {dialog.mode === 'start' && <Alert type="warning" showIcon message="按以下顺序逐个执行，失败或取消后停止，已提交的数据保留。"
          description="优先执行被外键引用的表，其余按创建时间排序。清洗 SQL 中的依赖无法完全识别，请核对顺序和写入方式。" />}
        {dialog.mode === 'delete' && <Alert type="warning" showIcon message="任务及其执行历史将永久删除，目标库中的数据保留。"
          description="包含这些任务的组合将无法执行，可通过「编辑组合」移除已删除的任务。" />}
        <ol className="my-3 max-h-[45vh] space-y-2 overflow-y-auto">
          {dialog.tasks.map((task, i) => <li key={task.id} className="break-all rounded border border-line p-2">
            <strong>{(dialog.recovery?.offset ?? 0) + i + 1}. {task.name}</strong>
            {dialog.recovery && <span className="ml-2 text-xs text-ink-3">第 {task.version} 版</span>}
            <div className="text-xs text-ink-2">{task.sourceName} → {task.targetName} · {task.tables.map(t => t.schema + '.' + t.table).join('、')}</div>
            {(dialog.mode === 'start' || dialog.recovery) && <div className="mt-1 text-xs">{operation(task, dialog.recovery?.plan[i].action)}</div>}
          </li>)}
        </ol>
        {error && <Alert message={error} type="error" />}
      </Modal>}
    </div>
  )
}
