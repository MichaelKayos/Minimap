// Lokaler Prototyp für eigene, vertrauenswürdige Clickdummys. Kein Zugriff auf laufende Browser.
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, basename, resolve, relative, extname, isAbsolute, sep } from 'node:path'
import { realpath, readFile, stat, readdir } from 'node:fs/promises'
import { createInterface } from 'node:readline'
const require = createRequire(import.meta.url)
const { chromium } = require('@playwright/test')
const v = require('valibot')
const ui = fileURLToPath(new URL('../../prototype/auswahlseiten/', import.meta.url))
const project = resolve(ui, '../../../..')
const arg = (key) =>
  process.argv
    .slice(2)
    .find((a) => a.startsWith('--' + key + '='))
    ?.split('=')
    .slice(1)
    .join('=')
const channel = arg('channel') || undefined
const source = resolve(project, arg('entry') || resolve(ui, 'index.html'))
const inside = (dir, file) => {
  const rest = relative(dir, file)
  return !!rest && !isAbsolute(rest) && rest !== '..' && !rest.startsWith('..' + sep)
}
const mime = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2'
}
const empty = { type: 'object', properties: {}, additionalProperties: false }
const types = {
  open_dev_browser: [
    'Open the configured local prototype and request access from the user. Reuse an existing preview.',
    {}
  ],
  dev_status: ['Read permission scope and revision without reading the user page.', {}],
  dev_feedback: ['Read only submitted feedback after the supplied cursor.', { after: { type: 'integer', minimum: 0 } }],
  check_snapshot: ['Read visible controls in the isolated test page. References expire on changes.', {}],
  check_click: ['Click a control in the test page only.', { ref: { type: 'string' } }],
  check_fill: [
    'Fill a plain text field in the test page only.',
    { ref: { type: 'string' }, text: { type: 'string', maxLength: 2000 } }
  ],
  check_select: [
    'Choose one option by visible label in the approved test tab.',
    { ref: { type: 'string' }, label: { type: 'string', maxLength: 200 } }
  ],
  check_scroll: [
    'Scroll the test viewport or a referenced scroll area vertically.',
    { ref: { type: 'string' }, pixels: { type: 'integer', minimum: -2000, maximum: 2000 } }
  ],
  check_expect: [
    'Check whether exact visible text exists in the test page.',
    { text: { type: 'string', maxLength: 200 } }
  ],
  check_capture: ['Return a PNG of the test viewport only.', {}],
  dev_refresh: ['Load changes from the configured directory in the isolated test page.', {}],
  dev_resize: ['Resize the test viewport.', { width: { type: 'integer', minimum: 320, maximum: 1920 } }],
  dev_close: ['Close this preview and its isolated test browser.', {}]
}
const tools = Object.entries(types).map(([name, [description, properties]]) => ({
  name,
  description,
  inputSchema: { ...empty, properties, required: name === 'dev_feedback' ? [] : Object.keys(properties) }
}))
const ref = v.pipe(v.string(), v.regex(/^\d+:\d+$/))
const input = {
  check_select: v.strictObject({ ref, label: v.pipe(v.string(), v.minLength(1), v.maxLength(200)) }),
  check_scroll: v.strictObject({ ref, pixels: v.pipe(v.number(), v.integer(), v.minValue(-2000), v.maxValue(2000)) }),
  check_expect: v.strictObject({ text: v.pipe(v.string(), v.minLength(1), v.maxLength(200)) }),
  check_fill: v.strictObject({ ref, text: v.pipe(v.string(), v.maxLength(2000)) }),
  check_click: v.strictObject({ ref }),
  dev_resize: v.strictObject({ width: v.pipe(v.number(), v.integer(), v.minValue(320), v.maxValue(1920)) }),
  dev_feedback: v.strictObject({ after: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0)), 0) })
}
const schema = v.object({
  jsonrpc: v.literal('2.0'),
  id: v.optional(v.union([v.string(), v.number()])),
  method: v.string(),
  params: v.optional(v.unknown())
})
const invocation = v.object({ name: v.picklist(Object.keys(types)), arguments: v.optional(v.unknown(), {}) })
const deny = (reason) => ({ reason })
async function bundle() {
  const entry = await realpath(source),
    root = dirname(entry)
  if (
    !inside(await realpath(project), entry) ||
    extname(entry) !== '.html' ||
    !relative(project, entry).split(sep).includes('prototype')
  )
    return
  const files = new Map()
  let size = 0
  async function walk(dir, prefix = '') {
    for (const item of await readdir(dir, { withFileTypes: true })) {
      if (item.name.startsWith('.') || item.isSymbolicLink() || item.name === 'node_modules') continue
      const file = resolve(dir, item.name),
        key = prefix + item.name
      if (!inside(root, await realpath(file))) continue
      if (item.isDirectory()) {
        await walk(file, key + '/')
        continue
      }
      if (!item.isFile() || !mime[extname(file)]) continue
      size += (await stat(file)).size
      if (size > 24 * 1024 * 1024 || files.size >= 500) throw new Error('limit')
      files.set(key, { body: await readFile(file), contentType: mime[extname(file)] })
    }
  }
  await walk(root)
  const start = files.get(basename(entry))
  if (!start) return
  files.set('', start)
  return files
}
const csp =
  "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-src 'none'; object-src 'none'"
