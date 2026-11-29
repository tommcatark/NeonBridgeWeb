export type ThemeMode = 'light' | 'dark' | 'system'

export type ResolvedTheme = 'light' | 'dark'

/** Generic lifecycle used by connections, migration jobs and validation runs. */
export type LifecycleStatus =
  | 'idle'
  | 'pending'
  | 'running'
  | 'paused'
  | 'success'
  | 'warning'
  | 'failed'
  | 'cancelled'

export interface PageMeta {
  title: string
  description?: string
}
