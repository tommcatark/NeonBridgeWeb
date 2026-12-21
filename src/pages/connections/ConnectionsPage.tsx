import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { App as AntdApp, Button, Dropdown, Input, Segmented, Select, Table, Tooltip } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import {
  ArrowUpRight,
  CheckCircle2,
  CircleAlert,
  MoreHorizontal,
  PlugZap,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { MockTag, LiveTag } from '@/components/common/MockTag'
import { EmptyState } from '@/components/common/EmptyState'
import { ConnectionFormModal } from '@/components/database/ConnectionFormModal'
import { apiConfig } from '@/services/api/client'
import { connectionStatusMap } from '@/components/database/connectionMeta'
import { useConnectionMutations, useConnections } from '@/hooks/useConnections'
import { useConnectionStore } from '@/stores/useConnectionStore'
import type { ConnectionDraft, ConnectionStatus, DatabaseConnection } from '@/types/connection'
import dayjs from 'dayjs'

type RoleFilter = 'all' | 'source' | 'target'
type StatusFilter = 'all' | ConnectionStatus

export default function ConnectionsPage() {
  const navigate = useNavigate()
  const { message, modal } = AntdApp.useApp()
  const { data: connections = [], isLoading, refetch, isRefetching, error } = useConnections()
  const mutations = useConnectionMutations()
  const { activeSourceId, activeTargetId, setActive, clearActive } = useConnectionStore()

  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [keyword, setKeyword] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<DatabaseConnection | undefined>()

  const filtered = useMemo(
    () =>
      connections.filter((item) => {
        if (roleFilter !== 'all' && item.role !== roleFilter) return false
        if (statusFilter !== 'all' && item.status !== statusFilter) return false
        if (!keyword.trim()) return true
        const text = `${item.name} ${item.host} ${item.database} ${item.username}`.toLowerCase()
        return text.includes(keyword.trim().toLowerCase())
      }),
    [connections, roleFilter, statusFilter, keyword],
  )

  const connectedCount = connections.filter((item) => item.status === 'connected').length
  const activeSource = connections.find((item) => item.id === activeSourceId)
  const activeTarget = connections.find((item) => item.id === activeTargetId)

  const openCreate = () => {
    setEditing(undefined)
    setModalOpen(true)
  }

  const handleSubmit = (draft: ConnectionDraft) => {
    if (editing) {
      mutations.update.mutate(
        { id: editing.id, draft },
        {
          onSuccess: () => {
            message.success('连接已更新，请重新测试连接')
            setModalOpen(false)
          },
          onError: (error) => message.error(error.message),
        },
      )
    } else {
      mutations.create.mutate(draft, {
        onSuccess: () => {
          message.success('连接已创建，请执行连接测试')
          setModalOpen(false)
        },
        onError: (error) => message.error(error.message),
      })
    }
  }

  const handleTest = (record: DatabaseConnection) => {
    mutations.test.mutate(record.id, {
      onSuccess: (result) => {
        if (result.success) {
          message.success(`${record.name} 检测通过，延迟 ${result.latencyMs} ms`)
        } else {
          message.error(`${record.name}：${result.message}`)
        }
      },
      onError: (error) => message.error(error.message),
    })
  }

  const handleDelete = (record: DatabaseConnection) => {
    modal.confirm({
      title: '删除连接',
      width: 440,
      content: (
        <div className="text-xs leading-5">
          确定删除连接 <span className="font-mono text-ink">{record.name}</span> 吗？
          <br />
          删除后，使用该连接的迁移任务将无法启动；已有执行记录会保留。
          {(record.id === activeSourceId || record.id === activeTargetId) && (
            <div className="mt-2 text-warning">该连接正被设为当前工作连接，删除后将自动取消。</div>
          )}
        </div>
      ),
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: () =>
        new Promise<void>((resolve, reject) => {
          mutations.remove.mutate(record.id, {
            onSuccess: () => {
              clearActive(record.id)
              message.success('连接已删除')
              resolve()
            },
            onError: (error) => {
              message.error(error.message)
              reject(error)
            },
          })
        }),
    })
  }

  const columns: ColumnsType<DatabaseConnection> = [
    {
      title: '连接',
      key: 'name',
      width: 240,
      render: (_, record) => (
        <div className="flex items-start gap-2.5">
          <span
            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded border ${
              record.engine === 'neon'
                ? 'border-accent/25 bg-accent-soft text-accent'
                : 'border-line bg-surface-2 text-ink-2'
            }`}
          >
            <Server size={14} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium text-ink">{record.name}</span>
              {record.id === activeSourceId && (
                <span className="rounded border border-running/25 bg-running/10 px-1 text-2xs text-running">
                  当前源库
                </span>
              )}
              {record.id === activeTargetId && (
                <span className="rounded border border-accent/25 bg-accent-soft px-1 text-2xs text-accent">
                  当前目标
                </span>
              )}
            </div>
            <div className="mt-0.5 truncate text-2xs text-ink-3">
              {record.engine === 'neon' ? 'Neon' : 'PostgreSQL'} · {record.role === 'source' ? '默认源库' : '默认目标库'}
              {record.description && ` · ${record.description}`}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: '主机 / 数据库',
      key: 'host',
      width: 260,
      render: (_, record) => (
        <div className="leading-4">
          <div className="mono truncate text-ink-2">
            {record.host}:{record.port}
          </div>
          <div className="mt-1 text-2xs text-ink-3">
            {record.database} · {record.username} · ssl {record.sslMode}
          </div>
        </div>
      ),
    },
    {
      title: '状态',
      key: 'status',
      width: 100,
      render: (_, record) => {
        const meta = connectionStatusMap[record.status]
        return <StatusBadge status={meta.status} label={meta.label} />
      },
    },
    {
      title: '延迟 / 版本',
      key: 'latency',
      width: 168,
      render: (_, record) => (
        <div className="leading-4">
          <div className="mono text-ink-2">
            {record.latencyMs !== undefined ? `${record.latencyMs} ms` : '—'}
          </div>
          <div className="mt-1 truncate text-2xs text-ink-3">{record.serverVersion ?? '未检测'}</div>
        </div>
      ),
    },
    {
      title: '最近检测',
      key: 'lastCheckedAt',
      width: 104,
      render: (_, record) => (
        <span className="text-xs text-ink-3">
          {record.lastCheckedAt ? dayjs(record.lastCheckedAt).format('MM-DD HH:mm') : '从未检测'}
        </span>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 196,
      render: (_, record) => (
        <div className="flex items-center gap-0.5">
          <Button
            size="small"
            type="text"
            icon={<PlugZap size={12} />}
            loading={mutations.test.isPending && mutations.test.variables === record.id}
            onClick={() => handleTest(record)}
          >
            测试
          </Button>
          <Button
            size="small"
            type="text"
            onClick={() => {
              setEditing(record)
              setModalOpen(true)
            }}
          >
            编辑
          </Button>
          <Dropdown
            trigger={['click']}
            menu={{
              items: [
                {
                  key: 'source',
                  icon: <CheckCircle2 size={13} />,
                  label: '设为当前源库',
                  disabled: record.id === activeSourceId,
                },
                {
                  key: 'target',
                  icon: <CheckCircle2 size={13} />,
                  label: '设为当前目标库',
                  disabled: record.id === activeTargetId,
                },
                { key: 'browser', icon: <ArrowUpRight size={13} />, label: '在浏览器中打开' },
                { type: 'divider' },
                { key: 'delete', icon: <Trash2 size={13} />, label: '删除连接', danger: true },
              ],
              onClick: ({ key }) => {
                if (key === 'source' || key === 'target') {
                  setActive(key, record.id)
                  message.success(`已切换当前${key === 'source' ? '源库' : '目标库'}`)
                }
                if (key === 'browser') navigate('/browser')
                if (key === 'delete') handleDelete(record)
              },
            }}
          >
            <Button size="small" type="text" aria-label="更多操作" icon={<MoreHorizontal size={14} />} />
          </Dropdown>
        </div>
      ),
    },
  ]

  return (
    <div className="px-3 py-3 sm:px-5 sm:py-4">
      <PageHeader
        title="连接管理"
        description="管理 PostgreSQL 和 Neon 连接。每个迁移任务可单独选择读取和写入的数据库。"
        badge={apiConfig.connectionsUseMock ? <MockTag /> : <LiveTag />}
        actions={
          <>
            <Tooltip title="重新拉取连接列表">
              <Button
                icon={<RefreshCw size={13} className={isRefetching ? 'animate-spin' : ''} />}
                onClick={() => refetch()}
              >
                刷新
              </Button>
            </Tooltip>
            <Button type="primary" icon={<Plus size={13} />} onClick={openCreate}>
              新建连接
            </Button>
          </>
        }
      />

      <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: '连接总数', value: error ? '—' : String(connections.length), hint: error ? '列表加载失败' : `默认源库 ${connections.filter((i) => i.role === 'source').length} · 默认目标库 ${connections.filter((i) => i.role === 'target').length}` },
          { label: '已连接', value: error ? '—' : String(connectedCount), hint: error ? '请重试加载' : `失败 ${connections.filter((i) => i.status === 'error').length} · 未检测 ${connections.filter((i) => i.status === 'disconnected').length}` },
          { label: '当前源库', value: error ? '—' : activeSource?.name ?? '未选择', hint: error ? '数据不可用' : activeSource?.host ?? '在列表中设置' },
          { label: '当前目标库', value: error ? '—' : activeTarget?.name ?? '未选择', hint: error ? '数据不可用' : activeTarget?.host ?? '在列表中设置' },
        ].map((item) => (
          <div key={item.label} className="panel px-3 py-2.5">
            <div className="text-2xs text-ink-3">{item.label}</div>
            <div className="mt-1 truncate font-mono text-md font-semibold text-ink">{item.value}</div>
            <div className="mt-0.5 truncate text-2xs text-ink-3">{item.hint}</div>
          </div>
        ))}
      </div>

      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
          <Segmented
            size="small"
            value={roleFilter}
            onChange={(value) => setRoleFilter(value as RoleFilter)}
            options={[
              { label: `全部 ${connections.length}`, value: 'all' },
              { label: '默认源库', value: 'source' },
              { label: '默认目标库', value: 'target' },
            ]}
          />
          <Input
            allowClear
            size="small"
            prefix={<Search size={12} className="text-ink-3" />}
            placeholder="搜索名称 / 主机 / 数据库"
            className="w-[220px]"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
          />
          <Select
            size="small"
            className="w-[130px]"
            value={statusFilter}
            onChange={(value) => setStatusFilter(value as StatusFilter)}
            options={[
              { value: 'all', label: '全部状态' },
              { value: 'connected', label: '已连接' },
              { value: 'disconnected', label: '未连接' },
              { value: 'error', label: '连接失败' },
            ]}
          />
          <span className="ml-auto flex items-center gap-1 text-2xs text-ink-3">
            <ShieldCheck size={11} />
            列表不包含密码字段
          </span>
        </div>

        <Table<DatabaseConnection>
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={error ? [] : filtered}
          loading={isLoading}
          tableLayout="fixed"
          pagination={false}
          scroll={{ x: 1068 }}
          locale={{
            emptyText: (
              <EmptyState
                icon={error ? CircleAlert : Server}
                title={error ? '连接列表加载失败' : connections.length === 0 ? '尚未配置任何连接' : '没有匹配的连接'}
                description={
                  error
                    ? error.message
                    : connections.length === 0
                      ? '添加参与迁移的两个数据库连接。'
                      : '尝试调整默认用途、状态筛选或搜索关键字。'
                }
                action={
                  error ? (
                    <Button size="small" onClick={() => void refetch()}>重试</Button>
                  ) : connections.length === 0 ? (
                    <Button type="primary" size="small" icon={<Plus size={12} />} onClick={openCreate}>
                      新建连接
                    </Button>
                  ) : undefined
                }
              />
            ),
          }}
        />
      </section>

      <ConnectionFormModal
        open={modalOpen}
        connection={editing}
        submitting={mutations.create.isPending || mutations.update.isPending}
        onCancel={() => setModalOpen(false)}
        onSubmit={handleSubmit}
      />
    </div>
  )
}
