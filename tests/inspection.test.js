import test from 'node:test'
import assert from 'node:assert/strict'
import {Simulation,ampTotal,codeOf} from '../src/game.js'
import {byId,activeDoorMask} from '../src/layout.js'
import {approach} from '../src/path.js'
import {marginNote,plan} from '../src/plan.js'

test('Solo panels stay interactive while game time is frozen, including retries and safe',()=>{
 const g=new Simulation([{name:'甲'}],1,13)
 const s=g.s,p=s.players[0]
 s.fuse=true;s.films=true
 for(const id of ['power','viewer','safe']){
    Object.assign(p,approach(byId(id)))
    const time={power:101,viewer:149,safe:165}[id]
    g.action(0,{k:'use',id},time)
    assert.ok(g.drain().some(e=>e.type==='panel'&&e.id===id))
    g.tick()
    if(id==='viewer')continue
    const still=s.t
    const submit=(value,later)=>g.action(0,{k:'submit',id,value},time+later)
    submit(id==='power'?0:'000',.9)
    assert.ok(g.drain().some(e=>e.type==='result'&&!e.ok))
    const code=id==='power'?Array.from({length:32},(_,k)=>k).find(k=>ampTotal(k)===s.rules.amps):codeOf(s.rules)
    submit(code,1.04)
    assert.equal(g.drain().length,0)
    submit(code,2.49)
    assert.ok(g.drain().some(e=>e.type==='result'&&e.ok))
    assert.equal(s.t,still)
 }
 assert.ok(s.power&&s.filmRead&&s.key&&s.trips===2)
})

test('The optional pencil layer provides locations, leaving the per-game combination and bell order undisclosed',()=>{
 const g=new Simulation([{name:'甲'},{name:'乙'}],0,541)
 const {s}=g,[p,q]=s.players
 const lead=()=>marginNote(s,p)
 assert.equal(lead().at[0].id,'handover')
 s.docs.push('handover')
 assert.equal(lead().at[0].id,'fuse')
 s.fuse=s.power=true
 assert.equal(lead().at[0].id,'calls')
 s.docs.push('calls')
 assert.equal(lead().at[0].id,'films')
 assert.ok(plan(s,p,0,lead()).includes('rotate(-13)'))
 assert.ok(!plan(s,p,0).includes('rotate(-13)'))
 p.f=1;s.films=true
 assert.deepEqual(lead().at.map(a=>a.id),['bell0','bell1','bell2'])
 s.answered=3
 assert.equal(lead().at[0].id,'viewer')
 s.filmRead=true
 assert.equal(lead().at[0].id,'safe')
 s.key=true
 assert.equal(lead().at[0].id,'exit')
 q.captured=0
 assert.equal(lead().at[0],q)
 q.online=false
 assert.equal(lead().at[0].id,'exit')
})
