import { spawn, execFileSync } from 'node:child_process'
import { createHash, createPublicKey, randomBytes, randomUUID, verify } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { appServerSpike } from './app-server-spike.mjs'

const issuer = 'https://auth.openai.com'
const resource = 'https://api.openai.com/v1'
const planScope = 'chatgpt.tokens.use.direct'
const provider = 'openai_chatgpt_plan'
const name = 'Minimap'
const report = { platform: process.platform, architecture: process.arch, mode: 'SIWC' }
const lifecycleRun = process.argv.includes('--lifecycle') || process.argv.includes('--duplicate-and-expiry')
const runStamp = new Date().toISOString().replaceAll(':', '-')

function reject(reason) { throw new Error(reason) }
const form = fields => ({ method: 'POST', body: new URLSearchParams(fields) })
const random = () => randomBytes(32).toString('base64url')

async function printResult(result) {
  const payload = JSON.stringify(result)
  console.log('RESULT ' + payload)
  if (!lifecycleRun) return
  const directory = join(process.env.LOCALAPPDATA || join(homedir(), '.config'), 'Minimap-SIWC-Spike', 'results')
  try {
    await mkdir(directory, { recursive: true, mode: 0o700 })
    await writeFile(join(directory, 'lifecycle-' + runStamp + '.json'), payload + '\n', { flag: 'wx', mode: 0o600 })
  } catch {
    console.log('RESULT_PERSISTENCE_FAILED')
  }
}

async function json(url, options = {}) {
  const response = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(15000) })
  if (!response.ok) reject('http-' + response.status)
  return response.json()
}

async function verifyIdentity(token, clientId, nonce, metadata) {
  const parts = typeof token === 'string' ? token.split('.') : []
  if (parts.length !== 3) reject('invalid-id-token')
  const [headerPart, claimsPart, signature] = parts
  const decode = part => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'))
  const header = decode(headerPart)
  if (header.alg !== 'RS256') reject('unexpected-signature-algorithm')
  const { keys } = await json(metadata.jwks_uri)
  const key = keys.find(item => item.kid === header.kid && item.kty === 'RSA')
  if (!key || !verify('RSA-SHA256', Buffer.from(headerPart + '.' + claimsPart),
    createPublicKey({ key, format: 'jwk' }), Buffer.from(signature, 'base64url'))) reject('invalid-id-signature')
  const claims = decode(claimsPart)
  const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud]
  if (claims.iss !== issuer || !audience.includes(clientId) ||
      (audience.length > 1 && claims.azp !== clientId) || !Number.isFinite(claims.exp) ||
      claims.exp <= Date.now() / 1000 || claims.nonce !== nonce || typeof claims.sub !== 'string' ||
      !claims.sub) reject('invalid-id-claims')
}

async function hostIdentity() {
  const directory = join(process.env.LOCALAPPDATA || join(homedir(), '.config'), 'Minimap-SIWC-Spike')
  const file = join(directory, 'host-id')
  await mkdir(directory, { recursive: true, mode: 0o700 })
  await writeFile(file, 'urn:uuid:' + randomUUID() + '\n', { flag: 'wx', mode: 0o600 }).catch(error => {
    if (error.code !== 'EEXIST') throw error
  })
  const saved = (await readFile(file, 'utf8')).trim()
  if (!/^urn:uuid:[0-9a-f-]{36}$/i.test(saved)) reject('invalid-host-id')
  return saved
}

function requirePlan(token) {
  if (typeof token?.access_token !== 'string' || !token.access_token) reject('missing-authorization')
  if (!(token.scope || '').split(/\s+/).includes(planScope)) reject('missing-plan-grant')
}

function childEnv(temporary, accessToken, source = process.env) {
  if (!accessToken) reject('missing-authorization')
  const names = /^(PATH|SystemRoot|WINDIR|COMSPEC|PATHEXT|TEMP|TMP|APPDATA|LOCALAPPDATA|USERPROFILE|LANG|LC_ALL)$/i
  const isolated = Object.fromEntries(Object.entries(source).filter(([key]) => names.test(key)))
  return { ...isolated, CODEX_HOME: temporary, ACCESS_TOKEN: accessToken }
}

