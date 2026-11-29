# 30: Beenden, Rechtsklick-Menü und App beenden

**What to build:** Der Nutzer lässt eine laufende Session aufhören, über das Rechtsklick-Menü einer Kachel oder die Kopfzeile des Vollbilds. Cmd+Q fragt nach, wenn noch etwas läuft. [Spezifikation](../spec.md) Abschnitt 5.3, 5.4, 9.4 und 9.7.

**Blocked by:** 23 (Session im Vollbild bedienen)

**Status:** ready-for-agent

- [ ] Rechtsklick-Menü der Kachel zeigt nur, was gerade geht: Öffnen, Umbenennen, Fortsetzen (nur bei *beendet*), Beenden (nicht bei *beendet*)
- [ ] Bei Ort *Terminal* steht ausgegraut „Erst übernehmen, dann beenden“
- [ ] ■ Beenden in der Kopfzeile des Vollbilds; nicht direkt auf der Kachel
- [ ] Beenden per `claude stop <id>`, auch für Sessions im Hintergrund; Rückfrage nur bei Status *läuft*
- [ ] Danach bleibt die Kachel mit Status *beendet* im Raster, an der Stelle, die dieser Status vorgibt ([Spezifikation](../spec.md) Abschnitt 5.2), und öffnet die Leseansicht mit „Fortsetzen“
- [ ] Cmd+Q bei mindestens einer Session mit *läuft*: „N Sessions laufen weiter im Hintergrund.“ mit [Weiterlaufen lassen] [Alle beenden] [Abbrechen]; sonst ohne Rückfrage
