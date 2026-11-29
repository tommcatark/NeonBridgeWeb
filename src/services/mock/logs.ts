import dayjs from 'dayjs'
import type { ExecutionLog, LogCategory, LogFilter, LogLevel } from '@/types/log'
import { mockDelay } from './utils'

const taskRefs = [
  { id: 'task-1001', name: 'orders 核心库迁移' },
  { id: 'task-1002', name: 'inventory 库存库迁移' },
  { id: 'task-1003', name: 'customers 全量迁移' },
  { id: 'task-1004', name: 'analytics 历史分区迁移' },
  { id: 'task-1006', name: 'orders 增量迁移校验' },
]

interface Template {
  category: LogCategory
  message: (index: number, taskName: string) => string
  detail?: (index: number) => string
}

const templates: Template[] = [
  {
    category: 'data',
    message: (index) => `批量写入完成：${(1200 + index * 37).toLocaleString('zh-CN')} 行，耗时 ${(180 + (index % 9) * 34).toFixed(0)}ms`,
  },
  {
    category: 'schema',
    message: (_index, taskName) => `对象结构映射完成：${taskName} 共 ${3 + (_index % 5)} 张表`,
    detail: () => 'source.schema → target.schema 映射已写入元数据表，可继续执行数据同步。',
  },
  {
    category: 'index',
    message: (index) => `重建索引完成：idx_${['orders_customer_id', 'orders_created_at', 'customers_email'][index % 3]}`,
  },
  {
    category: 'validate',
    message: (index) => `校验 public.orders 完成，差异 ${index % 4} 行`,
    detail: () => '行数与主键均已对齐；内容差异会在数据校验页面汇总。',
  },
  {
    category: 'system',
    message: (index) => `连接池健康检查通过，活跃连接 ${1 + (index % 8)} / 16`,
  },
  {
    category: 'sql',
    message: (index) => `执行前置检查：SELECT count(*) FROM public.${['orders', 'order_items', 'customers'][index % 3]}`,
  },
]

const warnings: Template[] = [
  {
    category: 'data',
    message: (index) => `批量写入重试第 ${1 + (index % 2)} 次：deadlock detected`,
    detail: () => '事务已回滚并重建批次，后续批次继续执行，无需人工介入。',
  },
  {
    category: 'validate',
    message: (index) => `发现 ${6 + (index % 7)} 行内容差异，已记录差异快照`,
    detail: () => '差异键已写入校验结果，可在数据校验页查看抽样对比。',
  },
]

const errors: Template[] = [
  {
    category: 'data',
    message: () => '目标端写入失败：connection reset by peer',
    detail: () =>
      'org.postgresql.util.PSQLException: An I/O error occurred while sending to the backend.\n  at org.postgresql.core.v3.QueryExecutorImpl.execute(QueryExecutorImpl.java:372)\n  at com.neonbridge.migration.DataWriter.flush(DataWriter.java:118)',
  },
  {
    category: 'system',
    message: () => '目标端连接不可用：Neon compute 达到连接上限',
    detail: () => '建议降低并发或提升 Neon compute 规格后重试该批次。',
  },
]

const debugTemplates: Template[] = [
  {
    category: 'schema',
    message: (index) => `解析 DDL 完成，列数 ${5 + (index % 6)}，包含 ${index % 3} 个索引`,
  },
  {
    category: 'sql',
    message: (index) => `SQL 执行计划采集完成，cost=${(12.4 + (index % 7) * 3.1).toFixed(2)}`,
  },
]

const buildLogs = (): ExecutionLog[] =>
  Array.from({ length: 140 }, (_, index) => {
    const task = taskRefs[index % taskRefs.length]
    let level: LogLevel = 'info'
    let template = templates[index % templates.length]
    if (index % 17 === 5) {
      level = 'error'
      template = errors[index % errors.length]
    } else if (index % 9 === 4) {
      level = 'warn'
      template = warnings[index % warnings.length]
    } else if (index % 11 === 7) {
      level = 'debug'
      template = debugTemplates[index % debugTemplates.length]
    }
    return {
      id: `log-${String(index + 1).padStart(4, '0')}`,
      at: dayjs().subtract(360 - index * 2.5, 'minute').toISOString(),
      level,
      category: template.category,
      taskId: task.id,
      taskName: task.name,
      message: template.message(index, task.name),
      detail: template.detail?.(index),
    }
  }).reverse()

const logs = buildLogs()

export async function mockListLogs(filter: LogFilter = {}): Promise<ExecutionLog[]> {
  await mockDelay(140, 300)
  const level = filter.level ?? 'all'
  const taskId = filter.taskId ?? 'all'
  const keyword = (filter.keyword ?? '').trim().toLowerCase()
  const limit = filter.limit ?? 200

  return logs
    .filter((log) => (level === 'all' ? true : log.level === level))
    .filter((log) => (taskId === 'all' ? true : log.taskId === taskId))
    .filter((log) =>
      keyword
        ? `${log.message} ${log.taskName ?? ''} ${log.category}`.toLowerCase().includes(keyword)
        : true,
    )
    .slice(0, limit)
}
