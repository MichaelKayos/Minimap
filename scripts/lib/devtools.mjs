// Die Seiten einer gestarteten App über das Chrome DevTools Protocol, für die
// Rauchtests der Pakete (smoke-win-package.mjs, smoke-linux-package.mjs). Die
// App läuft mit `--remote-debugging-port=<port>`.
import { setTimeout as pause } from 'node:timers/promises'

/** Fragt `probe`, bis `ok` gilt oder die Zeit um ist; Fehler zählen als „noch nicht“. */
export async function until(probe, ok, timeout) {
  const end = Date.now() + timeout
  while (Date.now() < end) {
    try {
      const value = await probe()
      if (ok(value)) return value
    } catch {
      /* noch nicht bereit */
    }
    await pause(250)
  }
  return undefined
}

/** Der Wert einer Antwort auf `Runtime.evaluate`; eine Ausnahme in der Seite wird zum Fehler. */
function evaluationValue(result) {
  const answer = result ?? {}
  if (answer.exceptionDetails) throw evaluationError(answer.exceptionDetails)
  return answer.result?.value
}

function evaluationError(details) {
  return new Error(details.exception?.description ?? details.text)
}

export function devtools(port) {
  /** Offene Verbindungen zu den Seiten, nach Ziel. */
  const connections = new Map()

  async function targets() {
    const list = /** @type {{ type: string }[]} */ (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json())
    return list.filter((target) => target.type === 'page')
  }

  /** Wartet auf eine Seite und gibt `evaluate` dafür. */
  async function page(wanted) {
    const target = await until(async () => (await targets()).find(wanted), Boolean, 30_000)
    if (!target) throw new Error('Kein Fenster der App erschienen.')
    return connect(target)
  }

  async function connect(target) {
    if (connections.has(target.id)) return connections.get(target.id)
    const socket = new WebSocket(target.webSocketDebuggerUrl)
    await new Promise((done, broke) => {
      socket.onopen = done
      socket.onerror = broke
    })
    let id = 0
    const pending = new Map()
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data)
      pending.get(message.id)?.(message)
      pending.delete(message.id)
    }
    const view = {
      id: target.id,
      async evaluate(expression) {
        const n = ++id
        const answer = new Promise((done, broke) => {
          pending.set(n, done)
          // Eine Seite, die gerade schließt, antwortet nie.
          setTimeout(() => broke(new Error('Keine Antwort der Seite.')), 5_000).unref()
        })
        socket.send(
          JSON.stringify({
            id: n,
            method: 'Runtime.evaluate',
            params: { expression, returnByValue: true, awaitPromise: true }
          })
        )
        const { result } = await answer
        return evaluationValue(result)
      }
    }
    socket.onclose = () => connections.delete(target.id)
    connections.set(target.id, view)
    return view
  }

  return { targets, page, connect }
}
