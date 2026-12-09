#!/usr/bin/env bash
# Claude Code status line.
#   1   Where:  model · effort │ project on branch (state, push/pull) │ worktree
#   2   Work:   pull request │ board review queue │ this session's cost, time, lines
#   3-5 Gauges: session limit, weekly limit, context window (aligned bars)
# Missing fields are left out; nothing is printed as "null".
input=$(cat)
SEP=$'\x1f'
export LC_ALL=C   # English weekday names, "." as decimal point

# python3 on Linux/macOS; on Windows it may only be "python".
PY=$(command -v python3 || command -v python) || exit 0
fields=$(printf '%s' "$input" | "$PY" -I -c '
import json, sys
try: d = json.load(sys.stdin)
except Exception: d = {}
def g(*path):
    v = d
    for k in path:
        if not isinstance(v, dict): return ""
        v = v.get(k)
    return "" if v is None else str(v)
print("\x1f".join([
  g("model","display_name"), g("workspace","current_dir") or g("cwd"),
  g("workspace","project_dir"),
  g("rate_limits","five_hour","used_percentage"), g("rate_limits","five_hour","resets_at"),
  g("rate_limits","seven_day","used_percentage"), g("rate_limits","seven_day","resets_at"),
  g("context_window","used_percentage"), g("context_window","context_window_size"),
  g("cost","total_cost_usd"), g("cost","total_duration_ms"),
  g("cost","total_lines_added"), g("cost","total_lines_removed"),
  g("effort","level"),
  g("worktree","name") or g("workspace","git_worktree"),
  g("pr","number"), g("pr","review_state")]))
' 2>/dev/null)

IFS="$SEP" read -r model dir project p5 r5 p7 r7 ctx ctx_size cost dur_ms added removed effort wt pr_num pr_state <<< "$fields"

GREEN=$'\033[32m'; YELLOW=$'\033[33m'; RED=$'\033[31m'; CYAN=$'\033[36m'; MAG=$'\033[35m'
BOLD=$'\033[1m'; DIM=$'\033[2m'; RST=$'\033[0m'
BAR=" ${DIM}│${RST} "
MID=" ${DIM}·${RST} "
now=$(date +%s)

label() { printf '%s%s%s' "$DIM" "$1" "$RST"; }
int() { printf '%.0f' "$1" 2>/dev/null; }
join_by() { local sep=$1 out="" p; shift; for p in "$@"; do [ -n "$p" ] && out="${out:+$out$sep}$p"; done; printf '%s' "$out"; }

# Color for a percentage: green <50, yellow 50-80, red >80.
level_color() {
  if [ "$1" -gt 80 ]; then printf '%s' "$RED"
  elif [ "$1" -ge 50 ]; then printf '%s' "$YELLOW"
  else printf '%s' "$GREEN"; fi
}

# 12-cell bar with eighth-block precision, plus the number: ████▊░░░░░░░  42%
gauge() {
  local n; n=$(int "$1") || return
  [ "$n" -lt 0 ] && n=0; [ "$n" -gt 100 ] && n=100
  local cells=12 eighths=$(( (n * 12 * 8 + 50) / 100 ))
  local full=$(( eighths / 8 )) part=$(( eighths % 8 ))
  local parts=("" "▏" "▎" "▍" "▌" "▋" "▊" "▉")
  local c; c=$(level_color "$n")
  local fill="" empty="" i used=$full
  for ((i = 0; i < full; i++)); do fill+="█"; done
  if [ "$part" -gt 0 ]; then fill+="${parts[$part]}"; used=$((used + 1)); fi
  for ((i = used; i < cells; i++)); do empty+="░"; done
  printf '%s%s%s%s%s%s %s%3d%%%s' "$c" "$fill" "$RST" "$DIM" "$empty" "$RST" "$c$BOLD" "$n" "$RST"
}

# Compact duration from seconds: 3d 4h, 1h 20m, 42m
dur() {
  local s=${1%.*}; [ -z "$s" ] && return; [ "$s" -lt 0 ] && s=0
  local d=$((s/86400)) h=$((s%86400/3600)) m=$((s%3600/60))
  if [ "$d" -gt 0 ]; then
    if [ "$h" -gt 0 ]; then printf '%dd %dh' "$d" "$h"; else printf '%dd' "$d"; fi
  elif [ "$h" -gt 0 ]; then printf '%dh %02dm' "$h" "$m"
  else printf '%dm' "$m"; fi
}

# Format an epoch time: GNU date (Linux, Git Bash) or BSD date (macOS).
fmt_time() { date -d "@$1" "$2" 2>/dev/null || date -r "$1" "$2"; }

# "resets 17:40 (in 3h 00m)"; weekday added when it is not today.
reset_note() {
  local at=${1%.*}; [ -z "$at" ] && return
  local when
  if [ "$(fmt_time "$at" +%F)" = "$(date +%F)" ]; then when=$(fmt_time "$at" +%H:%M)
  else when=$(fmt_time "$at" '+%a %H:%M'); fi
  printf 'resets %s %s(in %s)%s' "$when" "$DIM" "$(dur $(( at - now )))" "$RST"
}

# Pace of a limit window, measured since it started (resets_at - window).
# Says whether it lasts until the reset, or when it runs out.
pace() {  # pct resets_at window_seconds unit_seconds unit_name
  [ -z "$1" ] || [ -z "$2" ] && return
  local reset=${2%.*}
  local elapsed=$(( now - (reset - $3) )) left=$(( reset - now ))
  [ "$elapsed" -lt $(( $3 / 30 )) ] && return   # too early to judge
  awk -v p="$1" -v e="$elapsed" -v l="$left" -v u="$4" -v un="$5" \
      -v R="$RED" -v G="$GREEN" -v B="$BOLD" -v D="$DIM" -v Z="$RST" 'BEGIN {
    rate = p / e * u
    if (rate <= 0) exit
    eta = (100 - p) / rate * u
    if (p < 100 && eta < l) {
      s = int(eta); d = int(s / 86400); h = int((s % 86400) / 3600); m = int((s % 3600) / 60)
      t = (d > 0) ? sprintf("%dd %dh", d, h) : (h > 0) ? sprintf("%dh %02dm", h, m) : sprintf("%dm", m)
      printf "%s%s⚠ runs out in %s%s %s(%.0f%%/%s)%s", R, B, t, Z, D, rate, un, Z
    } else {
      printf "%s✓ lasts%s %s(%.0f%%/%s)%s", G, Z, D, rate, un, Z
    }
  }'
}

