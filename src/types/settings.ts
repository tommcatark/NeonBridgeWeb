export interface SystemSettings {
  workspaceName: string
  defaultBatchSize: number
  statementTimeoutSeconds: number
  logRetentionDays: number
  updatedAt: string | null
}

export type SystemSettingsDraft = Omit<SystemSettings, 'updatedAt'>
