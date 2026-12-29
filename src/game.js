import { isOpen, setDoor, SPAWN, byId, items, doors, beds, lockers, initialDoors, activeDoorMask, roomAt, ground, normFloor, move, clear, canReach, blocked, around, planar, range, wrap, clamp, random, cut, onStair } from './layout.js'
import { bakeNav, pathTo, approach, openSpot } from './path.js'
import {equipState,gearAt,labelOf,struggleSpan,wedgeDelay,kitLoadout} from './supplies.js'
import {doorBlocked,takeGear,useGear,tickChimes} from './gear.js'
import { difficulties } from './story.js'
import {chapterOf} from './chapters.js'
import {caseInit,manifest,chapterProof,readyExit,tuning,caseInteract,caseSubmit,tickCase,present} from './cases.js'

export const STEP=1/40, MAX_PLAYERS=4, VERSION=6
export const K={FORWARD:1,RIGHT:2,BACK:4,LEFT:8,RUN:16,CROUCH:32,HOLD:64}
export const FUSES=[2,3,5,7,11]
export const AMPS=[12,13,14,15,16,17,18,19,20,21,23]
export const MAX_TIE=3
export const BELTS=3
// Timings are derived, never chosen by the client. Left cuff, right cuff, lap buckle.
export function strapGauge(s,v){
 const i=clamp(v.belts|0,0,2)
 const roll=((s.seed>>>0)+v.id*23+v.grabs*31+i*137)%101/100
 const target=[.46,.565,.655][i]+roll*[.202,.203,.161][i]
 const span=[.143,.107,.088][s.difficulty]*(1-i*.11)*(v.forceps?1.5:1)
 return {i,target,span,time:[1.96,2.18,2.33][i],lo:target-span,hi:target+span}
}
export function canStruggle(s,v){
 return v.knots>0&&(!s.players.some(p=>p.id!==v.id&&p.online&&p.captured===-1)||s.t-v.heldSince>70)
}
export function ampTotal(mask){return FUSES.reduce((a,f,i)=>a+((mask>>i)&1)*f,0)}
function shuffled(list,rng){
 let c=list.slice()
 for(let i=c.length-1;i>0;i--){let j=Math.floor(rng()*(i+1));[c[j],c[i]]=[c[i],c[j]]}
 return c
}
const cpy=p=>({x:p.x,z:p.z,f:p.f})
const quantize=(n,d=1000)=>Math.round(n*d)/d
const angleTo=(p,q)=>Math.atan2(q.x-p.x,p.z-q.z)
const idName=a=>String(a||'').normalize('NFC').replace(/[^\p{L}\p{N}_\-·]/gu,'').slice(0,12)
export function cleanName(a,slot=0){if(/^懦夫 [1-4] 号$/.test(String(a)))return String(a)
 return idName(a)||('访客'+(slot+1))}
