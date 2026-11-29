import { apiClient } from './client'
import type { SystemSettings, SystemSettingsDraft } from '@/types/settings'

export function getSettings(): Promise<SystemSettings> {
  return apiClient.get<SystemSettings>('/settings')
}

export function updateSettings(draft: SystemSettingsDraft): Promise<SystemSettings> {
  return apiClient.put<SystemSettings>('/settings', draft)
}
