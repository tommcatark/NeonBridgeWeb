import { lazy, Suspense } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import DashboardPage from '@/pages/dashboard/DashboardPage'
import ConnectionsPage from '@/pages/connections/ConnectionsPage'
import DatabaseBrowserPage from '@/pages/database/DatabaseBrowserPage'
import CleaningPage from '@/pages/cleaning/CleaningPage'
import DataOperationsPage from '@/pages/data-operations/DataOperationsPage'
import MigrationsPage from '@/pages/migrations/MigrationsPage'
import MonitoringPage from '@/pages/monitoring/MonitoringPage'
import ValidationPage from '@/pages/validation/ValidationPage'
import LogsPage from '@/pages/logs/LogsPage'
import SettingsPage from '@/pages/settings/SettingsPage'
import NotFoundPage from '@/pages/not-found/NotFoundPage'

const SqlWorkspacePage = lazy(() => import('@/pages/sql-workspace/SqlWorkspacePage'))

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'connections', element: <ConnectionsPage /> },
      { path: 'browser', element: <DatabaseBrowserPage /> },
      { path: 'cleaning', element: <CleaningPage /> },
      { path: 'data-operations', element: <DataOperationsPage /> },
      {
        path: 'sql',
        element: (
          <Suspense
            fallback={
              <div className="flex h-full min-h-[320px] items-center justify-center text-xs text-ink-3">
                正在加载数据查询…
              </div>
            }
          >
            <SqlWorkspacePage />
          </Suspense>
        ),
      },
      { path: 'migrations', element: <MigrationsPage /> },
      { path: 'monitor', element: <MonitoringPage /> },
      { path: 'validation', element: <ValidationPage /> },
      { path: 'logs', element: <LogsPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
