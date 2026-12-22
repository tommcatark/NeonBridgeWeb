import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createConnection,
  deleteConnection,
  listConnections,
  testConnection,
  updateConnection,
} from '@/services/api/connectionApi'
import type { ConnectionDraft } from '@/types/connection'

export const connectionKeys = {
  all: ['connections'] as const,
  list: () => [...connectionKeys.all, 'list'] as const,
}

export function useConnections() {
  return useQuery({
    queryKey: connectionKeys.list(),
    queryFn: listConnections,
  })
}

export function useConnectionMutations() {
  const queryClient = useQueryClient()
  const invalidate = () => Promise.all(
    [connectionKeys.all, ['dashboard'], ['catalog'], ['table-detail']].map((queryKey) =>
      queryClient.invalidateQueries({ queryKey }),
    ),
  )

  const create = useMutation({
    mutationFn: (draft: ConnectionDraft) => createConnection(draft),
    onSuccess: invalidate,
  })
  const update = useMutation({
    mutationFn: ({ id, draft }: { id: string; draft: ConnectionDraft }) =>
      updateConnection(id, draft),
    onSuccess: invalidate,
  })
  const remove = useMutation({
    mutationFn: (id: string) => deleteConnection(id),
    onSuccess: invalidate,
  })
  const test = useMutation({
    mutationFn: (id: string) => testConnection(id),
    onSuccess: invalidate,
  })

  return { create, update, remove, test }
}
