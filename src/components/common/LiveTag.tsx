export function LiveTag({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border border-success/30 bg-success/10 px-1.5 py-px text-2xs font-medium text-success ${className}`}
      title="数据来源为后端 API"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-success" />
      真实后端
    </span>
  )
}
