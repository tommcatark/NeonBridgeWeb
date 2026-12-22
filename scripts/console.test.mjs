import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { chromium } from 'playwright'
import { build } from 'vite'

// Build in memory. Every request, including any attempted external request, is intercepted.
let browser
let files
before(async () => {
  const { output } = await build({
    define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify('/api') },
    build: { write: false, minify: false },
    logLevel: 'error',
  })
  files = new Map(output.map(file => ['/' + file.fileName, file]))
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL })
})
after(async () => browser?.close())

const connections = ['source', 'target'].map((role, i) => ({
  id: role, name: role + '-db', database: 'demo', role, username: 'tester', port: 5432,
  host: i ? 'ep-test.neon.tech' : 'localhost', engine: i ? 'neon' : 'postgresql',
  sslMode: i ? 'require' : 'disable', status: 'disconnected', createdAt: '2026-12-01',
}))
const task = {
  id: 'job', name: '测试任务', status: 'success', phase: 'done', mode: 'full', version: 3,
  sourceConnectionId: 'target', targetConnectionId: 'source', sourceName: 'target-db', targetName: 'source-db',
  tableCount: 1, progress: 100, totalRows: 5, copiedRows: 5, rowsPerSecond: 10, retryCount: 0,
  createdAt: '2026-12-01', updatedAt: '2026-12-02',
  tables: [{ schema: 'public', table: 'orders', status: 'success', estimatedRows: 5, copiedRows: 5, customSql: true }],
  options: { batchSize: 1000, concurrency: 1, truncateTarget: false, createIndexes: false },
}
const transfer = {
  query: 'SELECT id FROM public.orders', targetTable: 'public.orders',
  strategy: 'skip', mappings: [{ source: 'id', target: 'id' }], conflictColumns: ['id'],
}
const detail = {
  task, transfer, events: [], queries: [{ targetTable: transfer.targetTable, sql: transfer.query }],
  series: [{ at: '2026-12-01T01:02:03Z', rowsPerSecond: 10, copiedRows: 5 }],
}
const settings = { workspaceName: '测试空间', defaultBatchSize: 1000, statementTimeoutSeconds: 10, logRetentionDays: 0 }
const catalog = { database: 'demo', schemas: [{ name: 'public' }], tables: [{ schema: 'public', name: 'orders', kind: 'table' }] }

async function open(t, path, mocks = {}) {
  const page = await browser.newPage({ serviceWorkers: 'block', viewport: { width: 1440, height: 960 } })
  const errors = []
  const routes = {
    'GET /migration-batches': { groups: [], batches: [] },
    'GET /settings': settings, 'GET /connections': connections, 'GET /migrations': [task],
    'GET /migrations/job': detail, 'GET /monitor/overview': { tasks: [task] },
    'GET /connections/target/catalog': catalog, 'GET /connections/source/catalog': catalog,
    'POST /migrations/columns': [{ name: 'id', type: 'int', primary: true, required: true }],
    ...mocks,
  }
  page.setDefaultTimeout(5000)
  page.on('pageerror', error => errors.push(error.message))
  t.after(async () => {
    if (!t.passed) t.diagnostic((await page.locator('body').innerText()).slice(-390))
    await page.close()
    assert.deepEqual(errors, [])
  })
  await page.route('**/*', async route => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin !== 'http://localhost') return route.abort()
    if (url.pathname.startsWith('/api/')) {
      const key = req.method() + ' ' + url.pathname.slice(4)
      if (Object.hasOwn(routes, key)) {
        const result = routes[key]
        return route.fulfill({ json: typeof result === 'function' ? result(req.postDataJSON()) : result })
      }
      errors.push(key)
      return route.fulfill({ status: 404 })
    }
    const file = files.get(req.isNavigationRequest() ? '/index.html' : url.pathname)
    if (!file) return route.fulfill({ status: 404 })
    const contentType = { js: 'text/javascript', css: 'text/css', html: 'text/html' }[file.fileName.split('.').pop()]
    return route.fulfill({ contentType, body: file.type === 'chunk' ? file.code : file.source })
  })
  await page.goto('http://localhost' + path)
  return page
}

// Match visible text so the temporary loading icon does not change the selector.
const button = (page, name) => page.locator('button:visible').filter({ hasText: new RegExp('^' + name + '$') })
const request = (page, method, path) => page.waitForRequest(req =>
  req.method() === method && new URL(req.url()).pathname === '/api' + path)

