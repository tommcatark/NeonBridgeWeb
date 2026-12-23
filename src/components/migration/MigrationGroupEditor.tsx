import { useState } from 'react'
import { Alert, Checkbox, Input, Modal } from 'antd'
import { batchesApi, type TaskGroup } from '@/services/api/migrationBatchApi'
import type { MigrationTask } from '@/types/migration'

interface Props {
  group: TaskGroup
  tasks: MigrationTask[]
  onCancel: () => void
  onSaved: () => void
}

function description(task: MigrationTask) {
  return [task.sourceName + ' → ' + task.targetName, task.tables.map(t => t.schema + '.' + t.table).join('、')].join(' · ')
}

export function MigrationGroupEditor({ group, tasks, onCancel, onSaved }: Props) {
  const original = new Set(group.members.flatMap(m => m.id ? [m.id] : []))
  const [selected, setSelected] = useState(() => new Set(original))
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const keyword = search.trim().toLowerCase()
  const visible = tasks.filter(t => !keyword || (t.name + ' ' + description(t)).toLowerCase().includes(keyword))
    .sort((a, b) => Number(original.has(b.id)) - Number(original.has(a.id)))
  const picked = tasks.filter(t => selected.has(t.id))
  const added = picked.filter(t => !original.has(t.id)).length
  const removed = group.members.filter(m => !m.id || !selected.has(m.id)).length
  const deleted = group.members.filter(m => !m.id)
  const unavailable = picked.length !== selected.size || picked.some(t => !t.version)
  const disabled = !selected.size || unavailable || (!added && !removed)

  function toggle(id: string) {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelected(next)
  }

  async function save() {
    if (disabled || saving) return
    setSaving(true)
    setError('')
    try {
      await batchesApi.updateGroup(group, picked)
      onSaved()
    } catch (e) {
      setError((e as Error).message)
      setSaving(false)
    }
  }

  return (
    <Modal open title={'编辑组合 · ' + group.name} okText="保存修改" cancelText="取消"
      confirmLoading={saving} okButtonProps={{ disabled }} maskClosable={false}
      onCancel={() => !saving && onCancel()} onOk={save}>
      <p className="mb-3 text-xs text-ink-2">
        勾选加入，取消勾选移出。修改仅影响下次执行组合，移出任务会保留任务本身和历史记录。
      </p>
      {!!deleted.length && <Alert type="warning" className="mb-3" showIcon
        message={'保存时将移除已删除的任务：' + deleted.map(m => m.name).join('、')} />}
      <Input allowClear aria-label="搜索组合任务" placeholder="搜索任务名、连接或目标表"
        value={search} onChange={e => setSearch(e.target.value)} />
      <div className="my-2 flex items-center justify-between text-xs text-ink-2">
        <span>已选 {selected.size} / {tasks.length} 个任务</span>
        <span>新增 {added} · 移出 {removed}</span>
      </div>
      <div className="max-h-[45vh] divide-y divide-line overflow-y-auto rounded border border-line">
        {visible.map(task => (
          <Checkbox key={task.id} aria-label={'组合任务 ' + task.name} disabled={saving}
            className="flex w-full items-center px-3 py-2 hover:bg-hover"
            checked={selected.has(task.id)} onChange={() => toggle(task.id)}>
            <span className="block break-all">{task.name}</span>
            <span className="block break-all text-xs text-ink-3">{description(task)}</span>
          </Checkbox>
        ))}
        {!visible.length && <p className="p-4 text-center text-xs text-ink-3">没有匹配的任务</p>}
      </div>
      {!selected.size && <p className="mt-2 text-xs text-warning">组合至少需要一个任务</p>}
      {unavailable && <Alert className="mt-2" type="warning" message="部分任务已变化，请关闭窗口并刷新后重试" />}
      {error && <Alert className="mt-2" type="error" message={error} />}
    </Modal>
  )
}
