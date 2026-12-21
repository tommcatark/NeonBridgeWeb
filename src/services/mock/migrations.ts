import dayjs from 'dayjs'
import type { LifecycleStatus } from '@/types/common'
import type {
  MigrationAction,
  MigrationDraft,
  MigrationEvent,
  MigrationMonitorOverview,
  MigrationProgressPoint,
  MigrationTablePlan,
  MigrationTask,
  MigrationTaskDetail,
} from '@/types/migration'
import { findMockTable } from './database'
import { mockListConnections } from './connections'
import { createId, mockDelay } from './utils'

interface Simulation {
  baselineRows: number
  baselineAt: number
  rate: number
}

const simulation = new Map<string, Simulation>()

const plan = (
  schema: string,
  table: string,
  estimatedRows: number,
  copiedRows = 0,
  status: LifecycleStatus = 'pending',
): MigrationTablePlan => ({ schema, table, estimatedRows, copiedRows, status })

const defaultOptions = {
  concurrency: 4,
  batchSize: 5000,
  truncateTarget: false,
  createIndexes: true,
}

const initialTasks: MigrationTask[] = [
  {
    id: 'task-1001',
    name: 'orders 核心库迁移',
    status: 'running',
    phase: 'data',
    mode: 'full',
    sourceConnectionId: 'conn-src-01',
    targetConnectionId: 'conn-tgt-01',
    sourceName: 'prod-orders-pg',
    targetName: 'neon-prod',
    tableCount: 2,
    totalRows: 4_829_200,
    copiedRows: 3_150_000,
    progress: 65,
    rowsPerSecond: 1180,
    createdAt: dayjs().subtract(2, 'hour').toISOString(),
    startedAt: dayjs().subtract(45, 'minute').toISOString(),
    updatedAt: dayjs().toISOString(),
    retryCount: 0,
    options: { ...defaultOptions },
    tables: [
      plan('public', 'orders', 1_286_400, 1_286_400, 'success'),
      plan('public', 'order_items', 3_542_800, 1_863_600, 'running'),
    ],
  },
  {
    id: 'task-1002',
    name: 'inventory 库存库迁移',
    status: 'running',
    phase: 'data',
    mode: 'full',
    sourceConnectionId: 'conn-src-01',
    targetConnectionId: 'conn-tgt-02',
    sourceName: 'prod-orders-pg',
    targetName: 'neon-dev-preview',
    tableCount: 2,
    totalRows: 121_080,
    copiedRows: 41_167,
    progress: 34,
    rowsPerSecond: 140,
    createdAt: dayjs().subtract(50, 'minute').toISOString(),
    startedAt: dayjs().subtract(12, 'minute').toISOString(),
    updatedAt: dayjs().toISOString(),
    retryCount: 0,
    options: { ...defaultOptions, concurrency: 2, batchSize: 1000 },
    tables: [
      plan('public', 'inventory_snapshot', 96_400, 41_167, 'running'),
      plan('public', 'products', 24_680),
    ],
  },
  {
    id: 'task-1003',
    name: 'customers 全量迁移',
    status: 'success',
    phase: 'done',
    mode: 'full',
    sourceConnectionId: 'conn-src-01',
    targetConnectionId: 'conn-tgt-01',
    sourceName: 'prod-orders-pg',
    targetName: 'neon-prod',
    tableCount: 1,
    totalRows: 186_200,
    copiedRows: 186_200,
    progress: 100,
    rowsPerSecond: 0,
    createdAt: dayjs().subtract(4, 'hour').toISOString(),
    startedAt: dayjs().subtract(3, 'hour').toISOString(),
    finishedAt: dayjs().subtract(2, 'hour').subtract(50, 'minute').toISOString(),
    updatedAt: dayjs().subtract(2, 'hour').subtract(50, 'minute').toISOString(),
    retryCount: 0,
    options: { ...defaultOptions },
    tables: [plan('public', 'customers', 186_200, 186_200, 'success')],
  },
  {
    id: 'task-1004',
    name: 'analytics 历史分区迁移',
    status: 'failed',
    phase: 'failed',
    mode: 'full',
    sourceConnectionId: 'conn-src-01',
    targetConnectionId: 'conn-tgt-02',
    sourceName: 'prod-orders-pg',
    targetName: 'neon-dev-preview',
    tableCount: 1,
    totalRows: 8_420_000,
    copiedRows: 3_957_400,
    progress: 47,
    rowsPerSecond: 0,
    createdAt: dayjs().subtract(6, 'hour').toISOString(),
    startedAt: dayjs().subtract(5, 'hour').toISOString(),
    finishedAt: dayjs().subtract(4, 'hour').subtract(40, 'minute').toISOString(),
    updatedAt: dayjs().subtract(4, 'hour').subtract(40, 'minute').toISOString(),
    errorMessage: '目标端写入失败：Neon compute 达到连接上限（模拟）',
    retryCount: 1,
    options: { ...defaultOptions, concurrency: 8, batchSize: 10_000 },
    tables: [plan('analytics', 'events', 8_420_000, 3_957_400, 'failed')],
  },
  {
    id: 'task-1005',
    name: 'products 商品库迁移',
    status: 'pending',
    phase: 'queued',
    mode: 'incremental',
    sourceConnectionId: 'conn-src-01',
    targetConnectionId: 'conn-tgt-01',
    sourceName: 'prod-orders-pg',
    targetName: 'neon-prod',
    tableCount: 1,
    totalRows: 24_680,
    copiedRows: 0,
    progress: 0,
    rowsPerSecond: 0,
    createdAt: dayjs().subtract(1, 'day').toISOString(),
    updatedAt: dayjs().subtract(1, 'day').toISOString(),
    retryCount: 0,
    options: { ...defaultOptions, concurrency: 2 },
    tables: [plan('public', 'products', 24_680)],
  },
  {
    id: 'task-1006',
    name: 'orders 增量迁移校验',
    status: 'warning',
    phase: 'done',
    mode: 'incremental',
    sourceConnectionId: 'conn-src-01',
    targetConnectionId: 'conn-tgt-01',
    sourceName: 'prod-orders-pg',
    targetName: 'neon-prod',
    tableCount: 1,
    totalRows: 1_286_400,
    copiedRows: 1_286_400,
    progress: 100,
    rowsPerSecond: 0,
    createdAt: dayjs().subtract(1, 'day').subtract(4, 'hour').toISOString(),
    startedAt: dayjs().subtract(1, 'day').subtract(3, 'hour').toISOString(),
    finishedAt: dayjs().subtract(1, 'day').subtract(2, 'hour').toISOString(),
    updatedAt: dayjs().subtract(1, 'day').subtract(2, 'hour').toISOString(),
    retryCount: 0,
    options: { ...defaultOptions, batchSize: 2000 },
    tables: [plan('public', 'orders', 1_286_400, 1_286_400, 'success')],
  },
]

