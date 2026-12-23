# Codex-Thread folgt dem Profil (Q43): Messung am echten App Server

Stand 2026-12-23, codex-cli 0.175.0, Windows 11. Gemessen für cli-aufrufe/31.

## Aufbau

Der Test `Q43: der erste Turn mit workspace …` in `tests/unit/main/adapters/codex/local-runtime.test.ts` (nur mit
`MINIMAP_LOCAL_CODEX=1`) startet den echten App Server über `localServer` mit Werkzeugen `workspace` und dem
Codex-Adapter der App. Ersetzt ist nur der Modell-Endpunkt (lokaler HTTP-Server mit festen Antworten); das Token ist
synthetisch, kein Konto des Rechners wird benutzt. Der native Chat in der laufenden App war für die Messung nicht
nutzbar: Er verlangt eine Anmeldung mit einem ChatGPT-Konto („Im Browser anmelden“), die nur der Nutzer geben kann.

Die Werte stammen aus vorübergehenden Marken in `bind` (`runtime.ts`) und im RPC (`rpc.ts`), danach entfernt.

## Ergebnis vor der Korrektur

1. `thread/start` mit `sandbox: read-only`, `approvalPolicy: untrusted` (Leseprofil mit Shell): Codex meldet
   `approvalPolicy: untrusted`, `sandbox: { type: readOnly, networkAccess: false }`, Thread `idle`, 0 Turns.
2. Erster Turn mit `workspace`: neuer App Server, `thread/resume` mit `sandbox: workspace-write`,
   `approvalPolicy: never`. Codex antwortet mit dem Fehler `-32600` „no rollout found for thread id …“.
   `bind` gibt `failed` zurück, der Adapter schließt mit `connection-lost`, der Turn startet nicht.

**`thread/resume` auf einen Thread ohne Turn scheitert.** Codex schreibt den Verlauf (rollout) erst mit dem ersten
Turn; ein neuer Prozess findet vorher nichts zum Fortsetzen. Jeder native Codex-Chat, dessen erster Turn `workspace`
nimmt, brach damit ab.

## Korrektur

`follow` in `src/main/adapters/codex/provider.ts`: Hat der Thread noch keinen Turn, läuft der erste Turn im
laufenden Prozess; Sandbox und Freigaben des Profils trägt `turn/start` (`codexTurnPolicy`). Erst mit Verlauf startet
ein Wechsel der Werte den App Server neu und setzt den Thread mit `thread/resume` fort. Ein Gespräch, das mit einer
`threadId` fortgesetzt wird, gilt als mit Verlauf.

Abweichung von Q43: Für den ersten Turn eines leeren Threads gibt es keine Rückmeldung der Thread-Werte, die `bind`
prüfen könnte. Die Durchsetzung ist im Test am echten Server gemessen (siehe unten), nicht je Lauf geprüft.

## Ergebnis nach der Korrektur

| Schritt | Aufruf | Rückmeldung von Codex |
| --- | --- | --- |
| Öffnen | `thread/start` `read-only` / `untrusted` | `untrusted`, `readOnly`, `networkAccess: false`, 0 Turns |
| Turn 1 `workspace` | kein neuer Prozess, Werte im `turn/start` | Datei im Projekt geschrieben (`ALT` → `NEU`) |
| Turn 2 `workspace` | wie Turn 1 | Datei außerhalb (`../kontrolle.txt`) bleibt `ALT` |
| Turn 3 `read-only` | neuer Prozess, `thread/resume` `read-only` / `untrusted` | `untrusted`, `readOnly`, `networkAccess: false`, 2 Turns; Schreiben scheitert |
| Turn 4 `workspace` | neuer Prozess, `thread/resume` `workspace-write` / `never` | `never`, `workspaceWrite`, `networkAccess: false`, `writableRoots: []`, 3 Turns; Datei geschrieben |

Kein `connection-lost` nach der Korrektur. Die übrigen drei Tests am echten Server bleiben grün.

## Offen

- Ein Codex-Chat ohne Turn, der neu geöffnet oder nach Verbindungsverlust wieder verbunden wird, setzt seine
  `threadId` mit `thread/resume` fort und trifft vermutlich denselben Fehler „no rollout found“. Nicht gemessen,
  nicht korrigiert.
- Ob `workspace` in der App bei 0.175.0 angeboten wird, hängt an `qualified` in `protocol.ts`; im Test ist es
  angeboten.
