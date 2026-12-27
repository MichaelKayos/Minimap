// Ausführbares Entwurfsbeispiel. Nur künstliche Daten, keine echten Aufrufe.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

function request(source) {
  // Erlaubte Felder explizit projizieren. Der Digest ist keine Berechtigung.
  const input = {
    scope: source.scope, sender: 'alex', recipient: 'sam', provider: 'simulator',
    target: 'scan', version: 'A2', question: 'Wie unterscheiden wir zwei Artikel?',
    excerpt: source.excerpt, action: 'reply-only', generation: 1, expires: 120
  }
  const digest = createHash('sha256').update(JSON.stringify(input)).digest('hex')
  return { id: 'consult-1', effect: 'consult-1/reply', input, digest, revision: 1, status: 'waiting' }
}

const start = request({ scope: 'lager', excerpt: 'Mira wartet.', notes: 'Privat-01', unsent: 'Entwurf-02' })
const host = { scope: 'lager', current: 'A2', generation: 1, now: 1, isolated: true }
const approval = { type: 'allow', id: start.id, revision: 1, digest: start.digest }
const reply = { type: 'result', effect: start.effect, text: 'Scan-ID prüfen.' }

// Der Host serialisiert Befehle und speichert den Zustand vor einer Wirkung.
function decide(state, event, context) {
  const input = state.input
  const keep = reason => ({ state, reason, effects: [] })
  const advance = (status, data = {}, effects = []) =>
    ({ state: { ...state, ...data, status, revision: state.revision + 1 }, effects })
  if (input.scope !== context.scope) return keep('denied')
  if (event.type === 'restore' && state.status === 'sending') return advance('unclear')
  if (event.type === 'revoke') return advance('revoked')
  if (event.type === 'deny' || event.type === 'allow') {
    if (event.id !== state.id || event.digest !== state.digest || event.revision !== state.revision ||
        state.status !== 'waiting') return keep('conflict')
    if (event.type === 'deny') return advance('denied')
  }
  if (context.generation !== input.generation || context.now >= input.expires) return keep('expired')
  if (event.type === 'allow' && context.current === input.version) return advance('queued')
  if (event.type === 'dispatch' && state.status === 'queued') {
    if (context.current !== input.version) return advance('changed')
    if (!context.isolated) return keep('unavailable')
    return advance('sending', {}, [{ id: state.effect, input }])
  }
  if (event.type === 'result' && event.effect === state.effect && ['sending', 'unclear'].includes(state.status)) {
    return advance(context.current === input.version ? 'proposal' : 'changed', { proposal: event.text })
  }
  return keep('conflict')
}

const queued = decide(start, approval, host).state
const sent = decide(queued, {type:'dispatch'}, host)

test('Nur der freigegebene Ausschnitt geht an Sam', () => {
  assert.equal(sent.effects.length, 1)
  assert.equal(sent.effects[0].input.excerpt, 'Mira wartet.')
  assert.doesNotMatch(JSON.stringify(sent.effects), /Privat-01|Entwurf-02/)
})

test('Ein anderes Projekt und ein geänderter Ausschnitt erhalten keine Freigabe', () => {
  assert.equal(decide(start, approval, {...host,scope:'retouren'}).reason, 'denied')
  assert.equal(decide(request({scope:'lager',excerpt:'Andere Aussage'}), approval, host).reason, 'conflict')
})

test('Eine konkurrierende Entscheidung und ein zweiter Versand bleiben wirkungslos', () => {
  assert.equal(decide(queued, {...approval,type:'deny'}, host).reason,'conflict')
  assert.equal(decide(queued, approval, host).reason,'conflict')
  assert.equal(decide(sent.state,{type:'dispatch'},host).effects.length,0)
})

test('Ablehnung endet vor dem Versand', () => {
  const denied = decide(start,{...approval,type:'deny'},host)
  assert.equal(denied.state.status,'denied')
  assert.equal(decide(denied.state,{type:'dispatch'},host).effects.length,0)
})

test('Vor dem Versand gelten Stand, Anbietergrenze, Ablauf und Widerruf erneut', () => {
  for (const change of [{current:'A3'}, {isolated:false}, {now:120}, {generation:2}]) {
    assert.equal(decide(queued,{type:'dispatch'},{...host,...change}).effects.length,0)
  }
})

test('Wiederanlauf nach unklarem Versand wartet auf Abgleich', () => {
  const restored = decide(JSON.parse(JSON.stringify(sent.state)),{type:'restore'},host)
  assert.equal(restored.state.status,'unclear')
  assert.equal(decide(restored.state,{type:'dispatch'},host).effects.length,0)
  assert.equal(decide(restored.state,{...reply,effect:'fremd'},host).reason,'conflict')
  const done = decide(restored.state,reply,host)
  assert.equal(done.state.status,'proposal')
  assert.equal(decide(done.state,reply,host).reason,'conflict')
})

test('Verspätete Antwort bleibt an A2 gebunden, Widerruf sperrt die Antwort', () => {
  const late = decide(sent.state,reply,{...host,current:'A3'})
  assert.equal(late.state.input.version,'A2')
  assert.equal(late.state.status,'changed')
  assert.equal(late.effects.length,0)
  const stopped = decide(sent.state,{type:'revoke'},host)
  assert.equal(decide(stopped.state,reply,host).state.proposal,undefined)
})

test('Die aufgezeichnete Folge ergibt dieselben Zustände ohne externen Aufruf', () => {
  const events = [approval,{type:'dispatch'},{type:'restore'},reply]
  function replay() {
    let state = start
    return events.map(event => {
      state = decide(state,event,host).state
      return state.status
    })
  }
  assert.deepEqual(replay(),['queued','sending','unclear','proposal'])
  assert.deepEqual(replay(),replay())
})