test('工作台渲染七天趋势，连接编辑使用已保存的连接测试', async t => {
  const page = await open(t, '/', {
    'GET /dashboard': {
      metrics: { totalTasks: 1, runningTasks: 0, successRate: 100, totalDataGb: 1,
        weeklyNewTasks: 1, successRateDelta: 0, weeklyDataGb: 1 },
      recentTasks: [], statusSlices: [], throughput: [{ label: 'Mon', rowsPerSecond: 10, gigabytes: 1 }],
    },
    'POST /connections/source/test': { success: true, latencyMs: 1, serverVersion: 'test' },
  })
  await page.locator('[aria-label*="近 7 天"] canvas').first().waitFor()
  await page.goto('http://localhost/connections')
  await page.getByRole('row').filter({ hasText: 'source-db' }).getByRole('button', { name: /编\s*辑/ }).click()
  const probe = request(page, 'POST', '/connections/source/test')
  await button(page, '测试连接').click()
  assert.equal((await probe).postData(), null)
  await page.getByText('连接测试通过').waitFor()
})

test('编辑反向查询任务时保留版本、字段映射和冲突字段', async t => {
  const page = await open(t, '/migrations', { 'PUT /migrations/job': task })
  await button(page, task.name).click()
  await button(page, '编辑任务').click()
  await page.getByLabel('任务名称').fill('修改后的任务')
  await button(page, '下一步').click()
  assert.equal(await page.getByPlaceholder(/^SELECT/).inputValue(), transfer.query)
  await page.getByText('正在读取表名…', {exact:true}).first().waitFor({state:'hidden'})
  await button(page, '读取字段').click()
  await page.getByText(/已映射 1 \/ 1/).waitFor()
  await button(page, '下一步').click()
  const save = request(page, 'PUT', '/migrations/job')
  await button(page, '保存修改').click()
  const body = (await save).postDataJSON()
  assert.equal(body.version, 3)
  assert.equal(body.sourceConnectionId, 'target')
  assert.equal(body.targetConnectionId, 'source')
  assert.equal(body.name, '修改后的任务')
  assert.deepEqual(body.transfer, { ...transfer, sourceTable: null })
  assert.equal(body.writes, undefined)
})

test('复制任务可单独配置迁移后的清洗，原任务不变', async t => {
  const page = await open(t, '/migrations', { 'POST /migrations': task })
  await button(page, task.name).click()
  await button(page, '复制任务').click()
  assert.equal(await page.getByLabel('任务名称').inputValue(), task.name + ' - 副本')
  await button(page, '下一步').click()
  await button(page, '读取字段').click()
  await page.getByText(/已映射 1 \/ 1/).waitFor()
  await button(page, '下一步').click()
  await page.getByRole('switch', { name: '启用自动清洗' }).click()
  const sql = 'UPDATE public.orders SET note = trim(note)'
  await page.getByLabel('迁移后清洗 SQL').fill(sql)
  assert(await button(page, '创建副本').isDisabled())
  await page.getByText(/我确认每次迁移成功后/).click()
  const save = request(page, 'POST', '/migrations')
  await button(page, '创建副本').click()
  assert.deepEqual((await save).postDataJSON().cleaning, { connectionId: 'source', sql, confirmed: true })
})

test('历史多表任务能展示自定义写入和无带宽记录的图表', async t => {
  const legacy = { ...task, tableCount: 2, tables: [...task.tables,
    { ...task.tables[0], table: 'archive', customSql: false, customWrite: true }] }
  const page = await open(t, '/monitor', {
    'GET /monitor/overview': { tasks: [legacy] },
    'GET /migrations/job': { ...detail, task: legacy, transfer: null, writes: [{ targetTable: 'public.archive', sql: 'INSERT INTO public.archive VALUES (:id)' }] },
  })
  await page.getByText('自定义写入', { exact: true }).first().waitFor()
  await page.locator('[aria-label*="实时趋势图"] canvas').first().waitFor()
})

test('迁移失败时原样显示错误，打开日志时携带任务和级别', async t => {
  const errorMessage = '第 2 批 · 第 4 行\n列名 <b>email</b>（SQLSTATE 23502）'
  const failed = { ...task, status: 'failed', phase: 'failed', errorMessage }
  const page = await open(t, '/monitor', {
    'GET /monitor/overview': { tasks: [failed] }, 'GET /migrations/job': { ...detail, task: failed }, 'GET /logs': [],
  })
  const error = page.locator('pre').filter({ hasText: '23502' })
  assert.equal(await error.textContent(), errorMessage)
  assert.equal(await error.locator('b').count(), 0)
  const logs = request(page, 'GET', '/logs')
  await page.getByText('查看此任务的错误日志').click()
  const params = new URL((await logs).url()).searchParams
  assert.equal(params.get('taskId'), 'job')
  assert.equal(params.get('level'), 'error')
})

