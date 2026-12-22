export const apiConfig = {
  baseUrl: (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, ''),
  timeout: 15_000,
} as const

export const databaseConnectBudgetMs = 30_000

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
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs)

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
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new ApiError('后端未返回 JSON，请检查 API 地址及代理配置', 502)
    }
    return (await response.json()) as T
  } catch (error) {
    if (controller.signal.aborted) throw new ApiError('请求超时，请刷新确认操作结果', 408)
    if (error instanceof TypeError) throw new ApiError('无法连接后端，请检查服务与 API 地址', 0)
    throw error
  } finally {
    globalThis.clearTimeout(timer)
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
