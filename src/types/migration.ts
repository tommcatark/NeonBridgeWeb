import type { LifecycleStatus } from './common'
import type { ThroughputPoint } from './dashboard'

export type MigrationMode = 'full' | 'incremental'

/** 任务阶段，与迁移流程步骤一一对应。 */
export type MigrationPhase =
  | 'queued'
  | 'schema'
  | 'data'
  | 'cleaning'
  | 'index'
  | 'validate'
  | 'done'
  | 'failed'
  | 'paused'
  | 'cancelled'

export type MigrationAction = 'start' | 'pause' | 'resume' | 'cancel' | 'retry' | 'rerun'

export interface MigrationCleaning {
  connectionId: string
  sql: string
  confirmed: boolean
}

interface CleaningResult {
  cleaningStatus?: 'pending' | 'running' | 'success' | 'failed' | 'unknown'
  cleaningCounts?: string
  cleaningName?: string
  cleaningOnly?: boolean
}

export interface MigrationAttempt extends CleaningResult {
  id: string
  version: number
  status: LifecycleStatus
  startedAt: string
  finishedAt?: string
  copiedRows: number
  errorMessage?: string
  retry: boolean
}

export interface MigrationOptions {
  concurrency: number
  batchSize: number
  truncateTarget: boolean
  createIndexes: boolean
}

export interface MigrationTablePlan {
  sourceTable?: string
  strategy?: TableTransfer['strategy']
  customSql?: boolean
  customWrite?: boolean
  schema: string
  table: string
  estimatedRows: number
  copiedRows: number
  status: LifecycleStatus
}

export interface MigrationTask extends CleaningResult {
  runId?: string
  version?: number
  id: string
  name: string
  status: LifecycleStatus
  phase: MigrationPhase
  mode: MigrationMode
  sourceConnectionId: string
  targetConnectionId: string
  sourceName: string
  targetName: string
  tableCount: number
  totalRows: number
  copiedRows: number
  progress: number
  rowsPerSecond: number
  createdAt: string
  startedAt?: string
  finishedAt?: string
  updatedAt: string
  errorMessage?: string
  retryCount: number
  queued?: boolean
  requestedAction?: 'pause' | 'cancel'
  options: MigrationOptions
  tables: MigrationTablePlan[]
}

export interface MigrationQuery {
  targetTable: string
  sql: string
}

export interface TableTransfer {
  sourceTable?: string | null
  query?: string | null
  targetTable: string
  mappings: { source: string, target: string }[]
  strategy: 'append' | 'skip' | 'update' | 'truncate'
  conflictColumns: string[]
}

export interface MigrationDraft {
  cleaning?: MigrationCleaning
  transfer?: TableTransfer
  name: string
  sourceConnectionId: string
  targetConnectionId: string
  mode: MigrationMode
  /** `schema.table` 形式的对象标识。 */
  tables: string[]
  queries?: MigrationQuery[]
  writes?: MigrationQuery[]
  options: MigrationOptions
}

export interface MigrationProgressPoint {
  at: string
  rowsPerSecond: number
  megabytesPerSecond?: number
  copiedRows: number
}

export interface MigrationEvent {
  id: string
  at: string
  level: 'info' | 'warn' | 'error'
  message: string
}

export interface MigrationTaskDetail {
  cleaning?: MigrationCleaning
  history?: MigrationAttempt[]
  transfer?: TableTransfer
  queries?: MigrationQuery[]
  writes?: MigrationQuery[]
  task: MigrationTask
  series: MigrationProgressPoint[]
  events: MigrationEvent[]
}

export interface MigrationMonitorMetrics {
  runningTasks: number
  queuedTasks: number
  totalCopiedRows: number
  avgRowsPerSecond: number
  failedTasks: number
  successRate: number
}

export interface MonitorTaskSnapshot extends CleaningResult {
  id: string
  name: string
  status: LifecycleStatus
  phase: MigrationPhase
  progress: number
  copiedRows: number
  totalRows: number
  rowsPerSecond: number
  etaSeconds?: number
  queued?: boolean
  updatedAt: string
}

export interface MigrationMonitorOverview {
  metrics: MigrationMonitorMetrics
  tasks: MonitorTaskSnapshot[]
  throughput?: ThroughputPoint[]
}
