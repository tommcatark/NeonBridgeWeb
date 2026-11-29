import dayjs from 'dayjs'
import type { ColumnInfo } from '@/types/database'
import type { QueryColumn, QueryExecution, SqlQueryPayload } from '@/types/sql'
import { findMockTable } from './database'
import { mockDelay } from './utils'

function sampleValue(column: ColumnInfo, rowIndex: number): string | number | boolean | null {
  const type = column.dataType.toLowerCase()
  const seed = rowIndex + 1
  if (type.includes('bigint') || type.includes('integer')) return seed * 137
  if (type.includes('numeric')) return Number((seed * 97.35).toFixed(2))
  if (type.includes('boolean')) return seed % 3 !== 0
  if (type.includes('timestamptz')) return dayjs().subtract(seed * 43, 'minute').toISOString()
  if (type === 'date') return dayjs().subtract(seed, 'day').format('YYYY-MM-DD')
  if (type.includes('jsonb')) return JSON.stringify({ source: 'mock', seq: seed })
  if (column.name === 'order_no') return `SO${202600000 + seed}`
  if (column.name === 'email') return `user${seed}@example.com`
  if (column.name === 'status') return ['pending', 'paid', 'shipped', 'closed'][seed % 4]
  if (column.name === 'currency') return 'CNY'
  if (column.name === 'sku') return `SKU-${String(seed).padStart(5, '0')}`
  if (column.name === 'event_name') return ['page_view', 'add_to_cart', 'checkout'][seed % 3]
  if (type.includes('char') || type.includes('text')) return `${column.name}_${seed}`
  return `${column.name}_${seed}`
}

function buildColumns(columns: ColumnInfo[]): QueryColumn[] {
  return columns.map((column) => ({
    key: column.name,
    title: column.name,
    dataType: column.dataType,
  }))
}

/**
 * Deterministic SQL mock: resolves the FROM target against mock catalog metadata
 * and synthesises rows from column definitions. No real database is touched.
 */
export async function mockExecuteSql(payload: SqlQueryPayload): Promise<QueryExecution> {
  await mockDelay(260, 720)
  const startedAt = Date.now()
  const sql = payload.sql.trim().replace(/;$/, '')
  const maxRows = payload.maxRows ?? 100
  const finish = (
    execution: Omit<QueryExecution, 'connectionId' | 'durationMs' | 'executedAt' | 'mocked'>,
  ) => ({
    ...execution,
    connectionId: payload.connectionId,
    durationMs: Date.now() - startedAt + Math.floor(Math.random() * 24) + 6,
    executedAt: new Date().toISOString(),
    mocked: true,
  })

  if (!sql) {
    return finish({ status: 'error', errorMessage: 'SQL 为空，请输入需要执行的语句' })
  }
  if (/syntax_error/i.test(sql)) {
    return finish({
      status: 'error',
      errorMessage: 'ERROR: syntax error at or near "syntax_error" (Mock 模拟错误，用于演示错误展示)',
    })
  }

  if (/^select\s+(1|now\(\))/i.test(sql)) {
    return finish({
      status: 'success',
      result: {
        columns: [{ key: 'value', title: 'value', dataType: 'text' }],
        rows: [{ value: /^select\s+now/i.test(sql) ? dayjs().toISOString() : 1 }],
        rowCount: 1,
        truncated: false,
      },
    })
  }

  if (/^(insert|update|delete|create|alter|truncate|drop)\b/i.test(sql)) {
    const affectedRows = /^(insert|update|delete)/i.test(sql) ? Math.floor(Math.random() * 40) + 1 : 0
    return finish({ status: 'success', affectedRows })
  }

  const fromMatch = sql.match(/from\s+((?:[\w"]+\.)?[\w"]+)/i)
  if (!fromMatch) {
    return finish({
      status: 'error',
      errorMessage: 'Mock 执行器无法解析 FROM 目标。真实模式下该语句将交由后端 PostgreSQL 执行。',
    })
  }

  const [rawSchema, rawTable] = fromMatch[1].replace(/"/g, '').split('.')
  const tableName = rawTable ?? rawSchema
  const schemaName = rawTable ? rawSchema : undefined
  const table = findMockTable(payload.connectionId, schemaName, tableName)
  if (!table) {
    return finish({
      status: 'error',
      errorMessage: `ERROR: relation "${fromMatch[1]}" does not exist（当前连接的 Mock 元数据中未找到该对象）`,
    })
  }

  if (/count\s*\(/i.test(sql)) {
    return finish({
      status: 'success',
      result: {
        columns: [{ key: 'count', title: 'count', dataType: 'bigint' }],
        rows: [{ count: table.estimatedRows }],
        rowCount: 1,
        truncated: false,
      },
    })
  }

  const limitMatch = sql.match(/limit\s+(\d+)/i)
  const limit = Math.min(limitMatch ? Number(limitMatch[1]) : maxRows, maxRows)
  const rowTotal = Math.min(limit, table.estimatedRows)

  const selectMatch = sql.match(/^select\s+([\s\S]+?)\s+from\s/i)
  let selectedColumns = table.columns
  if (selectMatch && selectMatch[1].trim() !== '*') {
    const names = selectMatch[1]
      .split(',')
      .map((part) => part.trim().split(/\s+/)[0].split('.').pop()!.replace(/"/g, ''))
    const matched = table.columns.filter((column) => names.includes(column.name))
    if (matched.length > 0) selectedColumns = matched
  }

  const rows = Array.from({ length: rowTotal }, (_, index) => {
    const record: Record<string, string | number | boolean | null> = {}
    selectedColumns.forEach((column) => {
      record[column.name] = sampleValue(column, index)
    })
    return record
  })

  return finish({
    status: 'success',
    result: {
      columns: buildColumns(selectedColumns),
      rows,
      rowCount: rows.length,
      truncated: table.estimatedRows > rows.length,
    },
  })
}
