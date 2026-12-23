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

async function open(t, path, mocks = {}, timezoneId) {
  const page = await browser.newPage({ timezoneId, serviceWorkers: 'block', viewport: { width: 1440, height: 960 } })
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

test('查询时间和执行时间使用北京时间，保留微秒和原始复制值', async t => {
  const raw = '2026-12-22T16:00:01.123456Z'
  const columns = ['timestamptz', 'timestamp', 'timestamp with time zone', 'timestamp without time zone',
    'date', 'time', 'text', 'timestamp', 'timestamptz'].map((dataType, i) => ({ key: 'c' + i, title: 'c' + i, dataType }))
  const row = {
    c0: raw, c1: '2026-12-31T19:00Z', c2: '2026-12-23T06:00:00-05:00', c3: '2026-12-23 12:30:00',
    c4: '2026-12-22', c5: '22:00:00', c6: raw, c7: 'infinity', c8: null,
  }
  const page = await open(t, '/sql', {
    'POST /sql/execute': { status: 'success', executedAt: '2026-12-22T16:01:02Z', durationMs: 3,
      result: { columns, rows: [row], rowCount: 1 } },
  }, 'America/Los_Angeles')
  await button(page, '执\\s*行').click()
  await page.getByText('北京时间 00:01:02').waitFor()
  const cells = page.getByRole('table', { name: '查询结果' }).getByRole('cell')
  await cells.first().waitFor()
  const expected = ['2026-12-23 00:00:01.123456', '2027-01-01 03:00:00', '2026-12-23 19:00:00',
    row.c3, row.c4, row.c5, row.c6, row.c7, 'NULL']
  assert.deepEqual(await cells.allTextContents(), expected)
  assert.equal(await cells.first().locator('span').getAttribute('title'), expected[0])
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.copied = text } } })
  })
  await cells.first().click({ button: 'right' })
  await page.getByRole('menuitem', { name: '复制单元格' }).click()
  assert.equal(await page.evaluate(() => window.copied), raw)
})

test('结果只固定顶部字段名，右键复制原始值和空格分隔的字段名', async t => {
  const columns = Array.from({ length: 16 }, (_, i) => ({
    key: 'c' + i, title: i < 2 ? 'id' : 'field_' + i, dataType: 'varchar',
  }))
  const longText = '  完整内容'.repeat(80) + '\n第二行  '
  const rows = Array.from({ length: 51 }, (_, i) => ({ c0: i, c1: longText, c2: null, c3: false }))
  const page = await open(t, '/sql', {
    'POST /sql/execute': { status: 'success', result: { columns, rows, rowCount: rows.length } },
  })
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async text => { window.copied = text },
    } })
  })
  await button(page, '执\\s*行').click()
  const grid = page.getByRole('table', { name: '查询结果' })
  const headers = grid.getByRole('columnheader')
  await headers.first().waitFor()
  const titles = columns.map(col => col.title)
  assert.deepEqual(await headers.allTextContents(), titles)
  const cells = grid.getByRole('cell')
  const copy = async (locator, label, expected) => {
    await locator.click({ button: 'right' })
    const menu = page.getByRole('menuitem', { name: label, exact: true })
    await menu.click()
    await menu.waitFor({ state: 'hidden' })
    assert.equal(await page.evaluate(() => window.copied), expected)
  }
  await copy(cells.nth(1), '复制单元格', longText)
  await copy(cells.nth(2), '复制单元格', 'NULL')
  await copy(cells.nth(3), '复制单元格', 'false')
  await copy(cells.nth(0), '复制单元格', '0')
  await copy(cells.nth(3), '复制字段名', 'field_3')
  await copy(headers.nth(1), '复制所有字段名', titles.join(' '))
  await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error('denied') } })
  await cells.first().click({ button: 'right' })
  await page.getByRole('menuitem', { name: '复制单元格' }).click()
  await page.getByText('复制失败，请检查浏览器剪贴板权限').waitFor()
  const before = await headers.first().boundingBox()
  const cell = await cells.first().boundingBox()
  await grid.evaluate(table => table.parentElement.scrollTo(300, 400))
  const after = await headers.first().boundingBox()
  const moved = await cells.first().boundingBox()
  assert.ok(Math.abs(after.y - before.y) < 1 && moved.y < cell.y - 250)
  assert.ok(after.x < before.x - 150 && moved.x < cell.x - 150)
  await page.locator('.ant-pagination-item-2').click()
  await cells.first().getByText('50', { exact: true }).waitFor()
  assert.equal(await grid.evaluate(table => table.parentElement.scrollTop), 0)
})

