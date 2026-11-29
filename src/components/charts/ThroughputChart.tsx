import { useMemo } from 'react'
import type { EChartsOption } from 'echarts'
import type { ThroughputPoint } from '@/types/dashboard'
import { useTheme } from '@/hooks/useTheme'
import { EChart } from './EChart'

export function ThroughputChart({ data }: { data: ThroughputPoint[] }) {
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'

  const option = useMemo<EChartsOption>(() => {
    const axisColor = isDark ? '#6F7A86' : '#80909A'
    const splitColor = isDark ? '#1E262D' : '#EDF0F3'
    return {
      animationDuration: 400,
      grid: { left: 52, right: 48, top: 32, bottom: 26 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: isDark ? '#1A2129' : '#FFFFFF',
        borderColor: isDark ? '#2A333C' : '#E4E8ED',
        textStyle: { color: isDark ? '#E6ECF3' : '#0F1720', fontSize: 11 },
        valueFormatter: (value) => Number(value).toLocaleString('zh-CN'),
      },
      legend: {
        top: 0,
        right: 0,
        itemWidth: 10,
        itemHeight: 6,
        icon: 'roundRect',
        textStyle: { color: axisColor, fontSize: 11 },
      },
      xAxis: {
        type: 'category',
        data: data.map((point) => point.label),
        boundaryGap: false,
        axisLine: { lineStyle: { color: splitColor } },
        axisTick: { show: false },
        axisLabel: { color: axisColor, fontSize: 10, fontFamily: 'JetBrains Mono, monospace' },
      },
      yAxis: [
        {
          type: 'value',
          name: '行/秒',
          nameTextStyle: { color: axisColor, fontSize: 10 },
          axisLabel: {
            color: axisColor,
            fontSize: 10,
            formatter: (value: number) => `${Math.round(value / 1000)}k`,
          },
          splitLine: { lineStyle: { color: splitColor } },
        },
        {
          type: 'value',
          name: 'GB',
          nameTextStyle: { color: axisColor, fontSize: 10 },
          axisLabel: { color: axisColor, fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: '迁移行速率',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 5,
          showSymbol: false,
          data: data.map((point) => point.rowsPerSecond),
          lineStyle: { width: 2, color: '#0D9488' },
          itemStyle: { color: '#0D9488' },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: isDark ? 'rgba(45,212,191,0.28)' : 'rgba(13,148,136,0.20)' },
                { offset: 1, color: 'rgba(13,148,136,0)' },
              ],
            },
          },
        },
        {
          name: '迁移数据量',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          symbol: 'circle',
          symbolSize: 5,
          showSymbol: false,
          data: data.map((point) => point.gigabytes),
          lineStyle: { width: 1.6, type: 'dashed', color: '#2563EB' },
          itemStyle: { color: '#2563EB' },
        },
      ],
    }
  }, [data, isDark])

  return <EChart option={option} height={252} ariaLabel="近 7 天迁移行速率与数据量趋势图" />
}
