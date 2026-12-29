import {canReach,clear,ground,range,planar,isOpen,onStair,move,doors} from './layout.js'
import {CAMERA,CLOCK,WEDGE,CLAMP,SHOES,MUFFLE_TIME,DELAY,DISTANCE,gearAt,flashSeconds,wedgeDelay} from './supplies.js'

const at=p=>({x:p.x,z:p.z,f:p.f})
export function doorBlocked(s,d){
 return [...s.players,s.ghost].some(q=>q.online!==false&&q.f===d.f&&
  Math.abs(d.axis==='x'?q.z-d.z:q.x-d.x)<.37&&planar(q,d)<Math.max(1.09,d.width*.5+.26))
}
export function doorInReach(s,p){
 if(!p||p.hiding||p.captured>=0)return
 let target,distance=2.13
 for(const d of doors){
   if(!d.panel||d.f!==p.f||Math.abs(p.x-d.x)>distance||Math.abs(p.z-d.z)>distance)continue
   const m=planar(p,d)
   if(m<distance&&canReach(p,d,s.doorMask)){distance=m;target=d}
 }
 return target
}
export function takeGear(sim,p,it,expected){
 const s=sim.s,n=gearAt(s,it)
 // Compare the slot content seen by the taker so a later packet cannot
 // silently swap a different tool back out after a teammate gets there.
 if(!n||n!==expected)return sim.hint(p,'同伴刚刚动过这里。')
 if(p.gear===n)return sim.hint(p,'口袋里已经有一件了。')
 const before=p.gear
 s.supplies=s.supplies.slice(0,it.index)+before+s.supplies.slice(it.index+1)
 p.gear=n
 sim.toSave=true
 sim.emit('equip',{who:p.id,gear:n,before,...at(it)})
}
export function flashHits(s,p,aim=p){
 const g=s.ghost
 if(g.mode==='asleep'||g.mode==='stun'||g.mode==='attack'||g.dazzled>s.t||range(g,p)>DISTANCE)return false
 const x=g.x-p.x,z=p.z-g.z,y=ground(g)+1.46-ground(p)-(p.crouch?1:1.61)
 const dot=(x*Math.sin(aim.yaw)+z*Math.cos(aim.yaw))*Math.cos(aim.pitch)+y*Math.sin(aim.pitch)
 return dot>Math.hypot(x,z,y)*.825&&clear(p,g,s.doorMask,1.43)
}
export function useGear(sim,p,pkt,friend,aim){
 const s=sim.s,g=s.ghost,gear=p.gear,t=s.t
 if(!gear||pkt.gear!==gear||p.help>=0||p.hiding||g.mode==='attack'&&g.target===p.id)return
 if(p.captured>=0&&gear!==CLAMP)return
 const event={...at(p),gear,who:p.id}
 switch(gear){
  case CAMERA:{
   const hit=event.hit=flashHits(s,p,aim)
   if(hit){
     sim.sleep(flashSeconds(s));g.dazzled=s.t+5.7
   }else sim.noise(p,21,true)
   break
  }
  case CLOCK:{
   if(onStair(p.x,p.z))return sim.hint(p,'楼梯上摆不稳。')
   const q=at(p)
   move(q,Math.sin(p.yaw)*.67,-Math.cos(p.yaw)*.67,s.doorMask,.16)
   if(onStair(q.x,q.z))Object.assign(q,at(p))
   if(s.chimes.some(c=>c.who===p.id))return sim.hint(p,'上一个闹钟还在走。')
   s.chimes.push({...q,who:p.id,when:t+DELAY,angle:Math.PI-p.yaw,step:0})
   break
  }
  case WEDGE:{
   const d=doorInReach(s,p)
   if(!d||pkt.id!==d.id)return sim.hint(p,'站到门边再塞。')
   if(s.wedges.includes(d.index))return sim.hint(p,'门缝里已有木楔。')
   if(isOpen(s.doorMask,d.index)){
     if(doorBlocked(s,d))return sim.hint(p,'门口有人。')
     sim.door(d,true);sim.noise(d,6)
   }
   s.wedges.push(d.index)
   if(sim.ai.door===d.index)sim.ai.wait=Math.max(sim.ai.wait,t)+wedgeDelay(s)
   Object.assign(event,at(d),{door:d.index})
   break
  }
  case CLAMP:{
   const v=p.captured>=0?p:friend
   if(!v||v.id!==pkt.target)return sim.hint(p,'再靠近一点束带。')
   if(v.forceps)return sim.hint(p,'这副束带已被夹住。')
   if(s.players.some(q=>q.online&&q.help===v.id))return sim.hint(p,'等同伴松手再夹。')
   if(v===p&&!v.knots&&!s.players.some(q=>q.id!==p.id&&q.online))return sim.hint(p,'已经没力气挣脱了。')
   v.forceps=true;event.target=v.id
   break
  }
  case SHOES:
    if(p.muffled>t)return sim.hint(p,'鞋套还没磨破。')
    p.muffled=t+MUFFLE_TIME;break
  default:return
 }
 p.gear=0;sim.toSave=true
 sim.emit('gear',event)
}
export function tickChimes(sim){
 const s=sim.s
 for(let i=s.chimes.length-1;i>=0;i--){
   const c=s.chimes[i],u=s.t-c.when
   if(u<0)continue
   if(u>=2.58){s.chimes.splice(i,1);continue}
   // Two draws of attention give a rescuer a brief opening after the first tug.
   if(c.step===0||c.step===1&&u>=1.44){
     if(!c.step)sim.emit('chime',{...at(c),who:c.who})
     if(s.ghost.mode==='asleep'&&range(s.ghost,c)<21){s.ghost.mode='walk';s.ghost.until=s.t}
     sim.noise(c,44,true);c.step++
   }
 }
}

