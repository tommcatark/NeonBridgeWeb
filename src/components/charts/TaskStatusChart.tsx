import { useMemo } from 'react'
import type { EChartsOption } from 'echarts'
import type { TaskStatusSlice } from '@/types/dashboard'
import type { LifecycleStatus } from '@/types/common'
import { useTheme } from '@/hooks/useTheme'
import { EChart } from './EChart'

const sliceColors: Record<string, string> = {
  success: '#16A34A',
  running: '#2563EB',
  pending: '#94A3B8',
  paused: '#D97706',
  failed: '#DC2626',
  warning: '#D97706',
  idle: '#94A3B8',
  cancelled: '#94A3B8',
} satisfies Record<LifecycleStatus, string>

const darkSliceColors: Record<string, string> = {
  ...sliceColors,
  success: '#22C55E',
  running: '#60A5FA',
  paused: '#F59E0B',
  failed: '#F87171',
  warning: '#F59E0B',
}

export function TaskStatusChart({ data }: { data: TaskStatusSlice[] }) {
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'

  const option = useMemo<EChartsOption>(
    () => ({
      animationDuration: 400,
      tooltip: {
        trigger: 'item',
        backgroundColor: isDark ? '#1A2129' : '#FFFFFF',
        borderColor: isDark ? '#2A333C' : '#E4E8ED',
        textStyle: { color: isDark ? '#E6ECF3' : '#0F1720', fontSize: 11 },
      },
      legend: {
        orient: 'vertical',
        right: 4,
        top: 'center',
        itemWidth: 8,
        itemHeight: 8,
        icon: 'circle',
        itemGap: 10,
        textStyle: { color: isDark ? '#9EAAB6' : '#475569', fontSize: 11 },
        formatter: (name: string) => {
          const item = data.find((slice) => slice.label === name)
          return `${name}  ${item?.count ?? 0}`
        },
      },
      series: [
        {
          type: 'pie',
          radius: ['58%', '82%'],
          center: ['32%', '50%'],
          avoidLabelOverlap: true,
          itemStyle: {
            borderColor: isDark ? '#111519' : '#FFFFFF',
            borderWidth: 2,
            borderRadius: 3,
          },
          label: { show: false },
          emphasis: { scaleSize: 4 },
          data: data.map((slice) => ({
            name: slice.label,
            value: slice.count,
            itemStyle: { color: (isDark ? darkSliceColors : sliceColors)[slice.status] },
          })),
        },
      ],
    }),
    [data, isDark],
  )

  const summary = data.length
    ? data.map((slice) => `${slice.label} ${slice.count} 个`).join('，')
    : '暂无任务'

  return <EChart option={option} height={176} ariaLabel={`任务状态分布：${summary}`} />
}
