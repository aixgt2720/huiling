import test from 'node:test'
import assert from 'node:assert/strict'
import {Room,nonce,REJOIN_SECONDS} from '../src/room.js'
import {VERSION,K} from '../src/game.js'
function setUp(){
 const members=[0,1,2].map(i=>({name:'队友'+i,token:nonce(),v:VERSION}))
 const r=new Room('3L2H59')
 members.forEach((hello,i)=>{assert.equal(r.add(hello,()=>{}),i);r.receive(i,{t:'ready',on:true})})
 r.receive(0,{t:'start'})
 members.forEach((_,i)=>r.receive(i,{t:'loaded'}))
 r.update(1)
 assert.equal(r.phase,'play')
 return {r,members}
}
test('Leaving via menu, restoring a reserved seat after 29 minutes, loading grace, host transfer, no duplicate seats',()=>{
 const {r,members}=setUp(),s=r.match.s
 r.receive(0,{t:'input',mask:K.FORWARD|K.HOLD,yaw:.71,pitch:-.18})
 s.fuse=true;s.docs.push('handover');s.answered=2
 r.update(.13)
 const p=s.players[0]
 p.decoy=1;p.knots=1;p.rescues=2
 r.receive(0,{t:'away'})
 assert.equal(r.host,1)
 assert(!p.online)
 assert.equal(r.add({...members[0],token:nonce(),reclaim:true},()=>{}),-1)
 const z=p.z,stamp=s.t
 r.update(.19);assert(s.t>stamp)
 r.leave(2);r.leave(1)
 const frozen=s.t
 r.update(REJOIN_SECONDS-1)
 assert.equal(frozen,s.t)
 let out=[]
 assert.equal(r.add({...members[2],warm:true,reclaim:true},m=>out.push(m)),2)
 assert.equal(r.host,2)
 assert(out.some(m=>m.t==='play'&&m.resume))
 r.update(.13)
 assert.equal(frozen,s.t)
 assert.equal(r.add({...members[0],warm:true,reclaim:true},()=>{}),0)
 assert.equal(r.host,2)
 r.receive(0,{t:'resumeReady'})
 r.update(.16)
 assert(s.t>frozen);assert(p.online)
 assert.equal(p.z,z);assert.equal(p.speed,0);assert.equal(p.yaw,.71)
 assert.deepEqual([p.decoy,p.knots,p.rescues,s.answered,s.fuse,s.docs],[1,1,2,2,true,['handover']])
 assert.equal(r.members.size,3)
 assert(s.players.every((p,i)=>p.id===i))
})
test('Room state is frozen while all seats are offline and discarded once retention expires',()=>{
 const {r}=setUp(),t=r.match.s.t
 for(let id=0;id<3;id++)r.leave(id)
 r.update(REJOIN_SECONDS-.01)
 assert.equal(r.match.s.t,t)
 assert.equal(r.members.size,3)
 r.update(.02)
 assert.equal(r.members.size,0)
})
test('Only the retained credential can reclaim a disconnected slot. Captured players keep their restraints.',()=>{
 const {r,members}=setUp()
 const v=r.match.getPlayer(1)
 r.match.grab(v)
 for(let i=0;i<63;i++)r.update(.025)
 assert(v.captured>=0)
 v.belts=1
 r.leave(1)
 assert.equal(r.add({...members[1],token:nonce()},()=>{}),-1)
 assert.equal(r.add({...members[1],reclaim:true},()=>{}),1)
 assert(v.belts===1&&v.captured>=0&&v.online)
 assert.equal(r.match.s.players.length,3)
})

test('Only an actually started slot can continue. While others play its reservation survives the original 30 minute limit',()=>{
 const host={v:VERSION,name:'甲',token:nonce()},visitor={v:VERSION,name:'乙',token:nonce()}
 const r=new Room('3L2H59',1,false,3)
 r.add(host,()=>{});r.add(visitor,()=>{})
 assert.equal(r.retained(visitor.token,1),0)
 r.receive(1,{t:'quit'})
 r.receive(0,{t:'start'});r.receive(0,{t:'loaded'})
 assert.equal(r.add({...visitor,reclaim:true},()=>{}),-1)
 assert.equal(r.add(visitor,()=>{}),-1)
 assert.equal(r.retained(host.token,1),-1)
 assert.equal(r.retained(host.token,2),0)
 r.receive(0,{t:'away'})
 assert.equal(r.retained(host.token,1),REJOIN_SECONDS)
 assert.equal(r.add({...host,round:2,reclaim:true},()=>{}),-1)
 const {r:live,members}=setUp()
 const p=live.match.getPlayer(0)
 live.receive(0,{t:'input',mask:K.RIGHT,ax:.25,az:-.42,yaw:1.32,pitch:.102})
 live.update(.2)
 const pose=v=>[v.f,v.x,v.z,v.yaw,v.pitch]
 const before=pose(p)
 live.receive(0,{t:'away'})
 for(let i=0;i<REJOIN_SECONDS/10+5;i++){
   for(const id of [1,2])live.receive(id,{t:'ping',n:4})
   live.update(10)
 }
 assert.equal(live.retained(members[0].token,1),-1)
 live.leave(1);live.leave(2)
 assert.equal(live.retained(members[0].token,1),REJOIN_SECONDS)
 assert.equal(live.add({...members[0],round:1,warm:true,reclaim:true},()=>{}),0)
 live.receive(0,{t:'resumeReady'});live.update(.2)
 assert.deepEqual(pose(p),before)
 assert.equal(p.speed,0)
})
test('A closed door cannot trap a returning player on either floor',async()=>{
 const {r,members}=setUp(),p=r.match.getPlayer(1)
 const {doors,isOpen,blocked}=await import('../src/layout.js')
 for(const floor of [0,1]){
   const d=doors.find(a=>a.panel&&a.f===floor)
   Object.assign(p,{x:d.x,z:d.z,f:floor})
   r.match.door(d);r.leave(1);r.match.door(d,true)
   assert(blocked(p.x,p.z,p.f,r.match.s.doorMask))
   assert.equal(r.add({...members[1],warm:true,reclaim:true},()=>{}),1)
   r.receive(1,{t:'resumeReady'})
   assert(isOpen(r.match.s.doorMask,d.index))
   assert(!blocked(p.x,p.z,p.f,r.match.s.doorMask))
   assert.deepEqual([p.x,p.z,p.f],[d.x,d.z,floor])
 }
})