export function getManifest(seed){
 const rng=random(seed), digits=shuffled([1,2,3,4,5,6,7,8,9],rng).slice(0,3)
 let signs=shuffled([0,1,2],rng)
 if(signs[0]===0&&signs[1]===1)signs=[2,0,1]
 return {order:shuffled([0,1,2],rng),digits,signs,amps:AMPS[Math.floor(rng()*AMPS.length)]}
}
export const codeOf=rules=>rules.signs.map(i=>rules.digits[i]).join('')
export const cameOut=readyExit
export const proofCount=s=>chapterProof(s).filter(id=>s.docs.includes(id)).length
export function makePlayer(slot,name,dif){
 const [x,z]=SPAWN[slot]
 return {id:slot,name:cleanName(name,slot),x,z,f:0,yaw:0,pitch:-.035,light:true,crouch:false,speed:0,stamina:1,
   tired:false,hiding:'',captured:-1,knots:difficulties[dif].ties,struggle:0,heldSince:0,invul:0,help:-1,
   progress:0,belts:0,decoy:2,gear:0,muffled:0,forceps:false,shock:0,alive:true,online:true,grabs:0,rescues:0,steps:0,seq:0}
}
export function gameState(roster,dif=1,seed=Date.now()&0x7fffffff,chapter=1){
 const difficulty=difficulties[dif]?Number(dif):1
 const c=chapterOf(chapter)
 return {version:VERSION,...caseInit(c),supplies:kitLoadout(seed,c,random),chimes:[],wedges:[],phase:'play',seed,guided:false,difficulty,rules:{...getManifest(seed),...manifest(seed,c)},t:0,players:roster.map((p,i)=>makePlayer(p.id??i,p.name,difficulty)),doorMask:initialDoors,
  fuse:false,films:false,filmRead:false,power:false,key:false,answered:0,docs:[],trips:0,opened:false,gate:0,markers:[],revealed:false,ghost:{
    x:c===2?28.8:c===3?-28.8:0,z:-4.75,f:1,yaw:Math.PI,speed:0,mode:'asleep',target:-1,until:tuning(difficulties[difficulty],c).grace,attack:0
  }}
}
export function readInput(raw){
 const n=v=>Number.isFinite(v)?v:0
 return {mask:(raw.mask|0)&127,yaw:wrap(n(raw.yaw)),pitch:clamp(n(raw.pitch),-1.36,1.35),seq:n(raw.seq)>>>0,ax:clamp(n(raw.ax),-1,1),az:clamp(n(raw.az),-1,1)}
}
export function advancePlayer(p,input,dt,mask){
 const key=input.mask
 if(p.captured>=0||!p.online){p.speed=0;return}
 p.yaw=input.yaw;p.pitch=input.pitch
 if(p.hiding){p.speed=0;p.stamina=Math.min(1,p.stamina+dt*.2);return}
 const x=((key>>1)&1)-((key>>3)&1)+(input.ax||0),z=(key&1)-((key>>2)&1)+(input.az||0)
 const len=Math.sqrt(x*x+z*z)
 p.crouch=!!(key&K.CROUCH)
 const running=!p.crouch&&!!len&&!!(key&K.RUN)&&!p.tired
 const rate=running?4.46:p.crouch?1.19:2.38
 const speed=Math.min(1,len)*rate*(onStair(p.x,p.z)?.88:1)
 p.stamina=clamp(p.stamina+dt*(running?-.177:p.crouch?.175:.126),0,1)
 if(p.stamina<=0)p.tired=true
 if(p.stamina>.26)p.tired=false
 if(len){
   const oldX=p.x,oldZ=p.z,c=Math.cos(p.yaw),s=Math.sin(p.yaw)
   move(p,(c*x+s*z)*speed*dt/len,(s*x-c*z)*speed*dt/len,mask)
   p.speed=Math.min(rate,Math.hypot(p.x-oldX,p.z-oldZ)/dt)
 }else p.speed=0
 p.steps+=dt*p.speed
}
export function struggleNeedle(t,p){
 const cycle=(t-p.heldSince)*.59
 return Math.abs(1-2*(cycle-Math.floor(cycle)))
}
export function nearestFriend(s,p){
 return s.players.filter(q=>q.id!==p.id&&q.online&&q.captured>=0&&canReach(p,{...q,reach:1.92},s.doorMask))
  .sort((a,b)=>range(p,a)-range(p,b))[0]
}
export const cowardName=n=>'懦夫 '+n+' 号'
export function nearestOpenDoor(s,p){
 let hit=null,min=2.13
 if(!p||p.hiding||p.captured>=0)return null
 for(const c of around(p.x,p.z,p.f)){
   if(c.kind!=='door'||!isOpen(s.doorMask,c.door))continue
   const q=byId(c.id),d=range(p,q)
   if(d<min&&canReach(p,q,s.doorMask)){hit=q;min=d}
 }
 // A two-metre reach can cross a bin boundary.
 if(!hit)for(const q of doors){
   if(!q.panel||q.f!==p.f||!isOpen(s.doorMask,q.index))continue
   const d=range(p,q)
   if(d<min&&canReach(p,q,s.doorMask)){hit=q;min=d}
 }
 return hit
}
export function focusItem(s,p){
 if(!p||p.captured>=0)return
 if(p.hiding)return byId(p.hiding)
 const friend=nearestFriend(s,p)
 if(friend)return {kind:'rescue',id:'rescue',name:friend.name,player:friend}
 const co=Math.cos(p.yaw),si=Math.sin(p.yaw),cp=Math.cos(p.pitch),sp=Math.sin(p.pitch)
 let choice=null,best=-Infinity
 for(const it of items){
  if(!present(s,it)||p.f!==it.f||Math.abs(p.x-it.x)>2.65)continue
  const x=it.x-p.x,z=it.z-p.z,dxz=Math.hypot(x,z)
  if(dxz>(it.reach||1.96))continue
  let y=it.h-(p.crouch?1:1.61)
  const door=it.kind==='door',open=door&&isOpen(s.doorMask,it.index)
  const side=x*co+z*si,toward=x*si-z*co
  const dot=(toward*cp+y*sp)/Math.max(.001,Math.hypot(dxz,y))
  const grace=dxz<1.24&&Math.abs(side)<.54&&toward>-.04
  if(!door&&dot<(grace?.34:.80))continue
  if(door&&toward<-.08&&dxz>.74)continue
  if(door&&open&&dxz>1.22&&Math.abs(side)>.78)continue
  let rank=2.3*(door?Math.max(.45,dot):dot)-dxz*.21+(it.kind==='collect'?.25:0)-(door&&open?.64:0)+(it.kind==='supply'?.16:0)
  if(rank>best&&canReach(p,it,s.doorMask)){best=rank;choice=it}
 }
 return choice
}
const PATROL=[[0,-4.94,0],[-8.42,5.1,0],[12.96,-4.92,0],[.35,6,0],[-13.15,-3.64,0],[6.57,.9,0],[.13,-10,0],[-10,9.27,0],
 [9.7,9.8,0],[1,2.8,1],[-12,-9.5,1],[8.97,9.14,1],[-9.2,9.51,1],[0,9.74,1],[13.2,1,1],[-4.68,4.58,1],[-.83,-5.5,1],[4.5,-1.35,1]]
