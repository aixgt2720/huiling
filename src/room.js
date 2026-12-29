import {around,doors,cut,isOpen} from './layout.js'
import {chapterOf} from './chapters.js'
import {Simulation,STEP,MAX_PLAYERS,VERSION,cleanName} from './game.js'
export const REJOIN_SECONDS=30*60
export const alphabet='23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
export const codeOK=c=>typeof c==='string'&&c.length===6&&[...c].every(a=>alphabet.includes(a))
export function makeCode(){
  return Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>alphabet[n%32]).join('')
}
export function nonce(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')}
export const ERR={ended:'上次的对局已经结束。',moved:'这名访客已在另一页重返房间。',rejoin:'网络已断开。可从主菜单选择“继续游戏”。',version:'两边的版本不一致，请刷新后重试。',full:'这间病房已经满员。',started:'房间已经开局。',gone:'没有找到房间，或房主已离开。',late:'连接超时，请检查网络后重试。',taken:'房间码已被占用，请重新创建。',auth:'会话已经失效。',bad:'请检查房间码。',slow:'连接过于频繁，请稍后再试。',server:'联机服务暂时无法连接。',kicked:'已离开房间。',ready:'还有人在准备。',denied:'房主已结束本局。'}
export const say=(n)=>ERR[n]||'连接中断，请重新加入。'
export class Room{
  constructor(code,difficulty=1,guided=false,chapter=1){
    this.chapter=chapterOf(chapter)
    this.guided=guided===true
    this.code=code;this.members=new Map();this.phase='lobby'
    this.host=0;this.difficulty=[0,1,2].includes(difficulty)?difficulty:1
    this.clock=0;this.match=null;this.acc=0;this.sendAt=0;this.loadAt=0;this.round=0;this.emptySince=null
  }
  get players(){return Array.from(this.members.values())}
  describe(){return {t:'lobby',code:this.code,phase:this.phase,host:this.host,chapter:this.chapter,difficulty:this.difficulty,guided:this.guided,players:this.players.map(({id,name,ready,loaded,online})=>({id,name,ready,loaded,online}))}}
  send(id,msg){let u=this.members.get(id);if(u?.online)u.send(msg)}
  broadcast(msg){for(const u of this.members.values())if(u.online)u.send(msg)}
  status(){this.broadcast(this.describe())}
  // Probe saved rounds without joining them or causing any in-game event.
  // An online teammate keeps the seats for the full round. The final
  // disconnect starts one shared retention window for the frozen room.
  retained(token,round){
    if(this.phase!=='play'||this.round!==round||!this.match)return 0
    const u=this.players.find(c=>c.token===token&&c.round===this.round)
    if(!u||!this.match.getPlayer(u.id))return 0
    return this.emptySince==null?-1:Math.max(0,REJOIN_SECONDS-(this.clock-this.emptySince))
  }
  add(hello,send){
    const fail=e=>{send({t:'error',e});return -1}
    if(hello.v!==VERSION)return fail('version')
    if(!/^[a-f0-9]{32}$/.test(hello.token))return fail('bad')
    let found=this.players.find(u=>u.token===hello.token)
    if(found){
      if(this.phase==='end'||hello.reclaim===true&&this.phase!=='play')return fail('ended')
      if(this.phase==='play'&&!this.retained(hello.token,hello.round??this.round))return fail('ended')
      if(found.online){
        if(this.phase!=='play'||hello.reclaim!==true)return fail('taken')
        found.send({t:'error',e:'moved'})
      }
      Object.assign(found,{send,online:true,seen:this.clock,gone:0,lastInput:this.clock,warming:!!(this.match&&hello.warm)})
      if(!this.members.get(this.host)?.online){this.host=found.id;found.ready=true}
      let p=this.match?.getPlayer(found.id)
      if(p){
        this.emptySince=null
        p.speed=0;p.help=-1;p.progress=0
        this.match.input(p.id,{mask:0,yaw:p.yaw,pitch:p.pitch,seq:p.seq})
        this.match.pulls.delete(p.id)
        p.online=false
        if(!found.warming)this.activate(found)
      }
    }else{
      if(hello.reclaim===true)return fail(this.phase==='lobby'?'ended':'auth')
      if(this.members.size>=MAX_PLAYERS)return fail('full')
      if(this.phase!=='lobby')return fail('started')
      let id=0;while(this.members.has(id))id++
      if(!this.members.size)this.host=id
      found={id,send,token:hello.token,online:true,seen:this.clock,lastInput:0,name:cleanName(hello.name,id),ready:id===this.host,loaded:false}
      this.members.set(id,found)
    }
    send({t:'welcome',id:found.id,code:this.code})
    this.status()
    if(this.phase==='loading')send({t:'load'})
    if(this.match){send({t:'play',round:this.round,s:this.match.snapshot(),resume:true})}
    return found.id
  }
  activate(u){
    const p=this.match?.getPlayer(u.id)
    if(!p)return
    u.warming=false;p.online=true;this.emptySince=null
    // The rest of the party may have shut a door on this exact coordinate.
    // Restore access without moving the returning player to another side.
    for(const c of around(p.x,p.z,p.f)){
      if(c.kind==='door'&&!isOpen(this.match.s.doorMask,c.door)&&cut(p,p,c,.2549))this.match.door(doors[c.door])
    }
    p.invul=Math.max(p.invul,this.match.s.t+3)
    if(p.hiding&&this.match.s.players.some(q=>q.id!==p.id&&q.online&&q.hiding===p.hiding))p.hiding=''
    this.sendAt=0
  }
  leave(id,hard=false){
    const m=this.members.get(id);if(!m)return
    if(!hard&&this.phase==='play'){
      if(!m.online)return
      m.online=false;m.gone=this.clock;m.warming=false;m.send=()=>{}
      if(this.emptySince==null&&!this.players.some(v=>v.online&&!v.warming))this.emptySince=this.clock
      let p=this.match?.getPlayer(id)
      if(p){
        p.online=false;p.speed=0;p.help=-1;p.progress=0
        this.match.input(id,{mask:0,yaw:p.yaw,pitch:p.pitch,seq:p.seq})
        this.match.pulls.delete(id)
        for(const q of this.match.s.players)if(q.help===id){q.help=-1;q.progress=0}
      }
    }else{
      this.members.delete(id)
      if(this.match)this.match.s.players=this.match.s.players.filter(p=>p.id!==id)
    }
    if(id===this.host){
      let leader=this.players.find(c=>c.online)
      if(leader){this.host=leader.id;leader.ready=true}
    }
    if(this.members.size)this.status()
    if(this.phase==='loading')this.checkLoaded()
  }
  receive(id,msg){
    const u=this.members.get(id)
    if(!u||!u.online||!msg||typeof msg!=='object')return
    u.seen=this.clock
    if(msg.t==='ping'){u.send({t:'pong',n:Number(msg.n)||0});return}
    if(msg.t==='quit'||msg.t==='away'){this.leave(id,msg.t==='quit');return}
    if(u.warming){
      if(msg.t==='resumeReady'&&this.phase==='play'){this.activate(u);this.status()}
      return
    }
    if(msg.t==='ready'&&this.phase==='lobby'&&id!==this.host){
      u.ready=!!msg.on;this.status();return
    }
    if(msg.t==='difficulty'&&id===this.host&&this.phase==='lobby'&&[0,1,2].includes(msg.value)){
      this.difficulty=msg.value;this.status();return
    }
    if(msg.t==='chapter'&&id===this.host&&this.phase==='lobby'){
      this.chapter=chapterOf(msg.value);this.players.forEach(v=>v.ready=v.id===this.host);this.status();return
    }
    if(msg.t==='start'&&this.phase==='lobby'&&id===this.host){
      if(!this.players.every(u=>u.ready&&u.online))return u.send({t:'notice',e:'ready'})
      this.phase='loading';this.loadAt=this.clock
      this.players.forEach(u=>u.loaded=false)
      this.status();this.broadcast({t:'load'});return
    }
    if(msg.t==='loaded'&&this.phase==='loading'){
      u.loaded=true;this.status();this.checkLoaded();return
    }
    if(msg.t==='back'&&this.phase==='end'&&id===this.host){
      for(const v of this.players)if(!v.online)this.members.delete(v.id)
      this.phase='lobby';this.match=null
      this.players.forEach(v=>{v.ready=v.id===this.host;v.loaded=false})
      this.status();return
    }
    if(this.phase!=='play'||!this.match)return
    if(msg.t==='input'){
      u.lastInput=this.clock
      this.match.input(id,msg)
    }else if(msg.t==='action')this.match.action(id,msg)
  }
  checkLoaded(){
    if(this.phase!=='loading'||!this.members.size||!this.players.every(u=>u.loaded))return
    this.match=new Simulation(this.players,this.difficulty,crypto.getRandomValues(new Uint32Array(1))[0],null,this.chapter)
    this.match.s.guided=this.guided
    this.phase='play';this.round++;this.acc=0;this.sendAt=0;this.emptySince=null
    for(const u of this.players)u.round=this.round
    this.broadcast({t:'play',round:this.round,s:this.match.snapshot()})
  }
  update(seconds){
    this.clock+=seconds
    for(const u of this.members.values()){
      if(!u.online&&(this.phase!=='play'||this.emptySince!=null&&this.clock-this.emptySince>=REJOIN_SECONDS))this.leave(u.id,true)
      else if(u.online&&(this.clock-u.seen>32||u.warming&&this.clock-u.lastInput>95))this.leave(u.id)
    }
    if(this.phase==='loading'&&this.clock-this.loadAt>95){
      this.phase='lobby';this.status();this.broadcast({t:'notice',e:'late'})
    }
    if(!this.match||this.phase!=='play'||!this.players.some(u=>u.online&&!u.warming))return
    for(const u of this.members.values()){
      const key=this.match.inputs.get(u.id)
      if(key&&this.clock-u.lastInput>.74)key.mask=key.ax=key.az=0
    }
    this.acc+=Math.min(.22,seconds)
    while(this.acc>=STEP){this.match.tick(STEP);this.acc-=STEP}
    const ev=this.match.drain()
    for(const event of ev){
      if(event.type==='needle'){
        const u=this.members.get(event.only),p=this.match.getPlayer(event.only)
        if(u&&p)u.name=p.name
      }
      let msg={t:'ev',event}
      if(event.only==null)this.broadcast(msg)
      else this.send(event.only,msg)
    }
    if(this.match.s.phase!=='play'){
      this.phase='end';this.broadcast({t:'ended',s:this.match.snapshot()});return
    }
    if(this.clock>=this.sendAt||ev.length){
      this.sendAt=this.clock+.049
      this.broadcast({t:'state',s:this.match.snapshot()})
    }
  }
}
