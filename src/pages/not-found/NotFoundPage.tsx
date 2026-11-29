import { Link } from 'react-router-dom'
import { ArrowLeft, Compass } from 'lucide-react'

export default function NotFoundPage() {
  return (
    <div className="flex h-full items-center justify-center px-6 py-16">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-surface text-ink-3">
          <Compass size={20} />
        </div>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-ink">页面不存在</h1>
        <p className="mt-1.5 text-sm text-ink-3">
          请求的路径未在路由表中注册，请从左侧导航重新进入。
        </p>
        <Link
          to="/"
          className="mt-5 inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-sm font-medium text-white transition-opacity hover:opacity-90"
        >
          <ArrowLeft size={13} />
          返回工作台
        </Link>
      </div>
    </div>
  )
}
