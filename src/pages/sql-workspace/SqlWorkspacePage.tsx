import { useEffect, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { App as AntdApp, Button, Select, Tabs, Tooltip } from 'antd'
import { Code2, Play, Save } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { LiveTag } from '@/components/common/LiveTag'
import { SqlEditor } from '@/components/sql-editor/SqlEditor'
import { SqlExecutionPanel } from '@/components/sql-editor/SqlExecutionPanel'
import { useConnections } from '@/hooks/useConnections'
import { useSettings } from '@/hooks/useSettings'
import { executeSql, isReadOnlyQuery } from '@/services/api/sqlApi'
import { useSqlStore, type SqlTab } from '@/stores/useSqlStore'
import type { SqlQueryPayload } from '@/types/sql'

interface RunVariables {
  tabId: string
  payload: SqlQueryPayload
  startedAt: number
}

export default function SqlWorkspacePage() {
  const { message } = AntdApp.useApp()
  const { data: connections = [], isLoading: connectionsLoading } = useConnections()
  const { data: settings } = useSettings()
  const {
    tabs,
    activeTabId,
    setConnectionId,
    setActiveTab,
    addTab,
    closeTab,
    updateSql,
    setRunning,
    setExecution,
  } = useSqlStore()
  const [maxRows, setMaxRows] = useState(100)
  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0]
  const connectionId = activeTab?.connectionId
  const connectionLabels = new Map(connections.map(({ id, name, database }) => [id, `${name} · ${database}`]))
  const resultPanelRef = useRef<HTMLDivElement>(null)
  const revealResultTab = useRef<string | null>(null)

  useEffect(() => {
    if (!activeTab?.execution || activeTab.running || revealResultTab.current !== activeTab.id) return
    revealResultTab.current = null
    resultPanelRef.current?.scrollIntoView({ block: 'nearest' })
  }, [activeTab])

  // 仅为新草稿默认选择连接。已绑定的连接失效时，等待用户重新选择。
  useEffect(() => {
    if (!connectionId && connections.length) setConnectionId(connections[0].id)
  }, [connections, connectionId, setConnectionId])

  const executeMutation = useMutation({
    mutationFn: (variables: RunVariables) => executeSql(variables.payload, settings?.statementTimeoutSeconds),
    onMutate: (variables) => {
      revealResultTab.current = variables.tabId
      setRunning(variables.tabId, true)
    },
    onSuccess: (execution, variables) => {
      setExecution(variables.tabId, execution)
      if (execution.status === 'success') {
        const label = '查询完成'
        message.success(execution.result ? `${label}，返回 ${execution.result.rowCount} 行` : `${label}，无结果集`)
      } else {
        message.error('SQL 执行失败，请查看错误详情')
      }
    },
    onError: (error, variables) => {
      setExecution(variables.tabId, {
        connectionId: variables.payload.connectionId,
        status: 'error',
        durationMs: Date.now() - variables.startedAt,
        executedAt: new Date().toISOString(),
        errorMessage: error.message,
      })
      message.error(error.message)
    },
  })

  if (!activeTab) return null

  const runQuery = (tab: SqlTab = activeTab) => {
    if (tab.running || executeMutation.isPending) return
    if (!activeConnection) {
      message.warning('请先选择数据库连接')
      return
    }
    if (!tab.sql.trim()) {
      message.warning('请输入需要执行的 SQL')
      return
    }
    if (!isReadOnlyQuery(tab.sql)) {
      message.warning('数据查询仅支持只读语句。写入或修改表结构请使用「数据操作」。')
      return
    }
    executeMutation.mutate({
      tabId: tab.id,
      startedAt: Date.now(),
      payload: { connectionId: tab.connectionId, sql: tab.sql, maxRows },
    })
  }

  const saveDraft = () => {
    message.success('当前查询草稿已保存到本地浏览器')
  }

  const activeConnection = connections.find((connection) => connection.id === connectionId)

  return (
    <div className="flex min-h-full flex-col px-3 py-3 sm:px-5 sm:py-4 lg:h-full lg:min-h-0">
      <PageHeader
        title="数据查询"
        description="执行 PostgreSQL 只读查询并查看结果。写入和表结构变更可在「数据操作」中执行。"
        badge={<LiveTag />}
        actions={
          <Select
            value={activeConnection?.id} placeholder="请选择连接"
            loading={connectionsLoading}
            disabled={executeMutation.isPending}
            onChange={setConnectionId}
            showSearch
            optionFilterProp="label"
            className="w-[250px]"
            aria-label="选择 SQL 执行连接"
            options={Array.from(connectionLabels, ([value, label]) => ({ value, label }))}
          />
        }
      />

      <div className="panel flex min-h-[680px] min-w-0 flex-1 flex-col overflow-hidden">
        <Tabs
          type="editable-card"
          size="small"
          activeKey={activeTab.id}
          onChange={setActiveTab}
          onEdit={(targetKey, action) => {
            if (action === 'add') {
              addTab()
              return
            }
            if (typeof targetKey === 'string') {
              const target = tabs.find((tab) => tab.id === targetKey)
              if (target?.running) {
                message.warning('查询执行中，完成后可关闭页签')
                return
              }
              closeTab(targetKey)
            }
          }}
          className="shrink-0 [&_.ant-tabs-content-holder]:hidden [&_.ant-tabs-nav]:mb-0 [&_.ant-tabs-nav]:px-2"
          items={tabs.map((tab) => {
            const database = connectionLabels.get(tab.connectionId)
              ?? (connectionsLoading ? '加载中…' : tab.connectionId ? '连接不可用' : '未选择连接')
            return {
              key: tab.id,
              label: (
                <span className="flex items-center gap-1.5" title={`${database} | ${tab.title}`}>
                  {tab.running && <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-running" />}
                  <span className="max-w-[210px] truncate">{database}</span>
                  <span className="text-ink-3">|</span>
                  <span className="max-w-[120px] truncate">{tab.title}</span>
                </span>
              ),
            }
          })}
        />

        <div className="flex min-h-11 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-2/40 px-3 py-1.5">
          <div className="flex min-w-0 items-center gap-2 text-xs text-ink-3">
            <Code2 size={14} className="shrink-0 text-accent" />
            <span className="font-medium text-ink-2">PostgreSQL</span>
            <span className="hidden h-3 w-px bg-line sm:block" />
            <span className="hidden truncate sm:block">{connectionLabels.get(connectionId) ?? '未选择连接'}</span>
            <span className="hidden text-2xs text-ink-3 md:inline">草稿自动保存</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="hidden text-2xs text-ink-3 sm:inline">最大行数</span>
            <Select
              size="small"
              value={maxRows}
              onChange={setMaxRows}
              className="w-[76px]"
              aria-label="最大返回行数"
              options={[50, 100, 200, 500].map((value) => ({ value, label: value }))}
            />
            <Tooltip title="Ctrl / Cmd + S">
              <Button size="small" icon={<Save size={13} />} onClick={saveDraft}>保存</Button>
            </Tooltip>
            <Tooltip title="Ctrl / Cmd + Enter">
              <Button
                size="small"
                type="primary"
                icon={<Play size={13} />}
                loading={activeTab.running}
                disabled={executeMutation.isPending && !activeTab.running}
                onClick={() => runQuery()}
              >
                执行
              </Button>
            </Tooltip>
          </div>
        </div>

        <div className="grid min-h-[560px] flex-1 grid-rows-[minmax(240px,0.9fr)_minmax(260px,1.1fr)]">
          <div className="relative min-h-[240px] min-w-0 overflow-hidden lg:min-h-0">
            <SqlEditor
              value={activeTab.sql}
              onChange={(sql) => updateSql(activeTab.id, sql)}
              onRun={() => runQuery()}
              onSave={saveDraft}
            />
            <div className="pointer-events-none absolute bottom-2 right-3 hidden items-center gap-1 rounded border border-line bg-surface/90 px-1.5 py-1 text-2xs text-ink-3 xl:flex">
              <span className="kbd">Ctrl</span><span>↵ 执行</span>
              <span className="ml-1 kbd">Ctrl</span><span>S 保存</span>
            </div>
          </div>
          <div ref={resultPanelRef} className="min-h-0 min-w-0 border-t border-line">
            <SqlExecutionPanel key={activeTab.id} execution={activeTab.execution} running={activeTab.running} />
          </div>
        </div>
      </div>
    </div>
  )
}
