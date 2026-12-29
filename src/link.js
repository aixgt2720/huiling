import {nonce,codeOK,say,REJOIN_SECONDS} from './room.js'
import {VERSION} from './game.js'
const now=()=>performance.now()
const sessionKey=code=>'ward4:rejoin:'+code
const readToken=code=>{try{return sessionStorage.getItem(sessionKey(code))}catch{}}
const slotsKey='huiling4-active-rooms'
const fallback=new Map()
function storeEntries(rows){
  fallback.clear();for(const item of rows)fallback.set(item.code,item)
  try{localStorage.setItem(slotsKey,JSON.stringify(rows));globalThis.dispatchEvent?.(new Event('ward-stored'));return true}catch{return false}
}
function savedSeats(){
  let list=[...fallback.values()]
  try{const raw=JSON.parse(localStorage.getItem(slotsKey));if(Array.isArray(raw))list=raw}catch{}
  return list.filter(q=>q&&codeOK(q.code)&&/^[a-f0-9]{32}$/.test(q.token)&&Number.isInteger(q.round)&&q.round>0&&Number.isFinite(q.expiry)).slice(0,8)
}
export function activeRooms(){return savedSeats().filter(q=>q.expiry>Date.now())}
// A tab left on Home can still have a visible button when its local estimate
// rolls over. Only the room server knows whether someone is still playing.
export function selectedSeat(code){return code?savedSeats().find(q=>q.code===code):activeRooms()[0]}
const same=(a,b)=>a.code===b.code&&a.token===b.token&&a.round===b.round
// A read-only query carrying only this profile's existing claims. It never
// enters the room or resumes a frozen clock. On network failure keep the
// cached buttons, so a transient disconnect cannot erase the player's seat.
export function refreshSeats(redraw){
  const list=savedSeats()
  if(!list.length)return
  let ws
  try{
    const url=new URL('socket',document.baseURI)
    url.protocol=location.protocol==='https:'?'wss:':'ws:'
    ws=new WebSocket(url)
  }catch{return}
  const limit=setTimeout(()=>ws.close(),5700)
  ws.onopen=()=>ws.send(JSON.stringify({t:'check',v:VERSION,entries:list.map(({code,token,round})=>({code,token,round}))}))
  ws.onerror=()=>{}
  ws.onclose=()=>clearTimeout(limit)
  ws.onmessage=e=>{
    let packet
    try{packet=JSON.parse(e.data)}catch{return}
    if(packet.t!=='seats'||packet.seats?.length!==list.length||!packet.seats.every(Number.isFinite))return
    const clock=Date.now()
    const rows=savedSeats().flatMap(q=>{
      const i=list.findIndex(v=>same(v,q)&&v.expiry===q.expiry)
      if(i<0)return [q]
      const left=packet.seats[i]
      if(!left)return []
      return [{...q,live:left<0,expiry:clock+1000*(left<0?REJOIN_SECONDS:left)}]
    })
    storeEntries(rows)
    redraw(activeRooms())
  }
}
export function clearRoom(code,token){
  const rooms=savedSeats().filter(q=>q.code!==code||token&&token!==q.token)
  storeEntries(rooms)
  if(!token||readToken(code)===token)try{sessionStorage.removeItem(sessionKey(code))}catch{}
}
export class Online{
  constructor(notify){this.notify=notify;this.rtt=0;this.dead=false;this.retry=0;this.lastMessage=0;this.stage='connecting'}
  bookmark(s){
    if(this.dead||!this.code||this.stage!=='play'||!this.round)return
    const token=this.hello.token,person=s?.players.find(p=>p.id===this.id)
    if(person)this.label=person.name
    if(s?.chapter)this.chapter=s.chapter
    const stamp={code:this.code,token,round:this.round,chapter:this.chapter,name:this.label||this.hello.name,expiry:Date.now()+REJOIN_SECONDS*1000}
    this.lastBook=now()
    return storeEntries([stamp,...savedSeats().filter(q=>q.code!==this.code)].slice(0,8))
  }
  async open({code='',name,difficulty,chapter=1,endpoint='',guided=false}){
    this.host=!code;this.code=code
    if(code&&!codeOK(code))throw new Error(say('bad'))
    let u=endpoint?new URL(endpoint):new URL('socket',document.baseURI)
    if(!endpoint)u.protocol=location.protocol==='https:'?'wss:':'ws:'
    if(!['ws:','wss:'].includes(u.protocol)||u.username||u.password||u.hash||u.search)throw new Error('联机地址无效。')
    if(location.protocol==='https:'&&u.protocol!=='wss:')throw new Error('线上服务需要 wss:// 地址。')
    const record=code&&savedSeats().find(q=>q.code===code)
    this.url=u.href
    this.hello={t:'hello',v:VERSION,op:this.host?'create':'join',name,difficulty,code,warm:true,...(!code?{guided:guided===true,chapter}:{}),reclaim:!!record,round:record?.round,token:record?.token||(code&&readToken(code))||nonce()}
    this.connect()
  }
  connect(){
    if(this.dead)return
    const ws=this.ws=new WebSocket(this.url)
    this.lastMessage=now()
    let last=0,checked=now(),frozen=0
    ws.onopen=()=>{if(!this.dead)this.send(this.hello)}
    ws.onmessage=e=>{
      if(this.dead||ws!==this.ws)return
      this.lastMessage=now()
      frozen=0
      let m
      try{m=JSON.parse(e.data)}catch{return}
      if(m.t==='error'){
        if(this.retry&&m.e==='full'&&this.retry<4)return ws.close()
        if(this.code&&['gone','ended','auth'].includes(m.e))clearRoom(this.code,this.hello.token)
        this.fail(m.e);return
      }
      if(m.t==='welcome'){
        this.code=m.code;this.id=m.id;this.hello.code=m.code;this.hello.op='join'
        try{sessionStorage.setItem(sessionKey(m.code),this.hello.token)}catch{}
        this.retry=0
      }
      if(m.t==='lobby'){this.stage=m.phase;this.host=this.id===m.host}
      if(m.t==='play'){this.stage='play';this.warming=!!m.resume;this.round=this.hello.round=m.round;this.hello.reclaim=true;this.bookmark(m.s)}
      if(m.t==='state'&&now()-(this.lastBook||0)>9450)this.bookmark(m.s)
      if(m.t==='ended'){this.stage='end';this.hello.reclaim=false;clearRoom(this.code,this.hello.token)}
      if(m.t==='pong'){this.rtt=Math.round(now()-m.n);return}
      this.notify(m)
    }
    ws.onerror=()=>{}
    ws.onclose=()=>{
      clearInterval(this.timer)
      if(this.dead||ws!==this.ws)return
      if(this.code&&this.id!=null&&this.stage==='play'&&this.retry<5){
        this.retry++
        this.notify({t:'retry',n:this.retry})
        this.timer=setTimeout(()=>this.connect(),Math.min(3900,840*this.retry))
      }else this.fail(this.id==null?'server':this.stage==='play'?'rejoin':'gone')
    }
    // Shader compilation can block the WebView event loop long enough for
    // both a heartbeat and a reply to queue. Give the queued messages time
    // to run and require a fresh failed ping before closing a healthy socket.
    this.timer=setInterval(()=>{
      if(this.dead||ws!==this.ws)return
      const tick=now()
      const stalled=tick-checked>2300
      checked=tick
      const loading=this.stage==='loading'||(this.stage==='play'&&this.warming)
      const limit=loading?30000:11500
      if(stalled)frozen=tick
      if(tick-this.lastMessage>limit&&(!frozen||tick-frozen>4800)){ws.close();return}
      if((stalled||tick-last>2040)&&ws.readyState===1){last=tick;this.send({t:'ping',n:last})}
    },1000)
  }
  send(m){
    if(this.dead||this.ws?.readyState!==1)return
    if(m.t==='resumeReady')this.warming=false
    if(m.t==='input'&&this.ws.bufferedAmount>54000)return
    this.ws.send(JSON.stringify(m))
  }
  fail(e){if(!this.dead){this.close(false);this.notify({t:'error',e})}}
  close(intent=true){
    if(this.dead)return
    if(intent){
      if(this.stage==='play'||this.hello?.reclaim){
        this.bookmark()
        this.send({t:'away'})
      }else{
        this.send({t:'quit'})
        if(this.code&&this.id!=null)clearRoom(this.code,this.hello?.token)
      }
    }
    this.dead=true;clearInterval(this.timer)
    this.ws?.close()
  }
}
