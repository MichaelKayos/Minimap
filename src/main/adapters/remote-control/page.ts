import { remoteText } from '../../../shared/i18n/remote'
import { phoneControls } from './phone-controls'
import { messages, processLanguage } from '../../../shared/i18n/current'

export function mobilePage(scope: string) {
  const { status } = messages()
  const t = remoteText(processLanguage())
  return `<!doctype html><html lang="${processLanguage()}"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#141719"><link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/icon-192.png">
<title>Minimap · ${t.title}</title>
<style>
*{box-sizing:border-box}body{color-scheme:dark;margin:auto;max-width:44rem;background:#141719;color:#eef1ef;font:16px/1.5 system-ui;height:100dvh;display:flex;flex-direction:column}
header,form{padding:16px;display:flex;align-items:center;gap:12px;flex-wrap:wrap}
header{border-bottom:1px solid #34393d;justify-content:space-between}
main{flex:1;overflow:auto;padding:16px;overflow-wrap:anywhere}
article{white-space:pre-wrap;margin:8px 0 24px}article.user{background:#242d32;border-radius:14px;padding:12px 16px}
small,label{display:block;color:#aab8c2}strong{color:#8edbc3;font-size:14px}
button,input,textarea{font:inherit;border:1px solid #414a50;border-radius:12px;padding:12px}
button{color:#12241f;background:#93e0c7;font-weight:600}button:disabled{opacity:.5}
input,textarea{min-width:0;flex:1;background:#202529;color:inherit}
#login{margin:auto;width:min(100%,26rem)}label{width:100%}#notice{color:#ffcb98;padding:0 16px}
#compose{border-top:1px solid #34393d;padding-bottom:max(16px,env(safe-area-inset-bottom))}
nav{padding:10px 16px;overflow:auto;flex:1}
nav button{display:block;width:100%;margin:8px 0;text-align:left;background:#202529;color:inherit;overflow-wrap:anywhere}
nav strong{float:right;margin-left:10px}nav b{display:block;clear:both;margin-top:8px}
#back{background:#242d32;color:#93e0c7;padding:7px 12px}
#subject{display:block;margin:0 0 12px}#hint:empty{display:none}
#tools,#actions,#keyboard{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
#tools{padding:0 16px 8px}#tools button,#keyboard button,#back{background:#242d32;color:#93e0c7}
#tools button{font-size:14px;padding:8px 12px}
#connection{margin-right:auto}
#actions{margin-top:16px;align-items:stretch}
#actions>div{background:#202529;border-radius:12px;padding:12px;width:100%;min-width:0}
#actions textarea,#actions select{width:100%;margin-bottom:8px}
#actions button{margin-right:5px}
#actions .danger{background:#ffcb98}
pre{overflow:auto;tab-size:4;font:14px/1.35 ui-monospace,monospace}
#actions pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:36vh}
#screen{background:#101214;padding:10px;border-radius:8px;line-height:1.35}
mark{background:#93e0c7;color:#141719}
#keyboard{margin:8px 0}
#keyboard button{min-width:44px}
#keyboard textarea{flex-basis:100%}
[hidden]{display:none}
</style>
<header><button id="back" hidden>‹ ${t.sessions}</button><b id="brand">Minimap · ${t.title}</b><strong id="status" aria-live="polite"></strong></header>
<form id="login" data-scope="${scope}"><label for="code">${t.code}</label><input id="code" type="password" maxlength="32" autocomplete="off" required><button>${t.connect}</button></form>
<div id="tools" hidden><small id="connection" role="status"></small><button id="notify" hidden>${t.notifications}</button><button id="install">${t.install}</button><small id="trust" hidden>${t.trust}</small></div>
<nav hidden aria-label="${t.sessions}"></nav>
<main hidden><b id="subject"></b><small id="recent">${t.recent}</small><section></section><pre hidden id="screen"></pre><div hidden id="keyboard"></div><div hidden id="actions"></div></main>
<div id="notice" role="alert"></div>
<form id="compose" hidden><label id="hint" for="draft"></label><textarea rows="2" id="draft" placeholder="${t.placeholder}" aria-label="${t.placeholder}" maxlength="4000" required></textarea><button disabled>${t.send}</button></form>
<div hidden id="labels">${JSON.stringify({ ...t, status: status.session })
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')}</div>
<script src="/phone.js"></script></html>`
}

