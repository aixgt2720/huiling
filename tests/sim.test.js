import test from 'node:test'
import assert from 'node:assert/strict'
import {Simulation,AMPS,ampTotal,getManifest,codeOf,STEP,K,proofCount,strapGauge,canStruggle} from '../src/game.js'
import {pathTo,approach,openSpot} from '../src/path.js'
import {items,beds,doors,SPAWN,byId,blocked,activeDoorMask,canReach,move,range,clear,ground} from '../src/layout.js'
import {Room} from '../src/room.js'
const roster=Array.from({length:4},(_,id)=>({id,name:'测试'+id}))
function run(sim,seconds){for(let i=0;i<Math.ceil(seconds/STEP);i++)sim.tick()}
test('Every placeable document, bell, room, locker, and restraint is reachable without clipping',()=>{
 for(const it of [...items,...beds]){
  const goal=approach(it)
  assert(goal&&canReach(goal,it,activeDoorMask),it.id)
  const p={x:0,z:10,f:0}
  const path=pathTo(p,goal)
  assert.ok(path.length,it.id)
  for(const wp of path){
   const d=range(p,wp),start=ground(p),dx=wp.x-p.x,dz=wp.z-p.z
   assert.ok(Math.abs(start-ground(wp))<=d)
   move(p,dx,dz,activeDoorMask)
   assert.ok(range(p,wp)<.14,it.id+' '+JSON.stringify({wp,p}))
  }
 }
})
test('Rolled breaker values, films, dials and call orders are internally solvable',()=>{
 for(let a of AMPS)assert.ok(Array.from({length:32},(_,i)=>ampTotal(i)).includes(a))
 let seen=new Set()
 for(let seed=1;seed<=320;seed++){
   const r=getManifest(seed);assert.equal(new Set(r.digits).size,3)
   assert.equal(new Set(r.signs).size,3)
   assert.equal(codeOf(r).length,3);seen.add(r.order.join(''))
 }
 assert.equal(seen.size,6)
})
test('Shared inventory, open gates, alternate ending and gathering the entire team',()=>{
 const sim=new Simulation(roster,1,1411),s=sim.s
 s.doorMask=activeDoorMask
 const play=(id,who=0,value)=>{
   let p=s.players[who];Object.assign(p,approach(byId(id)))
   sim.action(who,{k:value==null?'use':'submit',id,value})
   run(sim,.85)
 }
 play('power',0,3);assert.equal(s.power,false)
 sim.action(3,{k:'use',id:'fuse'});assert.equal(s.fuse,false)
 play('films',1);play('fuse',2)
 const total=Array.from({length:32},(_,i)=>i).find(i=>ampTotal(i)===s.rules.amps)
 play('power',0,0);assert.equal(s.trips,1)
 play('power',0,total);assert(s.power);sim.sleep(100)
 play('safe',3,codeOf(s.rules));assert.equal(s.key,false)
 play('viewer',2);play('safe',1,codeOf(s.rules));assert(s.key)
 play('order');play('name');play('testimony');assert.equal(proofCount(s),3)
 play('bell'+s.rules.order[1],1);assert.equal(s.answered,0)
 for(const [i,k] of s.rules.order.entries())play('bell'+k,i)
 assert.equal(s.answered,3)
 play('exit');run(sim,4.8);assert.equal(s.opened,true);assert.equal(s.phase,'play')
 for(const p of s.players)Object.assign(p,{x:0,z:11,f:0})
 run(sim,.2);assert.equal(s.phase,'won')
})
test('Rescue load: slipping or holding indefinitely does not open a buckle, tapping the sweet spot does',()=>{
 const sim=new Simulation(roster.slice(0,2),1,665),[v,q]=sim.s.players
 sim.grab(v);run(sim,1.5);assert(v.captured>=0)
 Object.assign(q,approach(beds[v.captured]))
 assert(!canStruggle(sim.s,v))
 sim.input(q.id,{mask:K.HOLD});run(sim,.2)
 assert.equal(sim.s.ghost.mode,'rush')
 assert.equal(sim.s.ghost.target,q.id)
 assert(q.progress>0&&v.captured>=0)
 assert(sim.drain().some(x=>x.type==='alarm'))
 sim.input(q.id,{mask:0});run(sim,.21);assert.equal(q.progress,0);assert.equal(v.belts,0)
 sim.input(q.id,{mask:K.HOLD});run(sim,2.45)
 assert.equal(v.belts,0);assert.equal(q.help,-1)
 sim.input(q.id,{mask:0});run(sim,.08)
 sim.sleep(30);q.invul=30
 for(let i=0;i<3;i++){
    const {time,target}=strapGauge(sim.s,v)
    sim.input(q.id,{mask:K.HOLD});run(sim,time*target)
    assert(v.captured>=0)
    sim.input(q.id,{mask:0});run(sim,.22)
    if(i!==2)assert.equal(v.belts,i+1)
 }
 assert.equal(v.captured,-1);assert.equal(v.knots,2);assert.equal(q.rescues,1)
 assert.equal(sim.s.phase,'play')
 assert(!blocked(v.x,v.z,v.f,sim.s.doorMask))
})
test('One buckle can only be pulled by a single helper. Teammates can take over. Moving interrupts the pull.',()=>{
 const sim=new Simulation(roster,1,111),[v,a,b]=sim.s.players
 sim.grab(v);run(sim,1.5)
 Object.assign(a,approach(beds[v.captured]));Object.assign(b,approach(beds[v.captured]))
 sim.input(a.id,{mask:K.HOLD});sim.input(b.id,{mask:K.HOLD})
 const {time,target}=strapGauge(sim.s,v);run(sim,time*target)
 assert.equal(a.help,v.id);assert.equal(b.help,-1)
 sim.input(a.id,{mask:0});sim.input(b.id,{mask:0});run(sim,.2)
 assert.equal(v.belts,1)
 sim.input(b.id,{mask:K.HOLD});run(sim,.22);assert.equal(b.help,v.id)
 Object.assign(b,{x:0,z:11,f:0});run(sim,.04)
 assert.equal(v.belts,1);assert.equal(b.help,-1)
})
test('The bell-line summons a real moving enemy and a thrown marble can distract her',()=>{
 const sim=new Simulation(roster,1,412),[v,a,b]=sim.s.players
 sim.grab(v);run(sim,1.5)
 Object.assign(a,approach(beds[v.captured]))
 Object.assign(b,{x:12.35,z:4.8,f:0})
 sim.input(a.id,{mask:K.HOLD});run(sim,.23)
 const g=sim.s.ghost
 assert.equal(g.mode,'rush')
 const at={...g};run(sim,.42);assert(range(at,g)>.3)
 sim.noise(g,20,true);assert.equal(g.mode,'check')
})
test('A solo player gets two chances then a definite ending',()=>{
 const sim=new Simulation(roster.slice(0,1),1),p=sim.s.players[0]
 for(let i=0;i<2;i++){
   sim.grab(p);run(sim,1.35)
   const t=p.heldSince
   for(let slot=1;slot<4;slot++){
     run(sim,t+(slot+.5)/1.18-sim.s.t)
     sim.action(0,{k:'struggle'})
   }
   assert.equal(p.captured,-1);assert.equal(p.knots,1-i)
 }
 sim.grab(p);run(sim,4);assert.equal(sim.s.phase,'lost')
})
test('A closed door interrupts the enemy sight line, a loud step lures her, hiding escapes her',()=>{
 const sim=new Simulation(roster.slice(0,1),1),s=sim.s,p=s.players[0],g=s.ghost
 Object.assign(g,{f:0,x:-9.25,z:5.1,mode:'walk',yaw:Math.PI,until:0})
 Object.assign(p,{x:-9.25,z:7.5})
 assert(!clear(g,p,s.doorMask));sim.noise(p,9);assert.equal(g.mode,'check')
 sim.door(doors[6]);assert(clear(g,p,s.doorMask))
 run(sim,.21);assert.equal(g.mode,'hunt')
 run(sim,2.2);assert.ok(p.captured>=0)
})
test('Idle search leaves the starting floor and can catch stationary players',()=>{
 for(let i=0;i<8;i++){
  const sim=new Simulation(roster.slice(0,1),1,i*996+51)
  for(let n=0;n<40*400&&sim.s.players[0].grabs===0;n++)sim.tick()
  assert.ok(sim.s.players[0].grabs>0,'seed '+i)
 }
})
