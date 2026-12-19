# 46 · Welche Identitäten und Fähigkeiten trägt Minimap tatsächlich?

**Entscheidung für [46](../../issues/46-anbieter-nachweis.md).** Die bestehende native Kontobindung und die vorhandenen Gesamtwerte tragen den Einstieg in 51 und 52. Die Zuordnung zu einem ausgewählten Agenten, Einzelanteile, native M15-Werkzeuge und ein Auftrag zur Verdichtung brauchen separate Nachweise. Registrierung oder ein erfolgreicher Terminalstart allein erteilen keinerlei Zugriff.

Untersucht wurde der lokale Vertrag in e6324d1c4 unter Windows x64. Kein Login, kein Modellaufruf und keine echte Unterhaltung. „Belegt“ meint Code und isolierte Tests. Für jedes reale Konto und jede konkrete Runtime bleibt ein autorisierter Nachweis vor Produktfreigabe erforderlich. Die Aussagen betreffen Minimap, keine allgemeine Aussage über Produkte anderer Anbieter.

## Identität und Wiederanbindung

Die [Registrierung](../../../../src/main/app/provider-registry.ts) und [Zusammenstellung](../../../../src/main/app/host-parts.ts) trennen Terminal, native Session, Katalog und einzelne Aufträge. Der [native Zustand](../../../../src/shared/sessions/native-session.ts) bindet Session, Anbieter, Konto und Thread. Eine eigenständige Identität eines Unteragenten ist in dieser Bindung nicht enthalten.

| Instanz und Weg | Was vorliegt | Konsequenz für M15 |
| --- | --- | --- |
| codex · nativ | [Verbindung](../../../../src/main/adapters/codex/runtime.ts) prüft Zugang und Modelle. Konto aus dem Zugang, lokaler Sessionbezug und Thread. [Provider](../../../../src/main/adapters/codex/provider.ts) bietet resume über open. | Identität vor jedem Abruf erneut prüfen. Ein fortgesetzter Thread allein genügt weder für eine Dauerfreigabe noch zum Nachweis desselben laufenden Auftrags. |
| codex · direktes Terminal | [Terminal](../../../../src/main/adapters/codex/terminal.ts) prüft Programm und Aktivierung. Diese Auflösung ist auf Windows x64 begrenzt. Der Start liefert einen Befehl, keine bestätigte Kontobindung. | Keine Vererbung aus dem nativen Codex-Chat. Ohne eigenen Identitätsnachweis kein MCP. |
| claude · nativ | [Zugangsprüfung](../../../../src/main/adapters/claude-native/access.ts) bildet aus Organisation und normalisierter E-Mail einen Kontoschlüssel. [Adapter](../../../../src/main/adapters/claude-native/index.ts) prüft das Konto, öffnet erneut und setzt fort. | Wechsel der Organisation oder Adresse neu bestätigen. Keine Gleichsetzung mit einer Terminal- oder Unteragentenidentität. |
| claude · Hintergrundterminal und einzelne Turns | Hintergrundjob, Session bzw. Attach-ID und Anmeldestatus über [Claude-Adapter](../../../../src/main/adapters/claude-provider/index.ts). Turns sind eigene Aufträge. | Wiederanbindung eines Jobs ist kein Beweis desselben Kontos. Keine dauerhafte Lesefreigabe aus dem Anmeldestatus. |
| gemini · direkt, Verlauf, Turns | [Registrierung](../../../../src/main/adapters/gemini-provider/index.ts) bietet Terminal, Katalog und Turns. [Direkter Start](../../../../src/main/adapters/gemini-provider/interactive.ts) kennt Wiederaufnahme per Session-ID. Kein registrierter nativer Chat-Port. | Fortsetzbarer Verlauf belegt keine Identität des aktuellen Prozesses, Kontos oder Agenten. Kein Rückgriff auf eine andere Anbieterinstanz. |

## Fähigkeiten einzeln bewerten

| Signal | Codex nativ | Claude Code nativ | Terminal, Katalog und Turns |
| --- | --- | --- | --- |
| Verbrauch und Grenze | Letzte Gesamtmenge und Modellfenster des passenden Laufs | Direkter Bericht mit Gesamtmenge und Rohgrenze, ersatzweise aus letzter Modelliteration und passender Grenze berechnet | Kein vergleichbarer gemeinsamer Messnachweis |
| Anteil je Quelle | Unbekannt | Unbekannt | Unbekannt |
| Ereignisse | Laufgebundene Meldungen, Kontextänderung und Rücksetzung | Ausgabestrom, Nutzung und Verdichtungsgrenze | Betriebsartspezifisch, keine Gleichstellung mit nativem Kontext |
| M15-Werkzeuge | Nicht nachgewiesen | Nicht nachgewiesen | Kein automatisch freigegebener Zugriff |
| Verdichtung beobachten | thread/compacted bzw. contextCompaction setzt Messung zurück | compact_boundary setzt die Messung des Hauptlaufs zurück | Unbekannt |
| Verdichtung anfordern | Kein gemeinsamer Auftrag | Kein gemeinsamer Auftrag | Unbekannt |
| Eigener Auftrag abgeschlossen und Folgemessung | Kein korrelierter Abschlussnachweis | Kein korrelierter Abschlussnachweis | Unbekannt |

