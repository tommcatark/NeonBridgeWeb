import { apiClient, apiConfig, databaseConnectBudgetMs } from './client'
import type { DatabaseCatalog, TableDetail } from '@/types/database'

const catalogTimeout = { timeoutMs: databaseConnectBudgetMs + apiConfig.timeout }

export function getCatalog(connectionId: string): Promise<DatabaseCatalog> {
  return apiClient.get<DatabaseCatalog>(`/connections/${connectionId}/catalog`, catalogTimeout)
}

export function getTableDetail(
  connectionId: string,
  schema: string,
  table: string,
): Promise<TableDetail> {
  return apiClient.get<TableDetail>(`/connections/${connectionId}/tables/${encodeURIComponent(schema)}/${encodeURIComponent(table)}`, catalogTimeout)
}
