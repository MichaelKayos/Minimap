# Markdown-Workspace · Übergabe zur Prüfung

Am 13. Dezember 2026 liegt die Arbeit im lokalen Branch `codex/markdown-workspace`. Ausgangsstand `1c8990e5`, lokaler Merge von [PR 34](https://github.com/MichaelKayos/Minimap/pull/34) am Stand `ca887adc7`, geprüfter Code `c9fc6fd2d`. Der Branch wurde weder gepusht noch in main integriert.

[Produktspezifikation](markdown-experience.md) · [Screenshots und Abnahme](markdown-experience-review.md) · [Abhängigkeiten](markdown-experience-map.md) · [Arbeitsplan](markdown-experience-plan.md)

## Zum Ausprobieren

1. Im Explorer eine Markdown-Datei öffnen. Unter Aa Lesebreite, Schrift, Zeilenabstand und Lesetheme wechseln. Die Vorgaben entsprechen B · Workspace. [Schriften](../../../docs/markdown-schriften.md) und [Kontraste](../../../docs/markdown-lesethemes.md).
2. In einem längeren Dokument die Gliederung, Abschnittssuche und Links ausprobieren. Anschließend zurück zur vorigen Lesestelle. Im geteilten Modus den Trenner verschieben, den Quelltext bearbeiten und das gekoppelte Scrollen umschalten. [Editor](../../../docs/markdown-editor.md) und [Erweiterungen](../../../docs/markdown-erweiterungen.md).
3. Einen Absatz markieren und eine Rückmeldung anlegen. Beim ersten Speichern weist die App auf mögliche Weitergabe über Git hin. Die Dateien unter `.minimap/reviews/notes/` gehören zum Projekt. Nur eine in dieser Umgebung bestätigte Notizfassung gilt als erledigt. Ohne diesen Nachweis erscheint ein fremder Abschluss als „Zur Prüfung“.
4. Über „Review“ offene Punkte auswählen, den Auftrag prüfen und das Ziel bestimmen. Ein bestehender Terminal-Chat erhält den Text zum manuellen Absenden. Bei einer neuen Terminal-Session sendet der ausdrücklich beschriftete Startknopf den Auftrag. Beim nativen Codex-Chat öffnet sich zuerst ein bearbeitbarer Entwurf. Nur erfolgreiche, bestätigte Übergaben mit Rückmeldungen erzeugen einen neuen Vergleichsstand.
5. Über die Uhr „Dokument vergleichen“ und „Letzte Übergabe“ wählen. „Geprüft“ lässt den Dateiinhalt unverändert. Eine einzelne Änderung kann im Entwurf zurückgenommen und wiederhergestellt werden. [Vergleich](../../../docs/markdown-vergleich.md) und [Historie](../../../docs/markdown-historie.md).

## Prüfergebnisse

- `npm run check` erfolgreich. 862 Testdateien, 9.663 Tests bestanden, 34 übersprungen. Typen, Format, Lint, Build, Einstiegsbudget, Architektur und Qualitätsgrenzen bestanden. Die Testabdeckung ist Bestandteil dieses Laufs.
- `npm run quality:change` gegen die gemeinsame Basis mit main und zusätzlich gegen 1c8990e5 erfolgreich. Keine blockierenden Befunde für ungenutzten Code, Komplexität oder Duplikate. Fallow gibt weiterhin unverbindliche CSS-Hinweise aus, unter anderem zu Selektoren und wiederholten Deklarationen.
- `npm run build:e2e` und `node tests/e2e/run.mjs --stage=fake` erfolgreich. Im letzten vollständigen Electron-Lauf bestanden alle 215 Fälle ohne Auslassungen. In früheren Läufen gab es unter Last unter anderem Zeitüberschreitungen beim Fensterwechsel, beim Anhängen an Terminals und im Agentenpostfach. Die Fehler beim Laden von Markdown mit gesperrtem Bild und defektem Link sowie beim Wiederherstellen eines gelöschten Leseziels wurden reproduziert, behoben und nachgeprüft.
- Die beiden Browserwege in [markdown-overhaul.web.mjs](../../../tests/web/markdown-overhaul.web.mjs) haben ausschließlich simulierte Sessions verwendet. Die Sitzungstests verwenden keine echten Zugangsdaten und schicken keine Aufträge an reale Anbieter.
- [Messwerte des Readers](markdown-experience-reader.md) und [Schreibgrenze](../../../docs/markdown-schreibgrenze.md) sind getrennt von der Funktionsprüfung zu bewerten. Der erste Aufruf lag unter hoher Last über dem Ziel. Bis 1 MiB bleibt die Datei bearbeitbar. Größere Dokumente sind abschnittsweise lesbar, über 20 MiB gekürzt. Formatierung an Abschnittsgrenzen und die vereinfachte Überschriftenerkennung im großen Lesemodus haben Grenzen.
- Die unabhängigen Reviews führten zu Korrekturen bei Entwurfsschutz, gemischten Zeilenenden, Berechtigungswahl, veralteten Übergaben und extern gesetzten Abschlusszuständen. Die Laufzeit lädt Bilder aus dem Netz nur nach Freigabe. Die Tests für den Netzwerkadapter verwenden simulierte Antworten.
- Für die manuelle Abnahme bleiben eine echte Sitzung mit dem jeweils eigenen Konto, Systemzoom und Screenreader sowie die Plattformprüfung auf macOS und Linux. Der Prüfstand ist Windows x64. Keine Paketabnahme über `check:full`.

## Nachprüfung

Den [Prüfablauf](markdown-experience-review.md) im eigenen Projekt mit einem ungespeicherten Entwurf und einer externen Dateiänderung durchspielen. Beim Review die Version des Zitats und den gewählten Chat prüfen. Rückmeldungen mit geänderter Fassung dürfen nicht mit einem früheren Stand verwechselt werden. Für die eingeschränkte Ansicht großer Dateien und die erste Ladezeit gelten die im Messbericht genannten Grenzen.

## Aufgaben

Die Umsetzung erfolgte in Wellen mit Codex-Subagenten des in dieser Sitzung verfügbaren Modells. Die Liste nennt die fachlichen Commits je Aufgabe. Gemeinsame Integrations- und Qualitätskorrekturen sind zusätzlich in der Branchhistorie und den Ticketkommentaren dokumentiert. Die Prüfung einzelner Tickets und das Schließen verbleiben beim Review oder Nutzer.

| Aufgabe | Welle | Spalte | Commits |
| --- | ---: | --- | --- |
| [34 · Referenzdokumente für die Vorschau](../issues/34-markdown-galerie.md) | 1 | Nachprüfen | c190c9ef6 |
| [35 · Markdown-Blöcke den Quellzeilen zuordnen](../issues/35-markdown-quellbereiche.md) | 1 | Nachprüfen | 62b4f5a93 |
| [36 · Darstellung je Ansicht begrenzen](../issues/36-markdown-profile.md) | 2 | Nachprüfen | 144fbae8b, 3f1a2cf7d, e4fe31637 |
| [37 · Lesefläche im Stil von Workspace gestalten](../issues/37-markdown-workspace.md) | 3 | Nachprüfen | bf04faaf2 |
| [38 · Dokumentaktionen in einer Leiste bündeln](../issues/38-markdown-leiste.md) | 4 | Nachprüfen | 484d53761, 495f98090, 9beac0f1d |
| [39 · Schrift und Lesebreite einstellen](../issues/39-markdown-darstellung.md) | 5 | Nachprüfen | 75d1a8d45, f61bce397 |
| [40 · Minimap, Light und Paper für Dokumente](../issues/40-markdown-themes.md) | 6 | Nachprüfen | d3805903f |
| [41 · Titel und Eigenschaften lesbar darstellen](../issues/41-markdown-eigenschaften.md) | 4 | Nachprüfen | e148d5b5d |
| [42 · Fokusmodus mit sicherer Rückkehr](../issues/42-markdown-fokus.md) | 5 | Nachprüfen | 7a37633a1, c42acf069 |
| [43 · Renderaufträge begrenzen und wiederverwenden](../issues/43-markdown-worker.md) | 1 | Nachprüfen | 232045f28 |
| [44 · Große Markdown-Dateien abgestuft lesen](../issues/44-markdown-gross.md) | 2 | Nachprüfen | 83d88ec10, 013f2da0d, 3916ee035 |
| [45 · Workspace als ersten Meilenstein prüfen](../issues/45-markdown-reader-pruefen.md) | 7 | Nachprüfen | 86ca0f9ac |
| [46 · Codeblöcke bedienen und kopieren](../issues/46-markdown-code.md) | 8 | Nachprüfen | 379d1a20b, 2cb0dbf70 |
| [47 · Breite Tabellen sortieren und exportieren](../issues/47-markdown-tabellen.md) | 8 | Nachprüfen | d9c14c84c, c478f1f03, c9fc6fd2d |
| [48 · Projektbilder innerhalb der Umgebung laden](../issues/48-markdown-bildquelle.md) | 8 | Nachprüfen | b466b1c9f, 0586baf7c, 155ba46bb |
| [49 · Externe Bilder bewusst freigeben](../issues/49-markdown-bildfreigabe.md) | 9 | Nachprüfen | c4a553b04, 49984b7a8, a52870b78, 9635e58d9 |
| [50 · Bilder im Dokument vergrößern](../issues/50-markdown-bildbetrachter.md) | 9 | Nachprüfen | f88952dd3, d4755ee29, 9fd3b9f9d |
| [51 · Mermaid lesen und exportieren](../issues/51-markdown-diagramme.md) | 8 | Nachprüfen | 265e3c96b, 8e9f2cae1, 9fd3b9f9d |
| [52 · Callouts und klappbare Hinweise](../issues/52-markdown-hinweise.md) | 8 | Nachprüfen | 38a7683df, 216145ef1, e9e4fbde4 |
| [53 · Erweiterte Markdown-Syntax darstellen](../issues/53-markdown-syntax.md) | 8 | Nachprüfen | 704df111d, 1264b04d7, cd699608a |
| [54 · Mathematik offline mit KaTeX anzeigen](../issues/54-markdown-formeln.md) | 8 | Nachprüfen | 6b4637f5b, fc0f4fcef |
| [55 · Ausgewählte HTML-Elemente zulassen](../issues/55-markdown-html.md) | 8 | Nachprüfen | 3f46ce77a |
| [56 · Aufgaben in der Vorschau abhaken](../issues/56-markdown-checklisten.md) | 9 | Nachprüfen | 608d5d256, dc87f6d8d, 7fd8dd1e8 |
| [57 · Gliederung und Abschnittspfad](../issues/57-markdown-gliederung.md) | 5 | Nachprüfen | 2c6bad018, 432131518, 6176d58a3 |
| [58 · Abschnitte ein- und ausklappen](../issues/58-markdown-falten.md) | 6 | Nachprüfen | 20d5cb4b3, 227344c0a |
| [59 · Lokale Links und Zeilenbereiche öffnen](../issues/59-markdown-ziele.md) | 3 | Nachprüfen | 0d4e23619, e388e010f, f6c6d8e4f |
| [60 · Leseposition und Sprungverlauf erhalten](../issues/60-markdown-verlauf.md) | 6 | Nachprüfen | f40ddb4da, d5d6fd456, 1af3d8e54, de7a276bc, efd53adf6, 5863c136f, 09180df8d |
| [61 · Markdown-Verweise lokal indexieren](../issues/61-markdown-index.md) | 1 | Nachprüfen | 382439ab7 |
| [62 · Wikilinks auflösen und defekte Ziele erklären](../issues/62-markdown-wikilinks.md) | 4 | Nachprüfen | 37722e92e, c03523f60 |
| [63 · Linkvorschau und Rückverweise anbieten](../issues/63-markdown-linkvorschau.md) | 9 | Nachprüfen | f178f2ea0, 10127875c |
| [64 · Text und Überschriften durchsuchen](../issues/64-markdown-suche.md) | 9 | Nachprüfen | 1d5889e02, 1008bd28e, fb63cc5e2 |
| [65 · Markdown-Quelltext in CodeMirror bearbeiten](../issues/65-markdown-editor.md) | 5 | Nachprüfen | e35b30a41, 03a7d9ad1, 669f94ff4, 1fbd40db6, 98800e622 |
| [66 · Zwischen Lesen, Split und Quelle wechseln](../issues/66-markdown-modi.md) | 6 | Nachprüfen | 92e0479bd, f0a5926dc, 23cc2323e |
| [67 · Geteilte Ansicht anpassen](../issues/67-markdown-teilung.md) | 7 | Nachprüfen | 058c464d2 |
| [68 · Scrollposition an Textblöcken ausrichten](../issues/68-markdown-synchronisation.md) | 8 | Nachprüfen | 4f40ef5d4, e43c6de27, 9306b71c1 |
| [69 · Entwürfe unmittelbar darstellen](../issues/69-markdown-live.md) | 7 | Nachprüfen | 2a39ed90c, 030d9357d, 84472b041, e6ef94c30 |
| [70 · Formatierungsleiste und Schreibunterstützung](../issues/70-markdown-format.md) | 6 | Nachprüfen | 295619fcd |
| [71 · Blöcke mit Slash einfügen](../issues/71-markdown-blockauswahl.md) | 6 | Nachprüfen | e2c2cb3c8 |
| [72 · Links und Sprachen vervollständigen](../issues/72-markdown-vervollstaendigung.md) | 6 | Nachprüfen | 911e72336, 936f637f7 |
| [73 · Bilder aus Zwischenablage und Ablage einfügen](../issues/73-markdown-einfuegen.md) | 9 | Nachprüfen | 52c6ad251, a07365c46 |
| [74 · Ungespeicherte Entwürfe wiederherstellen](../issues/74-markdown-entwurf.md) | 6 | Nachprüfen | 7637e03f1, 0e6a3f495, 067097623, 044f7ba38, e91fe3fde |
| [75 · Externe Änderungen im Reader verfolgen](../issues/75-markdown-aenderungen.md) | 8 | Nachprüfen | acc03fc53, 06ba3ccc6 |
| [76 · Abweichende Fassungen zusammenführen](../issues/76-markdown-konflikt.md) | 9 | Nachprüfen | 425f3e386, 0315ef92b |
| [77 · Lokale Historie begrenzen und wiederherstellen](../issues/77-markdown-historie.md) | 7 | Nachprüfen | 5104de727, 3a585b112, ed76be43e, f3f71b4c7, 329df0ea8, 8f74b03fa |
| [78 · Vergleichsstände je Dokument auswählen](../issues/78-markdown-basis.md) | 8 | Nachprüfen | 21315213d, 3ccd9d279, f133fd1f1, 82837c9a8, 6b411ec28 |
| [79 · Prosa und Quelltext vergleichen](../issues/79-markdown-vergleich.md) | 9 | Nachprüfen | 9ec8179b4, 4b5217d89 |
| [80 · Änderungen prüfen oder gezielt zurücknehmen](../issues/80-markdown-ruecknahme.md) | 10 | Nachprüfen | c5dcdfa6c, 6d16b39fc |
| [81 · Textauswahl mit Aktionen ergänzen](../issues/81-markdown-auswahl.md) | 7 | Nachprüfen | 82dec9b41, 5c593bdf4, 1ffe74572, 39f58bfdc, f462046c0 |
| [82 · Rückmeldungen separat im Projekt speichern](../issues/82-markdown-notizen.md) | 2 | Nachprüfen | 86cbcd194, 418955c46, bd778590a |
| [83 · Rückmeldungen nach Änderungen wiederfinden](../issues/83-markdown-anker.md) | 9 | Nachprüfen | 0cdd01860, 8a94d75d7, 90f15a240 |
| [84 · Rückmeldung direkt am Text schreiben](../issues/84-markdown-kommentar.md) | 11 | Nachprüfen | 06d6ee16f, 705160a10, f930ca70b, 53b21f6db, 928b0ea4a, 39f58bfdc |
| [85 · Rückmeldungen filtern und auswählen](../issues/85-markdown-reviewleiste.md) | 11 | Nachprüfen | 056d353f1, c01380363 |
| [86 · Prüfbaren Auftrag aus Rückmeldungen erstellen](../issues/86-markdown-auftrag.md) | 12 | Nachprüfen | 39af5d614, 10a7e968f |
| [87 · Rückmeldungen bewusst an Claude übergeben](../issues/87-markdown-uebergabe.md) | 13 | Nachprüfen | b8c5c5af0, bf9e36760 |
| [88 · Überarbeitungen mit Rückmeldungen prüfen](../issues/88-markdown-nachpruefen.md) | 14 | Nachprüfen | eac3f57cd |
| [89 · Schreibgrenze für große Markdown-Dateien prüfen](../issues/89-markdown-schreibgrenze.md) | 10 | Nachprüfen | c624a38c6, c9b3c05b3 |
| [90 · Markdown-Review an native Agenten-Sessions übergeben](../issues/90-markdown-native-sessions.md) | 15 | Nachprüfen | 26d36871a, 07f0c553b, 35861350f, aa3758bbb, c8bff7edd, 38440cfe4, 70fa47638, 8f2a928b3 |