test('查询页签独立绑定数据库、恢复结果，切库清除旧结果并保存选择', async t => {
  const page = await open(t, '/sql', {
    'GET /connections': [connections[0], { ...connections[1], database: 'zhiyu' }],
    'POST /sql/execute': ({ connectionId }) => ({
      status: 'success', result: { columns: [{ key: 'db', title: 'db', dataType: 'text' }],
        rows: [{ db: 'result-' + connectionId }], rowCount: 1 },
    }),
  })
  const tab = name => page.getByRole('tab').filter({ hasText: name })
  const source = tab('source-db · demo')
  const target = tab('target-db · zhiyu')
  const run = button(page, '执\\s*行')
  const choose = async label => {
    await page.locator('.ant-select[aria-label="选择 SQL 执行连接"] .ant-select-selector').click()
    await page.locator('.ant-select-item-option-content:visible').filter({ hasText: label }).click()
  }
  await source.waitFor()
  await run.click()
  await page.getByText('result-source').waitFor()
  await page.locator('.ant-tabs-nav-add:visible').first().click()
  await source.nth(1).waitFor()
  await choose('target-db · zhiyu')
  await target.waitFor()
  await run.click()
  await page.getByText('result-target').waitFor()
  await source.click()
  await page.getByText('result-source').waitFor()
  await run.click()
  await page.getByText('result-source').waitFor()
  await target.click()
  await page.getByText('result-target').waitFor()
  await choose('source-db · demo')
  await page.getByText('准备执行查询').waitFor()
  await choose('target-db · zhiyu')
  await page.reload()
  await target.waitFor()
  assert.equal(await target.getAttribute('aria-selected'), 'true')
  await source.click()
  await run.click()
  await page.getByText('result-source').waitFor()
})

