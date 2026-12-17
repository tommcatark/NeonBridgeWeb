import { apiClient, apiConfig, databaseConnectBudgetMs } from './client'
import { mockExecuteSql } from '@/services/mock/sql'
import type { QueryExecution, SqlQueryPayload } from '@/types/sql'

const READ_ONLY_LEADING = new Set(['select', 'with', 'explain', 'show', 'values', 'table'])
const SQL_QUOTED_OR_COMMENT = /--[^\r\n]*|\/\*[\s\S]*?\*\/|'(?:''|[^'])*'|"(?:""|[^"])*"|(\$(?:[a-z_][a-z_0-9]*)?\$)[\s\S]*?\1/gi

/**
 * 只读判定：按每条语句的首关键字检查。
 * 「数据查询」模块只允许读取，变更语句必须在提交后端前拦截。
 */
export function isReadOnlyQuery(sql: string): boolean {
  // Hide separators inside quoted values and identifiers before splitting.
  const cleaned = sql.replace(SQL_QUOTED_OR_COMMENT, (token) =>
    token.startsWith('--') || token.startsWith('/*') ? ' ' : '?',
  )
  const statements = cleaned
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean)
  if (statements.length === 0) return false
  return statements.every((statement) => {
    const leading = statement.match(/^[a-z]+/i)?.[0]?.toLowerCase()
    return leading !== undefined && READ_ONLY_LEADING.has(leading)
  })
}

/** SQL is always executed by the backend; the frontend never opens a DB socket. */
export async function executeSql(payload: SqlQueryPayload, timeoutSeconds = 10): Promise<QueryExecution> {
  if (apiConfig.sqlUseMock) return mockExecuteSql(payload)
  const execution = await apiClient.post<QueryExecution>('/sql/execute', payload, { timeoutMs: databaseConnectBudgetMs + (timeoutSeconds + 10) * 1000 })
  return {
    ...execution,
    // 后端以字符串返回耗时，统一转为毫秒数值供界面展示。
    durationMs: Number(execution.durationMs) || 0,
    connectionId: payload.connectionId,
    // 后端对无影响行数的语句返回 null，统一收敛为 undefined，避免界面出现空值。
    affectedRows: execution.affectedRows ?? undefined,
    mocked: false,
  }
}