tokens() { awk -v t="$1" 'BEGIN { if (t >= 1000000) printf "%.1fM", t/1000000; else printf "%.0fk", t/1000 }'; }

# ── Line 1: where am I ────────────────────────────────────────────────
l1=()
if [ -n "$model" ]; then
  s="${BOLD}${CYAN}${model}${RST}"
  [ -n "$effort" ] && s="$s $(label "effort") ${effort}"
  l1+=("$s")
fi
if [ -n "$dir" ]; then
  s="${BOLD}$(basename "$dir")${RST}"
  if branch=$(git -C "$dir" --no-optional-locks symbolic-ref --short -q HEAD 2>/dev/null \
              || git -C "$dir" --no-optional-locks rev-parse --short HEAD 2>/dev/null); then
    [ "${#branch}" -gt 32 ] && branch="${branch:0:31}…"
    s="$s $(label "on") ${branch}"
    state=()
    changed=$(git -C "$dir" --no-optional-locks status --porcelain 2>/dev/null | wc -l)
    if [ "$changed" -gt 0 ]; then state+=("${YELLOW}${changed} uncommitted${RST}")
    else state+=("${GREEN}clean${RST}"); fi
    if counts=$(git -C "$dir" --no-optional-locks rev-list --left-right --count '@{upstream}...HEAD' 2>/dev/null); then
      read -r behind ahead <<< "$counts"
      [ "$ahead" -gt 0 ] && state+=("${CYAN}↑${ahead} to push${RST}")
      [ "$behind" -gt 0 ] && state+=("${MAG}↓${behind} to pull${RST}")
    fi
    s="$s $(label "(")$(join_by ", " "${state[@]}")$(label ")")"
  fi
  l1+=("$s")
  [ -n "$wt" ] && l1+=("$(label "worktree") ${MAG}${wt}${RST}")
