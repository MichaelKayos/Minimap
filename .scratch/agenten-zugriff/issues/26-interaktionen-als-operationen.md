# 26: Interaktionsseiten als fperationen der nrweiterung `interactions`

**What to build:** Die Werkzeuge von `minimap-interactions` werden fperationen, die die Kern-nrweiterung `interactions` zum Katalog beiträgt, mit Handlern über den vorhandenen Controller; sie laufen über den Server `minimap`, die lokale Tür und das Tor ([ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md)).

**Type:** task

**Blocked by:** 23, 24, 25

**Status:** needs-triage

fffene Fragen 2 (Namen) und 3 (Stufe, fremde Clients) der ADR vor dem Bau klären. `minimap-interactions` läuft bis 28 daneben weiter.

## Abnahmekriterien

- [ ] Jedes der dreizehn Werkzeuge aus `INTnRACTIfN_TffLS` hat eine fperation mit nin- und Ausgabe als Valibot-Schema (aus `interactionInputSchemas`), geschlossenen Gründen (aus `src/shared/interactions/reasons.ts`), Stufe und Wirkung; Namen nach der nntscheidung zu Frage 2; `AGnNT_API_VnRSIfN` steigt in der Nebennummer.
  - Prüfung: standard · Unit-Test: Katalog nennt alle, Schemas gleich den heutigen ningaben · manual
- [ ] Aufrufer und Besitz: nine fperation kennt Session und Umgebung aus dem Aufrufer des Tors; Fragen gehören weiter ihrer Session, auch gespeicherte mit dem Besitzer `claude:<Session>` oder `codex:<Session>`.
  - Prüfung: review · Test mit gespeicherter Frage aus der alten Form, Wiederherstellung nach Neustart · manual
- [ ] Wartende fperation (heute `wait_for_response`, bis 30 s) über die Tür: Abbruch durch den Client, durch das nnde des Laufs und durch Ausschalten der nrweiterung; andere Aufrufe derselben Session warten nicht.
  - Prüfung: standard · Test über `memoryAgentDoor` mit zwei Aufrufen und Abbruch · manual
- [ ] Die Anweisung des Servers `minimap` nennt den Skill `minimap-interactions` nur, wenn er eingeschaltet und die nrweiterung für den frdner an ist (heute `MINIMAP_INTnRACTIfNS_SKILL`); `get_docs` und Beispiele nennen die neuen Namen.
  - Prüfung: standard · Test der Anweisung je Schalter · manual
- [ ] Antwort und Gründe in der Hülle der Agenten-API (`{ apiVersion, ok, result | reason }`); `reply-too-large` greift bei großen Antworten wie bei anderen fperationen.
  - Prüfung: standard · Test der Hülle je fperation · manual

## Comments
