---
stage: verify
---
# 04: Start im gewählten Konto

**What to build:** Jeder Prozess einer Konto-Instanz startet mit deren `CLAUDE_CONFIG_DIR`, gleich ob das Konto ein Abo oder API-Zugang nutzt.

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

**Plan:** [Entwurf](../specs/konten.md) Q3, Q11, D1, D12, D14, Abgrenzung · [ADR 0045](../../../docs/adr/0045-ein-modul-fuer-alle-cli-aufrufe.md) · [ADR 0037](../../../docs/adr/0037-konten-als-eigene-konfigurationsordner.md)

## Abnahmekriterien

- [x] Terminal, nativer Chat, Hintergrund-Session, Fortsetzen, Inbox und Autopilot setzen `CLAUDE_CONFIG_DIR` auf den Ordner des gewählten Kontos, als Eintrag im Aufrufkatalog (D1). Dasselbe gilt für Agentenansicht, Beenden, Anhängen, Proben, Kontingent und Commit-Vorschlag.
  - Prüfung: review · Aufzeichnung je Weg des Katalogs (`fixtures/cli-aufrufe/`) · manual
- [x] Die Zugangsart sperrt keinen Start: Abo, API-Schlüssel, `apiKeyHelper`, Token, Bedrock und Vertex starten im Terminal, im Hintergrund und, mit Anmeldung im Ordner, im Chat (D14).
  - Prüfung: critical · Test je Zugangsart und Startweg · manual
- [x] Ein abgemeldetes Konto hält nur Läufe ohne Nutzer an, mit „braucht dich“ und „abgemeldet“. Ein Terminal öffnet weiter. Eine gescheiterte Abfrage des Zugangs verhindert keinen Start (D14).
  - Prüfung: review · Test abgemeldet und Zeitüberschreitung · manual
- [x] Ein entferntes oder doppelt eingetragenes Konto startet nicht und nennt den Grund.
  - Prüfung: review · Test beide Fälle · manual
- [x] Minimap entfernt keine Umgebungsvariablen und nimmt nie stillschweigend ein anderes Konto.
  - Prüfung: review · Review des Startwegs · manual

## Comments

2026-12-20: Übergabe an den Autopilot.

2026-12-23: Mit dem Code nach dem Merge von main (`e828d7da6`) abgeglichen, Kriterien und Blocker angepasst (Entwurf, D1 bis D11).

2026-12-23: Gebaut in Welle 2, Prüfung am Ende. Commits `8a1ec4350`, `4426acc9b`, `cc98a85a4`, `f85caa754`, `b7ab0cae9`, `3f7f0584b`. Das Entfernen zählt schon Sessions in nicht offenen Ordnern und fremden Terminals (Kriterium aus 03). Grenzen der Prüfung: `claude auth status` kennt kein `--settings`; „braucht dich“ eines Chats steht nur im Speicher und fehlt nach einem Neustart bis zum nächsten Versuch.

2026-12-23: Der Nutzer hat entschieden, dass die Zugangsart nichts sperrt (D14). Kriterien ersetzt, der Umbau folgt in Welle 3.

2026-12-23: Umbau nach D14 gebaut, Commits `eacb9bb2a`, `3898f4519`, `6c838a620`. Start des Nutzers fragt mit nur einem Konto nichts ab, mit mehreren höchstens 3 s; Autopilot und Workflows höchstens 15 s. Bewusst geblieben: Ein Chat, dessen Ordner inzwischen anders angemeldet ist, wird mit `wrong-account` abgelehnt. Grenze: Ein doppeltes Konto erkennt Minimap erst, wenn die Anmeldung des ersten einmal gelesen ist.

2026-12-24: Prüfung: alle Kriterien erfüllt. Nach der Prüfung behoben: Auch der Autopilot wartet bei abgemeldetem, entferntem, doppeltem oder nicht erreichbarem Konto, statt Fehlstarts zu zählen (`bfa49d52c`, `watcher-account.test.ts`). „Erneut starten“ von Hand prüft nicht vorab. `CI grün` auf `9f9dceb29` (Lauf 51530868447: Unit-Tests, ganze E2E-Suite und Coverage unter Linux, Plattform-Tests unter Windows; für macOS war bei GitHub kein Rechner frei).
