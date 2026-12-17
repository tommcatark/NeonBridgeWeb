const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api'

const useMockByDefault = import.meta.env.VITE_USE_MOCK !== 'false'

/** 模块级开关：未显式配置时跟随全局 `VITE_USE_MOCK`。 */
function moduleMockFlag(value: unknown, fallback: boolean) {
  return value === undefined ? fallback : value !== 'false'
}

/**
 * The frontend never talks to a database directly. Every data operation must go
 * through this service layer so the Java Spring Boot backend can be plugged in
 * by only changing `VITE_API_BASE_URL` and `VITE_USE_MOCK`.
 *
 * `connections` and `sql` 支持单独切换，便于后端接口分批交付时局部联调。
 */
export const apiConfig = {
  baseUrl: API_BASE_URL,
  useMock: useMockByDefault,
  connectionsUseMock: moduleMockFlag(
    import.meta.env.VITE_USE_MOCK_CONNECTIONS,
    useMockByDefault,
  ),
  sqlUseMock: moduleMockFlag(import.meta.env.VITE_USE_MOCK_SQL, useMockByDefault),
  databaseUseMock: moduleMockFlag(import.meta.env.VITE_USE_MOCK_DATABASE, useMockByDefault),
  dashboardUseMock: moduleMockFlag(import.meta.env.VITE_USE_MOCK_DASHBOARD, useMockByDefault),
  timeout: 15_000,
} as const

// Total server-side time reserved for opening a database connection, including retries.
export const databaseConnectBudgetMs = 30_000

export type DataMode = 'mock' | 'mixed' | 'live'

/**
 * 数据源模式：`useMock` 代表其余仍跟随全局开关的模块，
 * 已实现的后端模块可被单独切到真实接口。
 */
export function getDataMode(): DataMode {
  const modules = [
    apiConfig.useMock,
    apiConfig.connectionsUseMock,
    apiConfig.sqlUseMock,
    apiConfig.databaseUseMock,
    apiConfig.dashboardUseMock,
  ]
  const liveCount = modules.filter((useMock) => !useMock).length
  if (liveCount === 0) return 'mock'
  return liveCount === modules.length ? 'live' : 'mixed'
}

export class ApiError extends Error {
  readonly status: number
  readonly code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown
  timeoutMs?: number
  query?: Record<string, string | number | boolean | undefined>
}

function buildUrl(path: string, query?: RequestOptions['query']) {
  const url = `${apiConfig.baseUrl}${path}`
  if (!query) return url
  const search = new URLSearchParams()
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined) search.append(key, String(value))
  })
  const serialized = search.toString()
  return serialized ? `${url}?${serialized}` : url
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, query, headers, timeoutMs = apiConfig.timeout, ...rest } = options
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(buildUrl(path, query), {
      ...rest,
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    })

    if (!response.ok) {
      const error = await response.json().catch(() => null)
      const message = typeof error?.message === 'string' && error.message
        ? error.message
        : `请求失败：${response.status}`
      throw new ApiError(message, response.status, typeof error?.code === 'string' ? error.code : undefined)
    }

    if (response.status === 204) return undefined as T
    return (await response.json()) as T
  } finally {
    window.clearTimeout(timer)
  }
}

export const apiClient = {
  get: <T>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...options, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...options, method: 'PUT', body }),
  delete: <T>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...options, method: 'DELETE' }),
}