test('旧草稿保留共享连接，从数据库浏览器打开新查询不改变原页签', async t => {
  const page = await open(t, '/sql', {
    'POST /sql/execute': { status: 'success', durationMs: 1 },
    'GET /connections/source/tables/public/orders': {
      ...catalog.tables[0], columns: [], indexes: [], constraints: [], ddl: 'CREATE TABLE orders (...)',
    },
  })
  await page.evaluate(() => localStorage.setItem('neonbridge.sql', JSON.stringify({
    version: 0, state: { connectionId: 'target', activeTabId: 'a', tabSequence: 1,
      tabs: [{ id: 'a', title: '旧草稿', sql: 'SELECT 42' }] },
  })))
  await page.goto('http://localhost/browser')
  await page.getByText('在 SQL 中打开').click()
  const tabs = page.getByRole('tab')
  await tabs.filter({ hasText: 'source-db · demo' }).filter({ hasText: 'orders' }).waitFor()
  await tabs.filter({ hasText: 'target-db · demo' }).filter({ hasText: '旧草稿' }).click()
  const req = request(page, 'POST', '/sql/execute')
  await button(page, '执\\s*行').click()
  const { connectionId, sql } = (await req).postDataJSON()
  assert.equal(connectionId, 'target')
  assert.equal(sql, 'SELECT 42')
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

test('中断组合预览最新配置，只重试清洗并继续未执行的任务，也可从头执行', async t => {
  const fixed = { ...task, version: 4, name: '已修复的任务', cleaningName: '目标库' }
  const last = { ...other, id: 'last', name: '末尾任务' }
  const batch = { id: 'batch', groupId: group.id, createdAt: '2026-12-01T01:02:03Z', steps: [
    { taskId: other.id, name: other.name, status: 'success' },
    { taskId: task.id, name: task.name, status: 'failed', cleaningStatus: 'failed' },
    { taskId: last.id, name: last.name, status: 'skipped' },
  ] }
  const api = '/migration-batches/batch'
  const page = await open(t, '/migrations', {
    'GET /migrations': [other, task, last],
    'GET /migration-batches': { groups: [{ ...group, members: [other, task, last] }], batches: [batch] },
    ['POST ' + api + '/continue/preview']: [{ task: fixed, action: 'cleaning' }, { task: last, action: 'copy' }],
    ['POST ' + api + '/restart/preview']: [other, fixed, last].map(task => ({ task, action: 'copy' })),
    ['POST ' + api + '/continue']: { id: 'new-attempt' },
  })
  await page.reload()
  const modal = page.getByRole('dialog')
  await button(page, '从头执行').click()
  await modal.getByText('1. 主表任务').waitFor()
  await modal.getByText(/将从第一项重新迁移全部数据/).waitFor()
  await modal.getByRole('button', { name: /取\s*消/ }).click()
  await modal.waitFor({ state: 'hidden' })
  await button(page, '继续执行').click()
  await modal.getByText(/跳过已成功的 1 项，从第 2 项继续/).waitFor()
  await modal.getByText('2. 已修复的任务').waitFor()
  await modal.getByText('第 4 版').waitFor()
  await modal.getByText('仅重试清洗 · 目标库').waitFor()
  await modal.getByText('3. 末尾任务').waitFor()
  assert.equal(await modal.getByText('1. 主表任务').count(), 0)
  const submitted = request(page, 'POST', api + '/continue')
  await button(modal, '确认执行').click()
  assert.deepEqual((await submitted).postDataJSON(), [{ id: task.id, version: 4 }, { id: last.id, version: 3 }])
})

test('取消组合后可继续，未知清洗结果和已有后续批次禁止直接重放', async t => {
  const batch = { id: 'b', createdAt: '2026-12-01T01:02:03Z', steps: [
    { taskId: other.id, name: other.name, status: 'success' },
    { taskId: task.id, name: task.name, status: 'running', progress: 10 },
  ] }
  const page = await open(t, '/migrations', {
    'GET /migration-batches': () => ({ groups: [], batches: [batch] }),
    'POST /migration-batches/b/cancel': () => { batch.steps[1].status = 'cancelled'; return {} },
  })
  batch.steps[1].cleaningStatus = 'running'
  await page.reload()
  assert.ok(await button(page, '清洗中，暂不能取消').isDisabled())
  batch.steps[1].cleaningStatus = null
  await page.reload()
  await button(page, '取消执行').click()
  await button(page, '确认取消').click()
  await button(page, '继续执行').waitFor()
  batch.steps[1].cleaningStatus = 'unknown'
  await page.reload()
  await page.getByText('清洗结果待核对，请先单独处理').waitFor()
  assert.equal(await button(page, '继续执行').count(), 0)
  batch.superseded = true
  await page.reload()
  await page.getByText('已有后续批次，保留本次执行记录').waitFor()
  assert.equal(await button(page, '从头执行').count(), 0)
})

async function chooseGroup(page) {
  await page.locator('.ant-select[aria-label="任务组合"] .ant-select-selector').click()
  await page.locator('.ant-select-item-option-content:visible').filter({ hasText: group.name }).click()
}

test('编辑组合支持搜索增减成员，保留原批次和已移出的任务', async t => {
  const extra = { ...other, id: 'next', name: '新增资料' }
  const tasks = [...batchTasks.slice(0, 2), extra]
  let saved = group
  const batch = { id: 'before-edit', groupId: group.id, createdAt: '2026-12-01T01:02:03Z', steps: [
    { taskId: task.id, name: task.name, status: 'success' },
    { taskId: other.id, name: other.name, status: 'failed' },
  ] }
  const page = await open(t, '/migrations', {
    'GET /migrations': tasks,
    'GET /migration-batches': () => ({ groups: [saved], batches: [batch] }),
    'PUT /migration-batches/groups/g': payload => {
      saved = { ...group, members: payload.tasks.map(ref => tasks.find(t => t.id === ref.id)) }
      return {}
    },
    'POST /migration-batches/preview': refs => refs,
    'POST /migration-batches/before-edit/continue/preview': [{ task: other, action: 'retry' }],
  })
  await chooseGroup(page)
  const modal = page.getByRole('dialog')
  const member = name => modal.getByRole('checkbox', { name: '组合任务 ' + name })
  await button(page, '编辑组合').click()
  assert.ok(await member(task.name).isChecked())
  assert.ok(await member(other.name).isChecked())
  assert.ok(await button(modal, '保存修改').isDisabled())
  await member(task.name).uncheck()
  await member(other.name).uncheck()
  assert.ok(await button(modal, '保存修改').isDisabled())
  await member(task.name).check()
  await modal.getByLabel('搜索组合任务').fill('新增资料')
  await member(extra.name).check()
  await modal.getByText('新增 1 · 移出 1').waitFor()
  const update = request(page, 'PUT', '/migration-batches/groups/g')
  await button(modal, '保存修改').click()
  assert.deepEqual((await update).postDataJSON(), {
    previousTaskIds: [task.id, other.id], tasks: [selection[0], { id: extra.id, version: 3 }],
  })
  await modal.waitFor({ state: 'hidden' })
  await button(page, '继续原批次').click()
  await modal.getByText(/将按原批次的任务清单执行/).waitFor()
  await modal.getByText('2. 主表任务').waitFor()
  await modal.getByRole('button', { name: /取\s*消/ }).click()
  await modal.waitFor({ state: 'hidden' })
  await page.reload()
  await chooseGroup(page)
  assert.ok(await selectTask(page, other.name).isVisible())
  const preview = request(page, 'POST', '/migration-batches/preview')
  await button(page, '执行组合').click()
  assert.deepEqual((await preview).postDataJSON(), [selection[0], { id: extra.id, version: 3 }])
  await modal.getByText('2. 新增资料').waitFor()
})

test('组合成员被删除后可原地修复，取消编辑不提交', async t => {
  let changed = false
  const page = await open(t, '/migrations', {
    'GET /migrations': [task],
    'POST /migration-batches/preview': refs => refs,
    'GET /migration-batches': () => ({ groups: [{ ...group, members: changed ? [task] : [task, { id: null, name: '已移除任务' }] }], batches: [] }),
    'PUT /migration-batches/groups/g': () => { changed = true; return {} },
  })
  await chooseGroup(page)
  assert.ok(await button(page, '执行组合').isDisabled())
  await button(page, '编辑组合').click()
  const modal = page.getByRole('dialog')
  await modal.getByText(/保存时将移除已删除的任务/).waitFor()
  await modal.getByRole('button', { name: /取\s*消/ }).click()
  await modal.waitFor({ state: 'hidden' })
  assert.equal(changed, false)
  await button(page, '编辑组合').click()
  await button(modal, '保存修改').click()
  await page.getByText('已更新组合任务').waitFor()
  await button(page, '执行组合').click()
  await modal.getByText('1. 测试任务').waitFor()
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
  assert.equal(new URL((await start).url()).searchParams.get('groupId'), group.id)
  assert.deepEqual((await start).postDataJSON(), [...selection].reverse())
  await page.reload()
  await page.getByText('查看结果').click()
  await page.getByText('主表迁移失败').waitFor()
  await page.getByText('未执行', { exact: true }).waitFor()
})
