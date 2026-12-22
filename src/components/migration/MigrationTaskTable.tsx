import type { ReactNode } from 'react'
import { Button, Dropdown, Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { ArrowRight, MoreHorizontal } from 'lucide-react'
import dayjs from 'dayjs'
import type { MigrationTask } from '@/types/migration'
import { StatusBadge } from '@/components/common/StatusBadge'
import {
  batchBusy,
  formatRows,
  modeLabels,
  phaseLabels,
  resultLabel,
  progressBarClass,
} from './migrationMeta'

interface MigrationTaskTableProps {
  tasks: MigrationTask[]
  selected: string[]
  onSelect: (ids: string[]) => void
  loading?: boolean
  deletePendingId?: string
  emptyState?: ReactNode
  onDelete: (task: MigrationTask) => void
  onExecute: (task: MigrationTask, action: 'retry' | 'rerun') => void
  onOpenDetail: (task: MigrationTask) => void
}

export function MigrationTaskTable({
  tasks,
  selected,
  onSelect,
  loading,
  deletePendingId,
  emptyState,
  onDelete,
  onExecute,
  onOpenDetail,
}: MigrationTaskTableProps) {
  const columns: ColumnsType<MigrationTask> = [
    {
      title: '任务',
      key: 'name',
      width: 300,
      render: (_, record) => (
        <div className="min-w-0 leading-4">
          <button
            type="button"
            className="block max-w-full truncate text-left font-medium text-ink transition-colors hover:text-accent"
            onClick={() => onOpenDetail(record)}
          >
            {record.name}
          </button>
          <div className="mt-1 flex items-center gap-1 truncate font-mono text-2xs text-ink-3">
            <span className="truncate">{record.sourceName}</span>
            <ArrowRight size={10} className="shrink-0" />
            <span className="truncate">{record.targetName}</span>
            <span className="shrink-0 text-ink-3">·</span>
            <span className="shrink-0">{record.id}</span>
          </div>
        </div>
      ),
    },
    {
      title: '模式',
      key: 'mode',
      width: 72,
      render: (_, record) => (
        <Tag
          bordered={false}
          color={record.mode === 'full' ? 'teal' : 'blue'}
          className="!m-0 !text-2xs"
        >
          {modeLabels[record.mode]}
        </Tag>
      ),
    },
    {
      title: '对象',
      key: 'tableCount',
      width: 64,
      render: (_, record) => (
        <span className="font-mono text-xs text-ink-2">{record.tableCount}</span>
      ),
    },
    {
      title: '进度',
      key: 'progress',
      width: 190,
      render: (_, record) => (
        <div>
          <div className="flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-hover">
              <div
                className={`h-full rounded-full transition-[width] duration-500 ${progressBarClass(record.status)}`}
                style={{ width: `${record.progress}%` }}
              />
            </div>
            <span className="w-9 shrink-0 text-right font-mono text-2xs text-ink-2">
              {record.progress}%
            </span>
          </div>
          <div className="mt-1 truncate text-2xs text-ink-3">
            {record.cleaningStatus && record.status === 'failed' && record.cleaningStatus !== 'pending'
              ? '数据已迁移' : phaseLabels[record.phase]} ·{' '}
            <span className="font-mono">
              {formatRows(record.copiedRows)} / {formatRows(record.totalRows)}
            </span>
          </div>
        </div>
      ),
    },
    {
      title: '状态',
      key: 'status',
      width: 88,
      render: (_, record) => <StatusBadge status={record.status} label={resultLabel(record)} />,
    },
    {
      title: '更新',
      key: 'updatedAt',
      width: 96,
      render: (_, record) => (
        <span className="font-mono text-2xs text-ink-3">
          {dayjs(record.updatedAt).format('MM-DD HH:mm')}
        </span>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 204,
      render: (_, record) => {
        return (
          <div className="flex items-center gap-1">
            <Button size="small" type="text" onClick={() => onOpenDetail(record)}>
              详情
            </Button>
            {['success','failed','warning','cancelled'].includes(record.status) && record.cleaningStatus !== 'unknown' && (
              <Button size="small" type="link" onClick={() => onExecute(record, record.cleaningStatus === 'failed' ? 'retry' : 'rerun')}>
                {record.cleaningStatus === 'failed' ? '仅重试清洗' : '再次执行'}
              </Button>
            )}
            <Dropdown
              trigger={['click']}
              menu={{
                items: [
                  {
                    key: 'delete',
                    label: '删除任务',
                    danger: true,
                    disabled: batchBusy(record) || Boolean(deletePendingId),
                  },
                ],
                onClick: ({ key }) => {
                  if (key === 'delete') onDelete(record)
                },
              }}
            >
              <Button
                size="small"
                type="text"
                aria-label={`更多操作 ${record.name}`}
                icon={<MoreHorizontal size={14} />}
              />
            </Dropdown>
          </div>
        )
      },
    },
  ]

  return (
    <Table<MigrationTask>
      rowKey="id"
      size="small"
      tableLayout="fixed"
      rowSelection={{
        selectedRowKeys: selected,
        onChange: keys => onSelect(keys.map(String)),
        getCheckboxProps: task => ({ disabled: batchBusy(task), 'aria-label': '选择任务 ' + task.name }),
      }}
      columns={columns}
      dataSource={tasks}
      loading={loading}
      pagination={false}
      scroll={{ x: 1026 }}
      locale={{ emptyText: emptyState }}
      rowClassName="align-top"
    />
  )
}
