export interface SchemaInfo {
  name: string
  tableCount: number
}

export interface TableSummary {
  schema: string
  name: string
  estimatedRows: number
  sizePretty: string
  kind: 'table' | 'view'
  comment?: string
}

export interface ColumnInfo {
  name: string
  dataType: string
  nullable: boolean
  defaultValue?: string
  isPrimaryKey: boolean
  comment?: string
}

export interface IndexInfo {
  name: string
  definition: string
  unique: boolean
}

export interface ConstraintInfo {
  name: string
  type: 'PRIMARY KEY' | 'FOREIGN KEY' | 'UNIQUE' | 'CHECK'
  definition: string
}

export interface TableDetail extends TableSummary {
  owner: string
  columns: ColumnInfo[]
  indexes: IndexInfo[]
  constraints: ConstraintInfo[]
  ddl: string
}

export interface DatabaseCatalog {
  connectionId: string
  database: string
  serverVersion: string
  schemas: SchemaInfo[]
  tables: TableSummary[]
}
