import { apiClient, apiConfig } from './client'
import { mockGetDashboard } from '@/services/mock/dashboard'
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
  return apiConfig.dashboardUseMock
    ? mockGetDashboard()
    : apiClient.get<DashboardData>('/dashboard')
}
