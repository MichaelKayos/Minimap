const { app, BrowserWindow } = require('electron')
const assert = require('node:assert/strict')
const { Worker } = require('node:worker_threads')
const { join } = require('node:path')
const { writeFileSync, renameSync } = require('node:fs')
const { setTimeout: sleep } = require('node:timers/promises')
const dir = process.env.SQLITE_PROBE_DIR
const phase = app.commandLine.getSwitchValue('probe')
const target = join(dir, phase + '.json')
app.setPath('userData', join(dir, 'profile'))
app.disableHardwareAcceleration()
app.on('window-all-closed', () => {})

function finish(data) {
  writeFileSync(target + '.tmp', JSON.stringify(data))
  renameSync(target + '.tmp', target)
  if (phase !== 'interrupt' || data.error) app.exit(data.error ? 1 : 0)
}

function worker(task, id) {
  return new Promise((ok, fail) => {
    const job = new Worker(join(__dirname, 'storage.cjs'), { workerData: { task, id } })
    let result
    job.once('message', data => { result = data })
    job.once('error', fail)
    job.once('exit', code => code === 0 && result !== undefined ? ok(result) : fail(new Error('Worker ' + code)))
  })
}

async function observe(run) {
  let prev = performance.now()
  let max = 0
  const timer = setInterval(() => {
    const now = performance.now()
    max = Math.max(max, now - prev)
    prev = now
  }, 5)
  await sleep(30)
  const result = await run()
  await sleep(30)
  clearInterval(timer)
  return { ...result, maxGapMs: Math.round(max * 10) / 10 }
}

async function probe() {
  assert.ok(app.isPackaged && app.getAppPath().endsWith('app.asar') && process.type === 'browser')
  if (phase === 'interrupt') {
    const { db, uncommittedWalBytes } = require('./storage.cjs').interrupt()
    // Verbindung bis zum harten Abbruch durch den Elternprozess offen halten.
    setInterval(() => { assert.ok(db.isOpen) }, 1000)
    return { uncommittedWalBytes }
  }
  if (phase === 'recover') return worker('recover')
  const header = { packaged: app.isPackaged, platform: process.platform, arch: process.arch,
    electron: process.versions.electron, node: process.versions.node }
  const sample = await observe(() => worker('seed'))
  const windows = [1,2].map(() => new BrowserWindow({ show: false }))
  const writes = await Promise.all(windows.map(win => worker('reserve', win.id)))
  assert.deepEqual(writes.sort(), [0,1])
  const main = []
  const offloaded = []
  for (let i=0; i<3; i++) {
    main.push(await observe(require('./storage.cjs').scan))
    offloaded.push(await observe(() => worker('scan')))
    assert.equal(main[i].size, offloaded[i].size)
  }
  windows.forEach(win => win.destroy())
  return { ...header, ...sample, writes, main, offloaded }
}

app.whenReady().then(probe).then(finish, error => finish({error: error.stack}))
