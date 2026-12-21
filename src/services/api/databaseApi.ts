import { apiClient, apiConfig, databaseConnectBudgetMs } from './client'
import { mockGetCatalog, mockGetTableDetail } from '@/services/mock/database'
import type { DatabaseCatalog, TableDetail } from '@/types/database'

const catalogTimeout = { timeoutMs: databaseConnectBudgetMs + apiConfig.timeout }

export function getCatalog(connectionId: string): Promise<DatabaseCatalog> {
  return apiConfig.databaseUseMock
    ? mockGetCatalog(connectionId)
    : apiClient.get<DatabaseCatalog>(`/connections/${connectionId}/catalog`, catalogTimeout)
}

type MigrationTables = {
  connectionId: string
  database: string
  tables: Pick<DatabaseCatalog['tables'][number], 'schema' | 'name' | 'kind'>[]
}

export function getMigrationTables(connectionId: string): Promise<MigrationTables> {
  if (apiConfig.databaseUseMock) return mockGetCatalog(connectionId)
  return apiClient.get<MigrationTables>('/connections/' + encodeURIComponent(connectionId) + '/catalog', {
    ...catalogTimeout, query: { tablesOnly: true },
  })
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
