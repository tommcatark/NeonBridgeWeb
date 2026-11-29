import { ConfigProvider, App as AntdApp } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import { RouterProvider } from 'react-router-dom'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import { router } from '@/router'
import { useTheme } from '@/hooks/useTheme'
import { createAntdTheme } from '@/theme/antdTheme'

dayjs.locale('zh-cn')

export default function App() {
  const { resolvedTheme } = useTheme()

  return (
    <ConfigProvider locale={zhCN} theme={createAntdTheme(resolvedTheme)}>
      <AntdApp className="h-full" message={{ maxCount: 3, duration: 2.5 }}>
        <RouterProvider router={router} />
      </AntdApp>
    </ConfigProvider>
  )
}
