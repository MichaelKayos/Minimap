# 12: Inbox-Sessions ausblenden und Verlauf ansehen

**What to build:** Sessions der Inbox-Turns erscheinen nicht in Raster, Session-Baum, Status-Zählern und „Was dich braucht“; die Zustelldetails zeigen ihr Transkript lesend; in *Kosten* stehen sie unter „Inbox“.

**Type:** task

**Blocked by:** 09, 10, kosten/06

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q7, Q14, MI-20.

## Abnahmekriterien

- [x] Sessions, deren ID im Journal steht, fehlen in Raster, Session-Baum, Status-Zählern und „Was dich braucht“ (MI-20).
- [x] „Verlauf ansehen“ zeigt das Transkript lesend; übernehmen oder fortsetzen geht nicht (Q7).
- [ ] In *Kosten* zählen sie unter „Inbox“ (Q14).
- [x] Keine Änderung der Claude-Konfiguration, keine Hooks.
- [x] Unit-Tests für den Filter im Read-Model; e2e mit einer Inbox-Session im Fixture.

## Comments

- Der erste gezielte Lauf meldete `Unexpected token` in `sessions.ts` und `Unable to get .delivery-button` im Dialogtest. Die überzählige Klammer ist entfernt und der Test wartet auf das Neuzeichnen. Danach bestanden alle 60 gezielten Tests in sechs Dateien. Die Typprüfung bestand.
- ESLint meldete `no-restricted-syntax` für ein Set im Modul und `max-lines` (401/400) in `compose.ts`. Das Set liegt nun in der Sessions-Instanz, der vorhandene Anschluss des Inbox-Lesemodells ist kompakter.
- Das Fake-E2E-Szenario mit Transkript und der visuelle Abgleich folgen in der integrierten Prüfung.

- Die Zuordnung zu „Inbox“ stammt aus allen dauerhaft geschriebenen Session-Reservierungen und bleibt nach einem Neuaufbau unter neuer ID erhalten. Das Lesemodell nutzt sie für offene Fenster und die Startseite. Der Verlauf prüft die Besitzzuordnung im Journal der Umgebung.
- Im Basisbranch ist die Kostenansicht noch nicht implementiert (siehe [Kosten](../../kosten/spec.md)). Die von Sessions genutzte Journal-Zuordnung steht ihr zur späteren Übernahme zur Verfügung.

- Fake-E2E für ausgeblendete Session und lesenden Verlauf bestanden. Die Zuordnung für Kosten ist vorhanden; die Kostenansicht fehlt auf PR20.

- Nachprüfung auf `427124dc`: Fake-E2E 43 bestätigte den ausgeblendeten Eintrag und den lesenden Verlauf (`run-n1VuMQ`). Die Kostenübersicht `kosten/06` fehlt weiterhin. Sie kann die Menge der Inbox-Session-IDs aus `knownSessionIds` verwenden. Die Anzeige unter „Inbox“ wird dort integriert.
