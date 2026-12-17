import { apiClient, apiConfig, databaseConnectBudgetMs } from './client'
import type {
  ConnectionDraft,
  ConnectionTestResult,
  DatabaseConnection,
} from '@/types/connection'
import {
  mockCreateConnection,
  mockDeleteConnection,
  mockListConnections,
  mockTestConnection,
  mockTestDraft,
  mockUpdateConnection,
} from '@/services/mock/connections'

export function listConnections(): Promise<DatabaseConnection[]> {
  return apiConfig.connectionsUseMock ? mockListConnections() : apiClient.get('/connections')
}

export function createConnection(draft: ConnectionDraft): Promise<DatabaseConnection> {
  return apiConfig.connectionsUseMock
    ? mockCreateConnection(draft)
    : apiClient.post('/connections', draft)
}

export function updateConnection(
  id: string,
  draft: ConnectionDraft,
): Promise<DatabaseConnection> {
  return apiConfig.connectionsUseMock
    ? mockUpdateConnection(id, draft)
    : apiClient.put(`/connections/${id}`, draft)
}

export function deleteConnection(id: string): Promise<void> {
  return apiConfig.connectionsUseMock
    ? mockDeleteConnection(id)
    : apiClient.delete(`/connections/${id}`)
}

const testTimeout = { timeoutMs: databaseConnectBudgetMs + 10_000 }

export function testConnection(id: string): Promise<ConnectionTestResult> {
  return apiConfig.connectionsUseMock
    ? mockTestConnection(id)
    : apiClient.post(`/connections/${id}/test`, undefined, testTimeout)
}

export function testConnectionDraft(draft: ConnectionDraft): Promise<ConnectionTestResult> {
  return apiConfig.connectionsUseMock
    ? mockTestDraft(draft)
    : apiClient.post('/connections/test', draft, testTimeout)
}