let tasks: MigrationTask[] = initialTasks.map((task) => ({
  ...task,
  options: { ...task.options },
  tables: task.tables.map((table) => ({ ...table })),
}))

simulation.set('task-1001', { baselineRows: 3_150_000, baselineAt: Date.now(), rate: 1180 })
simulation.set('task-1002', { baselineRows: 41_167, baselineAt: Date.now(), rate: 140 })

const cloneTask = (task: MigrationTask): MigrationTask => ({
  ...task,
  options: { ...task.options },
  tables: task.tables.map((table) => ({ ...table })),
})

function recomputeTables(task: MigrationTask) {
  let remaining = task.copiedRows
  task.tables = task.tables.map((table) => {
    const filled = Math.min(table.estimatedRows, Math.max(0, remaining))
    remaining -= filled
    let status: LifecycleStatus = 'pending'
    if (filled >= table.estimatedRows && table.estimatedRows > 0) status = 'success'
    else if (filled > 0) status = task.status === 'failed' ? 'failed' : task.status === 'running' ? 'running' : 'pending'
    return { ...table, copiedRows: filled, status }
  })
}

/** 用启动时间推算当前进度，模拟真实迁移任务的持续推进。 */
function advanceRunningTasks() {
  const current = Date.now()
  tasks.forEach((task) => {
    if (task.status !== 'running') return
    const sim = simulation.get(task.id)
    if (!sim) return
    const elapsed = Math.max(0, (current - sim.baselineAt) / 1000)
    const surge = 1 + Math.sin(current / 9000 + (sim.baselineRows % 97)) * 0.08
    const speed = Math.max(1, Math.round(sim.rate * surge))
    const copied = Math.min(task.totalRows, Math.round(sim.baselineRows + elapsed * speed))
    task.copiedRows = copied
    task.progress = task.totalRows > 0 ? Math.min(100, Math.round((copied / task.totalRows) * 100)) : 0
    task.rowsPerSecond = speed
    const inSchemaPhase = task.startedAt
      ? current - new Date(task.startedAt).getTime() < 6000
      : false
    task.phase = inSchemaPhase ? 'schema' : 'data'
    if (inSchemaPhase) task.rowsPerSecond = 0
    if (copied >= task.totalRows) {
      task.status = 'success'
      task.phase = 'done'
      task.progress = 100
      task.rowsPerSecond = 0
      task.finishedAt = new Date(current).toISOString()
    }
    task.updatedAt = new Date(current).toISOString()
    recomputeTables(task)
  })
}

