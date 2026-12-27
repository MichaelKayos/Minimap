# Beta-Release anlegen

Eine Beta ist ein GitHub-Release als Pre-release mit den Paketen für Windows x64, macOS arm64 und Linux x64, gebaut vom Workflow „Pakete“ (`.github/workflows/pakete.yml`, Tickets `release-workflow/06` und `07`, Entscheidungen 19 bis 28 in `.scratch/release-workflow/spec.md`). Der Workflow legt nur einen **Entwurf** an; veröffentlicht wird von Hand.

## Vorher

- Der Commit liegt in `main`, sonst bricht der Workflow ab. `package.json` bleibt bei der Version ohne Vorabteil (etwa `0.1.0`); kein Release-PR je Beta.
- Die Version entsteht aus der Laufnummer: `<package.json>-beta.<Lauf>`, etwa `0.1.0-beta.7`. Titel „Minimap 0.1.0 Beta 7 (9da0949)“, Tag `v0.1.0-beta.7`.

## Ablauf

1. **Starten:** Actions → Pakete → Run workflow, Branch `main`, Art `Beta-Release`.
2. **Warten:** Am selben Commit laufen die Prüfungen, aufgeteilt nach System (rund eine Stunde, macOS wartet oft auf einen Runner):
   - systemübergreifend „Prüfungen“ (`checks.yml` mit `teil: linux`: Schnellprüfung, ESLint, Unit-Tests mit Coverage, fallow, Node 26), Voraussetzung aller drei Pakete;
   - je System „Plattform Windows“ und „Plattform macOS“ (`checks.yml` mit `teil: windows` oder `macos`) und „E2E Linux“, „E2E Windows“ (`electron-e2e-plattform.yml`). Unter macOS laufen vor einer Beta nur „Plattform macOS“ und der Paket-Job, keine E2E: Das Konto hat fünf macOS-Runner, der E2E-Strang allein bräuchte sechs. Die macOS-E2E laufen nachts auf `main`.

   Jedes Paket wartet nur auf die systemübergreifenden Prüfungen und die seines Systems, baut dann, installiert und startet. Ein rotes oder ausbleibendes macOS hält Windows und Linux nicht auf.
3. **Entwurf prüfen:** Sobald mindestens ein Paket gelungen ist, steht unter Releases der Entwurf mit den vorhandenen Paketen, `SHA256SUMS.txt` über sie und einem festen englischen Text. Fehlt ein System, nennt der Text es („Not included in this build: …“) und lässt seine Zeile unter „Downloads“ weg. Mindestens ein Paket herunterladen, Prüfsumme und Herkunft nachrechnen (`gh attestation verify <Datei> --repo <Besitzer>/<Repository>`) und das Paket starten.
4. **Fehlendes System nachliefern** (falls nötig, siehe unten), dann den Text um den Inhalt der Beta ergänzen: was neu ist, was bekannt nicht geht.
5. **Veröffentlichen:** Im Entwurf „Publish release“. „Set as a pre-release“ bleibt an. Erst jetzt legt GitHub den Tag `v<Version>` am Commit an.

Ist schon eine systemübergreifende Prüfung rot, entsteht kein Paket und kein Entwurf; nach der Korrektur auf `main` neu starten (neue Laufnummer).

## Fehlendes System nachliefern

Fehlt ein Paket, weil sein System rot war oder keinen Runner bekam, im **selben Lauf** die gescheiterten Jobs neu starten: auf der Seite des Laufs „Re-run jobs“ → „Re-run failed jobs“, oder

```sh
gh run rerun <Lauf-ID> --failed
```

GitHub startet die roten Jobs und alle, die von ihnen abhängen, neu: das Paket des Systems, „Pakete sammeln“ und „Beta-Release-Entwurf“. Die Pakete der anderen Systeme bleiben aus dem ersten Versuch und werden mitgesammelt. Der Entwurf-Job erkennt seinen Entwurf an der Lauf-ID in der letzten Zeile des Texts (`<!-- pakete-run: <Lauf-ID> -->`), hängt das neue Paket an, ersetzt `SHA256SUMS.txt`, bescheinigt die Herkunft neu und schreibt den Text neu. Ein Neustart aus einem neuen Lauf hätte eine neue Version; er ergänzt keinen alten Entwurf.

- Der Text wird beim Nachliefern **überschrieben**. Eigenen Text darum erst ergänzen, wenn alle Systeme da sind, oder vorher sichern.
- Die Markierung mit der Lauf-ID nicht aus dem Text löschen, solange noch etwas nachkommen soll; ohne sie bricht der Entwurf-Job ab.
- Ist das Release schon veröffentlicht oder stammt der Entwurf mit dieser Version aus einem anderen Lauf, bricht der Entwurf-Job ab und ändert nichts.

Ein verworfener Entwurf wird gelöscht („Delete“); er hat noch keinen Tag. Gibt es den Tag `v<Version>` schon, bricht der Entwurf-Job ab.

## Was eine Beta nicht hat

Keine Signatur (der Text erklärt SmartScreen und Gatekeeper), keinen Updater und keinen Update-Feed (`publish: null`). Volle Releases mit Updater kommen mit `release-workflow/04`.
