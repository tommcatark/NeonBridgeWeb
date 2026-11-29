import { apiClient } from './client'
import type { ValidationMode, ValidationRun } from '@/types/validation'

function normalizeRun(run: ValidationRun): ValidationRun {
  return {
    ...run,
    durationMs: run.durationMs == null ? undefined : Number(run.durationMs),
    summary: {
      ...run.summary,
      matchedTables: Number(run.summary.matchedTables),
      mismatchedTables: Number(run.summary.mismatchedTables),
      diffRows: Number(run.summary.diffRows),
    },
    tables: run.tables.map((table) => ({
      ...table,
      sourceRows: Number(table.sourceRows),
      targetRows: Number(table.targetRows),
      rowDiff: Number(table.rowDiff),
      keyDiff: Number(table.keyDiff),
    })),
  }
}

export async function listValidationRuns(): Promise<ValidationRun[]> {
  return (await apiClient.get<ValidationRun[]>('/validation/runs')).map(normalizeRun)
}

export function getValidationRun(id: string): Promise<ValidationRun> {
  return apiClient.get<ValidationRun>(`/validation/runs/${id}`).then(normalizeRun)
}

export function createValidationRun(taskId: string, mode: ValidationMode): Promise<ValidationRun> {
  return apiClient.post<ValidationRun>('/validation/runs', { taskId, mode }).then(normalizeRun)
}