const WINGS=[0,1].flatMap(f=>[-1,1].flatMap(s=>[[22.7,10],[22.68,-5],[27.8,5.13],[32.2,-5.02],[39.79,5.04],[44.72,-5.16],[51.99,4.61],[51.97,-7.71],[37.86,9.05],[28.43,-8.29],[46.36,9.02]].map(([x,z])=>[s*x,z,f])))
const destinations=[...PATROL,...WINGS].map(([x,z,f])=>({x,z,f}))
export class Simulation{
 constructor(players,difficulty=1,seed,saved=null,chapter=1){
   bakeNav()
   this.s=saved?equipState(structuredClone(saved),random):gameState(players,difficulty,seed,chapter)
   const s=this.s
   this.rng=random(s.seed+Math.round(s.t*7))
   this.events=[];this.pulls=new Map();this.alarms=new Map();this.inputs=new Map();this.last=new Map();this.cfg=tuning(difficulties[s.difficulty],s.chapter);this.offers=new Map()
   this.ai={path:[],goal:null,next:0,seen:-10,heard:0,focus:-1,wait:0,obstruction:0,door:-1,noise:0,search:0,lock:null,turn:0}
   this.nextThink=0;this.nextSpook=s.t+13;this.lastPulse=0;this.lastCheck=0
   this.nextRepath=0;this.toSave=false;this.endAt=0
   for(const p of s.players)this.input(p.id,{yaw:p.yaw,pitch:p.pitch,mask:0})
   if(saved){
     for(const p of s.players){p.online=true;p.invul=s.t+4;p.progress=0;p.help=-1}
     if(s.ghost.mode==='attack'||s.ghost.mode==='hunt')this.sleep(5)
   }
 }
 getPlayer(id){return this.s.players.find(p=>p.id===id)}
 input(id,data){this.inputs.set(id,readInput(data))}
 emit(type,more={},only){this.events.push({type,...more,...(only==null?{}:{only})})}
 drain(){return this.events.splice(0)}
 cooldown(p,name,amount,time=this.s.t){
   const key=p.id+':'+name
   if((this.last.get(key)??-100)>time-amount)return true
   this.last.set(key,time);return false
 }
 see(p,id,open=true){
   const s=this.s
   if(!s.docs.includes(id)){
     s.docs.push(id);this.toSave=true
     this.emit('paper',{id,who:p.id})
   }
   if(open)this.emit('read',{id},p.id)
 }
 hint(p,text){this.emit('line',{text},p.id)}
 interact(p,it,expected){
   const s=this.s,g=s.ghost
   if(p.hiding)return this.unhide(p)
   if(it?.kind==='supply'&&!gearAt(s,it))return this.hint(p,'这里空了。')
   if(!present(s,it)||!canReach(p,it,s.doorMask))return this.hint(p,'够不着。')
   if(it.kind==='collect'&&s[it.id])return
   const id=it.id
   switch(it.kind){
     case 'supply':return takeGear(this,p,it,expected)
     case 'needle':{
       if(s.needleOwner!==-1)return this.hint(p,s.needleOwner===p.id?'指怪针在你口袋里。':'木柜里只剩一圈灰印。')
       this.offers.set(p.id,s.t+120)
       this.emit('fx',{key:'locker',...cpy(it)})
       this.emit('panel',{id},p.id);break
     }
     case 'lure':{
       if(this.cooldown({id:it.id},'lure',20))return this.hint(p,'拨盘还没复位。')
       this.emit('fx',{key:'bell',...cpy(it)});this.noise(it,58,true)
       this.hint(p,'分机开始响了。');break
     }
     case 'device':case 'last':return caseInteract(this,p,it)
     case 'door':{
       const opened=!!isOpen(s.doorMask,it.index)
       if(opened&&doorBlocked(s,it))return this.hint(p,'门口有人。')
       this.door(it,opened);this.noise(it,p.crouch?2.1:opened?8:5);break
     }
     case 'hide':{
       if(s.players.some(q=>q.online&&q.hiding===id))return this.hint(p,'柜里有人。')
       if(g.mode==='hunt'&&g.target===p.id&&range(p,g)<8.5&&clear(g,p,s.doorMask))this.ai.lock=id
       const pt=openSpot({x:it.x+Math.sin(it.rot)*.48,z:it.z+Math.cos(it.rot)*.48,f:it.f},s.doorMask)
       if(!pt)return
       Object.assign(p,pt,{hiding:id,light:false,speed:0,yaw:wrap(Math.PI-it.rot),pitch:0,crouch:false})
       this.emit('look',{yaw:p.yaw,pitch:0},p.id)
       this.emit('fx',{key:'locker',...cpy(it)});break
     }
     case 'collect':{
       s[id]=true
       this.emit('pickup',{id,who:p.id,...cpy(it)});this.noise(it,3)
       if(id==='hub'||id==='reelB'||id==='headset'){
         this.emit('haunt',{effect:'knock',...cpy(it)})
         if(g.mode==='asleep')g.until=Math.min(s.t+8,g.until)
       }
       if(id==='films')this.emit('haunt',{effect:'breath'},p.id)
       this.toSave=true;break
     }
     case 'document':case 'tape':{
       let fresh=!s.docs.includes(id)
       this.see(p,id)
       if(it.kind==='tape'){
         this.emit('fx',{key:'tape',...cpy(it)});this.noise(it,10)
       }
       if(fresh&&(id==='calls'||id==='order')){
         this.emit('haunt',{effect:'knock',...cpy(it)})
         g.until=g.mode==='asleep'?Math.min(g.until,s.t+15):g.until
       }break
     }
     case 'power':
       if(s.power)return this.hint(p,'指针稳在 '+s.rules.amps+' A。')
       if(!s.fuse)return this.see(p,'powerTag')
       this.emit('panel',{id},p.id);break
     case 'viewer':
       if(!s.films)return this.hint(p,'片槽空着。桌上的借片条压在台灯下。')
       if(!s.power)return this.hint(p,'灯管是冷的。')
       s.filmRead=true;this.see(p,'film',false);this.emit('panel',{id},p.id);break
     case 'safe':
       if(s.key)return this.hint(p,'只剩个空钩。')
       this.emit('panel',{id},p.id);break
     case 'bell':{
       if(!s.power)return this.hint(p,'胶木按钮按下去，没声。')
       if(s.answered===3)return this.hint(p,'这次，没人再按铃了。')
       if(s.rules.order.slice(0,s.answered).includes(it.index))return this.hint(p,'这张床的灯已经灭了。')
       let right=s.rules.order[s.answered]===it.index
       s.answered=right?s.answered+1:0
       if(!right)s.trips++
       this.emit('ring',{right,total:s.answered,bed:it.index,who:p.id,...cpy(it)})
       this.noise(it,right?12:38,true)
       if(s.answered===3)this.emit('haunt',{effect:'lastBell'})
       if(right)this.toSave=true;break
     }
     case 'exit':{
       if(!cameOut(s)){this.see(p,'gate',false);this.emit('panel',{id},p.id);return}
       if(!s.opened&&!s.gate){
         s.gate=s.t+4.2;this.emit('unlock',{...cpy(it)});this.noise(it,80,true)
       }else if(s.opened){
         if(!this.finish())this.hint(p,'门外在下雨。还差人。')
       }break
     }
   }
 }
 // Solo inspection panels stop simulation time. Debounce physical interaction
 // on a separate monotonic clock in that case. The server only uses its own clock.
 action(id,pkt,interactionTime=this.s.t){
   const s=this.s,p=this.getPlayer(id)
   if(!p||!p.online||s.phase!=='play'||!pkt||typeof pkt.k!=='string'||this.cooldown(p,'act',.075,interactionTime))return
   const act=pkt.k
   if(act==='ping'){
     if(this.cooldown(p,'ping',1.4))return
     const it=p.captured<0?focusItem(s,p):null
     const spot=it&&!it.player?it:p
     s.markers=s.markers.filter(m=>m.by!==id)
     s.markers.push({by:id,...cpy(spot),label:p.captured>=0?'求救':labelOf(s,it)||roomAt(p),until:s.t+8})
     this.emit('fx',{key:'ping'});return
   }
   if(act==='tool'){
     const aim=Number.isFinite(pkt.yaw)&&Number.isFinite(pkt.pitch)?readInput(pkt):p
     return useGear(this,p,pkt,p.captured>=0?p:nearestFriend(s,p),aim)
   }
   if(p.captured>=0){
     if(act!=='struggle'||!canStruggle(s,p)||s.t-p.heldSince<1.1||this.cooldown(p,'struggle',.39))return
     const ok=Math.abs(struggleNeedle(s.t,p)-.5)<struggleSpan(s,p)
     if(ok)p.struggle++;else this.noise(p,3)
     this.emit('tug',{ok},id)
     if(p.struggle>=MAX_TIE){p.knots--;this.release(p,p)}return
   }
   if(s.ghost.mode==='attack'&&s.ghost.target===id)return
   if(p.help>=0&&act!=='ping')return
   if(act==='use'){
     const it=byId(pkt.id)
     if(p.hiding)return this.unhide(p)
     if(it&&!this.cooldown(p,'use',.29,interactionTime))this.interact(p,it,pkt.expect)
     return
   }
   if(p.hiding)return
   if(act==='close'){
     const it=nearestOpenDoor(s,p)
     // Close only the leaf the client selected. Stale packets can never reopen a door.
     if(it&&(!pkt.id||pkt.id===it.id))this.interact(p,it)
     return
   }
   if(act==='needle'){
     const offered=this.offers.get(id);this.offers.delete(id)
     if(pkt.value!==true)return
     if(offered==null||offered<s.t||!canReach(p,byId('needleChest'),s.doorMask))return this.hint(p,'离柜子太远了。')
     if(s.needleOwner!==-1){this.emit('result',{id:'needleChest',ok:false,done:true},id);return this.hint(p,'已经有人拿走了指怪针。')}
     s.needleOwner=id
     const old=p.name.match(/^懦夫 (\d{1,4}) 号$/)
     const n=old?Number(old[1]):p.id+1
     p.name=cowardName(n)
     this.emit('needle',{number:n},id)
     this.emit('step',{who:id,id:'needle'})
     this.toSave=true;return
   }
   if(act==='light'){
     p.light=!p.light;this.emit('fx',{key:'switch'},p.id);return
   }
   if(act==='throw'){
     if(this.cooldown(p,'throw',1.05))return
     if(!p.decoy)return this.hint(p,'口袋里的玻璃弹珠用完了。')
     const q=cpy(p);p.decoy--
     move(q,Math.sin(p.yaw)*7.8,-Math.cos(p.yaw)*7.8,s.doorMask,.1)
     this.emit('fx',{key:'marble',...q});this.noise(q,20,true);return
   }
   if(act==='submit'){
     const it=byId(pkt.id)
     if(!it||it.chapter&&it.chapter!==s.chapter||!canReach(p,it,s.doorMask))return
     if(s.chapter>1)return caseSubmit(this,p,it,pkt.value,interactionTime)
     if(this.cooldown(p,'submit',.65,interactionTime))return
     let ok=false
     if(pkt.id==='safe'&&!s.key){
       ok=s.filmRead&&pkt.value===codeOf(s.rules)
       if(ok){s.key=true;this.emit('pickup',{id:'key',who:id,...cpy(it)})}
       else if(!s.filmRead){this.hint(p,'铅字得在观片灯下才看得清。')}
     }else if(pkt.id==='power'&&!s.power&&s.fuse){
       ok=Number.isInteger(pkt.value)&&pkt.value>=0&&pkt.value<32&&ampTotal(pkt.value)===s.rules.amps
       if(ok){
         s.power=true
         this.emit('powerOn',{who:id,...cpy(it)})
         if(s.ghost.mode==='asleep')s.ghost.until=Math.min(s.ghost.until,s.t+1.7)
       }
     }else return
     if(!ok){s.trips++;this.noise(it,21,true);this.emit('fx',{key:pkt.id==='power'?'short':'deny',...cpy(it)})}
     else{this.toSave=true;this.noise(it,10)}
     this.emit('result',{id:pkt.id,ok},id)
   }
 }

