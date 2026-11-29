export type ConnectionRole = 'source' | 'target'

export type ConnectionStatus = 'connected' | 'disconnected' | 'error' | 'testing'

export type SslMode = 'disable' | 'require' | 'verify-ca' | 'verify-full'

export interface DatabaseConnection {
  id: string
  name: string
  role: ConnectionRole
  engine: 'postgresql' | 'neon'
  host: string
  port: number
  database: string
  username: string
  sslMode: SslMode
  status: ConnectionStatus
  latencyMs?: number
  serverVersion?: string
  lastCheckedAt?: string
  createdAt: string
  description?: string
}

/** Password only exists in the write payload and is never returned by the API. */
export interface ConnectionDraft {
  name: string
  role: ConnectionRole
  host: string
  port: number
  database: string
  username: string
  password: string
  sslMode: SslMode
  description?: string
}

export interface ConnectionTestResult {
  success: boolean
  latencyMs: number
  serverVersion?: string
  message: string
  /** True when the result is produced by the frontend mock adapter. */
  mocked: boolean
}
