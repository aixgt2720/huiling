import test from 'node:test'
import assert from 'node:assert/strict'
import {Online} from '../src/link.js'

test('A long shader-compile pause does not terminate a connected player, but a stalled connection still closes',t=>{
  let wall=0,tick,sent=[],closed=false
  const clock=t.mock.method(performance,'now',()=>wall)
  const interval=t.mock.method(globalThis,'setInterval',fn=>{tick=fn;return 9})
  const real=globalThis.WebSocket
  try{
    globalThis.WebSocket=class{
      readyState=1
      send(data){sent.push(JSON.parse(data))}
      close(){closed=true}
    }
    const link=new Online(()=>{})
    link.url='ws://example.test/socket'
    link.connect()
    link.stage='loading'
    wall=17800
    tick()
    assert.equal(closed,false)
    assert.equal(sent.at(-1).t,'ping')
    link.ws.onmessage({data:JSON.stringify({t:'pong',n:17798})})
    link.stage='play'
    wall+=15400
    tick()
    assert.equal(closed,false)
    assert.equal(sent.at(-1).n,wall)
    wall+=200
    link.ws.onmessage({data:JSON.stringify({t:'pong',n:wall-200})})
    assert.equal(closed,false)
    for(let i=0;i<12;i++){wall+=1000;tick()}
    assert.equal(closed,true)
  }finally{
    globalThis.WebSocket=real
    interval.mock.restore();clock.mock.restore()
  }
})

