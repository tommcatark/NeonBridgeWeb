import { apiClient, databaseConnectBudgetMs } from './client'
import type {
  ConnectionDraft,
  ConnectionTestResult,
  DatabaseConnection,
} from '@/types/connection'

export function listConnections(): Promise<DatabaseConnection[]> {
  return apiClient.get('/connections')
}

export function createConnection(draft: ConnectionDraft): Promise<DatabaseConnection> {
  return apiClient.post('/connections', draft)
}

export function updateConnection(
  id: string,
  draft: ConnectionDraft,
): Promise<DatabaseConnection> {
  return apiClient.put(`/connections/${id}`, draft)
}

export function deleteConnection(id: string): Promise<void> {
  return apiClient.delete(`/connections/${id}`)
}

const testTimeout = { timeoutMs: databaseConnectBudgetMs + 10_000 }

export function testConnection(id: string): Promise<ConnectionTestResult> {
  return apiClient.post(`/connections/${id}/test`, undefined, testTimeout)
}

export function testConnectionDraft(draft: ConnectionDraft): Promise<ConnectionTestResult> {
  return apiClient.post('/connections/test', draft, testTimeout)
}
