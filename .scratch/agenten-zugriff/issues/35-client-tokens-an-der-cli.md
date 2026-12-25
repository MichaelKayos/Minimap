# 35: Client-Tokens an der CLI erteilen, auflisten und widerrufen

**What to build:** `minimap token create`, `minimap token list` und `minimap token revoke` verwalten die benannten Client-Tokens ohne Fenster, auf demselben Bestand wie die Oberfläche; damit bekommt ein fremder Aufrufer von einem Kern ohne Fenster eine Antwort mit `ok: true`.

**Type:** task

**Blocked by:** 25, 32, 34

**Status:** needs-triage

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Entscheidungen 13, 22, 24

**Anforderungen:** A4, A11

Baut auf PR #351 auf (E12). Ersetzt für den Kern ohne Fenster die Regel aus [15](15-aufrufer-und-token-je-session.md), Kriterium 4 („nie still aus der CLI“); der ADR aus 31 hält das fest.

Zur Stufe (E22): Sie hängt nicht am Token, sondern an einer Erteilung im Register des Zugriffs mit Frist (`15m`, `1h`, bis zum Ende der App; `src/shared/agent-api/access.ts`), und das Register lebt nur, solange der Kern läuft. Eine dauerhaft am Token gespeicherte Stufe gibt es nicht. Den Namen des Befehls, der eine Stufe neu erteilt, legt der ADR aus 31 fest. Nicht Teil dieses Tickets: wie eine offene Anfrage (`access-pending`) ohne Fenster beantwortet wird (Plan, „Offen“).

## Abnahmekriterien

- [ ] `minimap token create --folder <Ordner> --name <Name>` gibt das Token genau einmal auf stdout aus. Der Kern speichert nur den Hash, im selben Bestand wie die Tokens aus dem Fenster; die Liste im Fenster zeigt das neue Token mit Name und Ordner. Ein Aufruf mit dem Token ergibt den Aufrufer `external` für diesen Ordner.
  - Prüfung: critical · Test: Token aus der CLI im Bestand des Fensters, Klartext nirgends gespeichert; von Hand: Liste im Fenster · manual
- [ ] `minimap token list` zeigt Name, Ordner und das gekürzte Token, nie das ganze; `minimap token revoke` beendet ein Token, und ein Aufruf damit wird danach abgewiesen wie nach dem Widerruf im Fenster.
  - Prüfung: critical · Test: widerrufenes Token abgewiesen; Ausgaben ohne ganzes Token · manual
- [ ] Die drei Befehle verweigern mit einem geschlossenen Grund, bevor sie den Kern fragen, wenn stdin kein interaktives Terminal ist oder wenn in der Umgebung `MINIMAP_AGENT_TOKEN` liegt. Die Ausgabe darf umgeleitet sein: `$(minimap token create …)` geht (E24).
  - Prüfung: critical · Test der CLI mit und ohne Terminal und mit Token je Session; der Kern bekommt in beiden Fällen keine Frage · manual
- [ ] Die Verwaltung der Tokens geht nicht als Operation durch das Tor. Der Kern nimmt sie nur über die lokale Tür an, die nur der Benutzer des Systems erreicht, nie über stdio-MCP oder HTTP. Ticket und ADR behaupten nicht mehr: Die Prüfung auf Terminal und Token je Session läuft im Programm der CLI, der Kern kann sie nicht nachprüfen.
  - Prüfung: critical · Test: dieselbe Anfrage über HTTP und stdio-MCP abgewiesen; Review der Rechte an Pipe oder Socket je System · manual
- [ ] `--level see|control` legt neben dem Token eine Erteilung der Stufe für den Ordner an, die bis zum Ende des Kerns gilt; die Vorgabe ist `see`. Die Liste des Zugriffs im Fenster zeigt sie wie eine dort erteilte.
  - Prüfung: critical · Test je Stufe: Operation über der Stufe abgewiesen, Operation in der Stufe erlaubt · manual
- [ ] Nach einem Neustart des Kerns gilt das Token weiter, die Erteilung nicht: Ein Aufruf antwortet mit dem Grund des Registers, und ein Befehl unter `minimap token` erteilt die Stufe am interaktiven Terminal neu, unter denselben Verweigerungen wie `create`.
  - Prüfung: critical · Test: Neustart, Aufruf abgewiesen, neu erteilt, Aufruf erlaubt · manual
- [ ] Durchstich ohne Fenster: `minimap serve`, dann `minimap token create` mit Stufe `see`, dann `minimap core status --json` mit dem Token antwortet `ok: true`, ohne dass je ein Fenster offen war.
  - Prüfung: critical · E2E der ganzen Folge gegen ein eigenes Profil · manual
- [ ] Kein Token erscheint in Protokoll, Überwachung oder der Datei der Tür, nur gekürzt.
  - Prüfung: standard · Test der Ausgaben · manual

## Comments
