import { useRef, useState } from 'react'
import { App, Dropdown, Pagination } from 'antd'
import type { QueryResult } from '@/types/sql'
import { formatBeijingTimestamp } from './queryTime'

const PAGE_SIZE = 50

export function SqlResultGrid({ result }: { result: QueryResult }) {
  const { message } = App.useApp()
  const viewport = useRef<HTMLDivElement>(null)
  const [page, setPage] = useState(1)
  const [target, setTarget] = useState<{ title: string; value?: string }>({ title: '' })
  const start = (page - 1) * PAGE_SIZE

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      message.success('已复制到剪贴板')
    } catch {
      message.error('复制失败，请检查浏览器剪贴板权限')
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div ref={viewport} className="min-h-0 flex-1 overflow-auto">
        <Dropdown
          trigger={['contextMenu']}
          menu={{
            items: [
              ...(target.value === undefined ? [] : [{ key: 'cell', label: '复制单元格' }]),
              { key: 'column', label: '复制字段名' },
              { key: 'all', label: '复制所有字段名' },
            ],
            onClick: ({ key }) => {
              if (key === 'cell' && target.value !== undefined) void copy(target.value)
              if (key === 'column') void copy(target.title)
              if (key === 'all') void copy(result.columns.map((column) => column.title).join(' '))
            },
          }}
        >
          <table className="mono w-max min-w-full border-separate border-spacing-0 text-left" aria-label="查询结果">
            <thead>
              <tr>
                {result.columns.map(({ key, title }) => (
                  <th
                    key={key}
                    scope="col"
                    className="sticky top-0 z-10 min-w-[120px] whitespace-nowrap border-b border-line bg-surface-2 px-3 py-2 font-medium text-ink"
                    onContextMenu={() => setTarget({ title })}
                  >
                    {title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.rows.slice(start, start + PAGE_SIZE).map((row, index) => (
                <tr key={start + index} className="hover:bg-hover">
                  {result.columns.map(({ key, title, dataType }) => {
                    const value = row[key]
                    const raw = value == null ? 'NULL' : String(value)
                    const text = typeof value === 'string' && /^timestamp(tz| with(out)? time zone)?$/i.test(dataType)
                      ? formatBeijingTimestamp(raw)
                      : raw
                    return (
                      <td
                        key={key}
                        className="border-b border-line px-3 py-2 text-ink-2"
                        onContextMenu={() => setTarget({ title, value: raw })}
                      >
                        {value == null ? (
                          <span className="text-2xs italic text-ink-3">NULL</span>
                        ) : (
                          <span className="block max-w-[320px] truncate" title={text}>{text}</span>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </Dropdown>
        {!result.rows.length && <p className="py-6 text-center text-xs text-ink-3">查询返回 0 行</p>}
      </div>
      <Pagination
        className="shrink-0 border-t border-line px-3 py-2"
        align="end"
        size="small"
        current={page}
        total={result.rows.length}
        pageSize={PAGE_SIZE}
        showSizeChanger={false}
        showTotal={(total) => `${total} 行`}
        onChange={(next) => {
          setPage(next)
          viewport.current?.scrollTo({ top: 0 })
        }}
      />
    </div>
  )
}
