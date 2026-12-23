// Im Browser des Handys. Der Stream enthält nur Änderungen, nie den Zugangscode.
export const phoneControls = String.raw`
const screenView=get('#screen'), keyboard=get('#keyboard'), actions=get('#actions')
let reading=0,stream, streamLive=false, scheduled, pendingInstall, rendered='', actionState='', notifying=false
const waiting=new Set()
const registration='serviceWorker' in navigator?navigator.serviceWorker.register('/worker.js').catch(()=>undefined):Promise.resolve(undefined)
registration.then(worker=>{
 if(!worker)get('#trust').hidden=false
 else if('Notification' in window)get('#notify').hidden=false
})
const standalone=matchMedia('(display-mode: standalone)').matches || navigator.standalone
get('#install').hidden=!!standalone
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();pendingInstall=event})
get('#install').onclick=async()=>{
  if(!pendingInstall)return alert(t.installHelp)
  await pendingInstall.prompt()
  pendingInstall=undefined
}
window.addEventListener('appinstalled',()=>{get('#install').hidden=true})
if('Notification' in window && 'serviceWorker' in navigator){
  const button=get('#notify')
  button.onclick=async()=>{
    notifying=!notifying && await Notification.requestPermission()==='granted'
    button.textContent=(notifying?'✓ ':'')+t.notifications
    button.setAttribute('aria-pressed',String(notifying))
  }
}
function notifyWaiting(ids){
  if(notifying && ids.some(id=>!waiting.has(id))){
    navigator.serviceWorker.getRegistration().then(reg=>reg?.showNotification('Minimap',{body:t.notification,tag:'minimap'})).catch(()=>{})
  }
  waiting.clear()
  ids.forEach(id=>waiting.add(id))
}
function stopStream(){
  stream?.abort()
  stream=undefined
  streamLive=false
  clearTimeout(scheduled)
  scheduled=undefined
}
function schedule(){
  if(scheduled||busy)return
  scheduled=setTimeout(()=>{scheduled=undefined;if(reading===polling&&reading)schedule();else refresh()},120)
}
async function startStream(){
  if(stream||!code)return
  const controller=new AbortController()
  stream=controller
  try{
    const response=await fetch('/events/'+selected,{headers:{Authorization:'Bearer '+code},signal:controller.signal,credentials:'omit',redirect:'error'})
    if(!response.ok||!response.body||stream!==controller)return
    streamLive=true
    get('#connection').textContent=t.live+' · '+response.headers.get('X-Minimap-Device')
    const reader=response.body.getReader(), decoder=new TextDecoder()
    let buffer=''
    while(stream===controller){
      const chunk=await reader.read()
      if(chunk.done)break
      buffer+=decoder.decode(chunk.value,{stream:true})
      const events=buffer.split('\n\n')
      buffer=events.pop()
      if(events.some(event=>event.startsWith('data:')))schedule()
    }
  }catch{}finally{
    controller.abort()
    if(stream===controller){
      stream=undefined;streamLive=false
      get('#connection').textContent=t.reconnecting
      clearTimeout(timer)
      timer=setTimeout(refresh,1500)
    }
  }
}
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden && code && !busy){stopStream();refresh()}
})
async function submit(path,fields){
 if(busy||!selected)return false
 clearTimeout(timer)
 polling++
 busy=send.disabled=draft.readOnly=true
 warning=t.refused
 try{
  const result=await request(path,JSON.stringify({id:selected,sequence,...fields}))
  if(result.ok)warning=''
  else if(result.status===409||result.status===403)warning=t.stale
  return result.ok
 }catch{
  notice.textContent=t.offline
  return false
 }finally{
  busy=draft.readOnly=false
  refresh()
 }
}
function add(parent,tag,text){
 const element=document.createElement(tag)
 element.textContent=text
 parent.append(element)
 return element
}
function button(parent,text,action){
 const el=add(parent,'button',text)
 el.type='button'
 el.onclick=action
 return el
}
function clearControls(){
 actionState=rendered=''
 screenView.hidden=keyboard.hidden=actions.hidden=true
 screenView.textContent=keyboard.textContent=actions.textContent=''
}
function showKeyboard(){
 const field=add(keyboard,'textarea','')
 field.rows=1
 field.maxLength=1000
 field.placeholder=t.type
 field.setAttribute('aria-label',t.type)
 button(keyboard,t.type,async()=>{
  if(field.value && await submit('/action',{decision:'type',text:field.value}))field.value=''
 })
 for(const [key,label] of Object.entries({left:'←',up:'↑',down:'↓',right:'→',enter:t.enter,escape:t.escape,tab:t.tab,backspace:t.backspace,interrupt:t.interrupt})){
  button(keyboard,label,()=>{
    if((key==='interrupt'||key==='enter')&&!confirm(t.keyWarning+' '+label))return
    submit('/action',{decision:'key',key})
  })
 }
}
function terminal(frame,control){
 screenView.hidden=false
 const signature=JSON.stringify(frame)
 if(rendered!==signature){
  rendered=signature
  screenView.textContent=''
  frame.lines.forEach((line,i)=>{
    if(i===frame.row){
      const chars=Array.from(line.padEnd(frame.column+1))
      screenView.append(chars.slice(0,frame.column).join(''))
      add(screenView,'mark',chars[frame.column]||' ')
      screenView.append(chars.slice(frame.column+1).join(''))
    }else screenView.append(line)
    screenView.append('\n')
  })
 }
 keyboard.hidden=!control||!frame.interactive
 if(keyboard.hidden)keyboard.textContent=''
 else if(!keyboard.childNodes.length)showKeyboard()
}
function showRequest(request){
 const group=add(actions,'div','')
 const {runId,actionId,requestId}=request
 const answer=(decision,text)=>submit('/action',{runId,actionId,requestId,decision,text})
 add(group,'strong',t[request.kind])
 add(group,'pre',request.subject)
 if(request.change){
   add(group,'b',request.change.operation)
   add(group,'pre',request.change.preview)
 }
 if(request.kind==='question'){
   const field=add(group,request.choices?.length?'select':'textarea','')
   field.setAttribute('aria-label',t.reply)
   if(request.choices?.length)for(const choice of request.choices)add(field,'option',choice).value=choice
   else field.maxLength=4000
   button(group,t.reply,()=>{if(field.value.trim())answer('reply',field.value)})
 }else if(request.canApprove){
   button(group,t.approve,()=>{if(confirm(t.confirm+'\n'+request.subject))answer('approve')}).className='danger'
 }
 button(group,t.deny,()=>answer('deny'))
}
function displayControls(chat){
 get('#recent').hidden=!!chat.terminal
 if(chat.terminal)terminal(chat.terminal,chat.control)
 else if(!screenView.hidden)clearControls()
 const requests=chat.control?chat.requests||[]:[]
 const signature=JSON.stringify(requests)
 if(signature===actionState)return
 actionState=signature
 actions.hidden=!requests.length
 actions.textContent=''
 requests.forEach(showRequest)
 if(requests.length)actions.scrollIntoView({block:'nearest'})
}
`
