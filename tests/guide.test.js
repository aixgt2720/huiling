import {setDoor} from '../src/layout.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Simulation,VERSION,canStruggle} from '../src/game.js'
import {Room,nonce} from '../src/room.js'
import {objective,powerHint,Route} from '../src/guide.js'
import {byId,range,planar,move,activeDoorMask} from '../src/layout.js'
import {traverse} from '../tools/autowalk.js'

test('Guidance is a creation-only room option. It survives a host change, a rejoin and a second round',()=>{
 for(const on of [false,true]){
   const room=new Room('82Z5ZF',1,on)
   const people=[nonce(),nonce()].map((token,id)=>({token,name:'甲'+id,v:VERSION,guided:!on}))
   const out=[]
   people.forEach((p,i)=>{room.add(p,m=>out.push(m));room.receive(i,{t:'ready',on:true})})
   room.receive(0,{t:'guided',value:!on})
   assert.equal(room.describe().guided,on)
   room.receive(0,{t:'start'});room.receive(0,{t:'loaded'});room.receive(1,{t:'loaded'})
   assert.equal(room.match.s.guided,on)
   room.leave(0);assert.equal(room.host,1)
   assert.equal(room.add({...people[0],reclaim:true},m=>out.push(m)),0)
   assert.equal(out.findLast(m=>m.t==='play').s.guided,on)
   room.phase='end';room.receive(1,{t:'back'})
   room.receive(0,{t:'ready',on:true});room.receive(1,{t:'start'})
   room.receive(0,{t:'loaded'});room.receive(1,{t:'loaded'})
   assert.equal(room.match.s.guided,on)
 }
})

test('Goals follow shared progress, call order, rescue and exit state',()=>{
 for(let i=1;i<=24;i++){
   const g=new Simulation([{name:'A'},{name:'B'}],1,i*17)
   const s=g.s,[p,q]=s.players
   const step=()=>objective(s,p)
   assert.equal(step(),undefined)
   s.guided=true
   assert.equal(step().id,'handover')
   s.docs.push('handover')
   assert.equal(step().id,'fuse')
   s.fuse=true;assert.equal(step().id,'power')
   assert.ok(powerHint(s).endsWith('= '+s.rules.amps+' A'))
   s.power=true;assert.equal(step().id,'calls')
   s.docs.push('calls');assert.equal(step().id,'films')
   s.films=true;p.f=1
   for(let k=0;k<3;k++){
     assert.equal(step().id,'bell'+s.rules.order[k])
     s.answered++
   }
   assert.equal(step().id,'viewer')
   p.f=0;s.filmRead=true
   assert.equal(step().id,'safe')
   s.key=true
   assert.equal(step().id,'exit')
   q.captured=0
   assert.equal(step().id,'rescue1')
   p.captured=1
   assert.ok(canStruggle(s,p)&&step().title.includes('挣脱'))
 }
})
test('Following the visible waypoints leads to each goal, through doors and between floors',()=>{
 for(let seed of [1,2,3,7,9,19,41,87,651,1411,12234,576663]){
   const g=new Simulation([{name:'A'}],0,seed),s=g.s,p=s.players[0],r=new Route()
   s.guided=true
   for(let i=0;i<15;i++){
     const goal=objective(s,p),it=goal.at
     let distance
     for(let k=0;k<1900;k++){
       const w=r.next(s,p,goal),q=w.point
       distance=range(it,p)
       if(w.final&&distance<1.89)break
       if(w.door&&range(q,p)<1.86){s.doorMask=setDoor(s.doorMask,q.index,true);continue}
       const d=Math.max(.14,planar(q,p))
       move(p,(q.x-p.x)*.127/d,(q.z-p.z)*.127/d,s.doorMask)
       s.t+=.046
     }
     assert.ok(distance<1.9,JSON.stringify({goal:goal.id,distance,x:p.x,z:p.z,f:p.f,near:r.nodes?.[0]}))
     if(goal.id==='exit')break
     if(it.kind==='document')s.docs.push(it.id)
     else if(it.kind==='bell')s.answered++
     else if(it.kind==='safe')s.key=true
     else if(it.kind==='viewer')s.filmRead=true
     else s[it.id]=true
   }
   assert.ok(s.answered===3&&s.key&&s.power)
 }
})
test('A real walk from the lobby, including captures, leads back to an operating gate and a complete ending',()=>{
 for(let d of [0,1]){
    const g=new Simulation([{name:'甲'}],d,237)
    const outcome=traverse(g)
    assert.equal(outcome.phase,'won')
    assert.ok(outcome.traveled>240&&outcome.grabs>0)
    assert.ok(g.s.players[0].f===0&&g.s.opened)
 }
})