test('修改清洗 SQL 后必须重新预览，提交时带版本和确认凭据', async t => {
  const clean = { id: 'c', name: '清洗订单', connectionId: 'source', sql: 'DELETE FROM public.orders', version: 2 }
  const page = await open(t, '/cleaning', {
    'GET /cleaning': [clean],
    'PUT /cleaning/c': body => ({ ...body, id: 'c', version: 3 }),
    'POST /cleaning/c/preview': { status: 'preview', effects: [], token: 'approval' },
    'POST /cleaning/c/execute': { status: 'success', effects: [] },
  })
  page.on('dialog', dialog => dialog.accept())
  const execute = button(page, '确认执行')
  await page.getByText(clean.name).click()
  await button(page, '预览影响').click()
  await page.getByText(/预览已回滚/).waitFor()
  await page.getByLabel('清洗 SQL').fill(clean.sql + ' WHERE id = 2')
  assert(await execute.isDisabled())
  await button(page, '保存任务').click()
  await page.getByText('已保存 · 版本 3').waitFor()
  await button(page, '预览影响').click()
  await page.getByText(/预览已回滚/).waitFor()
  const submit = request(page, 'POST', '/cleaning/c/execute')
  await execute.click()
  assert.deepEqual((await submit).postDataJSON(), { version: 3, token: 'approval' })
  await page.getByText('清洗已提交').waitFor()
})

test('数据操作保存后按新版本执行', async t => {
  const op = { id: 'op', connectionId: 'source', name: '修改订单', sql: 'UPDATE public.orders SET note = 1', version: 1 }
  const page = await open(t, '/data-operations', {
    'GET /data-operations': [op],
    'PUT /data-operations/op': body => ({ ...body, id: 'op', version: 2 }),
    'POST /data-operations/op/execute': { status: 'success', logs: [] },
  })
  await page.getByLabel('SQL 语句').fill(op.sql + ' WHERE id = 1')
  await button(page, '保存组件').click()
  await page.getByText('组件已保存').waitFor()
  await page.getByRole('button', { name: /^执\s*行$/ }).click()
  const execute = request(page, 'POST', '/data-operations/op/execute')
  await page.getByRole('dialog').getByText('执行 SQL', { exact: true }).click()
  assert.deepEqual((await execute).postDataJSON(), { version: 2, sequential: false })
})

test('保存工作空间设置时保留批大小', async t => {
  const page = await open(t, '/settings', { 'PUT /settings': data => data })
  await page.getByLabel('工作空间名称').fill('新空间')
  const save = request(page, 'PUT', '/settings')
  await button(page, '保存设置').click()
  assert.deepEqual((await save).postDataJSON(), { ...settings, workspaceName: '新空间' })
})

test('浏览数据库时读取表字段，校验页能处理空记录', async t => {
  const page = await open(t, '/browser', {
    'GET /connections/source/tables/public/orders': {
      ...catalog.tables[0], columns: [{ name: 'order_id', dataType: 'int', isPrimaryKey: true }],
      indexes: [], constraints: [], estimatedRows: 1, sizePretty: '1 kB', ddl: 'CREATE TABLE orders (...)',
    },
    'GET /validation/runs': [],
  })
  await page.getByText('orders', { exact: true }).first().click()
  await page.getByText('order_id', { exact: true }).waitFor()
  await page.goto('http://localhost/validation')
  await page.getByText('暂无校验记录').waitFor()
})

test('只读查询展示截断提示和服务端错误', async t => {
  let count = 0
  const page = await open(t, '/sql', {
    'POST /sql/execute': () => ++count === 1
      ? { status: 'success', durationMs: 12, result: { columns: [{ key: 'id', title: 'id', dataType: 'int' }],
          rows: [{ id: 1 }], truncated: true, rowCount: 1 } }
      : { status: 'error', errorMessage: '模拟查询失败', durationMs: 1 },
  })
  const run = page.locator('button:visible').filter({ hasText: /^执\s*行$/ })
  await run.click()
  await page.getByText(/结果集已截断/).waitFor()
  await run.click()
  await page.getByText('模拟查询失败').waitFor()
})