Belege liefern [Codex-Turn](../../../../src/main/adapters/codex/turn.ts), [Claude-Ausgabe](../../../../src/main/adapters/claude-native/output.ts), [Claude-Messung](../../../../src/main/adapters/claude-native/context-usage.ts) und der [Anbieter-Port](../../../../src/main/ports/native-agent-provider.ts). In 52 muss die Herkunft bis zur Anzeige erhalten bleiben. Das heutige Wertepaar allein unterscheidet den berechneten Claude-Ersatzwert nicht vom direkten Bericht. Ersatzwerte als Schätzung markieren. Nur vergleichbare aktuelle Messungen dürfen Schwellen auslösen. Keine Null aus einer Rücksetzung ableiten.

## Verdichtung nach Ticket 71

Die Adapter melden jede Fähigkeit einzeln: `compaction-observe`, `compaction-request` und `compaction-completion`. Ohne Angabe gilt `unsupported`. Belegt heißt hier wieder nur Code mit isolierten Tests. Kein Konto, kein Modellaufruf und keine echte Verdichtung wurden geprüft.

| Kombination | Beobachten | Auftrag | Korrelierter Abschluss | Beleg | Offene Lücke |
| --- | --- | --- | --- | --- | --- |
| codex · nativ | unconfirmed: `item/completed` mit `contextCompaction` und `thread/compacted` werden zu `compacted` | unsupported | unsupported | [Codex-Test](../../../../tests/unit/main/adapters/codex/provider.test.ts) | Echter Lauf mit autorisiertem Konto: Kommen beide Signale je Verdichtung? Gibt es einen Auftrag mit Kennung? |
| claude · nativ | unconfirmed: `compact_boundary` des Hauptlaufs wird zu `compacted`, Unteragenten nicht | unsupported | unsupported | [Claude-Messung](../../../../tests/unit/main/adapters/claude-native/context-usage.test.ts), [Fähigkeiten](../../../../tests/unit/main/adapters/claude-native/request.test.ts) | Echter Lauf mit autorisiertem Konto. Ein Auftrag (etwa `/compact` im Eingabestrom) ist weder geprüft noch angeboten. |
| gemini · alle Wege | unsupported, kein nativer Chat-Port | unsupported | unsupported | Kein Adapter | Ohne nativen Port keine Aussage |

Damit bietet keine echte Kombination den Auftrag an. Die Sperre nennt dann „Native Verdichtung nicht verfügbar“, und die Fortsetzung aus 70 führt weiter. Den Weg mit Auftrag belegt nur der Fake (`fakeNativeProvider(…, compaction)`) in [Sessiontests](../../../../tests/unit/main/sessions/native-compaction.test.ts). Eine Meldung ohne passende Auftrags-ID gilt als Beobachtung, nie als Abschluss.

## Gegenproben und Rückfallwege

- [Übergabe](../../../../tests/unit/main/ipc/routes/native-handoff.test.ts) mit Kontowechsel behält die Auswahl und öffnet keinen Empfänger. [Lebenszyklus](../../../../tests/unit/main/sessions/native-lifecycle.test.ts) prüft die Bindung vor Senden und Wiederverbinden erneut. Bei Abweichung keine alte Auswahl ungeprüft senden.
- [Direkte Sessions](../../../../tests/unit/main/sessions/direct-session.test.ts) setzen beendete Sessions fort und weisen fremde laufende ab. Die folgende Zusatzprobe erzeugt zwei Startbeschreibungen mit verschiedenen künstlichen Profilen. Sie startet kein Terminal. Beide liefern nur file, args, env und startMarker. Damit kann der Aufrufer keine bestätigte Identität gewinnen.
- Fehlt ein Nachweis, bleiben zugehörige automatisierte Lese- und Schreibwege gesperrt. Nutzer können zulässige Texte manuell prüfen und gezielt übertragen. Das gewährt keine Rechte am Bestand. Fehlende Messwerte werden als unbekannt gezeigt. Bei fehlender nativer Verdichtung führt 70 über einen neuen bearbeitbaren Entwurf. Keine blinden Wiederholungen und keine automatische Änderung fremder Konfiguration.

### Reproduktion der Terminalprobe

Aus dem Repository mit Node 24 als Modul über die Standardeingabe ausführen, etwa mit `node --input-type=module -`.

```js
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
registerHooks({resolve(s,ctx,next){if(s.startsWith('.')&&!s.endsWith('.ts'))s+='.ts';return next(s,ctx)}})
const {codexTerminal}=await import('./src/main/adapters/codex/terminal.ts')
for(const profile of ['A','B']){
 const gateway=codexTerminal(()=>({enabled:true}),async()=>({value:'C:/lab/codex.exe'}),()=>({CODEX_HOME:profile}))
 const cmd=await gateway.launch('C:/lab',{},'Test')
 assert(cmd.value)
 console.log(profile,Object.keys(cmd.value),Object.keys(await gateway.availability()))
 for(const k of ['accountId','sessionId','agentId'])assert.equal(k in cmd.value,false)
}
```

[Prüfprotokoll und Einordnung](README.md)
