import { apiClient, apiConfig, databaseConnectBudgetMs } from './client'
import { mockGetCatalog, mockGetTableDetail } from '@/services/mock/database'
import type { DatabaseCatalog, TableDetail } from '@/types/database'

const catalogTimeout = { timeoutMs: databaseConnectBudgetMs + apiConfig.timeout }

export function getCatalog(connectionId: string): Promise<DatabaseCatalog> {
  return apiConfig.databaseUseMock
    ? mockGetCatalog(connectionId)
    : apiClient.get<DatabaseCatalog>(`/connections/${connectionId}/catalog`, catalogTimeout)
}

export function getTableDetail(
  connectionId: string,
  schema: string,
  table: string,
): Promise<TableDetail> {
  return apiConfig.databaseUseMock
    ? mockGetTableDetail(connectionId, schema, table)
    : apiClient.get<TableDetail>(`/connections/${connectionId}/tables/${schema}/${table}`, catalogTimeout)
}
