import assert from 'node:assert/strict'
import { createServer } from 'vite'

// Load the same TypeScript clients as the UI and send requests through Vite's proxy.
const server = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false },
  optimizeDeps: { noDiscovery: true },
})
const originalFetch = globalThis.fetch
try {
  await server.listen()
  const origin = server.resolvedUrls.local[0]
  globalThis.fetch = (path, options) => originalFetch(new URL(path, origin), options)
  const load = (file) => server.ssrLoadModule('/src/services/api/' + file + '.ts')
  for (const [file, method, field] of [
    ['connection', 'listConnections'],
    ['dashboard', 'getDashboard', 'metrics'],
    ['migration', 'listMigrations'],
    ['migration', 'getMonitorOverview', 'tasks'],
    ['validation', 'listValidationRuns'],
    ['log', 'listLogs'],
    ['settings', 'getSettings', 'workspaceName'],
  ]) {
    const api = await load(file + 'Api')
    const data = await api[method]({})
    assert(field ? field in data : Array.isArray(data), method)
    console.log(method, 'OK')
  }
  const { apiClient } = await load('client')
  assert(Array.isArray(await apiClient.get('/data-operations')))
  console.log('data-operations OK')
} finally {
  globalThis.fetch = originalFetch
  await server.close()
}
