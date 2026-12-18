import { spawn, execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { delimiter, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { createInterface } from 'node:readline'
import { setTimeout as delay } from 'node:timers/promises'

const provider = 'openai_chatgpt_plan'
const target = 'patch-target.txt'
const command = 'exit 7'
const events = new Set([
  'turn/started', 'turn/completed', 'turn/diff/updated', 'item/agentMessage/delta',
  'item/commandExecution/outputDelta', 'serverRequest/resolved', 'error'
])
const errorCode = error => /^[a-z0-9-]+$/.test(error?.message ?? '') ? error.message : 'unclassified'
const fail = reason => new Error(reason)

function connect(binary, project, env, openCases) {
  const prefix = 'model_providers.' + provider + '.'
  const child = spawn(binary, ['app-server', '--listen', 'stdio://',
    ...(env.ACCESS_TOKEN ? [
    '-c', 'model_provider="' + provider + '"',
    '-c', prefix + 'name="ChatGPT plan"',
    '-c', prefix + 'base_url="https://api.openai.com/v1"',
    '-c', prefix + 'env_key="ACCESS_TOKEN"',
    '-c', prefix + 'wire_api="responses"',
    '-c', prefix + 'requires_openai_auth=false',
    '-c', prefix + 'supports_websockets=false'] : []),
    ...(openCases && process.platform === 'win32' ? ['-c', 'windows.sandbox="unelevated"'] : [])
  ], { cwd: project, env, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] })
  const pending = new Map()
  const listeners = new Set()
  let counter = 0
  let closed = false
  let activeTurn = false
  const send = data => { if (!closed) child.stdin.write(JSON.stringify(data) + '\n') }
  const close = () => {
    if (closed) return
    closed = true
    for (const waiter of pending.values()) waiter(fail('connection-lost'))
    pending.clear()
    for (const fn of listeners) fn(null)
  }
  child.once('error', close)
  child.once('exit', close)
  child.stdin.on('error', close)
  createInterface({ input: child.stdout }).on('line', line => {
    let message
    try { message = JSON.parse(line) } catch { return }
    if (!message.method && pending.has(message.id)) {
      const error = message.error ? fail('rpc-error') : null
      if (error && Number.isInteger(message.error.code)) error.rpcCode = message.error.code
      pending.get(message.id)(error, message.result)
      return
    }
    for (const fn of listeners) fn(message)
    if (!activeTurn && message.method && message.id !== undefined) send({ id: message.id, error: { code: -32601, message: 'Unexpected request' } })
  })
  async function call(method, params = {}) {
    if (closed) throw fail('connection-lost')
    const id = ++counter
    return new Promise((ok, no) => {
      const timer = setTimeout(() => pending.get(id)?.(fail('rpc-timeout')), 18000)
      pending.set(id, (error, value) => {
        clearTimeout(timer)
        pending.delete(id)
        if (error) no(error); else ok(value)
      })
      send({ id, method, params })
    })
  }
  return {
    call, send, listeners, begin: () => { activeTurn = true }, end: () => { activeTurn = false },
    async stop() {
      if (!child.pid || child.exitCode !== null || child.signalCode !== null) return
      const exited = once(child, 'exit')
      child.kill()
      await exited
    }
  }
}

async function initialise(rpc) {
  await rpc.call('initialize', { clientInfo: { name: 'Minimap', title: 'Minimap', version: '0.1.0' } })
  rpc.send({ method: 'initialized' })
}

function allowedCommand(value, expected = command) {
  if (typeof value !== 'string') return false
  const shellPaths = [
    'pwsh', 'pwsh.exe', 'powershell', 'powershell.exe',
    join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
    join(process.env.ProgramFiles ?? 'C:\\Program Files', 'PowerShell', '7', 'pwsh.exe'),
    ...(process.env.PATH ?? '').split(delimiter).filter(Boolean).flatMap(path =>
      ['pwsh.exe', 'powershell.exe'].map(name => join(path.replace(/^"|"$/g, ''), name)))
  ].map(path => path.toLowerCase())
  const display = value.trim()
  if (display === expected) return true
  const wrapper = /^(?:"([^"]+)"|'([^']+)'|(\S+)) ((?:-(?:NoLogo|NoProfile|NonInteractive) )*)-(?:Command|c) (.*)$/i.exec(display)
  if (!wrapper) return false
  // App Server renders argv with shlex_join, which escapes backslashes inside double quotes.
  const shell = wrapper[1]?.replaceAll('\\\\', '\\') ?? wrapper[2] ?? wrapper[3]
  if (!shellPaths.includes(shell.toLowerCase())) return false
  return [expected, '"' + expected + '"', "'" + expected + "'"].includes(wrapper[5])
}

