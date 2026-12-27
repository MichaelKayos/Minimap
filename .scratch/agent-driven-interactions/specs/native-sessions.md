# Interaktionen in nativen Agenten-Sessions

Codeprüfung vom 16. Dezember 2026 auf main 144876501 für [Native Agenten-Sessions](../../native-agent-sessions/spec.md). [Einfache Frage ausprobieren](../prototype/auswahlseiten/index.html#frage) · [Geführtes Grilling direkt im Chat](../prototype/auswahlseiten/index.html#session)

## Empfehlung

Im Gespräch bleibt für jede offene Aufgabe ein klarer Einstieg. Eine einfache Providerfrage wird direkt beantwortet. Eine interaktive Seite ist direkt im Verlauf vollständig bedienbar. [Chatverlauf und Composer](chatverlauf.md) teilen sich den Entwurf mit der optionalen Großansicht und der Übersicht. Eine Datei- oder Befehlsfreigabe bleibt ausschließlich bei der nativen Freigabekarte. Die drei Fälle haben unterschiedliche Rückwege.

| Auslöser | Oberfläche | Antwortweg |
| --- | --- | --- |
| Native Frage mit Auswahl | Bestehende Frage im Gespräch, optional größere Auswahlzeilen | NativeAnswer mit decision reply und exakt einem erlaubten Wert |
| Native Frage ohne vorgegebene Auswahl | Bestehendes Textfeld | reply mit validiertem Text |
| Agent bietet eine HTML-Seite an | Bedienbarer Block mit Titel, Status, Einklappen und optionaler Großansicht | Bestätigtes Ereignis über den Interaktionscontroller an den gebundenen MCP-Aufruf |
| Nutzer möchte eine Darstellung | „Interaktiv darstellen“ über den vorhandenen Nachrichtenweg | Agent erstellt bei ausgewiesener Fähigkeit eine Seite, andernfalls bleibt die Rückfrage im Gespräch |
| Datei oder Befehl | Bestehende App-Freigabe mit Details | Ausschließlich native Prüfung für approve oder deny |

Weder ein Agententext noch ein HTML-Button darf eine Freigabe auslösen. Eine Antwort aus der Übersicht aktualisiert den Block im Gespräch anhand derselben Interaktions-ID. Der Verweis ist keine zweite offene Frage und erhöht den Zähler nicht zusätzlich.

## Was heute bereits funktioniert

- [NativeChat](../../../src/renderer/src/components/sessions/NativeChat.vue) setzt die [Entscheidungskarte](../../../src/renderer/src/components/sessions/NativeDecision.vue) vor den Composer. Diese zeigt den ersten offenen Auftrag eines aktiven Laufs. [NativeQuestionInput](../../../src/renderer/src/components/sessions/NativeQuestionInput.vue) verwendet Auswahl oder Textfeld.
- Der [Store](../../../src/renderer/src/stores/native-decisions.ts) leitet an native.answer weiter. [checkedAnswer](../../../src/main/sessions/native-recovery.ts) prüft aktiven Lauf, Anfrage, Aktion, Betreff, Frist und zulässige Auswahl. [nativeAnswers](../../../src/main/sessions/native-answers.ts) sperrt doppelte Antworten. Bei ungültiger Bindung darf kein erneuter Versand an einen anderen Lauf erfolgen.
- [Claude](../../../src/main/adapters/claude-native/decisions.ts) übersetzt AskUserQuestion in aufeinanderfolgende Karten. Einzelauswahl akzeptiert nur vorgegebene Bezeichnungen. Bei Mehrfachauswahl liefert diese Übersetzung keine strukturierte Mehrfachauswahl an die Karte. Eine frei aufgebaute JSON-Antwort passt hier nicht. Eigener Text zu einer festen Auswahl braucht einen getrennten Gesprächsbeitrag oder eine echte Interaktion.

## Was für HTML fehlt

1. **Fähigkeit aushandeln.** In [NativeCapabilities](../../../src/shared/sessions/native-provider.ts) eine eigene Fähigkeit für Interaktionen vorsehen. Nur anzeigen, wenn Umgebung und Provider sie unterstützen. Reine native Fragen bleiben auch ohne Server nutzbar.
2. **Claude separat qualifizieren.** [claude-native/request.ts](../../../src/main/adapters/claude-native/request.ts) startet eingeschränkt mit leerem mcpServers und fester Werkzeugliste. [activities.ts](../../../src/main/adapters/claude-native/activities.ts) akzeptiert nur eine leere Serverliste und bekannte Namen. Die Änderung an [claude-provider/turns.ts](../../../src/main/adapters/claude-provider/turns.ts) allein erreicht diesen Startweg nicht. Im isolierten Versuch genau den von Minimap gestarteten Server und dessen Werkzeuge im Start, in der Initialisierung und in der Ereignisverarbeitung prüfen. Fremde Server bleiben gesperrt. Falls der eingeschränkte Modus das verhindert, die Fähigkeit deaktiviert lassen und die Grenze dokumentieren.
3. **Zustand zusammenführen.** Der Hauptprozess verknüpft Umgebung, Session und laufgebundenen Zugang mit der dauerhaften Interaktions-ID. Der Chat zeigt die veröffentlichte Version und deren Zustellstand. Native pending-Anfragen mit Frist bleiben separat. Bei gleichzeitiger Freigabe bleibt diese erreichbar. „braucht dich“ endet erst, wenn alle Gründe entfallen.
4. **Rückweg testen.** Ein offener Tool-Aufruf bekommt das bestätigte Ereignis. Bei Laufende bleibt die HTML-Antwort bis zum berechtigten Abruf gespeichert. Eine alte native Anfrage kann nicht nachträglich wiederbelebt werden. Kein zweiter Prozess, keine Texteingabe ins Terminal und kein automatisches Wiederaufnehmen einer beendeten Session.
5. **Weitere Provider getrennt prüfen.** Der [Codex-Adapter](../../../src/main/adapters/codex/approvals.ts) modelliert hier Datei und Befehl. [RPC](../../../src/main/adapters/codex/rpc.ts) weist unbehandelte Anfragen zurück. Daraus folgt keine Unterstützung für strukturierte Nutzerfragen oder HTML. Für Codex und weitere Anbieter ist ein separater Nachweis vor Aktivierung erforderlich.

## Nachweise für die Umsetzung

| Ticket | Zusätzlicher Prüffall |
| --- | --- |
| [02](../issues/02-mcp.md) | Native Claude-Initialisierung mit deaktivierter Funktion unverändert, aktiviert nur exakt freigegebene Werkzeuge. Fremden Server abweisen. |
| [05](../issues/05-durchstich.md) | In einer isolierten nativen Test-Session dieselbe Auswahl einmal nativ und einmal per HTML durchspielen. Provider-Version, tatsächlich beobachteten Rückweg und Einschränkungen festhalten. |
| [07](../issues/07-eingang.md) | Entwurf zwischen Gespräch und Übersicht erhalten. Zwei Seiten plus eine native Frage zählen als zwei Interaktionen. Eine aktive Freigabe bleibt sichtbar. |
| [08](../issues/08-zustellung.md) | Antwort nach Laufwechsel, abgelaufene Frage, Doppelklick und Wiederverbindung getrennt testen. |
| [25](../issues/25-provider.md) | Ohne bestätigte Fähigkeit darf ein Adapter keine funktionslose HTML-Aktion zeigen. |

Der Clickdummy simuliert beide Wege im Browser. Die Prüfung umfasst den lokalen Quellstand. Es wurde kein echter Agentenlauf gestartet und keine Provider-Kompatibilität experimentell bestätigt.


## Quiz und Berichte in der Session

Die native Session zeigt die aktuelle Fassung direkt im Gespräch. Im Terminal öffnet ein anklickbarer Verweis die passende Fassung. Der Begleittext beschränkt sich auf das Ergebnis und gegebenenfalls den Handlungsbedarf. Quizantworten bleiben lokal. Erst nach Freigabe erscheint der ausgewählte Ergebnisumfang im Verlauf. Das Lesen eines Berichts und das Anlegen eines lokalen Entwurfs erteilen keine Schreibfreigabe. Die [Fachregeln](fuehrung.md) gelten auch beim Einstieg aus dem Terminal.
