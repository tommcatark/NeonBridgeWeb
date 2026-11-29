import type { ValidationMode } from '@/types/validation'

export const validationModeLabels: Record<ValidationMode, string> = {
  row_count: '行数比对',
  primary_key: '主键比对',
  sample: '抽样校验',
  checksum: '校验和比对',
  full: '全量校验',
}

export const validationModeDescriptions: Record<ValidationMode, string> = {
  row_count: '对比源端与目标端的表行数，速度最快',
  primary_key: '比对主键集合差异，定位缺失或多出的记录',
  sample: '对比两端按内容稳定排序后的前 100 行，并比较总行数',
  checksum: '计算聚合校验和，确认数据内容整体一致',
  full: '逐行比对行数与内容，精度最高、耗时最长',
}

export const validationModeOptions: ValidationMode[] = [
  'row_count',
  'primary_key',
  'sample',
  'checksum',
  'full',
]
