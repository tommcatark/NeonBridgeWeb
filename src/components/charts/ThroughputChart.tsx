import { useMemo } from 'react'
import type { EChartsOption } from 'echarts'
import dayjs from 'dayjs'
import type { ThroughputPoint } from '@/types/dashboard'
import type { MigrationProgressPoint } from '@/types/migration'
import { useTheme } from '@/hooks/useTheme'
import { EChart } from './EChart'

type ThroughputChartProps =
  | { variant: 'weekly'; data: ThroughputPoint[]; height?: number }
  | { variant: 'live'; data: MigrationProgressPoint[]; height?: number }

export function ThroughputChart({ variant, data, height }: ThroughputChartProps) {
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'
  const live = variant === 'live'

  const option = useMemo<EChartsOption>(() => {
    const axisColor = isDark ? '#6F7A86' : '#80909A'
    const splitColor = isDark ? '#1E262D' : '#EDF0F3'
    const labels = live
      ? data.map(point => dayjs(point.at).format('HH:mm:ss'))
      : data.map(point => point.label)
    const secondary = live
      ? data.map(point => point.megabytesPerSecond ?? '-')
      : data.map(point => point.gigabytes)
    const showSecondary = !live || secondary.some(value => value !== '-')
    const symbols = live ? {} : { symbol: 'circle', symbolSize: 5 }
    const areaColor = live
      ? (isDark ? 'rgba(45,212,191,0.26)' : 'rgba(13,148,136,0.18)')
      : (isDark ? 'rgba(45,212,191,0.28)' : 'rgba(13,148,136,0.20)')
    return {
      animationDuration: live ? 320 : 400,
      grid: live
        ? { left: 50, right: 46, top: 30, bottom: 24 }
        : { left: 52, right: 48, top: 32, bottom: 26 },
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
        data: labels,
        boundaryGap: false,
        axisLine: { lineStyle: { color: splitColor } },
        axisTick: { show: false },
        axisLabel: {
          color: axisColor, fontSize: 10, fontFamily: 'JetBrains Mono, monospace', hideOverlap: live,
        },
      },
      yAxis: [
        {
          type: 'value',
          name: '行/秒',
          nameTextStyle: { color: axisColor, fontSize: 10 },
          axisLabel: {
            color: axisColor,
            fontSize: 10,
            formatter: (value: number) => {
              if (!live) return `${Math.round(value / 1000)}k`
              return value >= 1000 ? `${(value / 1000).toFixed(1)}k` : String(value)
            },
          },
          splitLine: { lineStyle: { color: splitColor } },
        },
        {
          type: 'value',
          name: live ? 'MB/s' : 'GB',
          show: showSecondary,
          nameTextStyle: { color: axisColor, fontSize: 10 },
          axisLabel: { color: axisColor, fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: live ? '写入速率' : '迁移行速率',
          type: 'line',
          smooth: true,
          ...symbols,
          showSymbol: live,
          data: data.map(point => point.rowsPerSecond),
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
                { offset: 0, color: areaColor },
                { offset: 1, color: 'rgba(13,148,136,0)' },
              ],
            },
          },
        },
        ...(showSecondary ? [{
          name: live ? '吞吐带宽' : '迁移数据量',
          type: 'line' as const,
          yAxisIndex: 1,
          smooth: true,
          ...symbols,
          showSymbol: false,
          data: secondary,
          lineStyle: { width: live ? 1.5 : 1.6, type: 'dashed' as const, color: '#2563EB' },
          itemStyle: { color: '#2563EB' },
        }] : []),
      ],
    }
  }, [data, isDark, live])

  return (
    <EChart
      option={option}
      height={height ?? (live ? 224 : 252)}
      ariaLabel={live ? '迁移写入速率与吞吐带宽实时趋势图' : '近 7 天迁移行速率与数据量趋势图'}
    />
  )
}
