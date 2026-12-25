# 17: Agenten-API, nur der Mensch: Zugriff erteilen, ablehnen und entziehen

**What to build:** Einen Zugriff mit Stufe und Frist erteilen, vorab erteilen, eine Anfrage ablehnen und Zugriffe einzeln oder alle beenden sind Operationen, die das Tor nur vom Fenster annimmt.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/44, workflow-board/68, 16, agenten-zugriff/45, app-rahmen/122, app-rahmen/119

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 87, 130, 97, 107

**Anforderungen:** A2, A4, A23

Einträge (5): `agentAccess.grant`, `agentAccess.setPreGrant`, `agentAccess.decline`, `agentAccess.revoke`, `agentAccess.revokeAll`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-mcp-agenten-api.md), Gruppe MC-3. `agentAccess.grant` baut schon agenten-zugriff/44; hier zeigt die Route darauf. Vier eigene Operationen.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation trägt das Merkmal „nur der Mensch“: Das Tor nimmt sie nur von `owner` an und weist jeden anderen Aufrufer ab, auch mit `control`.
  - Prüfung: critical · Test je Operation und je Art von Aufrufer · manual
- [ ] `agentAccess.setPreGrant` fällt auf `settings.set` aus app-rahmen/122 (`agentApiAccess`, trägt Rechte); es entsteht keine eigene Operation.
  - Prüfung: standard · Test: Die Route des Fensters ändert denselben Wert wie `settings.set` · manual
- [ ] `agentAccess.revoke` beendet auch einen vorab erteilten Zugriff in den Einstellungen; ein laufender Strom des Halters endet danach mit einem geschlossenen Grund.
  - Prüfung: critical · Test: Strom offen, Zugriff entziehen, kein weiteres Element kommt an · manual
- [ ] Ablehnen, Entziehen und „alle beenden“ stehen im Journal der Erteilungen (agenten-zugriff/45).
  - Prüfung: standard · Test je Operation: ein Eintrag im Journal · manual

## Comments