function getTask(id: string) {
  const task = tasks.find((item) => item.id === id)
  if (!task) throw new Error('迁移任务不存在或已被删除')
  return task
}

const statusRank: Record<LifecycleStatus, number> = {
  running: 0,
  paused: 1,
  pending: 2,
  failed: 3,
  warning: 4,
  success: 5,
  cancelled: 6,
  idle: 7,
}

function sortedTasks() {
  return [...tasks].sort((a, b) => {
    const rank = statusRank[a.status] - statusRank[b.status]
    if (rank !== 0) return rank
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  })
}

function buildSeries(task: MigrationTask): MigrationProgressPoint[] {
  if (!task.startedAt) return []
  const start = new Date(task.startedAt).getTime()
  const end = new Date(task.finishedAt ?? Date.now()).getTime()
  const span = Math.max(end - start, 60_000)
  const points = 24
  const baseRate = task.rowsPerSecond || 900
  const targetCopied = task.totalRows * (task.progress / 100)

  return Array.from({ length: points }, (_, index) => {
    const at = start + (span * index) / (points - 1)
    const remainingSeconds = Math.max(0, (end - at) / 1000)
    const copiedRows = Math.max(
      0,
      Math.round(targetCopied - remainingSeconds * baseRate * 0.55),
    )
    const rate = Math.max(
      0,
      Math.round(baseRate * (0.8 + Math.sin(index / 2.1 + 1) * 0.16)),
    )
    return {
      at: new Date(at).toISOString(),
      rowsPerSecond: index === points - 1 && task.status !== 'running' ? 0 : rate,
      megabytesPerSecond: Number(((rate * 420) / (1024 * 1024)).toFixed(2)),
      copiedRows: Math.min(copiedRows, task.copiedRows),
    }
  })
}

function buildEvents(task: MigrationTask): MigrationEvent[] {
  const base = new Date(task.startedAt ?? task.createdAt).getTime()
  const events: MigrationEvent[] = []
  const push = (offsetSeconds: number, level: MigrationEvent['level'], message: string) => {
    events.push({
      id: `${task.id}-evt-${events.length + 1}`,
      at: new Date(base + offsetSeconds * 1000).toISOString(),
      level,
      message,
    })
  }

  push(0, 'info', '任务已创建，等待调度器分配执行槽位')
  if (task.status === 'pending' || task.phase === 'queued') return events

  push(3, 'info', `开始结构迁移：${task.tableCount} 个对象，并发 ${task.options.concurrency}`)
  push(8, 'info', '表结构迁移完成，创建目标端临时表')
  push(
    12,
    'info',
    `开始数据同步，批量大小 ${task.options.batchSize.toLocaleString('zh-CN')}`,
  )

  if (task.retryCount > 0) {
    push(20, 'warn', `检测到历史失败，已执行第 ${task.retryCount} 次重试`)
  }

  if (task.status === 'failed') {
    events.push({
      id: `${task.id}-evt-error`,
      at: task.finishedAt ?? task.updatedAt,
      level: 'error',
      message: task.errorMessage ?? '迁移执行失败',
    })
    return events
  }

  if (task.status === 'cancelled') {
    events.push({
      id: `${task.id}-evt-cancel`,
      at: task.finishedAt ?? task.updatedAt,
      level: 'warn',
      message: '任务已由用户取消，已写入的数据保留在目标端',
    })
    return events
  }

  if (task.status === 'paused') {
    events.push({
      id: `${task.id}-evt-pause`,
      at: task.updatedAt,
      level: 'warn',
      message: '任务已暂停，恢复后将从中断位置继续',
    })
    return events
  }

  push(
    30,
    'info',
    `数据同步进度 ${task.progress}%：${task.copiedRows.toLocaleString('zh-CN')} / ${task.totalRows.toLocaleString('zh-CN')} 行`,
  )

  if (task.status === 'success') {
    push(45, 'info', '索引与约束重建完成')
    events.push({
      id: `${task.id}-evt-done`,
      at: task.finishedAt ?? task.updatedAt,
      level: 'info',
      message: `迁移完成，共写入 ${task.copiedRows.toLocaleString('zh-CN')} 行`,
    })
  }

  if (task.status === 'warning') {
    events.push({
      id: `${task.id}-evt-warn`,
      at: task.finishedAt ?? task.updatedAt,
      level: 'warn',
      message: '数据校验发现 12 行差异，请前往数据校验查看明细',
    })
  }

  return events
}

