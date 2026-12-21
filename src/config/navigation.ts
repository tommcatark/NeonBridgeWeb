import {
  Activity,
  Brush,
  ArrowRightLeft,
  Database,
  DatabaseZap,
  LayoutDashboard,
  PlugZap,
  ScrollText,
  Settings,
  ShieldCheck,
  SquareTerminal,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  key: string
  label: string
  path: string
  icon: LucideIcon
  description: string
}

export interface NavGroup {
  key: string
  label: string
  items: NavItem[]
}

export const navigationGroups: NavGroup[] = [
  {
    key: 'overview',
    label: '概览',
    items: [
      {
        key: 'dashboard',
        label: '工作台',
        path: '/',
        icon: LayoutDashboard,
        description: '工作空间总览、迁移健康度与近期动态',
      },
    ],
  },
  {
    key: 'database',
    label: '数据库',
    items: [
      {
        key: 'connections',
        label: '连接管理',
        path: '/connections',
        icon: PlugZap,
        description: '管理 PostgreSQL 和 Neon 连接及默认迁移用途',
      },
      {
        key: 'browser',
        label: '数据库浏览器',
        path: '/browser',
        icon: Database,
        description: '浏览 schema、表结构与索引信息',
      },
      {
        key: 'sql',
        label: '数据查询',
        path: '/sql',
        icon: SquareTerminal,
        description: '只读查询 PostgreSQL 数据与结果',
      },
      {
        key: 'data-operations',
        label: '数据操作',
        path: '/data-operations',
        icon: DatabaseZap,
        description: '保存并执行数据库写入组件',
      },
    ],
  },
  {
    key: 'migration',
    label: '迁移',
    items: [
      {
        key: 'migrations',
        label: '迁移任务',
        path: '/migrations',
        icon: ArrowRightLeft,
        description: '选择源表或查询，配置目标表、字段映射和写入策略',
      },
      {
        key: 'cleaning',
        label: '数据清洗',
        path: '/cleaning',
        icon: Brush,
        description: '在一个数据库中预览并执行清洗 SQL',
      },
      {
        key: 'monitor',
        label: '迁移监控',
        path: '/monitor',
        icon: Activity,
        description: '实时进度、吞吐速率与失败重试',
      },
      {
        key: 'validation',
        label: '数据校验',
        path: '/validation',
        icon: ShieldCheck,
        description: '行数比对、抽样校验与一致性报告',
      },
    ],
  },
  {
    key: 'operations',
    label: '运维',
    items: [
      {
        key: 'logs',
        label: '执行日志',
        path: '/logs',
        icon: ScrollText,
        description: '按任务与级别检索执行事件',
      },
      {
        key: 'settings',
        label: '系统设置',
        path: '/settings',
        icon: Settings,
        description: '工作空间、外观与 API 接入配置',
      },
    ],
  },
]

export const navigationItems: NavItem[] = navigationGroups.flatMap((group) => group.items)

export function findNavItem(pathname: string): NavItem | undefined {
  return navigationItems.find((item) =>
    item.path === '/' ? pathname === '/' : pathname.startsWith(item.path),
  )
}
