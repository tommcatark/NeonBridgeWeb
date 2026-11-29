import type { LifecycleStatus } from './common'

export type ValidationMode = 'row_count' | 'primary_key' | 'sample' | 'checksum' | 'full'

export interface ValidationSample {
  key: string
  column: string
  sourceValue: string | null
  targetValue: string | null
}

export interface ValidationTableResult {
  schema: string
  table: string
  sourceRows: number
  targetRows: number
  rowDiff: number
  keyDiff: number
  checksumMatched: boolean | null
  errorMessage?: string
  status: LifecycleStatus
  samples: ValidationSample[]
}

export interface ValidationSummary {
  tables: number
  matchedTables: number
  mismatchedTables: number
  diffRows: number
}

export interface ValidationRun {
  id: string
  taskId: string
  taskName: string
  sourceName: string
  targetName: string
  mode: ValidationMode
  status: LifecycleStatus
  progress: number
  startedAt?: string
  finishedAt?: string
  durationMs?: number
  errorMessage?: string
  summary: ValidationSummary
  tables: ValidationTableResult[]
  createdAt: string
  updatedAt: string
}