export async function mockListMigrations(): Promise<MigrationTask[]> {
  advanceRunningTasks()
  await mockDelay(180, 380)
  return sortedTasks().map(cloneTask)
}

export async function mockGetMigrationDetail(id: string): Promise<MigrationTaskDetail> {
  advanceRunningTasks()
  await mockDelay(160, 340)
  const task = getTask(id)
  return {
    task: cloneTask(task),
    series: buildSeries(task),
    events: buildEvents(task),
  }
}

export async function mockCreateMigration(draft: MigrationDraft): Promise<MigrationTask> {
  advanceRunningTasks()
  await mockDelay(420, 760)
  if (!draft.name.trim()) throw new Error('请输入任务名称')
  if (draft.sourceConnectionId === draft.targetConnectionId) {
    throw new Error('源库与目标库不能是同一个连接')
  }
  if (draft.tables.length === 0) throw new Error('请至少选择一个迁移对象')
  if (draft.tables.includes('public._neonbridge_migration_commits')) throw new Error('不能迁移内部检查点表')

  const connections = await mockListConnections()
  const sourceName =
    connections.find((item) => item.id === draft.sourceConnectionId)?.name ?? draft.sourceConnectionId
  const targetName =
    connections.find((item) => item.id === draft.targetConnectionId)?.name ?? draft.targetConnectionId

  const tables: MigrationTablePlan[] = draft.tables.map((key) => {
    const separator = key.indexOf('.')
    const schema = separator > 0 ? key.slice(0, separator) : 'public'
    const table = separator > 0 ? key.slice(separator + 1) : key
    const seed = findMockTable(draft.sourceConnectionId, schema, table)
    return plan(schema, table, seed?.estimatedRows ?? 0)
  })
  const totalRows = tables.reduce((total, table) => total + table.estimatedRows, 0)

  const task: MigrationTask = {
    id: createId('task'),
    name: draft.name.trim(),
    status: 'pending',
    phase: 'queued',
    mode: draft.mode,
    sourceConnectionId: draft.sourceConnectionId,
    targetConnectionId: draft.targetConnectionId,
    sourceName,
    targetName,
    tableCount: tables.length,
    totalRows,
    copiedRows: 0,
    progress: 0,
    rowsPerSecond: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    retryCount: 0,
    options: { ...draft.options },
    tables,
  }

  tasks = [task, ...tasks]
  simulation.set(task.id, {
    baselineRows: 0,
    baselineAt: Date.now(),
    rate: Math.min(12_000, Math.max(180, Math.round(totalRows / 240))),
  })
  return cloneTask(task)
}

