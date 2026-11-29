import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getSettings, updateSettings } from '@/services/api/settingsApi'
import type { SystemSettingsDraft } from '@/types/settings'

export const settingsKeys = {
  all: ['settings'] as const,
}

export function useSettings() {
  return useQuery({
    queryKey: settingsKeys.all,
    queryFn: getSettings,
  })
}

export function useSettingsMutations() {
  const queryClient = useQueryClient()
  const save = useMutation({
    mutationFn: (draft: SystemSettingsDraft) => updateSettings(draft),
    onSuccess: (settings) => {
      queryClient.setQueryData(settingsKeys.all, settings)
    },
  })
  return { save }
}