async function authorize(metadata, hostId) {
  const state = random()
  const nonce = random()
  const verifier = random()
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  let settle, redirect, timer
  let started = false
  let returned = false
  const callback = new Promise(resolveCallback => { settle = resolveCallback })
  const html = '<!doctype html><meta charset="utf-8"><title>Minimap — lokaler Abo-Test</title>'
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Content-Security-Policy', "default-src 'none'; base-uri 'none'; frame-ancestors 'none'")
    if (req.method !== 'GET') return res.writeHead(405).end()
    if (url.pathname === '/') {
      return res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html +
        '<h1>Minimap — lokaler Abo-Test</h1><p>' + (process.argv.includes('--app-server')
          ? 'Der Probeablauf schickt mehrere feste Testaufträge über dein ChatGPT-Abo und arbeitet in einem temporären Beispielordner. '
          : 'Der Test schickt einen festen Textauftrag über dein ChatGPT-Abo. ') +
        'Keine Projektdateien werden übergeben. Die Anmeldung und Zustimmung erfolgen bei OpenAI. ' +
        'Der Test hält Zugangsdaten nur im Speicher und versucht am Ende, die erneuerbare Sitzung zu widerrufen.</p>' +
        '<p><a href="/start">Continue with ChatGPT</a></p>')
    }
    if (url.pathname === '/start') {
      if (started) return res.writeHead(409).end('Der Anmeldeversuch ist bereits gestartet.')
      started = true
      const request = new URL(metadata.authorization_endpoint)
      request.search = new URLSearchParams({
        client_id: 'dynamic_agent_client', agent_name_hint: name, ext_agent_host_id: hostId,
        response_type: 'code', redirect_uri: redirect, scope: 'openid profile email offline_access resource.invoke ' + planScope,
        resource, state, nonce, code_challenge_method: 'S256', code_challenge: challenge
      }).toString()
      return res.writeHead(302, { Location: request.href }).end()
    }
    if (url.pathname === '/done') {
      return res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html +
        '<h1>Rückgabe empfangen</h1><p>Der lokale Prüflauf meldet, ob die Anmeldung und der Abo-Test erfolgreich waren. Dieses Fenster kann geschlossen werden.</p>')
    }
    if (url.pathname !== '/auth/callback') return res.writeHead(404).end()
    const fields = url.searchParams
    if (!started || returned || fields.get('state') !== state) return res.writeHead(400).end('Ungültiger Callback.')
    returned = true
    res.writeHead(303, { Location: '/done' }).end()
    settle(fields)
  })
  await new Promise((ok, fail) => {
    server.once('error', fail)
    server.listen(0, '127.0.0.1', ok)
  })
  const origin = 'http://127.0.0.1:' + server.address().port
  redirect = origin + '/auth/callback'
  console.log('SIGN_IN_READY ' + origin)
  let fields
  try {
    fields = await Promise.race([callback, new Promise(done => { timer = setTimeout(() => done(null), 420000) })])
  } finally {
    clearTimeout(timer)
    const close = setTimeout(() => { server.close(); server.closeAllConnections() }, 3000)
    close.unref()
  }
  if (!fields) reject('sign-in-timeout')
  if (fields.has('error')) reject(fields.get('error') === 'access_denied' ? 'consent-declined' : 'authorization-rejected')
  const clientId = fields.get('client_id')
  const code = fields.get('code')
  if (!clientId || clientId === 'dynamic_agent_client' || !code) reject('incomplete-registration')
  const tokens = await json(metadata.token_endpoint, form({
    grant_type: 'authorization_code', client_id: clientId, code, code_verifier: verifier, redirect_uri: redirect, resource
  }))
  const expiresAt = Number.isFinite(tokens.expires_in) && tokens.expires_in > 0
    ? Date.now() + tokens.expires_in * 1000 : undefined
  return { tokens, clientId, nonce, expiresAt }
}

