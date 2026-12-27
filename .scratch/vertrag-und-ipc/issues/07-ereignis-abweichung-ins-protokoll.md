# 07: Abweichungen von Ereignissen ins Protokoll statt in die Konsole

**What to build:** `publish` meldet ein Ereignis, das nicht zum Vertrag passt, über den `Logger` wie der Router, damit es in der Protokolldatei steht und die Kennung des Vorgangs trägt.

**Type:** task

**Status:** needs-triage

## Befund

- `src/main/page/publish.ts:12`: `checkOutgoing(entry, value, (problem) => console.error(problem))`.
- Der Router meldet dieselbe Art Abweichung für Ergebnisse über das Protokoll (`src/main/ipc/router.ts:209`, `log` aus `src/main/app/compose.ts:306`).
- Folge: Eine Abweichung eines Ereignisses fehlt in der Protokolldatei und hat keine Kennung (architecture/120). Die E2E-Stufe sieht sie trotzdem, weil `tests/e2e/support/harness.mjs:165-176` Konsolenfehler des Hauptprozesses liest; der Wechsel muss diesen Weg erhalten (das Protokoll schreibt Stufe `error` als JSON, `levelOf` in `harness.mjs:152` liest sie).
- PR #49 (gemergt in 94b02eb4a) hat `publish.ts` auf `Connection` umgestellt, aber `console.error` behalten.

## Abnahmekriterien

- [ ] `publish` und `broadcaster` bekommen das Protokoll über den Zusammenbau, ohne Setter auf Modulebene.
  - Prüfung: standard · Kein console.error mehr in src/main/page/publish.ts · manual
- [ ] Ein Unit-Test zeigt, dass eine Abweichung im Modus `log` eine Zeile der Stufe `error` mit Kanal und ohne den Wert schreibt.
  - Prüfung: standard · Test grün · manual
- [ ] Ein absichtlich falsches Ereignis lässt die E2E-Stufe weiter scheitern.
  - Prüfung: standard · Die Datei MINIMAP_E2E_MISMATCHES enthält die Zeile · manual

## Comments

- 2026-12-18: PR #49 ist gemergt (94b02eb4a), Ticket kann beginnen.
