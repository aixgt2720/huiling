import {WebSocketServer,WebSocket} from 'ws'
import {Room,makeCode,codeOK} from '../src/room.js'
import {VERSION} from '../src/game.js'
import {bakeNav} from '../src/path.js'

// One authoritative simulation per invite code. No stored chat, accounts or room list.
export function attachHost(server,{origins=[],path='/socket',maxRooms=48,maxPeers=160,proxy=false}={}){
 const wss=new WebSocketServer({noServer:true,perMessageDeflate:false,maxPayload:2048,clientTracking:true})
 const rooms=new Map(),budget=new Map(),peers=new Map()
 const limit=(key,cap,span)=>{
   const t=Date.now()
   let b=budget.get(key)
   if(!b||b.until<t)budget.set(key,b={until:t+span,n:0})
   return ++b.n>cap
 }
 const reject=(sock,status=403)=>{sock.end('HTTP/1.1 '+status+' Denied\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')}
 const upgrade=(req,sock,head)=>{
   const route=req.url.split('?')[0]
   if(route!==path)return
   if(origins.length&&!origins.includes(req.headers.origin))return reject(sock)
   if(!origins.length&&req.headers.origin){
     try{if(new URL(req.headers.origin).host!==req.headers.host)return reject(sock)}
     catch{return reject(sock)}
   }
   const ip=proxy?req.headers['x-real-ip']||sock.remoteAddress:sock.remoteAddress
   if(wss.clients.size>=maxPeers||limit('h'+ip,50,30000)||(peers.get(ip)||0)>=18)return reject(sock,429)
   wss.handleUpgrade(req,sock,head,ws=>wss.emit('connection',ws,req,ip))
 }
 server.on('upgrade',upgrade)
 wss.on('connection',(ws,req,ip)=>{
   peers.set(ip,(peers.get(ip)||0)+1)
   ws._socket.setNoDelay(true)
   let room=null,id=-1,old=Date.now(),sent=0,ended=false,errors=0
   let deadline=setTimeout(()=>ws.close(1008,'hello'),9500);deadline.unref?.()
   const send=m=>{
     if(ws.readyState!==WebSocket.OPEN||ended)return
     if(ws.bufferedAmount>900000){ws.terminate();return}
     if(m.t==='state'&&ws.bufferedAmount>54000)return
     ws.send(JSON.stringify(m))
   }
   function die(e){send({t:'error',e});ws.close(1008,'session')}
   ws.on('error',()=>{})
   // A browser can answer a control-frame ping while its render thread is
   // busy compiling WebGL shaders. This grants no input and cannot extend
   // the room's separate 95-second load or resume deadline.
   ws.on('pong',()=>{
     const m=room?.members.get(id)
     if(!ended&&m?.online&&m.send===send&&(room.phase==='loading'||m.warming))m.seen=room.clock
   })
   ws.on('message',(data,binary)=>{
     if(ended||binary||ws.readyState!==WebSocket.OPEN)return
     const t=Date.now()
     if(t-old>=1000){old=t;sent=0}
     if(++sent>104){if(++errors>12)die('slow');return}
     let m
     try{m=JSON.parse(data)}catch{return die('bad')}
     if(!m||typeof m!=='object'||Array.isArray(m)||typeof m.t!=='string')return die('bad')
     if(!room){
       if(m.t==='check'){
         if(m.v!==VERSION||!Array.isArray(m.entries)||m.entries.length>8||limit('p'+ip,38,60000))return die('bad')
         const seats=m.entries.map(q=>{
           if(!q||!codeOK(q.code)||typeof q.token!=='string'||!/^[a-f0-9]{32}$/.test(q.token)||!Number.isInteger(q.round))return 0
           return rooms.get(q.code)?.retained(q.token,q.round)??0
         })
         send({t:'seats',seats});clearTimeout(deadline);ended=true;ws.close(1000);return
       }
       if(m.t!=='hello'||typeof m.name!=='string'||m.name.length>64||typeof m.token!=='string')return die('bad')
       if(m.v!==VERSION)return die('version')
       if(m.op==='create'){
         if(rooms.size>=maxRooms||limit('c'+ip,16,60000))return die('slow')
         let code=makeCode();while(rooms.has(code))code=makeCode()
         room=new Room(code,m.difficulty,m.guided,m.chapter);rooms.set(code,room)
       }else if(m.op==='join'){
         if(!codeOK(m.code))return die('bad')
         if(limit('j'+ip,45,60000))return die('slow')
         room=rooms.get(m.code)
         if(!room)return die('gone')
       }else return die('bad')
       clearTimeout(deadline)
       id=room.add(m,send)
       if(id<0){ws.close();if(!room.members.size)rooms.delete(room.code);return}
       ws.profile={id,room,send}
       return
     }
     if(id<0||!room.members.has(id)||room.members.get(id).send!==send)return
     if(m.t==='action'&&m.id!=null&&(typeof m.id!=='string'||m.id.length>30))return
     room.receive(id,m)
     if(m.t==='quit'||m.t==='away'){id=-1;ws.close(1000,'left')}
   })
   ws.on('close',()=>{
     ended=true;clearTimeout(deadline)
     const left=(peers.get(ip)||1)-1
     if(left>0)peers.set(ip,left);else peers.delete(ip)
     if(!room)return
     if(id>=0&&room.members.get(id)?.send===send)room.leave(id)
     if(!room.members.size)rooms.delete(room.code)
   })
 })
 bakeNav()
 let prev=performance.now(),clean=0
 const loop=setInterval(()=>{
   const t=performance.now(),sec=(t-prev)/1000;prev=t
   for(const [key,room] of rooms){
     try{room.update(sec)}
     catch(e){
       console.error('Simulation stopped',e?.stack?.slice(0,650))
       room.broadcast({t:'error',e:'server'});room.members.clear()
     }
     if(!room.members.size)rooms.delete(key)
   }
   if(t>clean){
     clean=t+4000
     for(const [key,v] of budget)if(v.until<Date.now())budget.delete(key)
     for(const ws of wss.clients){
       if(!ws.profile)continue
       const {room,id}=ws.profile
       const m=room.members.get(id)
       if(!m?.online||m.send!==ws.profile.send)ws.close(1001,'inactive')
       else if((m.warming||room.phase==='loading')&&ws.readyState===WebSocket.OPEN&&t>=(ws.profile.nextProbe||0)){
         ws.profile.nextProbe=t+12000
         ws.ping()
       }
     }
   }
 },1000/40)
 loop.unref?.()
 return {rooms,wss,close(){
   clearInterval(loop)
   server.off('upgrade',upgrade)
   for(const ws of wss.clients)ws.terminate()
   wss.close()
 }}
}