async function textTurn(binary, accessToken, model) {
  const temporary = await mkdtemp(join(tmpdir(), 'minimap-siwc-spike-'))
  const project = join(temporary, 'empty-project')
  await mkdir(project)
  const prefix = 'model_providers.' + provider + '.'
  const args = ['app-server', '--listen', 'stdio://',
    '-c', 'model_provider="' + provider + '"',
    '-c', prefix + 'name="ChatGPT plan"',
    '-c', prefix + 'base_url="' + resource + '"',
    '-c', prefix + 'env_key="ACCESS_TOKEN"',
    '-c', prefix + 'wire_api="responses"',
    '-c', prefix + 'requires_openai_auth=false',
    '-c', prefix + 'supports_websockets=false']
  const child = spawn(binary, args, { cwd: project, env: childEnv(temporary, accessToken),
    windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] })
  let timer
  let output = ''
  let deltas = 0
  const send = message => child.stdin.write(JSON.stringify(message) + '\n')
  try {
    return await new Promise((done, fail) => {
      timer = setTimeout(() => fail(new Error('turn-timeout')), 90000)
      child.once('error', () => fail(new Error('app-server-launch-failed')))
      child.once('exit', () => fail(new Error('app-server-exited')))
      child.stdin.once('error', () => fail(new Error('app-server-pipe-closed')))
      createInterface({ input: child.stdout }).on('line', line => {
        let message
        try { message = JSON.parse(line) } catch { return }
        if (message.error && message.id !== undefined) return fail(new Error('rpc-' + message.id + '-error'))
        if (message.method && message.id !== undefined) return fail(new Error('unexpected-server-request'))
        if (message.id === 1) {
          send({ method: 'initialized' })
          send({ id: 2, method: 'thread/start', params: { model, cwd: project,
            approvalPolicy: 'never', sandbox: 'read-only', ephemeral: true } })
        }
        if (message.id === 2) {
          const thread = message.result?.thread
          if (!thread?.id || (message.result?.modelProvider ?? thread?.modelProvider) !== provider) {
            return fail(new Error('plan-provider-not-confirmed'))
          }
          send({ id: 3, method: 'turn/start', params: { threadId: thread.id, input: [
            { type: 'text', text: 'Respond with exactly MINIMAP_SUBSCRIPTION_OK. This is a connectivity check. Do not use any tools.' }
          ] } })
        }
        if (message.method === 'item/agentMessage/delta') {
          deltas++
          output += message.params?.delta ?? ''
        }
        if (message.method === 'turn/completed') {
          const status = message.params?.turn?.status
          if (status !== 'completed') {
            const info = message.params?.turn?.error?.codexErrorInfo
            report.turnFailureType = typeof info === 'string' && /^[a-zA-Z0-9_-]+$/.test(info) ? info : 'unclassified'
            return fail(new Error('turn-' + (['failed', 'interrupted'].includes(status) ? status : 'unknown')))
          }
          if (!deltas || output.trim() !== 'MINIMAP_SUBSCRIPTION_OK') return fail(new Error('stream-marker-missing'))
          done({ status, deltas, marker: 'MINIMAP_SUBSCRIPTION_OK', provider })
        }
      })
      send({ id: 1, method: 'initialize', params: { clientInfo: { name, title: name, version: '0.1.0' } } })
    })
  } finally {
    clearTimeout(timer)
    if (child.exitCode === null && child.pid) {
      await new Promise(done => { child.once('exit', done); child.kill() })
    }
    // Only the fresh mkdtemp root is removed.
    await rm(temporary, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
  }
}

function selfTest() {
  for (const [fixture, expected] of [[{}, 'missing-authorization'], [{ access_token: 'fixture' }, 'missing-plan-grant']]) {
    try { requirePlan(fixture); reject('negative-gate-failed') } catch (error) {
      if (error.message !== expected) throw error
    }
  }
  const env = childEnv('fixture', 'fixture', { PATH: 'fixture', OPENAI_API_KEY: 'api-fixture', CODEX_HOME: 'old-fixture' })
  if (Object.hasOwn(env, 'OPENAI_API_KEY') || env.CODEX_HOME !== 'fixture') reject('credential-isolation-failed')
  console.log('PASS synthetic missing authorization, missing plan grant and API-key isolation cases')
}

