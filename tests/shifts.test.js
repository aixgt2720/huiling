import test from 'node:test'
import assert from 'node:assert/strict'
import {Room,nonce} from '../src/room.js'
import {byId,isOpen,doors,activeDoorMask,move,range,clear,items,canReach,roomAt} from '../src/layout.js'
import {Simulation,gameState,VERSION,nearestOpenDoor,focusItem,cameOut,proofCount} from '../src/game.js'
import {tuning,validPipes,pipeTemplates,turnPipe,solutionFilm,connection,caseGoal,manifest,chapterProof,focusPhase,present,valveSetting} from '../src/cases.js'
import {valveIDs,extIDs,rollIDs,chapters} from '../src/chapters.js'
import {documentFor,difficulties} from '../src/story.js'
import {plan,marginNote} from '../src/plan.js'
import {objective} from '../src/guide.js'
import {approach,pathTo} from '../src/path.js'
const almost=(q,p,d=1.5)=>assert(range(q,p)<d,'Not near '+JSON.stringify([q,p]))
const players=[0,1,2,3].map(id=>({id,name:'访客'+id,token:nonce(),v:VERSION}))
function stand(p,id,mask=activeDoorMask){
 const it=byId(id),q=approach(it,mask,1.07)
 assert(q,id+' reachable')
 Object.assign(p,q,{yaw:Math.atan2(it.x-q.x,q.z-it.z),pitch:Math.atan2(it.h-1.61,range(it,q))})
 return it
}
test('A needle requires a real visit + explicit consent. Decline leaves it. One private map in four, including a warm reconnect',()=>{
 const out=[[],[],[],[]],room=new Room('ABCD23',0,true,4)
 players.forEach((m,i)=>{room.add(m,v=>out[i].push(v));if(i)room.receive(i,{t:'ready',on:true})})
 room.receive(0,{t:'start'})
 players.forEach((m,i)=>room.receive(i,{t:'loaded'}))
 const s=room.match.s
 assert.equal(s.chapter,4)
 function action(id,k,value){room.receive(id,{t:'action',k,value,id:'needleChest'})}
 action(0,'needle',true);room.update(.12)
 assert.equal(s.needleOwner,-1)
 s.players.forEach(p=>stand(p,'needleChest',s.doorMask))
 action(0,'use');room.update(.14);action(0,'needle',false);room.update(.14)
 assert.equal(s.needleOwner,-1)
 assert.equal(s.players[0].name,players[0].name)
 action(1,'use');action(2,'use');room.update(.14)
 action(1,'needle',true);action(2,'needle',true);room.update(.14)
 assert.equal(s.needleOwner,1);assert.equal(s.players[1].name,'懦夫 2 号')
 assert.equal(s.players[2].name,players[2].name)
 for(let i=0;i<4;i++){
    assert.equal(out[i].some(m=>m.event?.type==='needle'),i===1)
    const svg=plan(s,s.players[i],s.ghost.f)
    assert.equal(svg.includes('class="watcher"'),i===1)
 }
 room.leave(1);room.update(.17)
 room.add({...players[1],warm:true,reclaim:true},v=>out[1].push(v));room.receive(1,{t:'resumeReady'})
 assert.equal(room.match.getPlayer(1).name,'懦夫 2 号')
 assert.equal(room.match.s.needleOwner,1)
 room.leave(1,true);action(3,'use');room.update(.15);action(3,'needle',true);room.update(.15)
 assert.equal(s.needleOwner,1)
})
test('Only an open door can be shut behind you. High door indices and delayed clicks cannot reopen or toggle any other door',()=>{
 const sim=new Simulation([players[0]]),s=sim.s,p=s.players[0]
 for(const d of doors.filter(q=>q.panel)){
   sim.door(d)
   Object.assign(p,{x:d.x+(d.axis==='z'?.88:0),z:d.z+(d.axis==='x'?.88:0),f:d.f,yaw:d.axis==='x'?Math.PI:Math.PI/2})
   assert.equal(nearestOpenDoor(s,p)?.id,d.id)
   const mask=s.doorMask
   s.t+=1;sim.action(0,{k:'close',id:d.id})
   assert(!isOpen(s.doorMask,d.index),d.id)
   assert.equal(s.doorMask.slice(d.index+1),mask.slice(d.index+1))
   s.t+=1;sim.action(0,{k:'close',id:d.id});assert(!isOpen(s.doorMask,d.index))
 }
})
test('New evidence cannot be focused, collected or submitted on another shift, including at the shared desk',()=>{
 for(let c=1;c<=4;c++){
   const sim=new Simulation([players[0]],0,713,null,c),s=sim.s,p=s.players[0]
   for(let it of items.filter(k=>k.chapter&&k.chapter!==c)){
     stand(p,it.id)
     sim.interact(p,it);sim.action(p.id,{k:'submit',id:it.id,value:1},s.t+=1)
     assert(!s.docs.includes(it.id));assert(!s[it.id],it.id)
     assert.notEqual(focusItem(s,p)?.id,it.id)
   }
 }
})
test('Three independent solvable mechanisms, 256 shuffled evidence sets per shift',()=>{
 for(let seed=0;seed<256;seed++){
   const r=manifest(seed,2),m=manifest(seed,3),f=manifest(seed,4)
   assert(pipeTemplates.some(p=>validPipes(r,p)))
   assert(!validPipes(r,r.pipes))
   for(let i=0;i<3;i++)assert(valveSetting(r,i)>0&&valveSetting(r,i)<=9)
   assert(solutionFilm(m).some((n,i)=>n!==i+1))
   assert(connection(f).length===3&&new Set(connection(f)).size===3)
 }
})
for(const c of [2,3,4])test('Chapter '+c+' all objective prompts, panels, proofs, alarms and final team gate stay in sync',()=>{
 const sim=new Simulation(players.slice(0,2),1,11227,null,c),s=sim.s,p=s.players[0],r=s.rules
 s.guided=true
 assert(sim.cfg.speed>difficulties[1].speed)
 assert(sim.cfg.speed<4.46)
 let ids=[]
 const use=(id)=>{
   stand(p,id)
   sim.action(p.id,{k:'use',id},s.t+=1.22)
 }
 s.doorMask=activeDoorMask
 let last={x:p.x,z:p.z,f:p.f}
 for(let step=0;step<28&&!cameOut(s);step++){
   const goal=objective(s,p),it=goal.at,id=it.id
   assert.equal(id,marginNote(s,p).at[0].id)
   assert(!ids.includes(id),'loop '+ids+' › '+id)
   ids.push(id);use(id)
   assert(pathTo(last,p).length,'no route to '+id);last={x:p.x,z:p.z,f:p.f}
   assert.equal(roomAt(p)!==undefined,true)
   const ev=sim.drain()
   if(it.kind==='device'&&!['tin','drain','seal'].includes(id))assert(ev.some(v=>v.type==='panel'&&v.id===id),'missing '+id)
   if(it.kind==='document'||it.kind==='tape')assert(documentFor(id,r).body.length>5)
   const press=value=>sim.action(p.id,{k:'submit',id,value},s.t+=.803)
   if(valveIDs.includes(id))press(valveSetting(r,valveIDs.indexOf(id)))
   if(id==='manifold')press(pipeTemplates.find(q=>validPipes(r,q)))
   if(id==='splice')press(solutionFilm(r))
   if(id==='premiere'){
     for(let i=0;i<3;i++){
       s.t+=1
       while(Math.abs(focusPhase(s)-.5)>.035)s.t+=.025
       sim.action(p.id,{k:'submit',id})
       assert.equal(s.exposed,i+1)
     }
   }
   if(extIDs.includes(id))press(r.pulses[extIDs.indexOf(id)])
   if(id==='pbx')press(connection(r))
   if(id==='chron')press(r.clock)
   if(id==='finish'){
     sim.sleep(30)
     for(let i=0;i<330;i++)sim.tick()
   }
 }
 assert(cameOut(s))
 for(const id of chapterProof(s))if(!s.docs.includes(id))use(id)
 assert.equal(proofCount(s),3)
 for(const id of s.docs){assert(documentFor(id,r).body,id)}
 sim.sleep(10);use('exit')
 Object.assign(s.players[1],{x:7,y:0,z:7})
 for(let i=0;i<189;i++)sim.tick()
 assert(s.opened);assert.equal(s.phase,'play')
 stand(s.players[1],'exit');sim.tick();assert.equal(s.phase,'won')
})