async function localContext(browser, getFiles, host, shell = false) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 840 },
    acceptDownloads: false,
    serviceWorkers: 'block',
    permissions: []
  })
  await ctx.route('**/*', async (route) => {
    try {
      const req = route.request(),
        url = new URL(req.url()),
        path = decodeURIComponent(url.pathname.slice(1))
      if (req.method() !== 'GET' || url.protocol !== 'https:' || url.port) return route.abort()
      if (
        shell &&
        url.hostname === 'studio.invalid' &&
        ['dev.html', 'dev.js', 'dev.css'].includes(path) &&
        !req.frame().parentFrame()
      )
        return route.fulfill({
          body: await readFile(resolve(ui, path)),
          contentType: mime[extname(path)],
          headers: {
            'Content-Security-Policy':
              "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; frame-src https://user.invalid; img-src data:"
          }
        })
      if (url.hostname !== host || (shell && !req.frame().parentFrame())) return route.abort()
      const asset = getFiles().get(path)
      if (!asset) return route.abort()
      return route.fulfill({ ...asset, headers: { 'Content-Security-Policy': csp, 'Cache-Control': 'no-store' } })
    } catch {
      await route.abort().catch(() => {})
    }
  })
  await ctx.routeWebSocket('**/*', (socket) => socket.close())
  const page = await ctx.newPage()
  ctx.on('page', (popup) => {
    if (popup !== page) void popup.close().catch(() => {})
  })
  page.setDefaultTimeout(10000)
  if (!shell) page.on('dialog', (dialog) => void dialog.dismiss().catch(() => {}))
  return page
}
export function createDevBrowser({ headless = false } = {}) {
  let app,
    windowPage,
    probe,
    tab,
    files,
    servedFiles,
    revision = 0,
    until = 0,
    scope = 'none',
    epoch = 0,
    feedback = [],
    timer
  const active = () => (until > Date.now() ? scope : 'none')
  const retiring = new Set()
  const reset = async () => {
    clearTimeout(timer)
    scope = 'none'
    until = 0
    epoch++
    controls = []
    const old = probe
    probe = tab = undefined
    if (old) {
      const job = old.close().catch(() => {})
      retiring.add(job)
      job.finally(() => retiring.delete(job))
    }
  }
  async function close() {
    const old = app
    app = windowPage = undefined
    feedback = []
    revision = 0
    await reset()
    if (old) await old.close().catch(() => {})
    await Promise.all([...retiring])
  }
  const status = () => ({ scope: active(), until, revision, feedbackCount: feedback.length })
  async function mirror(note) {
    if (!tab || active() === 'none') return
    const current = tab
    const image = await current.screenshot({ type: 'png', timeout: 10000 })
    if (tab !== current || active() === 'none') return
    await windowPage.evaluate(
      ([width, version, note, png]) => window.updateCheck(width, version, note, png),
      [tab.viewportSize().width, revision, note, image.toString('base64')]
    )
    return image
  }
  async function open() {
    if (windowPage && !windowPage.isClosed()) {
      await windowPage.bringToFront()
      return status()
    }
    files = await bundle()
    if (!files) return deny('invalid_source')
    revision = 1
    let userFiles = files
    servedFiles = files
    app = await chromium.launch({ headless, channel })
    windowPage = await localContext(app, () => userFiles, 'user.invalid', true)
    const page = windowPage
    page.on('close', () => {
      if (page === windowPage) void close()
    })
    await page.addInitScript((name) => {
      if (window === window.top) window.devEntry = name
    }, basename(source))
    await page.exposeBinding('devCommand', async ({ frame }, data) => {
      if (page !== windowPage || frame !== page.mainFrame() || new URL(frame.url()).origin !== 'https://studio.invalid')
        return deny('unauthorized')
      if (data.kind === 'feedback') {
        if (typeof data.text !== 'string' || !data.text.trim() || data.text.length > 2000) return deny('invalid_input')
        feedback.push({
          id: feedback.length + 1,
          view: data.view,
          revision: data.revision,
          position: data.position,
          text: data.text
        })
        return { saved: true }
      }
      if (data.kind === 'reload') {
        userFiles = files
        return { revision }
      }
      if (data.kind !== 'permission' || !['none', 'observe', 'test'].includes(data.scope)) return deny('invalid_input')
      await reset()
      if (data.scope === 'none') return status()
      const token = epoch
      const browser = await chromium.launch({ headless: true, channel })
      if (token !== epoch || page !== windowPage) {
        await browser.close()
        return deny('revoked')
      }
      probe = browser
      servedFiles = files
      tab = await localContext(probe, () => servedFiles, 'draft.invalid')
      tab.on('framenavigated', (frame) => {
        if (frame === tab?.mainFrame()) epoch++
      })
      await tab.goto('https://draft.invalid/' + (arg('view') ? '#' + encodeURIComponent(arg('view')) : ''), {
        waitUntil: 'load'
      })
      scope = data.scope
      until = Date.now() + 900000
      timer = setTimeout(() => void reset(), 900000)
      await mirror('Prüftab bereit')
      return status()
    })
    await page.goto('https://studio.invalid/dev.html' + (arg('view') ? '#' + encodeURIComponent(arg('view')) : ''), {
      waitUntil: 'load'
    })
    return status()
  }
  const selector =
    'html, .scroll:visible, [role=region]:visible, button:visible, a[href]:visible, select:visible, textarea:visible, input:visible:not([type=password]), summary:visible, [role=button]:visible'
  let controls = []
  async function snapshot() {
    const stamp = ++epoch
    await Promise.all(controls.map((el) => el.dispose().catch(() => {})))
    if (stamp !== epoch || !tab) return deny('revoked')
    controls = (await tab.locator(selector).elementHandles()).slice(0, 120)
    const elements = await Promise.all(
      controls
        .slice(0, 120)
        .map(async (el, i) => ({
          ref: stamp + ':' + i,
          ...(await el.evaluate((node) => ({
            tag: node.tagName.toLowerCase(),
            name: (
              node.getAttribute('aria-label') ||
              node.labels?.[0]?.innerText ||
              (node.tagName === 'HTML' ? 'Viewport' : node.innerText) ||
              node.getAttribute('title') ||
              node.getAttribute('placeholder') ||
              ''
            )
              .trim()
              .slice(0, 140)
          })))
        }))
    )
    return stamp === epoch && active() !== 'none' ? { revision, elements } : deny('revoked')
  }
  async function call(name, args = {}) {
    if (!Object.hasOwn(types, name)) return deny('unknown_tool')
    const parsed = v.safeParse(input[name] || v.strictObject({}), args)
    if (!parsed.success) return deny('invalid_input')
    const data = parsed.output
    if (name === 'open_dev_browser') return open()
    if (name === 'dev_close') {
      await close()
      return { closed: true }
    }
    if (!windowPage || windowPage.isClosed()) return deny('not_open')
    if (name === 'dev_status') return status()
    if (name === 'dev_feedback') return { feedback: feedback.slice(data.after, data.after + 20) }
    if (active() === 'none' || !tab) return deny('approval_required')
    const current = tab
    if (name === 'check_snapshot') return snapshot()
    if (name === 'check_expect') {
      const visible = await current.getByText(data.text, { exact: true }).first().isVisible()
      return current === tab && active() !== 'none' ? { visible } : deny('revoked')
    }
    if (name === 'check_capture') {
      const image = await mirror('Prüfaufnahme')
      return image ? { image } : deny('revoked')
    }
    if (active() !== 'test') return deny('test_required')
    if (name === 'dev_refresh') {
      const next = await bundle()
      if (!next) return deny('invalid_source')
      if (current !== tab || active() !== 'test') return deny('revoked')
      epoch++
      servedFiles = next
      try {
        const response = await current.reload({ waitUntil: 'load' })
        if (current !== tab || active() !== 'test') return deny('revoked')
        if (!response?.ok()) {
          servedFiles = files
          return deny('invalid_source')
        }
        files = next
        revision++
      } catch {
        if (current === tab) servedFiles = files
        return deny('invalid_source')
      }
    } else if (name === 'dev_resize') {
      epoch++
      await current.setViewportSize({ width: data.width, height: 840 })
    } else {
      const [stamp, index] = data.ref.split(':').map(Number)
      const el = controls[index]
      if (stamp !== epoch || !el || !(await el.evaluate((node) => node.isConnected))) return deny('stale_ref')
      epoch++
      if (current !== tab || active() !== 'test') return deny('revoked')
      if (name === 'check_fill') {
        if (
          !(await el.evaluate((node) => node.matches('textarea,input[type=text],input[type=search],input:not([type])')))
        )
          return deny('invalid_input')
        await el.fill(data.text)
      } else if (name === 'check_scroll') await el.evaluate((node, pixels) => node.scrollBy(0, pixels), data.pixels)
      else if (name === 'check_select') await el.selectOption({ label: data.label })
      else {
        const allowed = await el.evaluate((node) =>
          node.matches('button,a[href],summary,[role=button],input[type=checkbox],input[type=radio],input[type=button]')
        )
        if (!allowed) return deny('invalid_input')
        await el.click()
      }
    }
    if (current !== tab || active() !== 'test') return deny('revoked')
    await mirror(name === 'dev_refresh' ? 'Neue Fassung im Prüftab · zum Übernehmen neu laden' : name)
    return status()
  }
  return { call, close, window: () => windowPage }
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const dev = createDevBrowser()
  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity })
  const send = (value) => process.stdout.write(JSON.stringify(value) + '\n')
  process.on('SIGTERM', () => void dev.close().finally(() => process.exit()))
  try {
    for await (const line of lines) {
      let msg
      try {
        msg = JSON.parse(line)
      } catch {
        send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })
        continue
      }
      const parsed = v.safeParse(schema, msg)
      if (!parsed.success) {
        send({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid request' } })
        continue
      }
      const { method, id, params } = parsed.output
      if (id === undefined) continue
      const envelope = { jsonrpc: '2.0', id }
      try {
        let result
        if (method === 'initialize')
          result = {
            protocolVersion: '2025-06-18',
            capabilities: { tools: {} },
            serverInfo: { name: 'minimap-dev-preview', version: '0.1.0' }
          }
        else if (method === 'ping') result = {}
        else if (method === 'tools/list') result = { tools }
        else if (method === 'tools/call') {
          const request = v.safeParse(invocation, params)
          const value = request.success
            ? await dev.call(request.output.name, request.output.arguments)
            : deny('invalid_input')
          result = value.image
            ? { content: [{ type: 'image', mimeType: 'image/png', data: value.image.toString('base64') }] }
            : { isError: !!value.reason, content: [{ type: 'text', text: JSON.stringify(value) }] }
        } else {
          send({ ...envelope, error: { code: -32601, message: 'Method not found' } })
          continue
        }
        send({ ...envelope, result })
      } catch {
        send({ ...envelope, result: { isError: true, content: [{ type: 'text', text: '{"reason":"unavailable"}' }] } })
      }
    }
  } finally {
    await dev.close()
  }
}