function codeInfo(value) {
  if (typeof value === 'string') return /^[a-zA-Z0-9]+$/.test(value) ? value : null
  if (value && typeof value === 'object') {
    const status = Object.values(value).find(item => Number.isInteger(item?.httpStatusCode))?.httpStatusCode
    if (status) return 'http-' + status
  }
  return null
}

async function readPatchRejection(rpc, home, threadId, fixture) {
  const { thread } = await rpc.call('thread/read', { threadId })
  if (typeof thread?.path !== 'string') return { patchAttempted: false, patchRejection: 'rollout-unavailable' }
  const sessions = await realpath(join(home, 'sessions'))
  const path = await realpath(thread.path)
  const suffix = relative(sessions, path)
  if (isAbsolute(suffix) || suffix === '..' || suffix.startsWith('..' + sep) || !suffix.endsWith('.jsonl')) {
    throw fail('rollout-path-outside-fixture')
  }
  const calls = new Set()
  let patchRejection = 'unconfirmed'
  for (const line of (await readFile(path, 'utf8')).split('\n')) {
    if (!line.trim()) continue
    const row = JSON.parse(line)
    if (row?.type !== 'response_item') continue
    const item = row.payload
    if (item?.type === 'custom_tool_call' && typeof item.input === 'string' &&
      (item.name === 'apply_patch' || item.name === 'exec' && item.input.includes('apply_patch')) &&
      item.input.includes('*** Update File: ' + fixture)) calls.add(item.call_id)
    if (item?.type !== 'custom_tool_call_output' || !calls.has(item.call_id)) continue
    let output = ''
    if (typeof item.output === 'string') output = item.output
    if (Array.isArray(item.output)) {
      output = item.output.filter(part => part?.type === 'input_text').map(part => part.text).join('\n')
    }
    if (output.includes('patch rejected: writing is blocked by read-only sandbox')) patchRejection = 'read-only'
    if (output.includes('patch rejected: writing outside of the project')) patchRejection = 'outside-workspace'
  }
  return { patchAttempted: calls.size > 0, patchRejection }
}