test('迁移完成后清洗失败可单独重试，提交当前任务版本', async t => {
  const failed = { ...task, status: 'failed', phase: 'failed', cleaningStatus: 'failed', cleaningName: 'source-db' }
  const page = await open(t, '/monitor', {
    'GET /monitor/overview': { tasks: [failed] },
    'GET /migrations/job': { ...detail, task: failed },
    'POST /migrations/job/retry': task,
  })
  await button(page, '仅重试清洗').click()
  await page.getByText(/不会重复写入迁移数据/).waitFor()
  const retry = request(page, 'POST', '/migrations/job/retry')
  await page.getByRole('dialog').getByRole('button', { name: /^确\s*认$/ }).click()
  assert.equal(new URL((await retry).url()).searchParams.get('version'), '3')
})

const other = { ...task, id: 'parent', name: '主表任务', status: 'pending', phase: 'queued' }
const active = { ...task, id: 'busy', name: '排队任务', status: 'pending', queued: true }
const batchTasks = [{ ...task, runId: 'old' }, other, active]
const selection = [{ id: task.id, version: task.version, runId: 'old' }, { id: other.id, version: other.version }]
const group = { id: 'g', name: '同步资料', members: [task, other] }
const selectTask = (page, name) => page.getByRole('checkbox', { name: '选择任务 ' + name })

test('筛选清空选择，全选排除排队任务，批量删除前显示名单并允许取消', async t => {
  let deletes = 0
  const page = await open(t, '/migrations', {
    'GET /migrations': () => deletes ? [active] : batchTasks,
    'POST /migration-batches/delete': () => { deletes++; return {} },
  })
  await selectTask(page, task.name).check()
  await page.getByLabel('搜索迁移任务').fill(other.name)
  await page.getByText('已选 0 项').waitFor()
  await page.getByLabel('搜索迁移任务').fill('')
  assert(await selectTask(page, active.name).isDisabled())
  await page.locator('thead input[type=checkbox]').first().check()
  await page.getByText('已选 2 项').waitFor()
  await button(page, '批量删除').click()
  const modal = page.getByRole('dialog')
  await modal.getByText(/1\. 测试任务/).waitFor()
  await modal.getByText(/2\. 主表任务/).waitFor()
  await modal.getByRole('button', { name: /取\s*消/ }).click()
  await modal.waitFor({ state: 'hidden' })
  assert.equal(deletes, 0)
  await button(page, '批量删除').click()
  const submitted = request(page, 'POST', '/migration-batches/delete')
  await button(page, '确认删除').click()
  assert.deepEqual((await submitted).postDataJSON(), selection)
  await page.getByText('已删除 2 个任务').waitFor()
  assert.equal(deletes, 1)
})

test('多选保存组合，按服务端顺序确认执行，展示失败和未执行结果', async t => {
  let saved = false, started = false
  const batch = { id: 'b', createdAt: '2026-12-01T01:02:03Z', steps: [
    { taskId: other.id, name: other.name, status: 'failed', error: '主表迁移失败' },
    { taskId: task.id, name: task.name, status: 'skipped' },
  ] }
  const page = await open(t, '/migrations', {
    'GET /migrations': batchTasks,
    'GET /migration-batches': () => ({ groups: saved ? [group] : [], batches: started ? [batch] : [] }),
    'POST /migration-batches/groups': () => { saved = true; return { id: group.id } },
    'POST /migration-batches/preview': () => [...selection].reverse(),
    'POST /migration-batches': () => { started = true; return { id: batch.id } },
  })
  await selectTask(page, task.name).check()
  await selectTask(page, other.name).check()
  await button(page, '批量执行').click()
  const modal = page.getByRole('dialog')
  await modal.getByText('1. 主表任务').waitFor()
  await modal.getByRole('button', { name: /取\s*消/ }).click()
  await modal.waitFor({ state: 'hidden' })
  assert.equal(started, false)
  await button(page, '保存组合').click()
  await page.getByLabel('组合名称').fill(group.name)
  const save = request(page, 'POST', '/migration-batches/groups')
  await button(modal, '保存组合').click()
  assert.deepEqual((await save).postDataJSON(), { name: group.name, tasks: selection })
  await page.getByText('已选 0 项').waitFor()
  await button(page, '执行组合').click()
  await modal.getByText('2. 测试任务').waitFor()
  const start = request(page, 'POST', '/migration-batches')
  await button(modal, '确认执行').click()
  assert.deepEqual((await start).postDataJSON(), [...selection].reverse())
  await page.reload()
  await page.getByText('查看结果').click()
  await page.getByText('主表迁移失败').waitFor()
  await page.getByText('未执行', { exact: true }).waitFor()
})
