import { apiClient } from './client'
import type {
  DashboardMetrics,
  MigrationTaskSummary,
  TaskStatusSlice,
  ThroughputPoint,
} from '@/types/dashboard'

export interface DashboardData {
  metrics: DashboardMetrics
  recentTasks: MigrationTaskSummary[]
  throughput: ThroughputPoint[]
  statusSlices: TaskStatusSlice[]
}

export function getDashboard(): Promise<DashboardData> {
  return apiClient.get<DashboardData>('/dashboard')
}