fi

# ── Line 2: what's going on ───────────────────────────────────────────
l2=()
if [ -n "$pr_num" ]; then
  s="$(label "PR") #${pr_num}"
  case "$(printf '%s' "$pr_state" | tr '[:upper:]' '[:lower:]')" in
    approved)                  s="$s ${GREEN}✓ approved${RST}" ;;
    changes_requested)         s="$s ${RED}✗ changes requested${RST}" ;;
    review_required|pending)   s="$s ${YELLOW}awaiting review${RST}" ;;
    commented)                 s="$s ${YELLOW}commented${RST}" ;;
    merged)                    s="$s ${MAG}merged${RST}" ;;
    "")                        ;;
    *)                         s="$s ${YELLOW}${pr_state//_/ }${RST}" ;;
  esac
  l2+=("$s")
fi
board_dir=${project:-$dir}
if [ -n "$board_dir" ] && [ -f "$board_dir/.minimap/workflow.json" ]; then
  n=$("$PY" -I "$HOME/.claude/statusline-review.py" "$board_dir" 2>/dev/null)
  if [ -n "$n" ]; then
    if [ "$n" -gt 0 ]; then l2+=("$(label "board") ${YELLOW}${BOLD}${n}${RST}${YELLOW} tickets to review${RST}")
    else l2+=("$(label "board") ${GREEN}✓ nothing to review${RST}"); fi
  fi
fi
sess=()
[ -n "$cost" ] && sess+=("$(label "cost") $(printf '$%.2f' "$cost")")
[ -n "$dur_ms" ] && sess+=("$(label "time") $(dur $(( ${dur_ms%.*} / 1000 )))")
[ -n "$added$removed" ] && sess+=("$(label "lines") ${GREEN}+${added:-0}${RST} ${RED}−${removed:-0}${RST}")
[ "${#sess[@]}" -gt 0 ] && l2+=("$(join_by "$MID" "${sess[@]}")")

# ── Lines 3-5: gauges, aligned ────────────────────────────────────────
row() { printf '%s%-15s%s%s  %s' "$DIM" "$1" "$RST" "$2" "$3"; }
gauges=()
if [ -n "$p5" ]; then
  gauges+=("$(row "Session limit" "$(gauge "$p5")" \
    "$(join_by "$MID" "$(reset_note "$r5")" "$(pace "$p5" "$r5" 18000 3600 h)")")")
fi
if [ -n "$p7" ]; then
  gauges+=("$(row "Weekly limit" "$(gauge "$p7")" \
    "$(join_by "$MID" "$(reset_note "$r7")" "$(pace "$p7" "$r7" 604800 86400 day)")")")
fi
if [ -n "$ctx" ]; then
  n=$(int "$ctx")
  note=""
  if [ -n "$ctx_size" ] && [ -n "$n" ]; then
    note="$(tokens $(( ${ctx_size%.*} * n / 100 ))) of $(tokens "${ctx_size%.*}") tokens"
  else
    note="${DIM}of the window used${RST}"
  fi
  [ -n "$n" ] && [ "$n" -gt 80 ] && note="$note${MID}${RED}${BOLD}nearly full${RST} ${DIM}– try /compact${RST}"
  gauges+=("$(row "Context" "$(gauge "$ctx")" "$note")")
fi

# ── Output ────────────────────────────────────────────────────────────
out=()
[ "${#l1[@]}" -gt 0 ] && out+=("$(join_by "$BAR" "${l1[@]}")")
[ "${#l2[@]}" -gt 0 ] && out+=("$(join_by "$BAR" "${l2[@]}")")
out+=("${gauges[@]}")
printf '%s' "$(join_by $'\n' "${out[@]}")"
exit 0
