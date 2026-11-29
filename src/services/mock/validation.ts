import dayjs from 'dayjs'
import type {
  ValidationMode,
  ValidationRun,
  ValidationSample,
  ValidationSummary,
  ValidationTableResult,
} from '@/types/validation'
import { mockListMigrations } from './migrations'
import { createId, mockDelay } from './utils'

interface Simulation {
  startedAt: number
  durationMs: number
}

const simulation = new Map<string, Simulation>()

const sample = (
  key: string,
  column: string,
  sourceValue: string | null,
  targetValue: string | null,
): ValidationSample => ({ key, column, sourceValue, targetValue })

const orderSamples: ValidationSample[] = [
  sample('SO20260001284400', 'total_amount', '1,286.00', '1,268.00'),
  sample('SO20260001284512', 'status', 'paid', 'pending'),
  sample('SO20260001284703', 'paid_at', null, '2026-11-14T02:10:00.000Z'),
]

const tableResult = (
  schema: string,
  table: string,
  rows: number,
  diffRows: number,
  samples: ValidationSample[] = [],
): ValidationTableResult => ({
  schema,
  table,
  sourceRows: rows,
  targetRows: rows,
  rowDiff: 0,
  keyDiff: diffRows,
  checksumMatched: diffRows === 0,
  status: diffRows > 0 ? 'warning' : 'success',
  samples,
})

const summarize = (tables: ValidationTableResult[]): ValidationSummary => ({
  tables: tables.length,
  matchedTables: tables.filter((table) => table.checksumMatched).length,
  mismatchedTables: tables.filter((table) => !table.checksumMatched).length,
  diffRows: tables.reduce((total, table) => total + table.keyDiff, 0),
})

const initialTables: ValidationTableResult[][] = [
  [tableResult('public', 'orders', 1_286_400, 12, orderSamples)],
  [tableResult('public', 'customers', 186_200, 0)],
  [tableResult('analytics', 'events', 8_420_000, 0)],
]

let runs: ValidationRun[] = [
  {
    id: 'val-2001',
    taskId: 'task-1006',
    taskName: 'orders 增量迁移校验',
    sourceName: 'prod-orders-pg',
    targetName: 'neon-prod',
    mode: 'full',
    status: 'warning',
    progress: 100,
    startedAt: dayjs().subtract(2, 'hour').toISOString(),
    finishedAt: dayjs().subtract(2, 'hour').add(184, 'second').toISOString(),
    durationMs: 184_000,
    summary: summarize(initialTables[0]),
    tables: initialTables[0],
    createdAt: dayjs().subtract(2, 'hour').toISOString(),
    updatedAt: dayjs().subtract(2, 'hour').add(184, 'second').toISOString(),
  },
  {
    id: 'val-2002',
    taskId: 'task-1003',
    taskName: 'customers 全量迁移',
    sourceName: 'prod-orders-pg',
    targetName: 'neon-prod',
    mode: 'row_count',
    status: 'success',
    progress: 100,
    startedAt: dayjs().subtract(3, 'hour').toISOString(),
    finishedAt: dayjs().subtract(3, 'hour').add(42, 'second').toISOString(),
    durationMs: 42_000,
    summary: summarize(initialTables[1]),
    tables: initialTables[1],
    createdAt: dayjs().subtract(3, 'hour').toISOString(),
    updatedAt: dayjs().subtract(3, 'hour').add(42, 'second').toISOString(),
  },
  {
    id: 'val-2003',
    taskId: 'task-1004',
    taskName: 'analytics 历史分区迁移',
    sourceName: 'prod-orders-pg',
    targetName: 'neon-dev-preview',
    mode: 'checksum',
    status: 'failed',
    progress: 100,
    startedAt: dayjs().subtract(4, 'hour').toISOString(),
    finishedAt: dayjs().subtract(4, 'hour').add(12, 'second').toISOString(),
    durationMs: 12_000,
    errorMessage: '目标端查询超时：statement timeout (10s)，差异快照未能完成',
    summary: summarize(initialTables[2]),
    tables: initialTables[2],
    createdAt: dayjs().subtract(4, 'hour').toISOString(),
    updatedAt: dayjs().subtract(4, 'hour').add(12, 'second').toISOString(),
  },
]

