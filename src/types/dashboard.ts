import type { LifecycleStatus } from './common'

export interface DashboardMetrics {
  totalTasks: number
  runningTasks: number
  successRate: number
  totalDataGb: number
  weeklyNewTasks: number
  successRateDelta: number
  weeklyDataGb: number
}

export interface MigrationTaskSummary {
  id: string
  name: string
  status: LifecycleStatus
  phase: string
  progress: number
  sourceName: string
  targetName: string
  rowsText: string
  updatedAt: string
}

export interface ThroughputPoint {
  label: string
  rowsPerSecond: number
  gigabytes: number
}

export interface TaskStatusSlice {
  status: LifecycleStatus
  label: string
  count: number
}
