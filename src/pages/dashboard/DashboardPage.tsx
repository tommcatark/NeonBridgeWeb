import { useNavigate } from 'react-router-dom'
import { Alert, Button, Skeleton } from 'antd'
import {
  Activity,
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Database,
  GaugeCircle,
  ListChecks,
  Plus,
  ScrollText,
  SquareTerminal,
} from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { StatCard } from '@/components/common/StatCard'
import { MockTag, LiveTag } from '@/components/common/MockTag'
import { EmptyState } from '@/components/common/EmptyState'
import { ThroughputChart } from '@/components/charts/ThroughputChart'
import { TaskStatusChart } from '@/components/charts/TaskStatusChart'
import { RecentTasksTable } from '@/components/migration/RecentTasksTable'
import { ConnectionHealthPanel } from '@/components/database/ConnectionHealthPanel'
import { useDashboard } from '@/hooks/useDashboard'
import { apiConfig } from '@/services/api/client'

const quickActions = [
  { key: 'migration', label: '新建迁移任务', hint: '选择源对象与目标 schema', icon: ArrowRightLeft, path: '/migrations' },
  { key: 'sql', label: '打开数据查询', hint: '只读查询 PostgreSQL 数据', icon: SquareTerminal, path: '/sql' },
  { key: 'browser', label: '浏览数据库对象', hint: '查看表结构与索引', icon: Database, path: '/browser' },
  { key: 'logs', label: '查看执行日志', hint: '定位迁移失败原因', icon: ScrollText, path: '/logs' },
]

export default function DashboardPage() {
  const navigate = useNavigate()
  const { data, isLoading, error, refetch } = useDashboard()

  return (
    <div className="px-3 py-3 sm:px-5 sm:py-4">
      <PageHeader
        title="工作台"
        description="工作空间总览：迁移健康度、连接状态与近期任务动态"
        badge={apiConfig.dashboardUseMock ? <MockTag /> : <LiveTag />}
        actions={
          <>
            <Button icon={<SquareTerminal size={13} />} onClick={() => navigate('/sql')}>
              新建查询
            </Button>
            <Button type="primary" icon={<Plus size={13} />} onClick={() => navigate('/migrations')}>
              新建迁移
            </Button>
          </>
        }
      />

      {error && (
        <Alert
          className="mb-3"
          type="error"
          showIcon
          message="工作台数据加载失败"
          description={error.message}
          action={<Button size="small" onClick={() => void refetch()}>重试</Button>}
        />
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="迁移任务总数"
          value={data ? String(data.metrics.totalTasks) : '—'}
          icon={ListChecks}
          hint={isLoading ? '正在读取…' : '本周新增'}
          delta={data ? { value: `+${data.metrics.weeklyNewTasks}`, direction: 'up', positive: true } : undefined}
        />
        <StatCard
          title="进行中任务"
          value={data ? String(data.metrics.runningTasks) : '—'}
          icon={Activity}
          hint={isLoading ? '正在读取…' : '结构迁移与数据同步'}
        />
        <StatCard
          title="迁移成功率"
          value={data ? String(data.metrics.successRate) : '—'}
          unit={data ? '%' : undefined}
          icon={CheckCircle2}
          hint={isLoading ? '正在读取…' : '较上周'}
          delta={data ? {
            value: `+${data.metrics.successRateDelta}%`,
            direction: 'up',
            positive: true,
          } : undefined}
        />
        <StatCard
          title="累计迁移数据"
          value={data ? String(data.metrics.totalDataGb) : '—'}
          unit={data ? 'GB' : undefined}
          icon={GaugeCircle}
          hint={isLoading ? '正在读取…' : '本周新增'}
          delta={data ? { value: `+${data.metrics.weeklyDataGb} GB`, direction: 'up', positive: true } : undefined}
        />
      </div>

      <div className="mt-3 grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="flex min-w-0 flex-col gap-3">
          <section className="panel overflow-hidden">
            <div className="panel-header">
              <div className="flex items-center gap-2">
                <span className="panel-title">迁移吞吐</span>
                <span className="text-2xs text-ink-3">近 7 天</span>
              </div>
              <span className="font-mono text-2xs text-ink-3">rows/s · GB</span>
            </div>
            <div className="px-2 py-2">
              {isLoading ? (
                <div className="flex h-[252px] items-center px-4">
                  <Skeleton active title={false} paragraph={{ rows: 6 }} className="w-full" />
                </div>
              ) : error ? (
                <EmptyState icon={CircleAlert} title="吞吐数据不可用" description="请重试加载工作台数据" />
              ) : (
                <ThroughputChart data={data?.throughput ?? []} />
              )}
            </div>
          </section>

          <section className="panel overflow-hidden">
            <div className="panel-header">
              <span className="panel-title">近期迁移任务</span>
              <button
                type="button"
                onClick={() => navigate('/migrations')}
                className="flex items-center gap-0.5 text-xs text-ink-3 transition-colors hover:text-accent"
              >
                全部任务
                <ChevronRight size={12} />
              </button>
            </div>
            {error ? (
              <EmptyState icon={CircleAlert} title="近期任务不可用" description="请重试加载工作台数据" />
            ) : (
              <RecentTasksTable tasks={data?.recentTasks ?? []} loading={isLoading} />
            )}
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <ConnectionHealthPanel />

          <section className="panel overflow-hidden">
            <div className="panel-header">
              <span className="panel-title">任务状态分布</span>
              <span className="text-2xs text-ink-3">共 {data ? data.metrics.totalTasks : '—'} 个</span>
            </div>
            <div className="px-2 py-1">
              {isLoading ? (
                <div className="flex h-[176px] items-center px-4">
                  <Skeleton active title={false} paragraph={{ rows: 4 }} className="w-full" />
                </div>
              ) : error ? (
                <EmptyState icon={CircleAlert} title="状态分布不可用" description="请重试加载工作台数据" />
              ) : (
                <TaskStatusChart data={data?.statusSlices ?? []} />
              )}
            </div>
          </section>

          <section className="panel overflow-hidden">
            <div className="panel-header">
              <span className="panel-title">快捷操作</span>
            </div>
            <div className="p-2">
              {quickActions.map((action) => {
                const Icon = action.icon
                return (
                  <button
                    key={action.key}
                    type="button"
                    onClick={() => navigate(action.path)}
                    className="group flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left transition-colors hover:bg-hover"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-line bg-surface-2 text-ink-2 transition-colors group-hover:border-accent/30 group-hover:text-accent">
                      <Icon size={14} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-ink">{action.label}</span>
                      <span className="block truncate text-2xs text-ink-3">{action.hint}</span>
                    </span>
                    <ArrowRight
                      size={12}
                      className="shrink-0 text-ink-3 opacity-0 transition-opacity group-hover:opacity-100"
                    />
                  </button>
                )
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
