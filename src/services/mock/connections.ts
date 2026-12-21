import type {
  ConnectionDraft,
  ConnectionTestResult,
  DatabaseConnection,
} from '@/types/connection'
import { createId, mockDelay } from './utils'

/**
 * Mock adapter used only while VITE_USE_MOCK is enabled.
 * It never represents a real database session: every consumer surfaces the
 * "Mock" label next to connection states.
 */
let connections: DatabaseConnection[] = [
  {
    id: 'conn-src-01',
    name: 'prod-orders-pg',
    role: 'source',
    engine: 'postgresql',
    host: 'pg-orders.internal.example.com',
    port: 5432,
    database: 'orders',
    username: 'migration_rw',
    sslMode: 'require',
    status: 'connected',
    latencyMs: 18,
    serverVersion: 'PostgreSQL 15.6',
    lastCheckedAt: new Date(Date.now() - 3 * 60_000).toISOString(),
    createdAt: new Date(Date.now() - 26 * 86_400_000).toISOString(),
    description: '订单核心库，全量 + 增量迁移源',
  },
  {
    id: 'conn-tgt-01',
    name: 'neon-prod',
    role: 'target',
    engine: 'neon',
    host: 'ep-still-frost-a1b2c3.us-east-2.aws.neon.tech',
    port: 5432,
    database: 'neondb',
    username: 'neondb_owner',
    sslMode: 'verify-full',
    status: 'connected',
    latencyMs: 42,
    serverVersion: 'PostgreSQL 16.4 (Neon)',
    lastCheckedAt: new Date(Date.now() - 3 * 60_000).toISOString(),
    createdAt: new Date(Date.now() - 24 * 86_400_000).toISOString(),
    description: 'Neon 生产分支 main',
  },
  {
    id: 'conn-src-02',
    name: 'staging-analytics-pg',
    role: 'source',
    engine: 'postgresql',
    host: '10.24.8.31',
    port: 5432,
    database: 'analytics',
    username: 'readonly',
    sslMode: 'disable',
    status: 'error',
    latencyMs: undefined,
    serverVersion: undefined,
    lastCheckedAt: new Date(Date.now() - 52 * 60_000).toISOString(),
    createdAt: new Date(Date.now() - 9 * 86_400_000).toISOString(),
    description: '分析库，最近检测超时',
  },
  {
    id: 'conn-tgt-02',
    name: 'neon-dev-preview',
    role: 'target',
    engine: 'neon',
    host: 'ep-wild-sunset-d4e5f6.us-east-2.aws.neon.tech',
    port: 5432,
    database: 'neondb',
    username: 'neondb_owner',
    sslMode: 'require',
    status: 'disconnected',
    lastCheckedAt: undefined,
    createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
    description: '预发验证分支，尚未执行连接测试',
  },
]

function toPublic(connection: DatabaseConnection): DatabaseConnection {
  return { ...connection }
}

export async function mockListConnections() {
  await mockDelay()
  return connections.map(toPublic)
}

export async function mockCreateConnection(draft: ConnectionDraft) {
  await mockDelay()
  const connection: DatabaseConnection = {
    id: createId('conn'),
    name: draft.name,
    role: draft.role,
    engine: draft.host.trim().toLowerCase().endsWith('.neon.tech') ? 'neon' : 'postgresql',
    host: draft.host,
    port: draft.port,
    database: draft.database,
    username: draft.username,
    sslMode: draft.sslMode,
    status: 'disconnected',
    createdAt: new Date().toISOString(),
    description: draft.description,
  }
  connections = [connection, ...connections]
  return toPublic(connection)
}

export async function mockUpdateConnection(id: string, draft: ConnectionDraft) {
  await mockDelay()
  const index = connections.findIndex((item) => item.id === id)
  if (index < 0) throw new Error('连接不存在或已被删除')
  const previous = connections[index]
  const next: DatabaseConnection = {
    ...previous,
    name: draft.name,
    role: draft.role,
    engine: draft.host.trim().toLowerCase().endsWith('.neon.tech') ? 'neon' : 'postgresql',
    host: draft.host,
    port: draft.port,
    database: draft.database,
    username: draft.username,
    sslMode: draft.sslMode,
    description: draft.description,
    // Editing the endpoint invalidates the previous test result.
    status: 'disconnected',
    latencyMs: undefined,
    lastCheckedAt: undefined,
  }
  connections = connections.map((item) => (item.id === id ? next : item))
  return toPublic(next)
}

export async function mockDeleteConnection(id: string) {
  await mockDelay()
  connections = connections.filter((item) => item.id !== id)
}

function runMockTest(host: string): ConnectionTestResult {
  const latencyMs = Math.floor(Math.random() * 60) + 12
  const unreachable = /invalid|unreachable|fail/i.test(host)
  if (unreachable) {
    return {
      success: false,
      latencyMs,
      message: 'Mock 检测失败：无法解析主机或连接被拒绝',
      mocked: true,
    }
  }
  return {
    success: true,
    latencyMs,
    serverVersion: 'PostgreSQL 16.4 (Mock)',
    message: 'Mock 检测通过：模拟握手与认证成功',
    mocked: true,
  }
}

export async function mockTestConnection(id: string) {
  const target = connections.find((item) => item.id === id)
  if (!target) throw new Error('连接不存在或已被删除')
  connections = connections.map((item) =>
    item.id === id ? { ...item, status: 'testing' as const } : item,
  )
  await mockDelay(500, 1100)
  const result = runMockTest(target.host)
  const checkedAt = new Date().toISOString()
  connections = connections.map((item) =>
    item.id === id
      ? {
          ...item,
          status: result.success ? ('connected' as const) : ('error' as const),
          latencyMs: result.success ? result.latencyMs : undefined,
          serverVersion: result.success ? result.serverVersion : undefined,
          lastCheckedAt: checkedAt,
        }
      : item,
  )
  return result
}

export async function mockTestDraft(draft: ConnectionDraft) {
  await mockDelay(500, 1100)
  return runMockTest(draft.host)
}