export async function mockRunMigrationAction(
  id: string,
  action: MigrationAction,
): Promise<MigrationTask> {
  advanceRunningTasks()
  await mockDelay(320, 620)
  const task = getTask(id)
  const current = Date.now()

  if (action === 'start') {
    if (task.status !== 'pending') throw new Error('仅待启动的任务可以启动')
    task.status = 'running'
    task.phase = 'schema'
    task.startedAt = new Date(current).toISOString()
    task.finishedAt = undefined
    task.errorMessage = undefined
    simulation.set(id, { baselineRows: task.copiedRows, baselineAt: current, rate: Math.min(12_000, Math.max(180, Math.round(task.totalRows / 240))) })
  } else if (action === 'pause') {
    if (task.status !== 'running') throw new Error('仅运行中的任务可以暂停')
    task.status = 'paused'
    task.phase = 'paused'
    task.rowsPerSecond = 0
    simulation.set(id, { baselineRows: task.copiedRows, baselineAt: current, rate: simulation.get(id)?.rate ?? 600 })
  } else if (action === 'resume') {
    if (task.status !== 'paused') throw new Error('仅已暂停的任务可以恢复')
    task.status = 'running'
    task.phase = 'data'
    simulation.set(id, { baselineRows: task.copiedRows, baselineAt: current, rate: simulation.get(id)?.rate ?? 600 })
  } else if (action === 'cancel') {
    if (!['running', 'paused', 'pending'].includes(task.status)) {
      throw new Error('当前任务状态不支持取消')
    }
    task.status = 'cancelled'
    task.phase = 'cancelled'
    task.rowsPerSecond = 0
    task.finishedAt = new Date(current).toISOString()
  } else if (action === 'retry') {
    if (!['failed', 'warning', 'cancelled'].includes(task.status)) {
      throw new Error('仅失败、警告或已取消的任务可以重试')
    }
    task.status = 'running'
    task.phase = 'schema'
    task.progress = 0
    task.copiedRows = 0
    task.rowsPerSecond = 0
    task.retryCount += 1
    task.errorMessage = undefined
    task.finishedAt = undefined
    task.startedAt = new Date(current).toISOString()
    task.tables = task.tables.map((table) => ({ ...table, copiedRows: 0, status: 'pending' }))
    simulation.set(id, { baselineRows: 0, baselineAt: current, rate: Math.min(12_000, Math.max(180, Math.round(task.totalRows / 240))) })
  }

  task.updatedAt = new Date(current).toISOString()
  recomputeTables(task)
  return cloneTask(task)
}

export async function mockDeleteMigration(id: string): Promise<void> {
  advanceRunningTasks()
  await mockDelay(260, 480)
  const task = getTask(id)
  if (task.status === 'running') throw new Error('运行中的任务无法删除，请先取消')
  tasks = tasks.filter((item) => item.id !== id)
  simulation.delete(id)
}

export async function mockGetMonitorOverview(): Promise<MigrationMonitorOverview> {
  advanceRunningTasks()
  await mockDelay(180, 360)

  const running = tasks.filter((task) => task.status === 'running')
  const queued = tasks.filter((task) => task.status === 'pending')
  const finished = tasks.filter((task) =>
    ['success', 'warning', 'failed', 'cancelled'].includes(task.status),
  )
  const succeeded = finished.filter((task) =>
    ['success', 'warning'].includes(task.status),
  )
  const avgRowsPerSecond = running.length
    ? Math.round(running.reduce((total, task) => total + task.rowsPerSecond, 0) / running.length)
    : 0

  const throughput = Array.from({ length: 20 }, (_, index) => {
    const time = dayjs().subtract((19 - index) * 3, 'minute')
    const base = running.reduce((total, task) => total + task.rowsPerSecond, 0)
    const rowsPerSecond = base > 0 ? Math.round(base * (0.72 + ((index * 37) % 23) / 60)) : 0
    return {
      label: time.format('HH:mm'),
      rowsPerSecond,
      gigabytes: Number(((rowsPerSecond * 420 * 180) / (1024 ** 3)).toFixed(2)),
    }
  })

  return {
    metrics: {
      runningTasks: running.length,
      queuedTasks: queued.length,
      totalCopiedRows: tasks.reduce((total, task) => total + task.copiedRows, 0),
      avgRowsPerSecond,
      failedTasks: tasks.filter((task) => task.status === 'failed').length,
      successRate: finished.length
        ? Number(((succeeded.length / finished.length) * 100).toFixed(1))
        : 0,
    },
    tasks: sortedTasks().map((task) => ({
      id: task.id,
      name: task.name,
      status: task.status,
      phase: task.phase,
      progress: task.progress,
      copiedRows: task.copiedRows,
      totalRows: task.totalRows,
      rowsPerSecond: task.rowsPerSecond,
      etaSeconds:
        task.status === 'running' && task.rowsPerSecond > 0
          ? Math.max(0, Math.round((task.totalRows - task.copiedRows) / task.rowsPerSecond))
          : undefined,
      updatedAt: task.updatedAt,
    })),
    throughput,
  }
}
