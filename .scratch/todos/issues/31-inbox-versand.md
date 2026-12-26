# 31: Freigegebenen Kontext asynchron senden

**What to build:** Erzeuge pro ausdrücklichem Versand eine begrenzte Kontextkopie und übergib sie an den vorhandenen Inbox-Zusteller.

**Type:** task

**Blocked by:** 10, 11, 29, 30, agent-inbox/30

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q03, Q07, Q08, Q09, Q13, Q18, Q20, Q21, Q22, Q24.

Einstieg über src/shared/agent-inbox/chat-writes.ts, src/shared/contract/inbox.ts, .scratch/agent-inbox/specs/inbox-v2-vertrag.md. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Fixture-Tests vergleichen den genauen Versandinhalt nach Q22 einschließlich offener Schritte, aktuellem Plan und ausgewählter Verknüpfung. Bei einem Unter-Todo keine Geschwister oder fremden Beschreibungen mitsenden.
- [ ] Bei aktivierter Option ausschließlich relative geprüfte Pfade, bei deaktivierter Option keine Dateireferenzen. Ein markierter Testdateiinhalt und absolute Pfade fehlen in Nachricht und Protokoll. Kein automatisches Lesen der Dateien.
- [ ] Ausgewählte Empfänger gelten je Nachricht. Manuelle Starts, fehlendes Vertrauen, Rechtewechsel, Größenlimits, blockierte oder unklare Zustellung folgen den Inbox-Regeln. Bei Ablehnung bleibt der Entwurf erhalten.
- [ ] Fakes prüfen zwei Sendungen, Fortsetzung, Wiederholung und verspätete Antworten ohne parallele Schreiber. Kein eigener CLI-Start, keine Schreiboperation am Todo durch den Agenten.
- [ ] Prüfe die ausgehende Nachricht sowohl aus den offenen Details als auch aus der Inbox nach „In Inbox öffnen“. Nutze Dauer und Verknüpfung des offenen Todo-Entwurfs sowie die zuletzt gespeicherte Pfadfreigabe. Prüfe dies hier am Übergabeobjekt und in 33 über die Navigation.
- [ ] Eine zweite Nachricht mit geänderter Empfängerliste ändert weder Kontext noch Adressaten der ersten. Der Versand erzeugt je Nachricht genau eine Inbox-Publikation mit den ausgewählten Empfängern. Er ruft weder den Dateileser noch einen zweiten Zusteller auf.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
