import { useMemo } from 'react'
import type { EChartsOption } from 'echarts'
import dayjs from 'dayjs'
import type { MigrationProgressPoint } from '@/types/migration'
import { useTheme } from '@/hooks/useTheme'
import { EChart } from './EChart'

export function MigrationSpeedChart({
  data,
  height = 224,
}: {
  data: MigrationProgressPoint[]
  height?: number
}) {
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'

  const option = useMemo<EChartsOption>(() => {
    const axisColor = isDark ? '#6F7A86' : '#80909A'
    const splitColor = isDark ? '#1E262D' : '#EDF0F3'
    const hasBandwidth = data.some((point) => point.megabytesPerSecond !== undefined)
    return {
      animationDuration: 320,
      grid: { left: 50, right: 46, top: 30, bottom: 24 },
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
        boundaryGap: false,
        data: data.map((point) => dayjs(point.at).format('HH:mm:ss')),
        axisLine: { lineStyle: { color: splitColor } },
        axisTick: { show: false },
        axisLabel: {
          color: axisColor,
          fontSize: 10,
          fontFamily: 'JetBrains Mono, monospace',
          hideOverlap: true,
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
            formatter: (value: number) =>
              value >= 1000 ? `${(value / 1000).toFixed(1)}k` : String(value),
          },
          splitLine: { lineStyle: { color: splitColor } },
        },
        {
          type: 'value',
          name: 'MB/s',
          show: hasBandwidth,
          nameTextStyle: { color: axisColor, fontSize: 10 },
          axisLabel: { color: axisColor, fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: '写入速率',
          type: 'line',
          smooth: true,
          showSymbol: true,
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
                { offset: 0, color: isDark ? 'rgba(45,212,191,0.26)' : 'rgba(13,148,136,0.18)' },
                { offset: 1, color: 'rgba(13,148,136,0)' },
              ],
            },
          },
        },
        ...(hasBandwidth ? [{
          name: '吞吐带宽',
          type: 'line' as const,
          yAxisIndex: 1,
          smooth: true,
          showSymbol: false,
          data: data.map((point) => point.megabytesPerSecond ?? '-'),
          lineStyle: { width: 1.5, type: 'dashed' as const, color: '#2563EB' },
          itemStyle: { color: '#2563EB' },
        }] : []),
      ],
    }
  }, [data, isDark])

  return <EChart option={option} height={height} ariaLabel="迁移写入速率与吞吐带宽实时趋势图" />
}