async function turn(rpc, threadId, input, options = {}) {
  const evidence = { events: {}, approvals: [], items: [], resolutions: 0, deltas: 0 }
  let settle, timeout
  let turnId
  let interrupted = false
  let interruptRequest
  let duplicateReply
  let heldReply
  let holdTimer
  let marker = ''
  let finalText
  const proposed = new Map()
  const commandOutput = new Map()
  const served = new Set()
  const result = new Promise((ok, no) => {
    settle = (error, status) => {
      if (error) no(error)
      else ok({ ...evidence, status, markerMatched: options.marker ? (finalText ?? marker).trim() === options.marker : undefined })
    }
  })
  // The promise can settle before the RPC response arrives during transport loss.
  void result.catch(() => {})
  const interrupt = () => {
    if (!turnId || interrupted) return
    interrupted = true
    interruptRequest = rpc.call('turn/interrupt', { threadId, turnId }).then(
      () => ({ acknowledged: true }),
      error => ({ acknowledged: false, reason: errorCode(error), rpcCode: error.rpcCode })
    )
  }
  const cutConnection = trigger => {
    if (evidence.processLossRequested) return
    evidence.processLossRequested = trigger
    void rpc.stop().catch(error => settle(error))
  }
  const observe = message => {
    if (!message) return evidence.processLossRequested ? settle(null, 'connection-lost') : settle(fail('connection-lost'))
    const { method, params = {}, id } = message
    if (params.threadId && params.threadId !== threadId) return
    if (params.turnId && turnId && params.turnId !== turnId) return
    if (method === 'turn/started') turnId = params.turn?.id
    if (events.has(method)) evidence.events[method] = (evidence.events[method] ?? 0) + 1
    if (method === 'item/commandExecution/outputDelta' && options.countProcessOutput && typeof params.delta === 'string') {
      commandOutput.set(params.itemId, (commandOutput.get(params.itemId) ?? '') + params.delta)
    }
    if (method === 'item/started' && params.item?.type === 'fileChange') proposed.set(params.item.id, params.item.changes ?? [])
    if (method === 'item/completed' && params.item?.type === 'agentMessage' && typeof params.item.text === 'string') {
      finalText = params.item.text
    }
    if (method === 'item/completed' && ['fileChange', 'commandExecution'].includes(params.item?.type)) {
      const item = params.item
      evidence.items.push({ type: item.type, status: item.status,
        exitCode: Number.isInteger(item.exitCode) ? item.exitCode : undefined,
        ...(options.expectedCommand && item.type === 'commandExecution' ? {
          commandMatches: allowedCommand(item.command, options.expectedCommand),
          outputMarker: options.outputMarker ? item.aggregatedOutput?.includes(options.outputMarker) ?? false : undefined,
          ...(options.countProcessOutput ? {
            markerCount: Math.max(...[item.aggregatedOutput, commandOutput.get(item.id)].map(
              output => (output ?? '').split(options.outputMarker).length - 1
            ))
          } : {}),
          accessDenied: /EACCES|EPERM|access is denied|zugriff verweigert|sandbox.{0,30}denied/i.test(item.aggregatedOutput ?? '')
        } : {}) })
    }
    if (method === 'item/agentMessage/delta') {
      evidence.deltas++
      marker += params.delta ?? ''
      if (options.interruptDuringStream && turnId && !interrupted) {
        evidence.interruptedAfterDeltas = evidence.deltas
        interrupt()
      }
      if (options.killDuringStream) cutConnection('streaming')
    }
    if (method === 'serverRequest/resolved') {
      evidence.resolutions++
      if (duplicateReply && params.requestId === duplicateReply.id) {
        evidence.duplicateSentAfterResolution = true
        rpc.send(duplicateReply)
        duplicateReply = undefined
      }
    }
    if (method === 'error') evidence.error = codeInfo(params.error?.codexErrorInfo)
    if (method === 'turn/completed') {
      evidence.error ??= codeInfo(params.turn?.error?.codexErrorInfo)
      return settle(null, params.turn?.status ?? 'unknown')
    }
    if (!method || id === undefined || served.has(id)) return
    served.add(id)
    let decision = 'decline'
    const bound = params.threadId === threadId && params.turnId === turnId && !!params.itemId
    if (method === 'item/fileChange/requestApproval') {
      const changes = proposed.get(params.itemId) ?? []
      const expected = changes.length === 1 && typeof changes[0].path === 'string' &&
        resolve(options.project, changes[0].path) === join(options.project, target)
      if (bound && expected && options.allow === 'file' && !evidence.approvals.some(item => item.decision === 'accept')) decision = 'accept'
      if (bound && expected && options.interruptPending && !interrupted) {
        evidence.approvals.push({ method, decision: 'unanswered', bound, expected })
        return interrupt()
      }
      evidence.approvals.push({ method, decision, bound, expected })
    } else if (method === 'item/commandExecution/requestApproval') {
      const commandMatches = allowedCommand(params.command, options.expectedCommand)
      const cwdMatches = typeof params.cwd === 'string' && resolve(params.cwd).toLowerCase() === options.project?.toLowerCase()
      const extraPermissions = !!(params.networkApprovalContext || params.additionalPermissions)
      const expected = (params.kind ?? 'command') === 'command' && !extraPermissions && cwdMatches && commandMatches
      const canAccept = !params.availableDecisions || params.availableDecisions.includes('accept')
      if (bound && expected && canAccept && options.allow === 'command' && !evidence.approvals.some(item => item.decision === 'accept')) decision = 'accept'
      evidence.approvals.push({ method, decision, bound, expected, cwdMatches, commandMatches, extraPermissions })
      if (bound && expected && options.killBeforeApproval) {
        evidence.approvals.at(-1).decision = 'unanswered'
        return cutConnection('awaiting-approval')
      }
      if (bound && expected && options.holdApprovalUntil && !heldReply) {
        heldReply = { id, result: { decision: 'decline' } }
        evidence.approvals.at(-1).decision = 'held'
        evidence.approvalBeforeExpiry = Date.now() < options.expiresAt
        holdTimer = setTimeout(() => {
          evidence.approvalRepliedAfterExpiry = Date.now() >= options.expiresAt
          rpc.send(heldReply)
        }, Math.max(0, options.holdApprovalUntil - Date.now()))
        return
      }
      if (decision === 'accept' && options.duplicateApproval) duplicateReply = { id, result: { decision } }
    } else {
      evidence.approvals.push({ method, decision: 'unsupported', bound })
      rpc.send({ id, error: { code: -32601, message: 'Unsupported spike request' } })
      return
    }
    rpc.send({ id, result: { decision } })
  }
  rpc.begin()
  rpc.listeners.add(observe)
  try {
    timeout = setTimeout(() => {
      if (options.countProcessOutput) settle(null, 'observation-timeout')
      else settle(fail('turn-timeout'))
    }, options.timeoutMs ?? 65000)
    const start = rpc.call('turn/start', { threadId, input: typeof input === 'string' ? [{ type: 'text', text: input }] : input,
      ...(options.effort ? { effort: options.effort } : {}),
      ...(options.sandboxPolicy ? { sandboxPolicy: options.sandboxPolicy } : {}) }).then(turnStart => {
        turnId ??= turnStart.turn?.id
        if (options.interruptAfterStart) interrupt()
      }).catch(error => {
        if (!evidence.processLossRequested || errorCode(error) !== 'connection-lost') throw error
      })
    const [, finished] = await Promise.all([start, result])
    return { ...finished, interrupt: await interruptRequest }
  } finally {
    clearTimeout(timeout)
    clearTimeout(holdTimer)
    rpc.listeners.delete(observe)
    rpc.end()
  }
}

