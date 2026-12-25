# 39: `catalog.list` und `catalog.describe`

**What to build:** Zwei Operationen, mit denen ein Aufrufer den Katalog selbst abfragt: die Liste der Operationen, die er sieht, je mit der verlangten Stufe, und zu einer Kennung Schema und Gründe.

**Type:** task

**Blocked by:** 24, 30, 38, 40, 34

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 1 · Entscheidungen 104, 107, 145, 146, 184

**Anforderungen:** A5, A22

Baut auf Pull Request #351 auf (agenten-zugriff/24, 30). Was ein Aufrufer sieht, beantwortet #351 schon: `gate.available(caller)` (`src/main/agent-api/gate.ts`) speist `tools/list` und den Rahmen `{ list: { known? } }` der Tür (`src/shared/agent-api/door-list.ts`, nur Kennungen), filtert nicht nach der Stufe und fragt das Register nie. `access.check` (`src/main/agent-api/access-register.ts`) legt bei fehlender Stufe eine Anfrage an und taugt darum nicht für die Liste; ohne Anfrage rechnet `accessFor` (`src/shared/agent-api/access.ts`) über die Einträge des Registers. Beide Operationen stehen im Katalog des Kerns (E146), nach `docs/howto/neue-operation-der-agenten-api.md`. Geteilte Dateien: `src/shared/agent-api/kernel-operations.ts`, `src/main/agent-api/handlers.ts` und die Zeile `AGENT_API_VERSION` in `src/shared/agent-api/define-operation.ts` (nach #351 `1.3`; eine neue Operation erhöht die Nebennummer) mit 34, workflow-board/67, 45, 44 und 42. Reihenfolge der Schreiber an diesen Dateien, als Blocker gesetzt: 34, 39, workflow-board/67, 45, 44, 42. „Art“ und „Merkmale“ der Antwort kommen aus 38 und 40.

**Wartet auf:** Pull Request #351 in `main` (E109, E143)

## Abnahmekriterien

- [ ] `catalog.list` (Stufe `view`) antwortet mit jeder Operation, die der Aufrufer sieht: Kennung, Beschreibung, Art, Wirkung, verlangte Stufe und Merkmale. Grundlage ist `gate.available(caller)` aus Pull Request #351; die Liste filtert nicht nach der Stufe des Aufrufers, damit er sieht, wofür er eine Stufe anfragen kann (E184). Weder `catalog.list` noch `catalog.describe` legt dabei eine Anfrage auf Zugriff an.
  - Prüfung: review · Test mit zwei Aufrufern verschiedener Stufe im selben Ordner: gleiche Liste, je Operation die verlangte Stufe; Test: Nach beiden Aufrufen ist im Register keine Anfrage offen, die vorher nicht offen war; Test: die vier Merkmale aus 40, auch „zerstörend“, stehen je Operation in der Antwort · manual
- [ ] `catalog.describe` liefert zu einer Kennung Ein- und Ausgabe als JSON Schema und die geschlossenen Gründe. Eine unbekannte Kennung antwortet mit einem geschlossenen Grund. Die Eingabe ist dasselbe Schema wie in `tools/list` (`publishedInput`, wo die Operation eines nennt); die Gründe stehen je mit ihrer Klasse (`reasons` ist seit #351 ein Objekt „Grund → Klasse“). Für die unbekannte Kennung gibt es `not-found` in `COMMON_REASONS`.
  - Prüfung: standard · Test gegen eine Operation des Kerns und eine beigetragene · manual
- [ ] Welche Operationen es für einen Aufrufer gibt, entscheidet `gate.available`, das Pull Request #351 gebaut hat: Operationen einer Erweiterung, die für seine Umgebung aus ist, fehlen, und Operationen mit `callers: 'own-runs'` gibt es nur für einen eigenen Lauf. Für diese beiden Fragen baut das Ticket keinen zweiten Filter.
  - Prüfung: standard · Test mit dem Schalter der Erweiterung (Probe `tests/support/operation-probe.ts`) und mit einem eigenen Lauf · manual
- [ ] `minimap catalog list` und `minimap catalog describe` mit der Kennung als Flag (das CLI-Gesicht leitet je Feld der Eingabe ein Flag ab und nimmt kein Argument ohne Flag an) geben Text auf Deutsch und Englisch aus dem Katalog `src/shared/i18n/` aus und mit `--json` die Hülle der API.
  - Prüfung: standard · Unit-Test des CLI-Gesichts in beiden Sprachen · manual
- [ ] Der Rahmen `list` der Tür bleibt neben `catalog.list` bestehen: Der stdio-Server und die Hilfe der CLI brauchen seine lange Abfrage (`known`).
  - Prüfung: standard · Die bestehenden Tests des Rahmens `list` laufen unverändert · manual

## Comments
