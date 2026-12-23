# Architekturentwurf

Die Entscheidungen Q71–Q77 legen die Grenzen fest. Modulnamen, Persistenzformat und Zahlenwerte sind technische Vorschläge für die Umsetzung.

## Weg einer Entscheidung

1. Der Provider-Adapter startet für eine aktivierte Umgebung den lokalen stdio-Server mit laufgebundenem Zugang nach dem [Studio-Muster](../../../src/main/adapters/studio-tool/host.ts). Ein authentisierter lokaler Kanal bindet den Aufruf an Umgebung, Principal und Session. Eine ID allein gibt kein Recht.
2. Der Controller im Hauptprozess validiert die Eingabe, reserviert eine Interaktions-ID und speichert eine Entwurfsfassung. Der Registry-Katalog löst Vorlagen und versionierte lokale Ressourcen auf. Die Runtime prüft mit synthetischem Rückkanal. Erst nach bestandener Prüfung wechselt der veröffentlichte Zeiger atomar.
3. Der Renderer erhält die Änderung über den geprüften IPC-Vertrag. Der vertrauenswürdige Rahmen gehört der App. Der Gast bekommt ausschließlich den ausgewählten Stand und ein enges SDK. Beim Wechsel der Ansicht bleibt ein aktiver Besitzer pro Gast. Auslagern übergibt den Besitz oder stellt den Zustand aus einem Checkpoint wieder her.
4. Eine Bestätigung speichert Antwortereignis, neue Revision und ausstehenden Zustellauftrag in einer lokalen Transaktion. Erst dann zeigt die App „Gespeichert“. Eine Empfangsbestätigung setzt „Zugestellt“. Fachliche Weiterverarbeitung ist gesondert nachvollziehbar.
5. Der Adapter nutzt vorhandene Warteaufrufe, unterstützte Ereignisse oder einen späteren Abruf. Wiederholungen tragen dieselbe Ereignis-ID. Nach Abbruch bleiben unbestätigte Ereignisse verfügbar. Es gibt keine Garantie für exakt einmalige Verarbeitung durch einen fremden Agenten.

## Zuständigkeiten gemäß [Architektur](../../../docs/architecture.md)

| Ebene | Verantwortung |
| --- | --- |
| shared | Reine Zustandsübergänge, Valibot-Schemas, geschlossene Fehlergründe, Protokollversion, Übersetzungsschlüssel und IPC-Vertrag |
| main | Controller, Besitzer, Rechte, Zuordnung, Fristen, Veröffentlichung, Zustellung und Wiederherstellung |
| main/ports und adapters | Speicher, Uhr, Gast, Dateikopien, Provider, stdio und Pipe. Fremde Pakete und Electron bleiben in Adaptern. |
| preload | Ausschließlich typisierte App-API für den App-Renderer. Gast hat keine solche Brücke. |
| renderer | Store für Projektion und Navigation, reine Ableitungen, Vue-Komponenten für Rahmen und Listen |
| Registry und SDK | Portable interne Module ohne Electron-Abhängigkeit, getrennt von Studio und Workflow-Fachlogik |

## Speicher und Konflikte

Lokaler App-Speicher je Umgebung mit transaktionalem Index und unveränderlichen, per Digest adressierten Ressourcen. Modellvorschlag mit Schlüsseln in Klammern.

- Interaction (environmentId, interactionId) hält owner, sessionRef, mode, state, revision, currentVersion, optional expiresAt und Links.
- Version (interactionId, version) enthält parent, manifest, schema, assetRefs, Prüfbericht und Freigabezeit. Zurückholen erzeugt eine neue Version.
- Checkpoint (interactionId, version) hält Schritt, serialisierbaren SDK-Zustand, Fokusanker, Leseposition und lokale Annotationen. Beliebige JS-Heaps lassen sich nicht wiederherstellen.
- Event (interactionId, sequence) hält eventId, version, kind, payload, optional supersedes und Ziel. Outbox (eventId, recipient) verwaltet Zustellversuche und Bestätigung. Korrekturen bleiben append-only.
- Freigaben werden separat verwaltet und nie aus einem Gast-Checkpoint rekonstruiert. Referenzierte Ressourcen erst nach dem letzten Verweis bereinigen. Bei unlesbarer Version letzte gültige Fassung anbieten und Verlust benennen.

Entwurf → Prüfung → offen oder informativ → beantwortet, abgelehnt, abgelaufen oder geschlossen. Eine Überarbeitung verändert die veröffentlichte Fassung erst nach Freigabe. Ein Konflikt zwischen geänderter Fassung und lokaler Antwort verlangt erneute Prüfung. Keine stillschweigende Migration unbekannter Felder. Bei der Übergabe entzieht der Controller dem bisherigen Empfänger das Antwortrecht und zeigt unzugestellte Ereignisse zur expliziten Zuordnung.

## Wiederverwendung prüfen

[BrowserHost](../../../src/main/adapters/electron/browser-host.ts) besitzt Gastverwaltung, Fensterbezug und Policy. In einem Versuch Lebenszyklus und Screenshots teilen, Quell- und Rechtepolitik getrennt testen. Studio kennt andere Quellen und Prüfwerkzeuge. Kein pauschales Freischalten seiner Debugger-Funktionen. Workflow, Agent Inbox und Studio referenzieren freigegebene IDs und Versionen über schmale Ports. Keine direkten Schreibzugriffe auf ihre Speicher.


## Gemeinsamer Zustand der drei Abläufe

Die reine Fachlogik berechnet aktive Fragen, offene Voraussetzungen, erreichbare Punktzahl und zulässige Aktionen unabhängig von der Darstellung. Der Host validiert jede Übermittlung einschließlich der Auflösung aller IDs. Die Quizbewertung kommt aus versionierten Regeln. Der Gast darf weder eine freie Lösung als geprüft melden noch die ausgewählte Freigabestufe erweitern.

Checkpoints enthalten pro Zweig die lokalen Antworten und den Bestätigungsstand. Quizversuche erhalten eine eigene ID mit gebundener Fragenversion, Aufgabenfolge, Hinweisen, Bewertung und optionaler Neubewertung. Berichte halten Revision, Vergleichsbasis, Belegverweise, Auswahl, Annotationen und Ticketentwurf getrennt. Nur bestätigte externe Ereignisse gelangen in die Outbox. Bei Wiederherstellung keine implizite Übertragung oder Wiederholung einer Dokumentänderung.
