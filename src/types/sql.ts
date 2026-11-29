export interface QueryColumn {
  key: string
  title: string
  dataType: string
}

export interface QueryResult {
  columns: QueryColumn[]
  rows: Array<Record<string, string | number | boolean | null>>
  rowCount: number
  truncated: boolean
}

export interface QueryExecution {
  connectionId: string
  status: 'success' | 'error'
  durationMs: number
  executedAt: string
  affectedRows?: number
  result?: QueryResult
  errorMessage?: string
  mocked: boolean
}

export interface SqlQueryPayload {
  connectionId: string
  sql: string
  maxRows?: number
}