 door(it,close=false,force=false){
   let s=this.s
   if(!close&&s.wedges.includes(it.index)){
     s.wedges=s.wedges.filter(k=>k!==it.index)
     if(this.ai.door===it.index)this.ai.wait=s.t
     this.emit('unwedge',{...cpy(it),force})
   }
   s.doorMask=setDoor(s.doorMask,it.index,!close)
   this.emit('fx',{key:force?'slam':close?'close':'creak',...cpy(it)})
 }
 unhide(p){
   const h=byId(p.hiding)
   if(!h)return
   p.hiding=''
   if(this.ai.lock===h.id)this.ai.lock=null
   this.emit('fx',{key:'locker',...cpy(p)})
 }
 // Releasing a latch makes a sound which carries along the emergency bell line.
 // Once alerted she runs to the noise, rather than tracking an invisible player.
 alarm(v,p){
   const s=this.s,g=s.ghost,a=this.ai
   if(g.mode==='attack')return
   this.alarms.set(v.id,s.t+8.3)
   // Never clear an active camera stun just because a teammate starts pulling.
   if(g.mode==='stun'&&g.dazzled>s.t&&g.until>s.t){
     this.ai.afterFlash={who:p.id,at:cpy(p)}
     this.emit('alarm',{who:p.id,player:v.id,...cpy(v)})
     return
   }
   g.target=p.id;g.mode='rush';g.speed=0;g.until=s.t+26
   a.heard=s.t+1.2;a.seen=-100;a.lock=null;a.search=0;a.door=-1;a.wait=0
   this.goal(p)
   this.nextThink=s.t+.07
   this.emit('alarm',{who:p.id,player:v.id,...cpy(v)})
 }
 rescue(p,inp,dt){
   const s=this.s,held=!!(inp.mask&K.HOLD)
   let was=this.pulls.get(p.id)||false
   this.pulls.set(p.id,held)
   if(!held&&p.help<0)return
   if(!was&&held&&p.help<0&&!p.hiding&&p.speed<1.5){
     const v=nearestFriend(s,p)
     if(!v)return
     if(s.players.some(q=>q.online&&q.id!==p.id&&q.help===v.id))return this.hint(p,'有人在解扣。')
     if(this.cooldown(p,'pull',.14))return
     p.help=v.id;p.progress=0
     if(s.t>=(this.alarms.get(v.id)||0))this.alarm(v,p)
     this.emit('pull',{who:p.id,player:v.id,...cpy(p)})
   }
   if(p.help<0)return
   const v=this.getPlayer(p.help)
   if(!v?.online||v.captured<0||p.hiding||p.speed>=1.5||!canReach(p,{...v,reach:1.92},s.doorMask)){
     p.help=-1;p.progress=0;return
   }
   const gauge=strapGauge(s,v)
   if(held){
     p.progress+=dt/gauge.time
     if(p.progress<1)return
   }
   const ok=p.progress>=gauge.lo&&p.progress<=gauge.hi
   const slipped=p.progress>gauge.hi
   p.progress=0;p.help=-1
   if(ok)v.belts++
   this.emit('latch',{who:p.id,player:v.id,ok,slipped,count:v.belts,...cpy(v)})
   if(ok&&v.belts===BELTS)this.release(v,p)
   else if(slipped){
     if(s.ghost.mode!=='hunt'&&s.ghost.mode!=='rush')this.alarm(v,p)
     else this.noise(v,16)
   }
 }
 release(v,q){
   const s=this.s,seat=beds[v.captured],self=v===q
   const pt=openSpot({...seat,x:seat.x+Math.sin(seat.rot)*1.09,z:seat.z+Math.cos(seat.rot)*1.09},s.doorMask)
   if(!pt)throw Error('Seat not accessible')
   this.alarms.delete(v.id)
   for(let other of s.players)if(other.help===v.id){other.help=-1;other.progress=0}
   Object.assign(v,pt,{captured:-1,struggle:0,belts:0,forceps:false,heldSince:0,stamina:1,tired:false,light:true,invul:s.t+10,yaw:wrap(Math.PI-seat.rot),pitch:0})
   q.progress=0;q.help=-1;q.invul=Math.max(q.invul,s.t+5.5)
   if(!self)q.rescues++
   if(range(s.ghost,v)<7.2&&s.ghost.mode!=='attack')this.sleep(5)
   this.emit('look',{yaw:v.yaw,pitch:0},v.id)
   this.emit('release',{player:v.id,who:q.id,...cpy(v)})
   this.toSave=true
 }
 grab(p){
   const s=this.s,g=s.ghost
   if(p.hiding)this.unhide(p)
   g.mode='attack';g.target=p.id;g.until=s.t+1.28;g.attack=0;g.speed=0
   p.speed=0;p.progress=0;p.help=-1;p.grabs++;p.shock=s.t+2.36
   this.emit('caught',{who:p.id,...cpy(p)})
 }
 tie(p){
   const s=this.s,g=s.ghost
   const choices=beds.map((b,i)=>({...b,i})).filter(b=>!s.players.some(q=>q.captured===b.i))
   choices.sort((a,b)=>(a.f!==p.f)-(b.f!==p.f)||planar(p,b)-planar(p,a))
   const t=choices[0]
   Object.assign(p,{...cpy(t),captured:t.i,heldSince:s.t,struggle:0,belts:0,forceps:false,light:false,crouch:false,yaw:wrap(Math.PI-t.rot),pitch:0})
   this.emit('look',{yaw:p.yaw,pitch:0},p.id)
   this.emit('tied',{who:p.id,room:roomAt(p),...cpy(p)})
   const exit=destinations.filter(q=>q.f===p.f&&range(q,p)>10&&s.players.every(a=>a.captured!==-1||!a.online||range(a,q)>6&&!clear(a,q,s.doorMask)))
   let choicesOut=exit
   if(!choicesOut.length){
      choicesOut=destinations.filter(q=>q.f===p.f&&range(q,p)>10)
   }
   if(choicesOut.length){
     const dist=q=>{let place=q,n=0;for(const w of pathTo(q,p)){n+=range(place,w);place=w}return n}
     let shortlist=choicesOut.filter(q=>range(q,p)<28).map(q=>({q,d:dist(q)})).filter(x=>x.d>[17.2,19.1,15.45][s.difficulty]&&x.d<27.4)
     let pts=shortlist.length?shortlist.map(x=>x.q):choicesOut
     Object.assign(g,cpy(pts[Math.floor(this.rng()*pts.length)]))
   }
   this.sleep(s.difficulty===2?6:10)
 }
 sleep(dt){
   const g=this.s.ghost
   Object.assign(g,{mode:'stun',until:this.s.t+dt,speed:0,attack:0,target:-1})
   Object.assign(this.ai,{lock:null,path:[],goal:null,search:0,door:-1,afterFlash:null})
 }
 finish(){
   const s=this.s,live=s.players.filter(p=>p.online)
   if(s.phase!=='play'||!s.opened||!live.length||s.ghost.mode==='attack'||live.some(q=>q.captured!==-1||q.hiding||range(q,byId('exit'))>3.52))return false
   s.phase='won';this.emit('end',{won:true,full:proofCount(s)===3})
   return true
 }
 noise(p,volume,force=false){
   const s=this.s,g=s.ghost,a=this.ai
   if(g.mode==='attack'||g.mode==='asleep'||g.mode==='stun')return
   const d=range(g,p)
   let heard=volume*this.cfg.ears*(g.f!==p.f?.46:clear(g,p,s.doorMask,2.22)?1:.67)
   if(d>heard||(!force&&s.t<a.heard))return
   if(g.mode==='rush'&&!force)return
   if(g.mode==='hunt'&&s.t-a.seen<1.02)return
   if(!force&&a.lock)return
   a.search=0;a.lock=null
   a.heard=s.t+.72;g.mode='check';g.target=-1
   this.goal(p)
 }
 goal(p){
   const a=this.ai,g=this.s.ghost
   if(!p)return
   a.goal=cpy(p);a.path=pathTo(g,p);a.next=this.s.t+.52;a.obstruction=0
 }
 choose(){
   const s=this.s,g=s.ghost
   const people=s.players.filter(p=>p.online&&p.captured<0)
   const other=people[Math.floor(this.rng()*people.length)]
   let options=destinations.filter(p=>range(g,p)>5)
   const zone=q=>Math.abs(q.x)<18?0:Math.sign(q.x)
   if(other&&zone(g)!==zone(other)&&this.rng()<.87){
      options=options.filter(q=>zone(q)===zone(other)&&q.f===other.f)
   }else if(this.rng()<(s.chapter===1?.93:.81)){
      const near=options.filter(q=>zone(q)===zone(g))
      if(near.length)options=near
   }
   if(other&&this.rng()<(s.chapter===1?.68:.78)){
      const nearby=options.filter(p=>p.f===other.f&&planar(other,p)<10.5&&planar(other,p)>3)
      if(nearby.length)options=nearby
   }
   this.goal(options[Math.floor(this.rng()*options.length)])
 }
 think(){
   const s=this.s,g=s.ghost,a=this.ai,t=s.t
   let prey,best=Infinity
   for(const p of s.players){
     if(!p.online||p.captured>=0||p.invul>t)continue
     const d=range(g,p)
     if(p.hiding&&a.lock!==p.hiding)continue
     const known=(g.mode==='rush'||g.mode==='hunt')&&g.target===p.id
     if(g.mode==='rush'&&!known&&d>2.2)continue
     const looking=Math.cos(angleTo(g,p)-g.yaw)
     const reach=this.cfg.sight*(s.chapter===3?(p.light?1.74:.84):p.light?1.24:1)*(p.crouch&&!p.light?.46:1)*(known?1.16:1)
     if(d>reach||!clear(g,p,s.doorMask,p.crouch?.95:1.35))continue
     if(!known&&d>(p.light?(s.chapter===3?6.5:3.2):1.8)&&looking<.16&&(p.speed<2.9||p.muffled>t))continue
     let weight=d-(known?2.5:0)
     if(weight<best){prey=p;best=weight}
   }
   if(prey){
     if(g.mode!=='hunt'||g.target!==prey.id){
       this.emit('hunt',{who:prey.id,...cpy(g)})
       a.next=0
     }
     g.mode='hunt';g.target=prey.id;a.seen=t;a.search=0
     if(t>=a.next||!a.goal||planar(prey,a.goal)>1.1||!a.path.length)this.goal(prey)
     if(!prey.hiding)a.lock=null
   }else if(g.mode==='rush'){
     if(a.path.length&&t<g.until)return
     g.mode='check';g.target=-1;a.search=t+2.2
   }else if(g.mode==='hunt'&&t-a.seen>this.cfg.lost){
     g.mode='check';g.target=-1;a.lock=null
   }
   if(g.mode!=='hunt'&&g.mode!=='check'&&g.mode!=='walk'){
     g.mode='walk';a.path=[];g.target=-1
   }
   if(!a.path.length&&g.mode!=='hunt'){
     if(!a.search)a.search=t+(g.mode==='check'?2.2:.96)
     if(t>=a.search){g.mode='walk';this.choose();a.search=0}
   }
 }
 ghostMove(dt){
   const {s,ai:a}=this,g=s.ghost,t=s.t
   if(g.mode==='attack'){
     const p=this.getPlayer(g.target)
     if(!p||!p.online){this.sleep(3);return}
     g.attack=clamp(1-(g.until-t)/1.28,0,1)
     const dir=angleTo(g,p),v=Math.min(Math.max(0,range(g,p)-.31),dt*1.15)
     g.yaw=dir;move(g,Math.sin(dir)*v,-Math.cos(dir)*v,s.doorMask,.235)
     if(t>=g.until)this.tie(p)
     return
   }
   if((g.mode==='stun'||g.mode==='asleep')&&t<g.until)return
   if(a.afterFlash){
     const {who,at}=a.afterFlash;a.afterFlash=null
     g.target=who;g.mode='rush';g.until=t+26;a.seen=-100;a.heard=t+1.2;this.goal(at)
   }
   if(t>=this.nextThink){this.nextThink=t+.108;this.think()}
   let target=g.mode==='hunt'?this.getPlayer(g.target):null
   const chasing=target&&target.online&&target.captured===-1
   if(chasing&&target.invul<t&&range(g,target)<1.08&&clear(g,target,s.doorMask,.75)){
     this.grab(target);return
   }
   const direct=chasing&&(t-a.seen<.23)&&clear(g,target,s.doorMask,.01,'',.258)
   while(a.path.length&&planar(g,a.path[0])<.128)a.path.shift()
   const waypoint=direct?target:a.path[0]
   if(!waypoint){
     g.speed=0;g.yaw=wrap(g.yaw+dt*(g.mode==='hunt'?3:1.6))
     return
   }
   if(a.door!==-1){
     const d=doors[a.door]
     if(!(isOpen(s.doorMask,a.door))){
       if(t<a.wait){g.speed=0;return}
       this.door(d,false,true)
     }
     a.door=-1
   }
   let dYaw=angleTo(g,waypoint)
   let turn=wrap(dYaw-g.yaw)
   g.yaw=wrap(g.yaw+clamp(turn,-dt*6.3,dt*6.3))
   let v=g.mode==='rush'?this.cfg.speed*1.13:g.mode==='hunt'?this.cfg.speed+(s.answered===3?.24:0):g.mode==='check'?this.cfg.walk*1.58:this.cfg.walk
   if(s.chapter===2&&g.x>21)v*=1.065
   if(s.chapter===4&&g.mode==='check')v*=1.33
   v*=clamp(1.35-Math.abs(turn)*.5,.3,1)
   if(onStair(g.x,g.z))v*=.9
   const dx=Math.sin(dYaw),dz=-Math.cos(dYaw)
   for(const d of doors){
     if(!d.panel||(isOpen(s.doorMask,d.index))||g.f!==d.f||planar(g,d)>1.45)continue
     if(!cut(g,{x:g.x+dx*.63,z:g.z+dz*.63},d.collider,.26))continue
     a.door=d.index;a.wait=t+(s.difficulty===2?.63:1.18)*[1,1,.91,.61,.75][s.chapter]+(s.wedges.includes(d.index)?wedgeDelay(s):0)
     this.emit('fx',{key:'rattle',...cpy(d)})
     g.speed=0;return
   }
   const before=cpy(g),step=Math.min(dt*v,planar(g,waypoint))
   move(g,dx*step,dz*step,s.doorMask,.235)
   g.speed=planar(before,g)/dt
   a.obstruction=g.speed<.09?a.obstruction+dt:0
   if(a.obstruction>.38){
     if(chasing)this.goal(target)
     else this.choose()
   }
 }
 tick(dt=STEP){
   const s=this.s
   if(s.phase!=='play')return
   s.t+=dt
   const t=s.t
   if(s.markers.length)s.markers=s.markers.filter(m=>m.until>t)
   let any=false,canContinue=false
   for(const p of s.players){
     if(!p.online)continue
     any=true
     let inp=this.inputs.get(p.id)
     if(!inp)continue
     p.seq=inp.seq
     if(p.captured>=0){
       if(p.knots)canContinue=true
       p.yaw=inp.yaw;p.pitch=inp.pitch
       continue
     }
     canContinue=true
     if(s.ghost.mode==='attack'&&s.ghost.target===p.id)continue
     const steps=p.steps
     advancePlayer(p,inp,dt,s.doorMask)
     if((p.steps|0)!==(steps|0)&&!p.crouch&&p.muffled<=t)this.noise(p,(p.speed>3?12.6:3.5)*(s.chapter===2&&p.x>21?2.1:1))
     this.rescue(p,inp,dt)
   }
   if(!any)return
   if(!canContinue){
     if(!this.endAt)this.endAt=t+2.05
     if(t>=this.endAt){s.phase='lost';this.emit('end',{won:false})}
     return
   }
   this.endAt=0
   if(s.chimes.length)tickChimes(this)
   if(s.chapter===4)tickCase(this,dt)
   if(s.gate&&!s.opened&&t>=s.gate){s.opened=true;this.emit('open');this.toSave=true}
   if(s.opened&&this.finish())return
   this.ghostMove(dt)
   if(!s.revealed&&t>13){
     let p=s.players.find(p=>p.online&&!p.hiding&&p.captured===-1)
     if(p&&s.ghost.mode==='asleep'&&s.ghost.until>t+3.2){
       const dest={x:.23,z:-4.56,f:0}
       if(range(dest,p)>4&&clear(p,dest,s.doorMask)&&Math.cos(angleTo(p,dest)-p.yaw)>.76){
         this.emit('haunt',{effect:'cross',...dest});s.revealed=true
       }
     }
   }
   if(t>this.nextSpook){
     this.nextSpook=t+29+this.rng()*32
     const choices=['breath','knock','shiver','storm','shadow']
     if(s.ghost.mode!=='hunt'&&s.ghost.mode!=='attack'){
       let i=Math.floor(this.rng()*choices.length)
       if(!s.revealed&&t<20)i=2
       this.emit('haunt',{effect:choices[i]})
     }
   }
 }
 snapshot(){
   const s=this.s
   const round=q=>{
     let c={...q}
     for(const k of ['x','z','yaw','pitch','speed','steps','stamina','progress','attack'])if(typeof q[k]==='number')c[k]=quantize(q[k])
     return c
   }
   return {...s,t:quantize(s.t),chimes:s.chimes.map(round),wedges:s.wedges.slice(),players:s.players.map(round),ghost:round(s.ghost),docs:s.docs.slice(),markers:s.markers.slice()}
 }
}