const cloneRun = (run: ValidationRun): ValidationRun => ({
  ...run,
  summary: { ...run.summary },
  tables: run.tables.map((table) => ({ ...table, samples: table.samples.map((item) => ({ ...item })) })),
})

function completeRun(run: ValidationRun) {
  const hasDiff = run.mode !== 'row_count' && run.tables.some((table) =>
    ['orders', 'order_items', 'events'].includes(table.table),
  )
  run.tables = run.tables.map((table, index) => {
    const mismatch = hasDiff && index === 0
    const samples = mismatch
      ? [
          ...orderSamples,
          sample(
            `row-${index + 1}`,
            'updated_at',
            '2026-11-13T18:20:11.000Z',
            '2026-11-13T18:20:09.000Z',
          ),
        ]
      : []
    return {
      ...table,
      keyDiff: mismatch ? 12 : 0,
      checksumMatched: !mismatch,
      status: mismatch ? 'warning' : 'success',
      samples,
    }
  })
  run.summary = summarize(run.tables)
  run.status = run.summary.mismatchedTables > 0 ? 'warning' : 'success'
  run.progress = 100
  run.finishedAt = new Date().toISOString()
  run.durationMs = Date.now() - new Date(run.startedAt ?? run.createdAt).getTime()
  run.updatedAt = run.finishedAt
}

function advanceRunningRuns() {
  const current = Date.now()
  runs.forEach((run) => {
    if (run.status !== 'running') return
    const sim = simulation.get(run.id)
    if (!sim) return
    const elapsed = current - sim.startedAt
    run.progress = Math.min(99, Math.round((elapsed / sim.durationMs) * 100))
    run.updatedAt = new Date(current).toISOString()
    if (elapsed >= sim.durationMs) completeRun(run)
  })
}

const sortRuns = () =>
  [...runs].sort((a, b) => {
    if (a.status === 'running' && b.status !== 'running') return -1
    if (b.status === 'running' && a.status !== 'running') return 1
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  })

export async function mockListValidationRuns(): Promise<ValidationRun[]> {
  advanceRunningRuns()
  await mockDelay(160, 340)
  return sortRuns().map(cloneRun)
}

export async function mockGetValidationRun(id: string): Promise<ValidationRun> {
  advanceRunningRuns()
  await mockDelay(140, 300)
  const run = runs.find((item) => item.id === id)
  if (!run) throw new Error('校验记录不存在或已被删除')
  return cloneRun(run)
}

export async function mockCreateValidationRun(
  taskId: string,
  mode: ValidationMode,
): Promise<ValidationRun> {
  advanceRunningRuns()
  await mockDelay(300, 560)
  const migrations = await mockListMigrations()
  const task = migrations.find((item) => item.id === taskId)
  if (!task) throw new Error('迁移任务不存在或已被删除')

  const tables: ValidationTableResult[] = task.tables.map((table) => ({
    schema: table.schema,
    table: table.table,
    sourceRows: table.estimatedRows,
    targetRows: table.copiedRows,
    rowDiff: 0,
    keyDiff: 0,
    checksumMatched: false,
    status: 'pending',
    samples: [],
  }))

  const now = new Date()
  const run: ValidationRun = {
    id: createId('val'),
    taskId: task.id,
    taskName: task.name,
    sourceName: task.sourceName,
    targetName: task.targetName,
    mode,
    status: 'running',
    progress: 0,
    startedAt: now.toISOString(),
    summary: summarize(tables),
    tables,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  }
  runs = [run, ...runs]
  simulation.set(run.id, {
    startedAt: now.getTime(),
    durationMs: 5000 + tables.length * 1200,
  })
  return cloneRun(run)
}
