export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export type LogCategory = 'schema' | 'data' | 'index' | 'validate' | 'sql' | 'system'

export interface ExecutionLog {
  id: string
  at: string
  level: LogLevel
  category: LogCategory
  taskId?: string
  taskName?: string
  message: string
  detail?: string
}

export interface LogFilter {
  level?: LogLevel | 'all'
  taskId?: string | 'all'
  keyword?: string
  limit?: number
}