export const script = `
'use strict'
const get=s=>document.querySelector(s)
const t=JSON.parse(get('#labels').textContent)
const login=get('#login'), compose=get('#compose'), draft=get('#draft'), main=get('main')
const notice=get('#notice'), send=get('#compose button')
const nav=get('nav'), back=get('#back'), drafts=new Map()
let selected='', code='', sequence=-1, busy=false, timer, last='', warning='', polling=0
${phoneControls}
function request(path,body){
  return fetch(path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+code,'Content-Type':'application/json'},
    body,signal:AbortSignal.timeout(body?60000:8000),redirect:'error',credentials:'omit'})
}
function render(turns){
  const next=JSON.stringify(turns)
  if(last===next)return
  const bottom=!last || main.scrollHeight-main.clientHeight-main.scrollTop<80
  last=next
  const section=get('section')
  section.textContent=turns.length?'':t.empty
  for(const {prompt,answer} of turns){
    for(const [text,role,cls] of [[prompt,t.you,'user'],[answer,t.agent,'agent']]){
      if(!text)continue
      const label=document.createElement('small'), article=document.createElement('article')
      label.textContent=role
      article.className=cls
      article.textContent=text
      section.append(label,article)
    }
  }
  if(bottom)main.scrollTop=main.scrollHeight
}
function choose(id,title=''){
  if(busy)return
  if(selected)drafts.set(selected,draft.value)
  stopStream()
  selected=id
  clearControls()
  draft.value=drafts.get(id)||''
  warning=notice.textContent=last=get('#status').textContent=''
  get('#subject').textContent=title
  get('section').textContent=''
  main.scrollTop=0
  send.disabled=main.hidden=compose.hidden=true
  nav.hidden=!!id
  back.hidden=!id
  get('#brand').hidden=!!id
  refresh()
}
back.onclick=()=>choose('')
function renderList(rows){
  notifyWaiting(rows.filter(row=>row.status==='needs-you').map(row=>row.id))
  const next=JSON.stringify(rows)
  if(next===last)return
  last=next
  const top=nav.scrollTop
  nav.textContent=rows.length?t.sessions+' · '+rows.length:t.noSessions
  for(const row of rows){
    const button=document.createElement('button')
    const status=document.createElement('strong')
    status.textContent=t.status[row.status]
    const sub=document.createElement('small')
    sub.textContent=[row.project,row.provider].filter(Boolean).join(' · ')
    const title=document.createElement('b')
    title.textContent=row.title
    button.append(status,sub,title)
    button.onclick=()=>choose(row.id,row.title)
    nav.append(button)
  }
  nav.scrollTop=top
}
async function refresh(){
  if(busy)return
  const poll=++polling
  reading=poll
  clearTimeout(timer)
  try{
    const response=await request(selected?'/chat/'+selected:'/sessions')
    if(poll!==polling)return
    if(response.status===401){
      stopStream()
      clearControls()
      get('#tools').hidden=true
      notice.textContent=t.denied;code='';login.hidden=false;nav.hidden=main.hidden=compose.hidden=back.hidden=true;get('#brand').hidden=false;selected=last='';drafts.clear();draft.value=''
      return
    }
    if(response.status===404 && selected){choose('');warning=t.gone;return}
    if(!response.ok)throw Error()
    const chat=await response.json()
    if(poll!==polling)return
    login.hidden=true
    get('#tools').hidden=false
    startStream()
    notice.textContent=warning
    if(!selected){
      nav.hidden=false
      renderList(chat)
      return
    }
    compose.hidden=main.hidden=false
    get('#status').textContent=t.status[chat.status]
    get('#hint').textContent=chat.status==='needs-you'?(chat.control?t.wait:t.controlHint):!chat.writable?t.locked:chat.status==='running'?t.followUp:''
    sequence=chat.sequence
    send.disabled=!chat.writable
    if(chat.status==='needs-you')notifyWaiting([selected])
    displayControls(chat)
    if(!chat.terminal)render(chat.turns)
    compose.hidden=!!chat.terminal&&!chat.writable||!!chat.requests?.length
  }catch{
    if(poll!==polling)return
    notice.textContent=t.offline
    get('#status').textContent=''
    send.disabled=true
  }finally{
    if(reading===poll)reading=0
    if(poll===polling && code && login.hidden)timer=setTimeout(refresh,streamLive?15000:2500)
  }
}
const key='minimap-'+login.dataset.scope
async function pair(invitation){
  if(busy)return
  busy=true
  code=invitation
  notice.textContent=t.busy
  try{
    const response=await request('/pair','{}')
    if(!response.ok){
      code=localStorage.getItem(key)||''
      if(!code)notice.textContent=t.denied
    }else{
      code=await response.text()
      try{localStorage.setItem(key,code)}catch{warning=t.unsaved}
    }
  }catch{
    code=''
    notice.textContent=t.offline
  }finally{
    busy=false
    if(code)refresh()
  }
}
login.onsubmit=e=>{
  e.preventDefault()
  pair(get('#code').value.trim().toLowerCase())
  get('#code').value=''
}
const invite=location.hash.slice(1)
history.replaceState(null,'','/')
if(invite)pair(invite)
else{
  try{code=localStorage.getItem(key)||''}catch{}
  if(code)refresh()
}
compose.onsubmit=async e=>{
  e.preventDefault()
  if(busy||send.disabled||!draft.value.trim())return
  const sent=await submit('/prompt',{prompt:draft.value})
  if(sent){draft.value='';drafts.delete(selected)}
}
`
