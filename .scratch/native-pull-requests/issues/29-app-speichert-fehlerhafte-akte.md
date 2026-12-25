# 29: Minimap verliert beim Speichern einer fehlerhaften Akte Felder

**What to build:** Enthält der Kopf eines PR-Datensatzes fehlerhaftes YAML, liest Minimap ihn ohne Hinweis so weit, wie es geht. Beim nächsten Speichern, etwa einer neuen Stufe, sind die Felder hinter dem Fehler aus der Datei verschwunden.

**Type:** bug

**Status:** needs-triage

## Was passiert

Enthält der Kopf eines PR-Datensatzes fehlerhaftes YAML, liest Minimap ihn ohne Hinweis so weit, wie es geht. Beim nächsten Speichern, etwa einer neuen Stufe, sind die Felder hinter dem Fehler aus der Datei verschwunden.

Das Speichern meldet Erfolg, und nichts sagt, dass etwas fehlt. Es trifft nur Akten, die schon fehlerhaftes YAML enthalten, etwa nach einer Änderung von Hand oder durch einen Agenten. Andere Fehler verändern Werte: Eine falsch eingerückte Zeile wird Teil des Feldes davor, stehengebliebene Konfliktmarken werden zu Feldnamen.

Ursache: `parseRecord` in `src/main/pull-requests/records.ts` ruft `parse` mit `logLevel: 'silent'` auf. Damit wirft `yaml` bei Fehlern nicht, sondern gibt den lesbaren Rest zurück. `persist` in `src/main/pull-requests/files.ts` schreibt diesen Rest als ganzen Kopf.

## Was passieren sollte

Was Minimap nicht ganz versteht, überschreibt es nicht. Die Datei bleibt unverändert, und die Oberfläche sagt, dass sich der Datensatz nicht speichern lässt und warum.

## Schritte zum Nachstellen

1. In einer gültigen Akte unter `.minimap/pull-requests/` am Ende des Kopfs eine Zeile `}` einfügen, darunter `notiz: a` und `eigen: bleibt`.
2. Minimap zeigt den Pull Request wie gewohnt. Seine Stufe ändern.
3. Die Datei öffnen: `notiz` und `eigen` fehlen.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach (vor dem Fix rot) und ist nach dem Fix grün; die Schritte oben zeigen ihn nicht mehr.
  - Prüfung: standard · Test über `scan` und `persist` mit echter Datei · manual
- [ ] Meldet der YAML-Leser für den Kopf einen Fehler, schreibt kein Weg der App die Datei (Stufe, Text, Kopplung, Merge, Abgleich nach `recordMerges`). Sie bleibt bytegleich.
  - Prüfung: review · Test je Art von Fehler (einzelne Klammer, falsche Einrückung, offenes Anführungszeichen, Tabulator, Konfliktmarken, doppelter Schlüssel) und je Aufrufer von `persist` · manual
- [ ] Wer speichern will, sieht einen Grund als Text, in Deutsch und Englisch, statt einer Erfolgsmeldung.
  - Prüfung: standard · Interaktion in der Oberfläche · manual
- [ ] Ein Pull Request mit fehlerhafter Akte steht weiter in Liste und Einzelansicht, mit dem, was lesbar ist; dort steht, dass sich nichts speichern lässt, bis die Datei repariert ist. Nach der Reparatur geht das Speichern ohne Neustart.
  - Prüfung: standard · Interaktion in der Oberfläche, je Art von Fehler aus dem Kriterium darüber · manual
- [ ] Bei einer fehlerfreien Akte bleibt jedes unbekannte Feld außerhalb des Blocks `azure_devops` beim Speichern erhalten, wie heute.
  - Prüfung: standard · Vorhandene Tests in `tests/unit/main/pull-requests/` unverändert grün · manual

## Comments

25.12.2026 · Aus dem Review des Umbaus der Zielarchitektur, dort Befund KIT-27 (P0). Der Fehler steckt schon in `main` (nachgestellt auf `b26e44f0d`) und bekommt nach Entscheidung E279 ein eigenes Ticket. Im Umbau (PR #369) ist die Behebung unter dieser Kennung vorgesehen und stand am 25.12.2026 dort noch auf „offen“; vor eigener Arbeit dort nachsehen, damit sie nicht doppelt entsteht. Die Freigabe des Tickets bleibt beim Nutzer.

25.12.2026 · Selbst nachgestellt mit `parseRecord` und `writeRecord`: Nach einer einzelnen `}` fehlen beide Felder.

25.12.2026 · Nicht Teil dieses Tickets: Im Block `azure_devops` fallen unbekannte Felder auch bei einer fehlerfreien Akte weg (nachgestellt, Befund AKTE-3, P2), denn `azureFields` baut den Block neu. Heute schreibt niemand solche Felder.

25.12.2026 · Vom Nutzer entschieden (`beschaedigte-akte`; „ja, beide Empfehlungen annehmen“ im Chat, im Plan des Umbaus E290): Minimap zeigt den Pull Request weiter an und speichert nichts daran, bis die Datei repariert ist, auch bei doppelten Schlüsseln. Heute gilt dort beim Speichern der letzte Wert, und der erste geht verloren.
