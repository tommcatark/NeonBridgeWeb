import { useNavigate } from 'react-router-dom'
import { Table } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { ArrowRight } from 'lucide-react'
import dayjs from 'dayjs'
import type { MigrationTaskSummary } from '@/types/dashboard'
import { StatusBadge } from '@/components/common/StatusBadge'

export function RecentTasksTable({
  tasks,
  loading,
}: {
  tasks: MigrationTaskSummary[]
  loading?: boolean
}) {
  const navigate = useNavigate()

  const columns: ColumnsType<MigrationTaskSummary> = [
    {
      title: '任务',
      key: 'name',
      width: 260,
      render: (_, record) => (
        <div className="min-w-0 leading-4">
          <button
            type="button"
            className="block max-w-full truncate text-left font-medium text-ink transition-colors hover:text-accent"
            onClick={() => navigate('/migrations')}
          >
            {record.name}
          </button>
          <div className="mt-1 flex items-center gap-1 truncate font-mono text-2xs text-ink-3">
            <span className="truncate">{record.sourceName}</span>
            <ArrowRight size={10} className="shrink-0" />
            <span className="truncate">{record.targetName}</span>
          </div>
        </div>
      ),
    },
    {
      title: '进度',
      key: 'progress',
      width: 210,
      render: (_, record) => (
        <div>
          <div className="flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-hover">
              <div
                className={`h-full rounded-full transition-[width] duration-500 ${
                  record.status === 'failed'
                    ? 'bg-danger'
                    : record.status === 'warning'
                      ? 'bg-warning'
                      : record.status === 'success'
                        ? 'bg-success'
                        : 'bg-running'
                }`}
                style={{ width: `${record.progress}%` }}
              />
            </div>
            <span className="w-9 shrink-0 text-right font-mono text-2xs text-ink-2">
              {record.progress}%
            </span>
          </div>
          <div className="mt-1 truncate text-2xs text-ink-3">
            {record.phase} · <span className="font-mono">{record.rowsText}</span> 行
          </div>
        </div>
      ),
    },
    {
      title: '状态',
      key: 'status',
      width: 88,
      render: (_, record) => <StatusBadge status={record.status} />,
    },
    {
      title: '更新',
      key: 'updatedAt',
      width: 88,
      render: (_, record) => (
        <span className="text-2xs text-ink-3">{dayjs(record.updatedAt).format('MM-DD HH:mm')}</span>
      ),
    },
  ]

  return (
    <Table<MigrationTaskSummary>
      rowKey="id"
      size="small"
      columns={columns}
      dataSource={tasks}
      loading={loading}
      pagination={false}
      scroll={{ x: 646 }}
    />
  )
}