async function main() {
  if (process.argv[2] === '--self-test') return selfTest()
  if (!process.argv[2]) reject('provide-path-to-codex-binary')
  const executable = resolve(process.argv[2])
  report.version = execFileSync(executable, ['--version'], { encoding: 'utf8', windowsHide: true }).trim()
  if (process.argv.includes('--sandbox-only')) {
    report.mode = 'local Windows sandbox spike'
    report.spike = await appServerSpike({
      binary: executable, openCases: true, sandboxOnly: true,
      environment: directory => ({ ...childEnv(directory, 'unused'), ACCESS_TOKEN: undefined })
    })
    return
  }
  const metadata = await json(issuer + '/.well-known/openid-configuration')
  if (metadata.issuer !== issuer || [metadata.authorization_endpoint, metadata.token_endpoint,
    metadata.jwks_uri, metadata.revocation_endpoint].some(endpoint => new URL(endpoint).origin !== issuer)) reject('unexpected-oidc-metadata')
  const login = await authorize(metadata, await hostIdentity())
  let { tokens } = login
  const { clientId, nonce } = login
  report.oauth = 'returned'
  console.log('AUTHORIZATION_RETURNED')
  try {
    await verifyIdentity(tokens.id_token, clientId, nonce, metadata)
    report.identityVerified = true
    requirePlan(tokens)
    report.planGrant = true
    console.log('PLAN_GRANT_CONFIRMED')
    const catalogue = await json(resource + '/models', { headers: { Authorization: 'Bearer ' + tokens.access_token } })
    const models = (catalogue.models ?? []).filter(item => item.visibility === 'list' && /^gpt-[a-zA-Z0-9.-]+$/.test(item.slug))
    const model = models.find(item => item.slug === 'gpt-6.2-sol')?.slug ?? models[0]?.slug
    if (!model) reject('no-listed-model')
    report.model = model
    if (process.argv.includes('--app-server')) {
      report.mode = 'SIWC app-server spike'
      report.spike = await appServerSpike({
        binary: executable, model, openCases: process.argv.includes('--open-cases'),
        agentPermissions: process.argv.includes('--agent-permissions'),
        lifecycle: process.argv.includes('--lifecycle'),
        duplicateAndExpiry: process.argv.includes('--duplicate-and-expiry'),
        expiresAt: login.expiresAt,
        environment: directory => childEnv(directory, tokens.access_token),
        renew: async () => {
          if (!tokens.refresh_token) reject('missing-renewal-token')
          const renewed = await json(metadata.token_endpoint, form({
            grant_type: 'refresh_token', client_id: clientId, refresh_token: tokens.refresh_token, resource
          }))
          tokens = { ...renewed, scope: renewed.scope ?? tokens.scope, refresh_token: renewed.refresh_token ?? tokens.refresh_token }
          requirePlan(tokens)
        }
      })
    } else {
      report.turn = await textTurn(executable, tokens.access_token, model)
    }
  } finally {
    if (typeof tokens.refresh_token === 'string') {
      const response = await fetch(metadata.revocation_endpoint, {
        ...form({ token: tokens.refresh_token, token_type_hint: 'refresh_token', client_id: clientId }),
        redirect: 'error', signal: AbortSignal.timeout(10000)
      }).catch(() => null)
      report.revocation = response?.status === 200 ? 'confirmed' : 'unconfirmed'
    }
  }
}

try {
  await main()
  if (process.argv[2] !== '--self-test') await printResult(report)
} catch (error) {
  // Raw provider messages may contain private values. Only print closed probe error codes.
  const reason = error instanceof Error && /^[a-z0-9-]+$/.test(error.message) ? error.message : 'probe-error'
  await printResult({ ...report, reason })
  process.exitCode = 1
}
