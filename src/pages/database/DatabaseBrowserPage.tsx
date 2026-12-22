import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Select } from 'antd'
import { PageHeader } from '@/components/common/PageHeader'
import { LiveTag } from '@/components/common/LiveTag'
import { DatabaseObjectTree, tableKey } from '@/components/database/DatabaseObjectTree'
import { TableDetailPanel } from '@/components/database/TableDetailPanel'
import { useCatalog, useTableDetail } from '@/hooks/useDatabase'
import { useConnections } from '@/hooks/useConnections'
import { useConnectionStore } from '@/stores/useConnectionStore'
import { useSqlStore } from '@/stores/useSqlStore'
import type { TableDetail, TableSummary } from '@/types/database'

export default function DatabaseBrowserPage() {
  const navigate = useNavigate()
  const activeSourceId = useConnectionStore((state) => state.activeSourceId)
  const addTab = useSqlStore((state) => state.addTab)
  const setSqlConnectionId = useSqlStore((state) => state.setConnectionId)
  const { data: connections = [], isLoading: connectionsLoading } = useConnections()
  const [connectionId, setConnectionId] = useState(activeSourceId ?? '')
  const [keyword, setKeyword] = useState('')
  const [selectedKey, setSelectedKey] = useState<string>()

  // 真实连接列表加载后，旧的持久化 id 可能已失效，回退到当前生效的连接。
  useEffect(() => {
    if (connectionsLoading || connections.length === 0) return
    if (connections.some((connection) => connection.id === connectionId)) return
    const fallback =
      activeSourceId && connections.some((connection) => connection.id === activeSourceId)
        ? activeSourceId
        : connections[0].id
    setConnectionId(fallback)
    setSelectedKey(undefined)
  }, [activeSourceId, connections, connectionsLoading, connectionId])

  const currentId = connections.find((item) => item.id === connectionId)?.id
  const catalogQuery = useCatalog(currentId)
  const catalog = catalogQuery.data
  const selectedTable = catalog?.tables.find((table) => tableKey(table) === selectedKey)
  const detailQuery = useTableDetail(connectionId, selectedTable?.schema, selectedTable?.name)

  useEffect(() => {
    if (!catalog) return
    if (!catalog.tables.some((table) => tableKey(table) === selectedKey)) {
      setSelectedKey(catalog.tables[0] ? tableKey(catalog.tables[0]) : undefined)
    }
  }, [catalog, selectedKey])

  const selectTable = (table: TableSummary) => setSelectedKey(tableKey(table))

  const quote = (name: string) => '"' + name.replaceAll('"', '""') + '"'
  const openInSql = (detail: TableDetail) => {
    setSqlConnectionId(connectionId)
    addTab({
      title: detail.name,
      sql: `SELECT *\nFROM ${quote(detail.schema)}.${quote(detail.name)}\nLIMIT 100;`,
    })
    navigate('/sql')
  }

  return (
    <div className="flex min-h-full flex-col px-3 py-3 sm:px-5 sm:py-4 lg:h-full lg:min-h-0">
      <PageHeader
        title="数据库浏览器"
        description="按 schema 浏览表、字段、索引与约束，并查看对象 DDL"
        badge={<LiveTag />}
        actions={
          <Select
            value={currentId}
            placeholder="请选择连接"
            loading={connectionsLoading}
            onChange={(value) => {
              setConnectionId(value)
              setSelectedKey(undefined)
              setKeyword('')
            }}
            showSearch
            optionFilterProp="label"
            className="w-[250px]"
            aria-label="选择数据库连接"
            options={connections.map((connection) => ({
              value: connection.id,
              label: `${connection.name} · ${connection.database}`,
            }))}
          />
        }
      />

      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <DatabaseObjectTree
          catalog={catalog}
          loading={catalogQuery.isLoading}
          refreshing={catalogQuery.isRefetching}
          error={catalogQuery.error}
          keyword={keyword}
          selectedKey={selectedKey}
          onKeywordChange={setKeyword}
          onSelect={selectTable}
          onRefresh={() => currentId && void catalogQuery.refetch()}
        />
        <TableDetailPanel
          detail={detailQuery.data}
          loading={detailQuery.isLoading}
          refreshing={detailQuery.isRefetching}
          error={detailQuery.error}
          onRefresh={() => selectedTable && void detailQuery.refetch()}
          onOpenSql={openInSql}
        />
      </div>
    </div>
  )
}
