export function MockTag({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border border-warning/30 bg-warning/10 px-1.5 py-px text-2xs font-medium text-warning ${className}`}
      title="当前为前端 Mock 演示数据，不代表真实数据库状态"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-warning" />
      Mock 数据
    </span>
  )
}

export function LiveTag({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border border-success/30 bg-success/10 px-1.5 py-px text-2xs font-medium text-success ${className}`}
      title="当前数据由后端 API 返回，已连接真实服务"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-success" />
      真实后端
    </span>
  )
}
