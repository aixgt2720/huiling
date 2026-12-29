import test from 'node:test'
import assert from 'node:assert/strict'
import {Simulation,gameState,STEP,VERSION,focusItem,K,strapGauge} from '../src/game.js'
import {Room,nonce} from '../src/room.js'
import {approach} from '../src/path.js'
import {range,beds,byId,doors,activeDoorMask,isOpen,random} from '../src/layout.js'
import {gearAt,slots,CAMERA,CLOCK,WEDGE,CLAMP,SHOES,kitLoadout,struggleSpan,DELAY,MUFFLE_TIME} from '../src/supplies.js'
import {doorInReach} from '../src/gear.js'
const roster=Array.from({length:4},(_,id)=>({id,name:'夜班'+id}))
function step(sim,t=.36){for(let i=0;i<Math.round(t/STEP);i++)sim.tick()}
function take(sim,p,i,expected=gearAt(sim.s,slots[i])){
 const it=slots[i]
 Object.assign(p,approach(it))
 sim.action(p.id,{k:'use',id:it.id,expect:expected})
}
function use(sim,p,m={}){sim.action(p.id,{k:'tool',gear:p.gear,...m})}
test('Every tool is focusable. Four of each per chapter, with a reproducible rotation in the wings',()=>{
 assert.equal(slots.length,20)
 const ways=new Set()
 for(let ch=1;ch<=4;ch++){
  for(let n=0;n<100;n++){
   const s=gameState(roster,1,n,ch)
   assert.equal(s.supplies,kitLoadout(s.seed,ch,random))
   assert.equal([...s.supplies].sort().join(''),'11112222333344445555')
   ways.add(s.supplies)
  }
  const sim=new Simulation(roster,1,462,null,ch),s=sim.s,p=s.players[0]
  s.doorMask=activeDoorMask
  for(const it of slots){
   Object.assign(p,approach(it))
   p.yaw=Math.atan2(it.x-p.x,p.z-it.z)
   p.pitch=Math.atan2(it.h-1.61,range(p,it))
   assert.equal(focusItem(s,p)?.id,it.id,'focus '+it.id+' in chapter '+ch)
  }
 }
 assert(ways.size>300)
})
test('A racing pickup and exchange are atomic. A stale swap cannot steal the returned gear',()=>{
 const sim=new Simulation(roster),s=sim.s,[p,q]=s.players
 sim.action(p.id,{k:'use',id:slots[0].id,expect:CAMERA})
 assert.equal(p.gear,0)
 step(sim);take(sim,p,0);take(sim,q,0,CAMERA)
 assert.equal(p.gear,CAMERA);assert.equal(q.gear,0);assert.equal(gearAt(s,slots[0]),0)
 step(sim);take(sim,p,1);take(sim,q,1,CLOCK)
 assert.equal(p.gear,CLOCK);assert.equal(q.gear,0);assert.equal(gearAt(s,slots[1]),CAMERA)
 step(sim);take(sim,q,1)
 assert.equal(q.gear,CAMERA);assert.equal(gearAt(s,slots[1]),0)
 const count=()=>[...s.supplies].filter(n=>+n).length+s.players.filter(p=>p.gear).length
 assert.equal(count(),20)
 step(sim);use(sim,p,{gear:SHOES});assert.equal(p.gear,CLOCK)
})
test('The flash stops a live chase, misses off-axis, and cannot pass through a closed door or hit a distant target',()=>{
 for(const mode of ['hit','miss','wall','far','floor']){
  const sim=new Simulation(roster,1),s=sim.s,p=s.players[0],g=s.ghost
  Object.assign(p,{x:0,z:10,f:0,yaw:0,pitch:0,gear:CAMERA})
  Object.assign(g,{x:0,z:6.2,f:0,mode:'hunt',target:0,yaw:Math.PI})
  if(mode==='miss')p.yaw=Math.PI
  if(mode==='wall'){p.x=g.x=-9.25;p.z=7.45;g.z=5.2}
  if(mode==='far')g.z=1
  if(mode==='floor')g.f=1
  use(sim,p)
  assert.equal(p.gear,0)
  assert.equal(g.mode==='stun',mode==='hit')
  assert.equal(sim.drain().find(e=>e.type==='gear').hit,mode==='hit')
  if(mode==='hit'){
    sim.alarm(s.players[1],p);step(sim,1.2)
    assert.equal(g.mode,'stun');assert.equal(g.z,6.2)
    step(sim,1.53);assert(['rush','hunt'].includes(g.mode))
  }
 }
})
test('Shoes suppress running sounds for 20s, never door alarms, sight or sound after wear',()=>{
 const sim=new Simulation(roster.slice(0,1),1),s=sim.s,p=s.players[0],g=s.ghost
 Object.assign(p,{gear:SHOES,steps:.98});use(sim,p)
 assert.equal(p.muffled,MUFFLE_TIME);assert.equal(p.gear,0)
 Object.assign(g,{x:0,z:5.6,f:0,mode:'walk',yaw:0})
 const old=sim.noise.bind(sim),heard=[]
 sim.noise=(q,vol)=>{heard.push(vol);old(q,vol)}
 sim.input(0,{mask:K.RUN|K.FORWARD});step(sim,.1);assert.equal(heard.length,0)
 sim.noise(p,8);assert.equal(g.mode,'check')
 g.yaw=Math.PI;sim.think();assert.equal(g.mode,'hunt')
 sim.sleep(45);sim.input(0,{mask:0});step(sim,20.2)
 p.steps=.998;sim.input(0,{mask:K.RUN|K.FORWARD});step(sim,.08);assert(heard.includes(12.6))
})
test('The clock rings after five seconds, diverts an unseen rescuer chase, survives save and expires',()=>{
 const a=new Simulation(roster.slice(0,1)),p=a.s.players[0]
 p.gear=CLOCK;use(a,p);assert.equal(a.s.chimes.length,1)
 step(a,2);const saved=a.snapshot(),sim=new Simulation(null,1,0,saved),s=sim.s,g=s.ghost
 Object.assign(g,{mode:'rush',x:0,z:3,f:0,until:70,target:0})
 s.players[0].invul=100;sim.goal(p)
 step(sim,DELAY-2-.12)
 assert.equal(s.chimes[0].step,0)
 step(sim,.23);assert.equal(s.chimes[0].step,1);assert.equal(g.mode,'check')
 assert.equal(sim.drain().filter(e=>e.type==='chime').length,1)
 step(sim,3);assert.equal(s.chimes.length,0);assert.equal(saved.chimes[0].step,0)
})
test('A wedge waits for clear passage, forces a longer break-in, and never consumes a second wedge',()=>{
 const sim=new Simulation(roster.slice(0,2),1),s=sim.s,[p,q]=s.players,d=doors.find(x=>x.sign==='保卫科'),g=s.ghost
 Object.assign(p,{x:d.x,z:d.z+1.11,f:d.f,gear:WEDGE})
 sim.door(d,false);Object.assign(q,{x:d.x,z:d.z})
 assert.equal(doorInReach(s,p),d)
 use(sim,p,{id:d.id});assert.equal(p.gear,WEDGE);assert(isOpen(s.doorMask,d.index))
 q.z=10.45;step(sim);use(sim,p,{id:d.id})
 assert(!isOpen(s.doorMask,d.index));assert.equal(p.gear,0);assert.deepEqual(s.wedges,[d.index])
 step(sim);p.gear=WEDGE;use(sim,p,{id:d.id});assert.equal(p.gear,WEDGE)
 Object.assign(g,{x:d.x,z:d.z-.49,f:d.f,mode:'rush',target:0,until:100,yaw:Math.PI})
 p.invul=30;q.invul=30;sim.goal(p)
 step(sim,1.68)
 assert.equal(sim.ai.door,d.index);assert(!isOpen(s.doorMask,d.index))
 step(sim,3.88);assert(isOpen(s.doorMask,d.index));assert.deepEqual(s.wedges,[])
 assert(sim.drain().some(e=>e.type==='unwedge'&&e.force))
})
test('Forceps widen all three target windows. Applying them is not a rescue or a free buckle',()=>{
 const sim=new Simulation(roster.slice(0,2),2),s=sim.s,[v,p]=s.players
 sim.grab(v);step(sim,1.45);assert(v.captured>=0)
 const narrow=strapGauge(s,v)
 p.gear=CLAMP;Object.assign(p,approach(beds[v.captured]))
 use(sim,p,{target:v.id})
 assert(v.forceps);assert.equal(v.belts,0);assert.equal(p.gear,0)
 assert(strapGauge(s,v).span>narrow.span);assert(struggleSpan(s,v)>.185)
 sim.input(1,{mask:K.HOLD});step(sim,.18);assert.equal(s.ghost.mode,'rush')
 sim.input(1,{mask:0});step(sim,.16);assert.equal(v.belts,0)
 for(let i=0;i<3;i++){
  assert.equal(v.belts,i);assert(v.captured>=0)
  const gauge=strapGauge(s,v)
  sim.input(1,{mask:K.HOLD});step(sim,gauge.time*gauge.target)
  sim.input(1,{mask:0});step(sim,.2)
 }
 assert(!v.forceps&&v.captured===-1&&p.rescues===1)
 const solo=new Simulation(roster.slice(0,1),1),bound=solo.s.players[0]
 bound.gear=CLAMP;solo.grab(bound);step(solo,1.5);use(solo,bound,{target:0})
 assert(bound.forceps&&bound.captured>=0&&!bound.gear)
})
test('Old solo saves acquire the same supplies. Room leave/rejoin retains the pocket, position and use flags',()=>{
 const old=gameState(roster.slice(0,1),1,817);delete old.supplies;delete old.players[0].gear
 const sim=new Simulation(null,1,1,old)
 assert.equal(sim.s.supplies.length,20);assert.equal(sim.s.players[0].gear,0)
 const r=new Room('555555'),token=nonce(),info={name:'亮',token,v:VERSION}
 r.add(info,()=>{});r.receive(0,{t:'start'});r.receive(0,{t:'loaded'})
 const p=r.match.s.players[0];take(r.match,p,0)
 const pos=[p.x,p.z,p.f,p.gear]
 r.receive(0,{t:'away'});r.update(132)
 const events=[];assert.equal(r.add({...info,warm:true,reclaim:true,round:1},e=>events.push(e)),0)
 const state=events.find(e=>e.t==='play').s
 assert.equal(state.players[0].gear,CAMERA);assert.equal(gearAt(state,slots[0]),0)
 r.receive(0,{t:'resumeReady'});assert.deepEqual([p.x,p.z,p.f,p.gear],pos)
})

