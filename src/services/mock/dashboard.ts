import dayjs from 'dayjs'
import type {
  DashboardMetrics,
  MigrationTaskSummary,
  TaskStatusSlice,
  ThroughputPoint,
} from '@/types/dashboard'
import { mockDelay } from './utils'

const metrics: DashboardMetrics = {
  totalTasks: 12,
  runningTasks: 2,
  successRate: 94.6,
  totalDataGb: 38.2,
  weeklyNewTasks: 3,
  successRateDelta: 1.2,
  weeklyDataGb: 6.4,
}

const recentTasks: MigrationTaskSummary[] = [
  {
    id: 'task-1001',
    name: 'orders 核心库迁移',
    status: 'running',
    phase: '数据迁移',
    progress: 68,
    sourceName: 'prod-orders-pg',
    targetName: 'neon-prod',
    rowsText: '2,418,300 / 3,560,000',
    updatedAt: dayjs().subtract(2, 'minute').toISOString(),
  },
  {
    id: 'task-1002',
    name: 'inventory 库存库迁移',
    status: 'running',
    phase: '数据迁移',
    progress: 34,
    sourceName: 'prod-orders-pg',
    targetName: 'neon-dev-preview',
    rowsText: '182,400 / 536,000',
    updatedAt: dayjs().subtract(6, 'minute').toISOString(),
  },
  {
    id: 'task-1003',
    name: 'user_center 全量迁移',
    status: 'success',
    phase: '已完成',
    progress: 100,
    sourceName: 'prod-orders-pg',
    targetName: 'neon-prod',
    rowsText: '1,204,800 / 1,204,800',
    updatedAt: dayjs().subtract(3, 'hour').toISOString(),
  },
  {
    id: 'task-1004',
    name: 'analytics 历史分区迁移',
    status: 'failed',
    phase: '数据迁移',
    progress: 47,
    sourceName: 'staging-analytics-pg',
    targetName: 'neon-dev-preview',
    rowsText: '860,200 / 1,830,000',
    updatedAt: dayjs().subtract(5, 'hour').toISOString(),
  },
  {
    id: 'task-1005',
    name: 'billing 账单库迁移',
    status: 'pending',
    phase: '待启动',
    progress: 0,
    sourceName: 'prod-orders-pg',
    targetName: 'neon-prod',
    rowsText: '0 / 642,000',
    updatedAt: dayjs().subtract(1, 'day').toISOString(),
  },
  {
    id: 'task-1006',
    name: 'crm 客户库迁移校验',
    status: 'warning',
    phase: '数据迁移',
    progress: 100,
    sourceName: 'prod-orders-pg',
    targetName: 'neon-prod',
    rowsText: '318,600 / 318,600',
    updatedAt: dayjs().subtract(1, 'day').subtract(4, 'hour').toISOString(),
  },
]

const throughput: ThroughputPoint[] = Array.from({ length: 7 }, (_, index) => {
  const date = dayjs().subtract(6 - index, 'day')
  const base = [8200, 12400, 9800, 15600, 18200, 14100, 19600][index]
  return {
    label: date.format('MM-DD'),
    rowsPerSecond: base,
    gigabytes: [3.2, 4.8, 3.9, 6.1, 7.4, 5.6, 7.2][index],
  }
})

const statusSlices: TaskStatusSlice[] = [
  { status: 'success', label: '已完成', count: 6 },
  { status: 'running', label: '运行中', count: 2 },
  { status: 'pending', label: '待启动', count: 2 },
  { status: 'failed', label: '失败', count: 1 },
  { status: 'warning', label: '校验警告', count: 1 },
]

export async function mockGetDashboard() {
  await mockDelay()
  return {
    metrics: { ...metrics },
    recentTasks: recentTasks.map((task) => ({ ...task })),
    throughput: throughput.map((point) => ({ ...point })),
    statusSlices: statusSlices.map((slice) => ({ ...slice })),
  }
}
