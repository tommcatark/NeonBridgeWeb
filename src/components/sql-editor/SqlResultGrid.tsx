import { Table } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import type { QueryResult } from '@/types/sql'

interface RowRecord {
  index: number
  values: QueryResult['rows'][number]
}

export function SqlResultGrid({ result }: { result: QueryResult }) {
  const columns: ColumnsType<RowRecord> = result.columns.map((column) => ({
    title: (
      <span className="flex flex-col leading-3">
        <span className="font-mono text-xs text-ink">{column.title}</span>
        <span className="mt-0.5 font-mono text-2xs font-normal text-ink-3">{column.dataType}</span>
      </span>
    ),
    dataIndex: ['values', column.key],
    key: column.key,
    width: Math.max(120, Math.min(240, column.title.length * 12 + 60)),
    render: (value: string | number | boolean | null) => {
      if (value === null || value === undefined) {
        return <span className="font-mono text-2xs italic text-ink-3">NULL</span>
      }
      const text = String(value)
      return (
        <span className="mono block max-w-[320px] truncate text-ink-2" title={text}>
          {text}
        </span>
      )
    },
  }))

  const dataSource = result.rows.map((values, index) => ({ index, values }))

  return (
    <Table<RowRecord>
      rowKey="index"
      size="small"
      columns={columns}
      dataSource={dataSource}
      scroll={{ x: 'max-content' }}
      locale={{ emptyText: '查询返回 0 行' }}
      pagination={{
        pageSize: 50,
        size: 'small',
        showSizeChanger: false,
        showTotal: (total) => `${total} 行`,
      }}
    />
  )
}
