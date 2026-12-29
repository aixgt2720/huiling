import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import http from 'node:http'
import {WebSocket} from 'ws'
import {attachHost} from '../server/host.js'
import {VERSION} from '../src/game.js'
import {nonce,codeOK} from '../src/room.js'

export function makePeer(url,origin){
 const ws=new WebSocket(url,{origin})
 const messages=[]
 let listeners=[]
 ws.on('message',bytes=>{
   let msg=JSON.parse(bytes.toString());messages.push(msg)
   listeners=listeners.filter(l=>{if(l.check(msg)){l.done(msg);return false}return true})
 })
 function wait(check,ms=9000){
   return new Promise((resolve,reject)=>{
     let tm=setTimeout(()=>reject(Error('Timed out '+String(check)+' '+messages.map(m=>m.t).slice(-10))),ms)
     const done=m=>{clearTimeout(tm);resolve(m)}
     const old=messages.find(check)
     if(old)return done(old)
     listeners.push({check,done})
   })
 }
 const token=nonce()
 return {ws,token,messages,wait,until:t=>wait(m=>m.t===t),send:data=>ws.send(JSON.stringify(data)),async hello(name,code='',tok=token,guided=false){if(ws.readyState!==1)await once(ws,'open');ws.send(JSON.stringify({t:'hello',v:VERSION,token:tok,name,code,guided,op:code?'join':'create',difficulty:1}))}}
}
test('Four real sockets. Code-only joining, readiness, input, denial of player five, host promotion and reconnect',async()=>{
 let url=process.env.GAME_CHECK_URL, origin=url&&new URL(url.replace(/^ws/,'http')).origin
 let server,svc
 if(!url){
   server=http.createServer()
   svc=attachHost(server)
   server.listen(0,'127.0.0.1');await once(server,'listening')
   url='ws://127.0.0.1:'+server.address().port+'/socket'
   origin=url.replace('ws:','http:').slice(0,-7)
 }
 let list=[]
 function next(){let p=makePeer(url,origin);list.push(p);return p}
 try{
   let host=next();await host.hello('闻声','',host.token,true)
   const {code}=await host.until('welcome');assert(codeOK(code))
   for(let i=1;i<4;i++){
     const guest=next()
     await guest.hello('夜班'+i,code)
     const entry=await guest.until('welcome')
     assert.equal(entry.id,i)
     guest.send({t:'ready',on:true})
   }
   await host.wait(m=>m.t==='lobby'&&m.players.length===4&&m.players.every(p=>p.ready))
   let extra=next()
   await extra.hello('替补',code)
   assert.equal((await extra.until('error')).e,'full')
   host.send({t:'start'})
   const four=list.slice(0,4)
   await Promise.all(four.map(p=>p.until('load')))
   four.forEach(p=>p.send({t:'loaded'}))
   const seeds=await Promise.all(four.map(p=>p.until('play').then(m=>{assert.equal(m.s.guided,true);return m.s.seed})))
   assert.equal(new Set(seeds).size,1)
   const probe=next()
   await once(probe.ws,'open')
   probe.send({t:'check',v:VERSION,entries:[{code,token:host.token,round:1},{code,token:extra.token,round:1},{code,token:host.token,round:2}]})
   assert.deepEqual((await probe.until('seats')).seats,[-1,0,0])
   list[2].send({t:'input',mask:1,yaw:0,pitch:0,seq:1})
   await host.wait(m=>m.t==='state'&&m.s.players[2].z<10.35)
   list[1].send({t:'action',k:'ping'})
   await list[3].wait(m=>m.t==='state'&&m.s.markers.some(k=>k.by===1))
   host.ws.terminate()
   await list[1].wait(m=>m.t==='lobby'&&m.host===1)
   let back=next()
   await back.hello('闻声',code,host.token)
   assert.equal((await back.until('welcome')).id,0)
   assert((await back.until('play')).resume)
   assert.equal((await back.until('play')).s.guided,true)
   assert((await back.until('state')).s.players.every(p=>p.online))
 }finally{
   for(const p of list)if(p.ws.readyState===1){p.send({t:'quit'});p.ws.close()}
   svc?.close();server?.close()
 }
})

test('Loading control frames keep a busy renderer connected without bypassing the load deadline',async()=>{
 const server=http.createServer(),svc=attachHost(server)
 server.listen(0,'127.0.0.1');await once(server,'listening')
 const url='ws://127.0.0.1:'+server.address().port+'/socket'
 const peer=makePeer(url,new URL(url.replace('ws:','http:')).origin)
 try{
   await peer.hello('夜班')
   const {code}=await peer.until('welcome')
   const r=svc.rooms.get(code)
   peer.send({t:'start'})
   await peer.until('load')
   const actor=r.members.get(0),before=actor.seen
   await once(peer.ws,'ping',{signal:AbortSignal.timeout(7000)})
   for(let i=0;i<50&&actor.seen===before;i++)await new Promise(f=>setTimeout(f,10))
   assert(actor.seen>before)
   assert(!actor.loaded)
   assert(!r.retained(peer.token,1))
   r.loadAt=r.clock-96
   r.update(.1)
   assert.equal(r.phase,'lobby')
   assert.equal((await peer.until('notice')).e,'late')
   assert.equal(r.retained(peer.token,1),0)
 }finally{
   if(peer.ws.readyState===1){peer.send({t:'quit'});peer.ws.close()}
   svc.close();server.close()
 }
})
