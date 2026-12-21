import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Alert, Button, Input, Select, Tag } from 'antd'
import { useConnections } from '@/hooks/useConnections'
import { apiClient } from '@/services/api/client'

type Draft = { id?: string, version?: number, name: string, connectionId: string, sql: string }
type Result = { status: 'preview' | 'success', token?: string, effects: { step: number, rows: number, samples: string[] }[] }

export default function CleaningPage() {
  const [params] = useSearchParams()
  const empty = { name: '', connectionId: params.get('connectionId') ?? '', sql: '' }
  const { data: databases = [] } = useConnections()
  const tasks = useQuery({ queryKey: ['cleaning'], queryFn: () => apiClient.get<Draft[]>('/cleaning') })
  const [draft, setDraft] = useState<Draft>(empty)
  const [dirty, setDirty] = useState(false)
  const [result, setResult] = useState<Result>()
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const db = databases.find(c => c.id === draft.connectionId)
  function change(next: Draft, edited = true) {
    if (!edited && dirty && !window.confirm('放弃未保存的修改？')) return
    setDraft(next)
    setDirty(edited)
    setResult(undefined)
    setError('')
  }
  async function run(action: 'save' | 'preview' | 'execute') {
    if (!db || busy) return
    if (action === 'execute' && (!result?.token || !window.confirm('确认在「' + db.name + ' / ' + db.database +
        '」执行并提交清洗？将重新运行 SQL，数据可能已变化。'))) return
    setBusy(action)
    setError('')
    setResult(undefined)
    try {
      const path = '/cleaning/' + draft.id
      if (action === 'save') {
        const body = { name: draft.name.trim(), connectionId: db.id, sql: draft.sql, version: draft.version }
        const saved = draft.id ? await apiClient.put<Draft>(path, body) : await apiClient.post<Draft>('/cleaning', body)
        setDraft(saved)
        setDirty(false)
        await tasks.refetch()
      } else {
        setResult(await apiClient.post<Result>(path + '/' + action,
          { version: draft.version, token: result?.token }, { timeoutMs: 135000 }))
      }
    } catch (e) {
      setError((e as Error).message + (action === 'execute' ? '。请先核对执行日志和库内数据，再决定是否重试。' : ''))
    } finally { setBusy('') }
  }
  const locked = Boolean(busy)
  return <div className="grid gap-4 p-4 lg:grid-cols-[260px_minmax(0,1fr)]">
    <aside className="space-y-3 rounded-lg border border-line bg-surface p-4">
      <div className="flex items-center justify-between"><strong>清洗任务</strong>
        <Button disabled={locked} onClick={() => change(empty, false)}>新建</Button>
      </div>
      {tasks.isError && <Alert type="error" message={tasks.error.message} action={<Button onClick={() => tasks.refetch()}>刷新</Button>} />}
      {tasks.data?.length === 0 && <p className="text-ink-3">还没有保存的清洗任务</p>}
      {tasks.data?.map(t => <button key={t.id} disabled={locked} onClick={() => change(t, false)}
        className={'block w-full break-all rounded-md p-2 text-left hover:bg-surface-2 ' + (t.id === draft.id ? 'bg-surface-2' : '')}>
        <div>{t.name}</div><small className="text-ink-3">{databases.find(d => d.id === t.connectionId)?.name ?? '连接不可用'} · 版本 {t.version}</small>
      </button>)}
    </aside>
    <section className="min-w-0 space-y-4 rounded-lg border border-line bg-surface p-5">
      <div className="flex items-center gap-3"><h2 className="font-semibold">单库数据清洗</h2>
        <Tag>{dirty ? '未保存' : draft.id ? '已保存 · 版本 ' + draft.version : '新任务'}</Tag>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input disabled={locked} aria-label="清洗任务名称" placeholder="清洗任务名称" maxLength={100} value={draft.name}
          onChange={e => change({ ...draft, name: e.target.value })} />
        <Select disabled={locked} aria-label="清洗数据库" placeholder="选择一个数据库" value={draft.connectionId || undefined}
          options={databases.map(c => ({ value: c.id, label: c.name + ' · ' + c.database }))}
          onChange={connectionId => change({ ...draft, connectionId })} />
      </div>
      <p className="text-sm text-ink-2">支持 UPDATE、DELETE 和 INSERT，最多 50 条，用分号分隔。全部成功后统一提交，任一语句失败则回滚。</p>
      <Input.TextArea disabled={locked} aria-label="清洗 SQL" rows={9} className="font-mono" value={draft.sql} maxLength={65000}
        onChange={e => change({ ...draft, sql: e.target.value })} placeholder="UPDATE public.document SET title = trim(title) WHERE title <> trim(title);" />
      <Alert showIcon type="warning" message="预览会实际运行 SQL 再回滚。序列取号和触发器造成的外部操作可能保留。请只执行可信 SQL。" />
      <div className="flex flex-wrap gap-2">
        <Button disabled={locked || !dirty || !draft.name.trim() || !draft.sql.trim() || !db} loading={busy === 'save'} onClick={() => run('save')}>保存任务</Button>
        <Button disabled={locked || dirty || !draft.id || !db} loading={busy === 'preview'} onClick={() => run('preview')}>预览影响</Button>
        <Button type="primary" danger disabled={locked || !result?.token || !db} loading={busy === 'execute'} onClick={() => run('execute')}>确认执行</Button>
      </div>
      {error && <Alert type="error" message={error} />}
      {result && <div className="space-y-3" role="status">
        <Alert type={result.token ? 'info' : 'success'} message={result.token ? '预览已回滚。每条最多显示 5 行样例，10 分钟内可确认执行。' : '清洗已提交'} />
        {result.effects.map(e => <div key={e.step}>
          <strong>第 {e.step} 条 · 影响 {e.rows} 行</strong>
          {e.samples.map((row, i) => <pre className="overflow-auto text-xs" key={i}>{row}</pre>)}
        </div>)}
      </div>}
    </section>
  </div>
}
