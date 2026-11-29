import type { ThemeConfig } from 'antd'
import { theme as antdTheme } from 'antd'
import type { ResolvedTheme } from '@/types/common'

/** Semantic palette shared by charts, badges and inline indicators. */
export const statusColors = {
  success: '#16A34A',
  warning: '#D97706',
  danger: '#DC2626',
  running: '#2563EB',
  idle: '#94A3B8',
} as const

export const statusColorsDark = {
  success: '#22C55E',
  warning: '#F59E0B',
  danger: '#F87171',
  running: '#60A5FA',
  idle: '#64748B',
} as const

export const chartPalette = [
  '#0D9488',
  '#2563EB',
  '#7C3AED',
  '#D97706',
  '#DB2777',
  '#0891B2',
] as const

export const layoutMetrics = {
  sidebarWidth: 236,
  sidebarCollapsedWidth: 64,
  topbarHeight: 52,
  contentPadding: 20,
} as const

const fontFamily =
  'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif'

export function createAntdTheme(mode: ResolvedTheme): ThemeConfig {
  const isDark = mode === 'dark'

  return {
    algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      colorPrimary: '#0D9488',
      colorInfo: '#0D9488',
      colorSuccess: isDark ? '#22C55E' : '#16A34A',
      colorWarning: isDark ? '#F59E0B' : '#D97706',
      colorError: isDark ? '#F87171' : '#DC2626',
      colorBgBase: isDark ? '#0B0E11' : '#FFFFFF',
      colorBgContainer: isDark ? '#111519' : '#FFFFFF',
      colorBgElevated: isDark ? '#151A1F' : '#FFFFFF',
      colorBorder: isDark ? '#21282F' : '#E4E8ED',
      colorBorderSecondary: isDark ? '#1A2027' : '#EDF0F3',
      colorText: isDark ? '#E6ECF3' : '#0F1720',
      colorTextSecondary: isDark ? '#9EAAB6' : '#475569',
      colorTextTertiary: isDark ? '#6F7A86' : '#80909A',
      colorTextQuaternary: isDark ? '#4B555F' : '#ADB7C1',
      fontFamily,
      fontSize: 13,
      borderRadius: 6,
      borderRadiusLG: 8,
      borderRadiusSM: 4,
      controlHeight: 32,
      controlHeightSM: 26,
      controlHeightLG: 36,
      lineWidth: 1,
      wireframe: false,
    },
    components: {
      Button: {
        primaryShadow: 'none',
        defaultShadow: 'none',
        dangerShadow: 'none',
        fontWeight: 500,
        paddingInline: 12,
        defaultBorderColor: isDark ? '#2A333C' : '#DDE2E8',
      },
      Input: {
        activeShadow: 'none',
        paddingInline: 10,
      },
      Select: {
        optionSelectedBg: isDark ? '#16302D' : '#ECFDFA',
      },
      Table: {
        headerBg: isDark ? '#151A1F' : '#F8FAFB',
        headerSplitColor: 'transparent',
        rowHoverBg: isDark ? '#161C22' : '#F6F8FA',
        cellPaddingBlock: 9,
        cellPaddingInline: 12,
        borderColor: isDark ? '#21282F' : '#EDF0F3',
        fontSize: 12,
      },
      Card: {
        paddingLG: 16,
        headerHeight: 42,
      },
      Tabs: {
        horizontalItemPadding: '8px 0',
        horizontalMargin: '0 0 12px 0',
        titleFontSize: 13,
      },
      Tooltip: {
        colorBgSpotlight: isDark ? '#222B33' : '#0F1720',
      },
      Modal: {
        titleFontSize: 15,
      },
      Menu: {
        itemHeight: 32,
        itemBorderRadius: 6,
      },
    },
  }
}