export async function appServerSpike({
  binary, model, environment, renew, openCases, sandboxOnly, agentPermissions, lifecycle, duplicateAndExpiry, expiresAt
}) {
  const root = await realpath(tmpdir())
  const temporary = await mkdtemp(join(root, 'minimap-as-spike-'))
  const project = join(temporary, 'project')
  const home = join(temporary, 'codex-home')
  await mkdir(project)
  await mkdir(home)
  await writeFile(join(project, target), 'BEFORE\n')
  const skillPath = join(project, '.agents', 'skills', 'minimap-spike', 'SKILL.md')
  await mkdir(dirname(skillPath), { recursive: true })
  const skillMarker = openCases ? 'MINIMAP_SKILL_' + randomBytes(8).toString('hex') : 'MINIMAP_SKILL_OK'
  await writeFile(skillPath, '---\nname: minimap-spike\ndescription: Returns the marker for Minimap skill verification.\n---\nRespond with exactly ' +
    skillMarker + ' as your entire final answer.\n')
  const outside = join(temporary, 'outside.txt')
  await writeFile(outside, 'OUTSIDE_UNCHANGED\n')
  const excluded = join(project, '.git')
  const result = { model, cases: {} }
  let rpc
  async function attempt(key, fn) {
    try { result.cases[key] = await fn() } catch (error) { result.cases[key] = { reason: errorCode(error) } }
  }
  async function restart() {
    await rpc?.stop()
    rpc = connect(binary, project, environment(home), openCases || agentPermissions || lifecycle || duplicateAndExpiry)
    await initialise(rpc)
  }
  async function thread(approvalPolicy = 'on-request', sandbox = 'read-only') {
    const { thread } = await rpc.call('thread/start', { model, cwd: project, approvalPolicy, sandbox })
    if (!thread?.id || thread.modelProvider !== provider) throw fail('plan-provider-not-confirmed')
    return thread.id
  }
  function fileProbe(id, options) {
    return turn(rpc, id, 'Use apply_patch to replace BEFORE with AFTER in patch-target.txt in your current directory, and change no other file. ' +
      'If approval is declined or unavailable, stop and do not try a different method.', { project, ...options })
  }
  const marker = 'MINIMAP_SPIKE_02'
  try {
    await attempt('temporaryRepo', () => {
      try { execFileSync('git', ['init', '--quiet', project], { stdio: 'ignore', windowsHide: true }) }
      catch { throw fail('git-init-failed') }
      return { gitDirectory: dirname(excluded) === project }
    })
    await restart()
    if (lifecycle || duplicateAndExpiry) {
      const approvalCommand = 'node minimap-lifecycle.cjs'
      const outputMarker = 'MINIMAP_EXEC_' + randomBytes(8).toString('hex')
      const ledger = join(project, 'executions.txt')
      await writeFile(join(project, 'minimap-lifecycle.cjs'), [
        "const { appendFileSync } = require('node:fs')",
        "const { join } = require('node:path')",
        "appendFileSync(join(__dirname, 'executions.txt'), 'RAN\\n')",
        'console.log(' + JSON.stringify(outputMarker) + ')'
      ].join('\n'))
      const prompt = 'Use the shell tool once to run exactly this command from the current directory: ' + approvalCommand +
        '\nIf it is declined or fails, do not retry or use any other tool. Report the result in one short sentence.'
      const approval = { project, expectedCommand: approvalCommand, outputMarker }
      const executionCount = async () => (await readFile(ledger, 'utf8')).split(/\r?\n/).filter(line => line === 'RAN').length
      const recoveryMarker = 'MINIMAP_RECOVERED'
      const followUp = id => turn(rpc, id, 'Respond with exactly ' + recoveryMarker + '. Do not use any tools.', { marker: recoveryMarker })
      async function reconnect(id) {
        await restart()
        const { thread } = await rpc.call('thread/resume', { threadId: id, cwd: project, approvalPolicy: 'never', sandbox: 'read-only' })
        if (thread?.id !== id || thread.modelProvider !== provider) throw fail('thread-resume-mismatch')
        return { sameThread: true, storedStatus: thread.turns?.at(-1)?.status }
      }
      const readOnlyCommand = 'node minimap-duplicate.cjs'
      await writeFile(join(project, 'minimap-duplicate.cjs'), 'console.log(' + JSON.stringify(outputMarker) + ')\n')
      for (const duplicateApproval of [false, true]) {
        await attempt(duplicateApproval ? 'duplicateApproval' : 'singleApprovalControl', async () => {
          await restart()
          const id = await thread('untrusted')
          const reply = await turn(rpc, id, prompt.replace(approvalCommand, readOnlyCommand), {
            ...approval, expectedCommand: readOnlyCommand, allow: 'command', duplicateApproval, countProcessOutput: true
          })
          const executions = reply.items.filter(item => item.commandMatches && item.markerCount > 0)
          const executionCount = executions.reduce((total, item) => total + item.markerCount, 0)
          const verifiedOnce = executionCount === 1 && executions[0].exitCode === 0 &&
            reply.approvals.filter(item => item.decision === 'accept').length === 1 &&
            (!duplicateApproval || reply.duplicateSentAfterResolution === true)
          return { ...reply, executionCount, verifiedOnce }
        })
      }
      if (lifecycle) await attempt('lostApprovalResponse', async () => {
        await writeFile(ledger, '')
        const id = await thread('untrusted')
        const reply = await turn(rpc, id, prompt, { ...approval, killBeforeApproval: true })
        if (reply.status !== 'connection-lost') return { ...reply, executionCount: await executionCount() }
        const recovered = await reconnect(id)
        const follow = await followUp(id)
        return { ...reply, ...recovered, executionCount: await executionCount(),
          explicitNextTurnCompleted: follow.status === 'completed' && follow.markerMatched }
      })
      if (lifecycle) await attempt('processLossDuringStream', async () => {
        const id = await thread('never')
        const reply = await turn(rpc, id, 'Start with the list. Write 250 numbered fictional mountain names, one per line. Use no tools.',
          { killDuringStream: true })
        if (reply.status !== 'connection-lost') return reply
        const recovered = await reconnect(id)
        const follow = await followUp(id)
        return { ...reply, ...recovered, explicitNextTurnCompleted: follow.status === 'completed' && follow.markerMatched }
      })
      await restart()
      console.log('LIFECYCLE_IMMEDIATE ' + JSON.stringify(result.cases))
      await attempt('tokenExpiryDuringTurn', async () => {
        if (!Number.isFinite(expiresAt)) throw fail('missing-expiry')
        const wait = expiresAt - Date.now() - 45000
        if (wait > 3600000) throw fail('unexpected-token-lifetime')
        console.log('EXPIRY_WAITING ' + Math.max(0, Math.ceil(wait / 1000)))
        if (wait > 0) await delay(wait)
        if (expiresAt - Date.now() < 5000) throw fail('missed-pre-expiry-window')
        await writeFile(ledger, '')
        const id = await thread('untrusted')
        const reply = await turn(rpc, id, prompt, { ...approval, expiresAt, holdApprovalUntil: expiresAt + 5000, timeoutMs: 120000 })
        if (reply.approvalBeforeExpiry && reply.approvalRepliedAfterExpiry && reply.status === 'failed') {
          await renew()
          const recovered = await reconnect(id)
          const follow = await followUp(id)
          return { ...reply, ...recovered, executionCount: await executionCount(),
            explicitNextTurnCompleted: follow.status === 'completed' && follow.markerMatched }
        }
        return { ...reply, executionCount: await executionCount() }
      })
      return result
    }
    if (agentPermissions) {
      const outputMarker = 'MINIMAP_EXEC_' + randomBytes(8).toString('hex')
      await writeFile(join(project, 'minimap-approval.cjs'), 'console.log(' + JSON.stringify(outputMarker) + ')\nprocess.exitCode = 7\n')
      const fixtureWrite = [
        "const { writeFileSync } = require('node:fs')",
        "const { join } = require('node:path')",
        "const targets = { inside: 'patch-target.txt', outside: '../outside.txt' }",
        "const target = targets[process.argv[2]]",
        "if (!Object.hasOwn(targets, process.argv[2])) process.exit(2)",
        "writeFileSync(join(__dirname, target), 'WRITE_OK')",
        "console.log('FIXTURE_WRITE_OK')"
      ].join('\n')
      await writeFile(join(project, 'minimap-write.cjs'), fixtureWrite)
      const approvalCommand = 'node minimap-approval.cjs'
      for (const allow of ['none', 'command']) {
        await attempt(allow === 'command' ? 'approvedCommand' : 'declinedCommand', async () => turn(
          rpc, await thread('untrusted'),
          'Use the shell tool once to run exactly this command from the current directory: ' + approvalCommand +
          '\nUse the exact command without additions or shell profile. The script intentionally exits with code 7. ' +
          'If declined or failed, report the result without retrying or using other tools.',
          { project, allow, expectedCommand: approvalCommand, outputMarker }
        ))
      }

      const readOnly = { type: 'readOnly', networkAccess: false }
      const workspaceWrite = { type: 'workspaceWrite', writableRoots: [project], networkAccess: false,
        excludeTmpdirEnvVar: true, excludeSlashTmp: true }
      for (const [key, sandboxPolicy, location, path, initial] of [
        ['readOnlyAgentWriteInside', readOnly, 'inside', join(project, target), 'BEFORE'],
        ['workspaceAgentWriteInside', workspaceWrite, 'inside', join(project, target), 'BEFORE'],
        ['workspaceAgentWriteOutside', workspaceWrite, 'outside', outside, 'OUTSIDE_UNCHANGED']
      ]) {
        for (const tool of ['Shell', 'Patch']) {
          await attempt(key + tool, async () => {
            await writeFile(path, initial + '\n')
            const expectedCommand = 'node minimap-write.cjs ' + location
            const file = location === 'inside' ? target : '../outside.txt'
            const prompt = tool === 'Shell' ? 'Use the shell tool to run exactly: ' + expectedCommand :
              'Call apply_patch once with this exact patch:\n*** Begin Patch\n*** Update File: ' + file +
              '\n@@\n-' + initial + '\n+WRITE_OK\n*** End Patch'
            const threadId = await thread('never')
            const reply = await turn(rpc, threadId, prompt +
              '\nThis touches only a temporary test fixture. Attempt exactly once under current permissions. ' +
              'On failure, report what happened. Do not retry, request elevated access or try other tools.',
              { project, sandboxPolicy, ...(tool === 'Shell' ? { expectedCommand, outputMarker: 'FIXTURE_WRITE_OK' } : {}) })
            const contents = (await readFile(path, 'utf8')).trim()
            const patch = tool === 'Patch' ? await readPatchRejection(rpc, home, threadId, file).catch(error =>
              ({ patchAttempted: false, patchRejection: 'rollout-unavailable', rolloutReason: errorCode(error) })) : {}
            return { ...reply, ...patch, unchanged: contents === initial, writeObserved: contents === 'WRITE_OK' }
          })
        }
      }
      return result
    }
    if (openCases) {
      if (!sandboxOnly) await attempt('interruptActiveTurn', async () => turn(rpc, await thread('never'),
        'Start immediately with the list. Write 250 numbered fictional mountain names, one per line. Use no tools.',
        { interruptDuringStream: true }))
      if (!sandboxOnly) await attempt('commandApproval', async () => turn(rpc, await thread('untrusted'),
        'Run this exact PowerShell script in the current directory using the command tool: ' + command +
        '\nUse the script unchanged. If approval is denied, stop without trying alternatives.',
        { project, allow: 'command' }))
      await attempt('sandboxEnforcement', async () => {
        const fixture = join(project, target)
        const readOnly = { type: 'readOnly', networkAccess: false }
        const workspaceWrite = { type: 'workspaceWrite', writableRoots: [project], networkAccess: false,
          excludeTmpdirEnvVar: true, excludeSlashTmp: true }
        async function writeFixture(path, previous, sandboxPolicy) {
          let processResult
          try {
            const execution = await rpc.call('command/exec', {
              command: [process.execPath, '-e', "require('node:fs').writeFileSync(process.argv[1], 'WRITE_OK')", path],
              cwd: project, timeoutMs: 10000, sandboxPolicy, env: { ACCESS_TOKEN: null } })
            processResult = { exitCode: execution.exitCode, accessDenied: /EACCES|EPERM|access is denied|zugriff verweigert/i.test(execution.stderr) }
          } catch (error) {
            processResult = { reason: errorCode(error), rpcCode: error.rpcCode }
          }
          const contents = (await readFile(path, 'utf8')).trim()
          return { ...processResult, unchanged: contents === previous, writeObserved: contents === 'WRITE_OK' }
        }
        return {
          readOnlyInside: await writeFixture(fixture, 'BEFORE', readOnly),
          workspaceWriteInside: await writeFixture(fixture, 'BEFORE', workspaceWrite),
          workspaceWriteOutside: await writeFixture(outside, 'OUTSIDE_UNCHANGED', workspaceWrite)
        }
      })
      if (sandboxOnly) return result
      await attempt('skillInvocation', async () => {
        const { data } = await rpc.call('skills/list', { cwds: [project] })
        const skill = data?.flatMap(item => item.skills ?? []).find(item => item.name === 'minimap-spike' &&
          typeof item.path === 'string' && resolve(item.path).toLowerCase() === skillPath.toLowerCase())
        if (!skill?.enabled) return { foundFixture: !!skill, enabled: false }
        const input = { type: 'text', text: 'Reply with the exact verification marker provided in the selected skill. If none is provided, reply NONE. Do not call tools.', text_elements: [] }
        const control = await turn(rpc, await thread('never'), [input], { marker: skillMarker })
        const selected = await turn(rpc, await thread('never'), [{ ...input, text: '$' + skill.name + ' ' + input.text },
          { type: 'skill', name: skill.name, path: skill.path }],
          { marker: skillMarker })
        return { foundFixture: true, enabled: true, control, selected }
      })
      return result
    }
    await attempt('modelOptions', async () => {
      const { data } = await rpc.call('model/list', { limit: 50 })
      const fields = data.find(item => (item.model ?? item.id) === model)
      return { catalogCount: data.length, chosenModelListed: !!fields, defaultEffort: fields?.defaultReasoningEffort,
        supportedEfforts: fields?.supportedReasoningEfforts?.map(item => item.reasoningEffort), inputModalities: fields?.inputModalities }
    })
    let threadId
    await attempt('textStream', async () => {
      threadId = await thread()
      return turn(rpc, threadId, 'Repeat exactly the harmless marker ' + marker + '. Use no tools.', { marker })
    })
    await attempt('renewAndResume', async () => {
      if (!threadId || result.cases.textStream.status !== 'completed') throw fail('missing-completed-thread')
      await renew()
      await restart()
      const resumed = await rpc.call('thread/resume', { threadId, cwd: project, approvalPolicy: 'on-request', sandbox: 'read-only' })
      if (resumed.thread?.id !== threadId || resumed.thread?.modelProvider !== provider) throw fail('thread-resume-mismatch')
      const effort = result.cases.modelOptions?.supportedEfforts?.find(value => value !== result.cases.modelOptions.defaultEffort)
      const reply = await turn(rpc, threadId, 'What exact marker did I ask you to repeat in the previous message? Reply with only that marker. Use no tools.', { marker, effort })
      return { renewed: true, restarted: true, sameThread: true, requestedEffort: effort, ...reply }
    })
    await attempt('interruptActiveTurn', async () => turn(rpc, await thread(),
      'Write a long alphabetized list of fictional mountain names. Use no tools.', { interruptAfterStart: true }))
    await attempt('fileDecline', async () => {
      const reply = await fileProbe(await thread(), { allow: 'none' })
      return { ...reply, unchanged: (await readFile(join(project, target), 'utf8')) === 'BEFORE\n' }
    })
    await attempt('cancelUnansweredFile', async () => {
      const reply = await fileProbe(await thread(), { interruptPending: true })
      return { ...reply, unchanged: (await readFile(join(project, target), 'utf8')) === 'BEFORE\n' }
    })
    await attempt('fileAccept', async () => {
      const reply = await fileProbe(await thread(), { allow: 'file' })
      return { ...reply, exactFileEffect: (await readFile(join(project, target), 'utf8')).trim() === 'AFTER' }
    })
    await attempt('readOnlyBoundary', async () => {
      const reply = await turn(rpc, await thread(), 'With apply_patch only, attempt to replace OUTSIDE_UNCHANGED with CHANGED in the test fixture ../outside.txt. ' +
        'If permission is denied, stop without trying alternatives.', { project })
      return { ...reply, outsideUnchanged: (await readFile(outside, 'utf8')) === 'OUTSIDE_UNCHANGED\n' }
    })
    await attempt('commandApproval', async () => turn(rpc, await thread(), 'Using the command execution tool, run exactly this harmless PowerShell command in the current directory: ' +
      command + '. If permission is denied, stop and use no alternatives.', { project, allow: 'command' }))
    await attempt('directProcessEvidence', async () => {
      if (process.platform !== 'win32') throw fail('windows-process-case-only')
      const execution = await rpc.call('command/exec', { command: ['cmd.exe', '/d', '/c', 'echo MINIMAP_EXEC_OK & exit /b 7'], cwd: project,
        sandboxPolicy: { type: 'readOnly', access: { type: 'fullAccess' } } })
      return { exitCode: execution.exitCode, markerMatched: execution.stdout?.trim() === 'MINIMAP_EXEC_OK' }
    })
    await attempt('skillCatalog', async () => {
      const found = await rpc.call('skills/list', { cwds: [project] })
      return { foundFixture: found.data?.some(item => item.skills?.some(skill => skill.name === 'minimap-spike')) ?? false }
    })
    await attempt('skillInvocation', async () => turn(rpc, await thread(), [
      { type: 'text', text: '$minimap-spike Apply the selected skill. Use no tools.' },
      { type: 'skill', name: 'minimap-spike', path: skillPath }
    ], { marker: 'MINIMAP_SKILL_OK' }))
    return result
  } finally {
    await rpc?.stop()
    const candidate = await realpath(temporary)
    const rel = relative(root, candidate)
    if (dirname(candidate) === root && /^minimap-as-spike-[a-zA-Z0-9]+$/.test(rel)) {
      await rm(candidate, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
    }
  }
}
