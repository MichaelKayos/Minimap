# 95: `sessions.processes` und `sessions.showTerminal`: Prozessbäume lesen, ein Terminal zeigen

**What to build:** Der Systemmonitor liest Prozessbäume und Ort der Terminals heute über `core.terminals` und holt für „Zeigen“ das Fenster eines Terminals selbst nach vorn. Daraus werden zwei Operationen des Session-Kerns; die zweite Probe der Host-Dienste ruft sie als Erste (E218).

**Type:** task

**Blocked by:** 69, 77, agenten-zugriff/44, agenten-zugriff/48, agenten-zugriff/54

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 80, 137, 146, 217, 218, 225, 231

**Anforderungen:** A10, A23

Lücke L3 in Abschnitt 9 der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md), Teil „lesen und zeigen“. Belege am Code: `terminalTreesOf` in `src/main/terminal/terminal-trees.ts:57` (je Terminal `terminalId`, `kind`, `owner`, `label`, `processes`), `terminalToShowOf` dort ab Zeile 73 (`owner` und `target`), gerufen in `src/main/system-monitor/measure.ts:58-59` und `src/main/system-monitor/monitor.ts:131`. „Zeigen“ meldet heute `terminal.show` oder `shell.show` an die Seite des Terminals (`monitor.ts:135-136`); `publish` braucht dafür die Verbindung der Seite (`src/main/page/publish.ts:7-14`), ein `PageRef` trägt nur ihre Kennung. Darum zieht das Zeigen in den Kern, wo `terminal.focusElsewhere` dasselbe für eine Session schon tut (`src/main/ipc/routes/terminal-focus.ts:86`). Der Eintrag `monitor.show` des Fenstervertrags bleibt eine Route der Erweiterung (dort noch als fensterprivat geführt: [Einordnung der übrigen Bereiche](../../architecture/research/einordnung/c-uebrige.md)); sein Handler ruft die Operation. Entschieden mit E231 (war Vorschlag V14 der Einordnung): „Zeigen“ ist die Operation `sessions.showTerminal` mit dem Merkmal „nur der Mensch“, nicht an der CLI (A4); der Dienst `windows` holt kein Fenster nach vorn. Das ändert E137 und A2: Fokus ist für diese eine Operation nicht fensterprivat. Die Kennungen sind Vorschläge nach E146. Entschieden mit E225 (war Vorschlag V13 der Einordnung): Nur der Besitzer und `system-monitor` erreichen `sessions.processes`, und der Kern kürzt jede Befehlszeile auf 1 000 Zeichen. Heute trägt die Prozessliste unter macOS und Linux die ganze Befehlszeile (`src/main/adapters/node-pty/process-list.ts:31`), und erst die Erweiterung kürzt (`src/main/system-monitor/measure.ts:36`, `src/shared/system-monitor/snapshot.ts:34`). Wie der Katalogeintrag die eine Kern-Erweiterung nennt, legt dieses Ticket fest. Es braucht sie erweiterungen/95.

## Abnahmekriterien

- [ ] `sessions.processes` liest je Terminal Kennung, Art, Beschriftung, Prozessbaum und die Seite, der es gehört, als `PageRef`; für eine Terminal-Session ohne Fenster (77) ist die Seite leer. Lesend. Wer sie erreicht, nennt Kriterium 2 (E225). Sie ist kein Strom: Der Systemmonitor ruft sie je Takt.
  - Prüfung: standard · Test mit zwei Terminals in zwei Fenstern; Test je Art: Session, Shell, Start-Terminal, Terminal-Session ohne Fenster · manual
- [ ] `sessions.processes` ist profilweit (E80) und erreicht genau zwei Aufrufer: den Besitzer und die Kern-Erweiterung `system-monitor`, die als `plugin` ohne Umgebung ruft (E217, E225). Ihnen nennt sie die Terminals aller Fenster. Jeden anderen Aufrufer weist das Tor mit einem geschlossenen Grund ab und nennt ihm kein Terminal: `minimap-agent` und `external`, auch mit `see`, ein Gerät, ein Nutzer-Plugin und jede andere Kern-Erweiterung. Der Kern kürzt jede Befehlszeile der Antwort auf 1 000 Zeichen (E225).
  - Prüfung: critical · Test je Art von Aufrufer: `owner` ohne Umgebung, `system-monitor` als `plugin` ohne Umgebung, eine andere Kern-Erweiterung als `plugin`, `minimap-agent` mit `see`, `external`; Test: Eine Befehlszeile mit 5 000 Zeichen kommt mit 1 000 Zeichen an · manual
- [ ] `sessions.showTerminal` holt das Fenster eines Terminals nach vorn, auch aus dem Tray, und zeigt dort das Feld seiner Session oder Shell; bei einem Start-Terminal kommt nur das Fenster nach vorn. Ist das Terminal nicht mehr offen oder hat es kein Fenster, antwortet sie mit einem geschlossenen Grund und ändert nichts. Sie ist profilweit und trägt das Merkmal „nur der Mensch“ und steht darum nicht an der CLI (A4, A23, E231). Für diese eine Operation ist Fokus nicht fensterprivat (E231 ändert darin E137 und A2); der Dienst `windows` holt kein Fenster nach vorn.
  - Prüfung: critical · Test je Art: Session, Shell, Start-Terminal, geschlossenes Terminal, Terminal-Session ohne Fenster, Fenster im Tray; Test je Art von Aufrufer; Test: Die CLI bietet die Operation nicht an · manual
- [ ] Beide Operationen stehen im Katalog; `catalog.list` nennt jede nur den Aufrufern, die sie erreichen (Kriterien 2 und 3). `sessions.processes` steht nicht an der CLI (Ausnahme von A4 nach E225). Die Antwort von `sessions.processes` trägt kein Objekt von Electron und keinen Zugriff auf die PTY.
  - Prüfung: standard · Test: `catalog.list` je Art von Aufrufer; Typtest der Antwort · manual

## Comments
