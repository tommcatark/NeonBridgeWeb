import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createValidationRun,
  getValidationRun,
  listValidationRuns,
} from '@/services/api/validationApi'
import type { ValidationMode } from '@/types/validation'

export const validationKeys = {
  all: ['validation'] as const,
  list: () => [...validationKeys.all, 'list'] as const,
  detail: (id: string) => [...validationKeys.all, 'detail', id] as const,
}

export function useValidationRuns() {
  return useQuery({
    queryKey: validationKeys.list(),
    queryFn: listValidationRuns,
    refetchInterval: (query) =>
      query.state.data?.some((run) => run.status === 'pending' || run.status === 'running') ? 2000 : false,
  })
}

export function useValidationRun(id?: string) {
  return useQuery({
    queryKey: validationKeys.detail(id ?? ''),
    queryFn: () => getValidationRun(id!),
    enabled: Boolean(id),
    refetchInterval: (query) =>
      query.state.data?.status === 'pending' || query.state.data?.status === 'running' ? 1500 : false,
  })
}

export function useValidationMutations() {
  const queryClient = useQueryClient()
  const start = useMutation({
    mutationFn: ({ taskId, mode }: { taskId: string; mode: ValidationMode }) =>
      createValidationRun(taskId, mode),
    onSuccess: (run) => {
      void queryClient.invalidateQueries({ queryKey: validationKeys.all })
      queryClient.setQueryData(validationKeys.detail(run.id), run)
    },
  })
  return { start }
}
