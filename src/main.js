import './play.css'
import './shifts.css'
import './touch.css'
import './pocket.css'
import {CAMERA,CLOCK,WEDGE,CLAMP,SHOES,equipment,gearAt} from './supplies.js'
import {doorInReach} from './gear.js'
import {chapters,chapterName} from './chapters.js'
import {savedChapter,lockedName} from './shell.js'
import {cowardName} from './game.js'
import {warm,packScene,discardScene,packed,enhance} from './assets.js'
import {bakeNav} from './path.js'
import {Shell,$,q,get,put,settings,runSave,button,toast,panel,mobile} from './shell.js'
import {esc,icon} from './icons.js'
import {Online,selectedSeat} from './link.js'
import {codeOK,say} from './room.js'
import {Simulation,STEP,advancePlayer,gameState,focusItem,nearestFriend,proofCount} from './game.js'
import {prologue,pickupLabels,titles} from './story.js'
import {clamp,wrap,range,clear,byId,ground,normFloor,roomAt} from './layout.js'
import {Soundscape} from './sound.js'
import {HUD} from './hud.js'
import {Desk} from './desk.js'
import {Control} from './control.js'

const now=()=>performance.now()
class Game{
 constructor(){
   this.sound=new Soundscape(settings);this.ui=new Shell(this)
   this.hud=new HUD(this);this.input=new Control(this);this.desk=new Desk(this)
   this.generation=0;this.prev=0;this.progress=0;this.playing=false
   this.id=0;this.net=null;this.events=[];this.timer=0
   this.frame=this.frame.bind(this)
   const startWarm=()=>{if(!this.promise)warm()}
   if(packed){
     if('requestIdleCallback' in window)requestIdleCallback(()=>setTimeout(startWarm,490),{timeout:1400})
     else setTimeout(startWarm,1090)
   }
   requestAnimationFrame(this.frame)
   $('world').addEventListener('webglcontextlost',e=>{
      e.preventDefault();this.save();if(this.playing)this.pause()
      toast('画面暂时中断，正在恢复…',4600)
   })
   $('world').addEventListener('webglcontextrestored',()=>{if(this.stage){this.stage.resize();toast('画面已恢复。')}})
 }
 changed(){
   this.hud?.touchStyle()
   this.stage?.resize()
   if(this.stage?.nurse&&this.loaded)enhance(this.stage.r,this.stage.quality)
 }
 act(id,b){
   switch(id){
    case 'startSolo':return this.solo()
    case 'continue':return this.solo(runSave(savedChapter()))
    case 'resumeChapter':case 'retrySave':return this.solo(runSave(this.ui.chapter))
    case 'retry':return this.solo()
    case 'back':return this.back()
    case 'resume':return this.resume()
    case 'enter':return this.begin(true)
    case 'return':{
      const record=selectedSeat(b?.dataset?.code)
      if(!record){this.ui.home();toast('房间保留时间已过。');return}
      return this.connect(true,record)
    }
    case 'create':case 'join':return this.connect(id==='join')
    case 'startNet':return this.net?.send({t:'start'})
    case 'ready':return this.net?.send({t:'ready',on:!this.lobby.players.find(q=>q.id===this.id)?.ready})
    case 'again':return this.net?.send({t:'back'})
    case 'leave':return this.leave()
    case 'exitAsk':
      this.ui.show('exitAsk',panel('THE LAST BELL',this.net?'暂离房间？':'结束本次值夜？',`<p class="meta">${this.net?'用这台设备上的同一浏览器，在首页点「继续游戏」即可回到离开的位置。队友在线时对局继续，全员离开后暂停保留 30 分钟。':'进度将保存在这台设备上。'}</p><div class="btnrow">${button('back','留下')}${button('leave',this.net?'暂离并保留':'保存并退出','btn main')}</div>`));return
    case 'zone':case 'gear':case 'press':case 'confirmNeedle':case 'declineNeedle':case 'listen':case 'notes':case 'leaf':case 'map':case 'annotate':case 'floor':case 'lever':case 'dial':case 'submit':return this.desk.action(id,b)
    default:return this.ui.action(id,b)
   }
 }
 back(){
   const ui=this.ui,mode=ui.mode
   if(mode==='home')return
   if(mode==='play')return this.pause()
   if(mode==='guide'){
     if(ui.guideBack==='solo')return ui.solo()
     if(ui.guideBack==='pause')return ui.paused()
     if(ui.guideBack==='journal'||ui.guideBack==='map')return this.desk.journal(ui.guideBack==='map')
     if(this.playing)return this.resume()
     return ui.home()
   }
   if(mode==='pause'||['map','journal','read','mechanism'].includes(mode))return this.resume()
   if(mode==='intro')return this.begin(true)
   if(mode==='exitAsk')return ui.paused()
   if(mode==='options'||mode==='controls'){
     let m=mode==='options'?ui.optionBack:ui.prev
     if(m==='solo')return ui.solo()
     if(m==='options')return ui.options(ui.optionBack)
     if(m==='pause')return ui.paused()
   }
   if(this.net||mode==='loading'||mode==='end')return this.leave()
   ui.home()
 }
 modal(){
   this.input.unlock();this.hud.bar.hidden=true;$('touch').hidden=true
   if(!this.net)this.sound.setMode('pause')
 }
 pause(){
   if(!this.playing)return
   this.modal();this.ui.paused();this.save()
 }
 resume(lock=true){
   if(!this.playing)return
   this.ui.show('play','');this.hud.bar.hidden=false;$('touch').hidden=!mobile
   this.input.transient=0
   if(!mobile)this.input.canvas.focus({preventScroll:true})
   this.input.prepare()
   if(lock||document.hasFocus())this.input.lock()
   this.sound.setMode('play')
   this.prev=now()
 }
 clear(){
   this.playing=false;this.timer=0;this.events=[];this.input.unlock()
   this.hud.reset();this.desk.mask=0;this.desk.dials=[0,0,0]
   this.s=null;this.p=null;this.sim=null;this.snap=null;this.smooth=null
   this.seq=0;this.lastInput=null;this.saved=false;this.lastMix=0;this.lastDocs=-1;this.prevMode=''
   this.generation++;this.waiting=false;this.loaded=false
   document.body.classList.remove('play')
 }
 leave(){
   const net=this.net
   if(!net)this.save(true)
   const returning=net?.stage==='play'
   this.net=null;net?.close()
   this.clear();this.ui.home()
   if(returning)toast('已暂离 '+net.code+'　·　点「继续游戏」原地返回',3600)
   if(location.search.includes('room='))history.replaceState(null,'',location.pathname)
 }
 save(manual=false){
   if(this.net){
     if(this.net.stage==='play')this.net.bookmark(this.s)
     return
   }
   if(!this.sim||!this.s||this.s.phase!=='play'||this.net||!this.playing)return
   if((this.p.captured!==-1&&(!manual||!this.p.knots))||this.s.ghost.mode==='attack')return
   this.savedAt=this.s.t
   put('last-solo',this.s.chapter);this.saved=put('save-c'+this.s.chapter,this.sim.snapshot());this.sim.toSave=false
 }
 updateLoad(f){
   this.progress=f
   if(this.net&&now()-(this.loadPing||0)>1850){
     this.loadPing=now();this.net.send({t:'ping',n:this.loadPing})
   }
   const line=$('loadbar')
   if(line)line.style.transform='scaleX('+f+')'
   if($('percent'))$('percent').textContent=Math.floor(f*100)+'%'
 }
 async ensure(){
   if(!this.promise){
     this.promise=(async()=>{
       const first=packed?.63:0
       this.updateLoad(.023)
       const [{Stage}]=await Promise.all([import('./stage.js'),packScene(f=>this.updateLoad(.023+f*first))])
       const st=this.stage=new Stage($('world'),settings)
       await st.load(f=>this.updateLoad(.023+first+f*(.955-first)))
       discardScene()
       this.sound.score()
       enhance(st.r,st.quality)
       bakeNav()
       return st
     })()
   }
   return await this.promise
 }
 async setup(state,saved=false,resume=false){
   this.clear()
   let g=this.generation
   const net=this.net
   this.id=net?net.id:0;this.savedAt=0
   this.ui.level=state.difficulty;this.ui.chapter=state.chapter
   const c=chapters[state.chapter]
   this.sound.setMode('intro')
   this.introAt=now()
   this.ui.show('loading',`<section class="intro"><div class="storyintro"><div class="kicker">${chapterName(c.n)}　 /　 1997.${c.date.replace(' / ','.')}</div>
   ${(c.intro||prologue).map((p,i)=>`<p style="--i:${i}">${p}</p>`).join('')}</div>
   <div class="loading"><span id="progress">槐安疗养院</span><small id="percent"></small><div><i id="loadbar"></i></div></div></section>`)
   this.updateLoad(this.stage?.nurse?.root?.parent ? .94 : .01)
   try{
     const st=await this.ensure()
     if(this.generation!==g)return
     await st.cast(state,this.id)
     if(this.generation!==g)return
     let p=state.players.find(p=>p.id===this.id)
     this.updateLoad(.973)
     if(net)await new Promise(r=>setTimeout(r,0))
     if(this.generation!==g)return
     st.draw(state,p,.02,{fixed:true})
     this.sound.play('phone',.25,.97,-.49,7300,.31)
     await new Promise(requestAnimationFrame)
     if(g!==this.generation)return
     this.updateLoad(1)
     this.loaded=true
     if(net){
       if(resume){this.match(this.snap||state);if(this.p)this.hud.say('已回到离开时的位置　·　'+(this.p.f+1)+'F '+roomAt(this.p),3.5);return}
       this.waiting=true;net.send({t:'loaded'})
       $('progress').textContent='等候同行访客'
       return
     }
     this.sim=new Simulation([{name:this.ui.name}],state.difficulty,state.seed,saved?state:null,c.n)
     this.s=this.sim.s;this.s.guided=state.guided===true
     this.ui.soloGuided=this.s.guided;this.p=this.s.players[0];this.ui.mode='intro'
     $('progress').parentElement.outerHTML=`<div class="introgo">${button('enter',saved?'回到现场':'推门进入','btn main')}</div>`
     if(!saved)put('save-c'+c.n,null)
   }catch(e){
     if(this.generation!==g)return
     console.error(e)
     this.promise=null;this.stage=null
     this.leave()
     toast(/WebGL|context/i.test(e.message)?'需要开启 WebGL 2 和硬件加速。':'部分场景没有载入，请检查网络后再试。',7200)
   }
 }
 solo(save=null){
   if(this.net){this.net.close();this.net=null}
   if(lockedName())this.ui.name=lockedName()
   const state=save||gameState([{name:this.ui.name}],this.ui.level,undefined,this.ui.chapter)
   if(!save)state.guided=this.ui.soloGuided===true
   return this.setup(state,!!save)
 }
 begin(lock){
   if(!this.s||!this.p||!this.loaded||this.playing)return
   this.waiting=false
   this.playing=true
   document.body.classList.add('play')
   this.input.set(this.p)
   this.startT=this.s.t
   this.hud.reveal();this.resume(lock)
   $('screen').animate([{opacity:.06},{opacity:1}],{duration:settings.gentle?100:920})
   this.prev=now();this.lastBeat=now()
   this.acc=0;this.save()
 }
 connect(join,record=null){
   const name=lockedName()||record?.name||$('name')?.value.trim()||this.ui.name||'',code=join?(record?.code||$('invite')?.value.trim().toUpperCase()||''):''
   if(join&&!codeOK(code))return toast('请检查六位房间码。')
   this.ui.name=name;put('name',name)
   this.ui.show('connecting',panel('THE LAST BELL',record?'继续游戏':'接通总机',record?'<p class="meta">正在返回房间 '+record.code+'…</p>':'<p class="meta">正在连接候诊室…</p>'))
   const link=this.net=new Online(m=>{if(this.net===link)this.network(m)})
   link.open({name,code,chapter:this.ui.chapter,difficulty:this.ui.level,guided:!join&&this.ui.createGuided}).catch(e=>{if(link===this.net){this.leave();toast(e.message)}})
 }
 network(m){
   const link=this.net
   switch(m.t){
    case 'welcome':this.id=m.id;return
    case 'error':{
      const code=link.code
      this.net=null;this.clear();this.ui.online(codeOK(code)?code:'');this.sound.setMode('title');toast(say(m.e));return
    }
    case 'notice':toast(say(m.e));return
    case 'retry':toast('正在重连　'+m.n+' / 5');return
    case 'lobby':
       this.lobby=m
       if(m.phase==='lobby'){
         this.clear();this.sound.setMode('title');this.ui.lobby(m)
       }else if(m.phase==='loading'&&this.waiting&&$('progress')){
         $('progress').textContent='等候同行访客　'+m.players.filter(p=>p.loaded).length+' / '+m.players.length
       }else if(m.phase==='end'&&this.s)this.desk.end(this.s,this.p)
       return
    case 'load':return this.setup({...gameState(this.lobby.players,this.lobby.difficulty,undefined,this.lobby.chapter),guided:this.lobby.guided===true})
    case 'play':
      if(!this.loaded||!this.stage)return this.setup(m.s,false,true)
      return this.match(m.s)
    case 'state':this.snap=m.s;this.snapAt=now();return
    case 'ev':this.events.push(m.event);return
    case 'ended':if(this.playing){this.s=m.s;this.p=m.s.players.find(p=>p.id===this.id);this.end()}return
   }
 }
 match(state){
   this.net.send({t:'resumeReady'})
   this.snap=state;this.snapAt=now()
   this.s=structuredClone(state);this.p=this.s.players.find(q=>q.id===this.id)
   if(this.s.needleOwner===this.id)this.lockNickname(this.p.name)
   this.net.retry=0
   if(this.playing){this.input.set(this.p);toast('已重新接通。');return}
   this.begin(false)
   if(!mobile)this.input.lock()
 }
 lockNickname(name){
   const m=String(name).match(/^懦夫 ([1-4]) 号$/)
   if(!m)return
   const n=Number(m[1]);this.ui.name=cowardName(n)
   put('needle-name',n);put('name',this.ui.name)
   if(this.net){this.net.label=this.ui.name;this.net.bookmark(this.s)}
 }
 send(k,more={}){
   if(!this.playing)return
   const pkt={t:'action',k,...more}
   if(k==='use'||k==='throw'||k==='tool')this.stage.hand.tap=this.stage.animTime
   if(this.net)this.net.send(pkt)
   else this.sim.action(this.id,pkt,now()*.001)
 }
 use(){
   if(this.p.captured>=0)return this.send('struggle')
   const it=focusItem(this.s,this.p)
   if(it?.kind==='rescue')this.input.latch={since:now(),id:it.player.id,count:it.player.belts}
   else if(it)this.send('use',{id:it.id,...(it.kind==='supply'?{expect:gearAt(this.s,it)}:{})})
 }
 useTool(){
   const {s,p,hud,input}=this
   if(!this.playing||this.ui.mode!=='play'||p.hiding||p.help>=0)return
   if(!p.gear){hud.say('口袋里没有可用的道具。',1.7);return}
   if(p.captured>=0&&p.gear!==CLAMP){hud.say('手腕抬不起来。',1.6);return}
   if(p.gear===CAMERA)return this.send('tool',{gear:p.gear,yaw:input.yaw,pitch:input.pitch})
   if(p.gear===WEDGE)return this.send('tool',{gear:p.gear,id:doorInReach(s,p)?.id})
   if(p.gear===CLAMP)return this.send('tool',{gear:p.gear,target:p.captured>=0?p.id:nearestFriend(s,p)?.id})
   this.send('tool',{gear:p.gear})
 }

 submitInput(input){
   if(!this.net)return
   this.seq++
   this.net.send({t:'input',...input,seq:this.seq})
   this.sent=now();this.lastInput=input
 }
 sync(dt,input){
   const target=this.snap,net=this.net
   if(!target||!net)return
   const clock=now(),rtt=clamp(net.rtt*.0005,0,.145)
   const old=this.lastInput
   if(!old||clock-this.sent>40||input.mask!==old.mask){
     this.submitInput(input)
   }
   const state=this.s
   const age=Math.min(.15,(clock-this.snapAt)*.001)
   const step=1-Math.exp(-dt*17)
   const blend=(cur,dest,own=false)=>{
     if(!cur||range(cur,dest)>1.38||cur.hiding!==dest.hiding||cur.captured!==dest.captured||cur.online!==dest.online){
       if(own)this.input.set(dest)
       return {...dest}
     }
     let x=cur.x,z=cur.z
     const dx=cur.yaw,dz=cur.pitch
     if(own){
       let truth={...dest}
       if(cur.captured===-1&&!cur.hiding&&!(target.ghost.mode==='attack'&&target.ghost.target===cur.id)){
         advancePlayer(cur,input,dt,target.doorMask)
         advancePlayer(truth,input,Math.min(.19,rtt+age),target.doorMask)
         const k=1-Math.exp(-dt*8)
         x=cur.x+(truth.x-cur.x)*k;z=cur.z+(truth.z-cur.z)*k
       }
       const f=normFloor(x,z,dest.f)
       Object.assign(cur,dest,{x,z,f,yaw:input.yaw,pitch:input.pitch})
     }else{
       Object.assign(cur,dest,{x:x+(dest.x-x)*step,z:z+(dest.z-z)*step,yaw:wrap(dx+wrap(dest.yaw-dx)*step)})
       if(dest.pitch!==undefined)cur.pitch=dz+(dest.pitch-dz)*step
     }
     return cur
   }
   const list=target.players.map(d=>blend(state.players.find(a=>a.id===d.id),d,d.id===this.id))
   const g=blend(state.ghost,target.ghost)
   Object.assign(state,target,{players:list,ghost:g,t:target.t+age})
   this.p=list.find(a=>a.id===this.id)
 }
 fx(e){
   const s=this.s,p=this.p,h=this.hud,a=this.sound,st=this.stage
   if(e.only!=null&&e.only!==p.id)return
   const mine=e.who===p.id
   const who=id=>s.players.find(q=>q.id===id)?.name||'访客'
   const sound=k=>a.fx(k,p,e,s)
   switch(e.type){
     case 'equip':{
       const gear=equipment[e.gear]
       if(!gear)break
       sound('switch')
       if(mine){
         a.fx('found')
         h.say((e.before?'换上':'收起')+gear.name+'　·　'+(mobile?'点「'+gear.short+'」使用':'按 R 使用')+'\n'+gear.hint,4.4)
       }else if(range(p,e)<5.5)h.caption(who(e.who)+' 拿走了'+gear.name,1.8)
       break
     }
     case 'gear':{
       const item=equipment[e.gear]
       if(!item)break
       sound(['','bulb','switch','latchwood','ratchet','booties'][e.gear])
       if(e.gear===CAMERA){
         if(mine||range(p,e)<8.5&&clear(p,e,s.doorMask,1.5))st.effect('bulb',st.animTime,mine?1:.37)
         if(mine)h.say(e.hit?'它停下了，快走！':'闪光落空了。',1.85)
         else if(range(p,e)<13)h.caption('镁光灯的快门声')
       }else if(e.gear===CLOCK){
         if(mine)h.say('发条上紧了。五秒后响铃。',2)
         else if(range(p,e)<9)h.caption('有人拧紧了发条')
       }else if(e.gear===WEDGE){
         if(mine)h.say('木楔卡住了门。',2)
         else if(range(p,e)<10)h.caption('木楔被塞进门缝')
       }else if(e.gear===CLAMP){
         if(mine||p.id===e.target)h.say('束带已夹紧，红区变宽了。',2.45)
       }else if(e.gear===SHOES&&mine)h.say('鞋底安静了。',2)
       break
     }
     case 'chime':
       sound('timer');if(range(p,e)<20)h.caption('发条闹钟响了',2.42)
       break
     case 'unwedge':
       sound(e.force?'fracture':'latchwood')
       if(range(p,e)<11)h.caption(e.force?'木楔断了':'拔出了门楔',1.9)
       break
     case 'needle':
      this.lockNickname(cowardName(e.number));a.fx('found')
      if(this.ui.mode==='mechanism')this.resume()
      h.say(this.ui.name+'　·　指怪针已指向地图上的红眼',4.2)
      this.save(true);break
     case 'step':{
       if(e.id==='needle'&&mine)break
       if(e.id==='needle'&&this.ui.mode==='mechanism'&&this.desk.current==='needleChest'){this.resume();h.say('指怪针被同伴拿走了。');break}
       if(!mine&&this.ui.mode==='mechanism'&&this.desk.current===e.id)this.resume()
       const line=({needle:'取走了指怪针',broadcast:'接通了广播，守住值班台',frame:'定格成功　'+e.n+' / 3',finish:'送话完成。回到铁闸前。'})[e.id]||byId(e.id)?.name+'　已接通'
       if(e.id!=='needle')h.say((mine?'':who(e.who)+'　·　')+line)
       break
     }
     case 'line':if(this.ui.mode==='play')h.say(e.text);else toast(e.text);break
     case 'fx':
      sound(e.key)
      if(e.key==='rattle')st.effect('rattle',st.animTime,e)
      if(['slam','rattle','marble'].includes(e.key)&&range(e,p)<12)h.caption({slam:'门被撞开了',rattle:'门把手在响',marble:'玻璃滚动'}[e.key])
      break
     case 'look':this.input.set(e);this.input.crouch=false;break
     case 'panel':this.desk.mechanism(e.id);break
     case 'read':this.desk.read(e.id);break
     case 'paper':if(!mine)h.say(who(e.who)+'　·　'+titles[e.id]);break
     case 'pickup':
      if(e.id==='key'&&this.desk.current==='safe'&&this.ui.mode==='mechanism')this.resume()
      h.say((mine?'收起了':who(e.who)+' 找到了')+'　'+pickupLabels[e.id]);sound('found');break
     case 'result':if(this.ui.mode==='mechanism'&&this.desk.current===e.id)this.desk.result(e.ok,e);break
     case 'powerOn':
      if(this.ui.mode==='mechanism'&&this.desk.current==='power')this.resume()
      sound('bang');a.fx('switch');st.effect('switch',st.animTime);h.say('灯管里响起了电流声。');break
     case 'ring':sound('bell')
      if(e.right)h.say((201+e.bed)+'　·　应答　'+e.total+' / 3')
      else{a.fx('deny');h.say('三盏红灯又亮了。');st.effect('shiver',st.animTime)}
      break
     case 'hunt':
       if(mine){h.caption('赤脚声突然加快');a.play('bell',.14,.77,-.15,3700)}
       break
     case 'caught':
       if(mine){
         if(this.ui.mode!=='play')this.resume(false)
         this.input.reset();st.effect('caught',st.animTime);a.shock()
       }else sound('bang')
       break
     case 'tied':
       if(mine){this.input.reset();a.fx('tug')}
       else h.say(who(e.who)+' 被困在'+e.room+'。',4.8)
       break
     case 'release':
       sound('tug');h.say(e.who===e.player?who(e.who)+' 挣脱了束带。':who(e.who)+' 解开了 '+who(e.player)+' 的束带。');break
     case 'alarm':
       a.alert(p,e,s)
       if(mine||e.player===p.id)h.caption('远处响起一串急促的赤脚声',2.55)
       break
     case 'pull':sound('tug');break
     case 'latch':
       sound(e.ok?'clasp':e.slipped?'snap':'switch')
       if(mine){h.latch(e);if(!e.ok)h.caption(e.slipped?'弹回去了':'还差一点',.96)}
       break
     case 'tug':a.fx(e.ok?'tug':'deny');break
     case 'unlock':sound('unlock');break
     case 'open':a.fx('slam');break
     case 'haunt':{
       st.effect(e.effect,st.animTime)
       if(e.effect==='cross'){a.play('wheels',.175,.88,-.28,1800);h.caption('远处传来轮子的摩擦声')}
       if(e.effect==='storm'){a.play('thunder',.32,.93,0,13600,.62);h.caption('雷声')}
       if(e.effect==='knock'){a.play('bang',.275,.68,.77,2110,.41);h.caption('门外的闷响')}
       if(e.effect==='breath'){a.play('breath',.27,.973,-.83,9600,.4);h.caption('耳边的呼气声')}
       if(e.effect==='shadow'){a.play('wheels',.28,.77,.46,2130);h.caption('轮椅在动')}
       if(e.effect==='shiver')a.play('creak',.205,.75,-.26,1900)
       if(e.effect==='lastBell'){a.play('phone',.326,.86,-.36,1800,.25);h.caption('楼下的电话响了')}
       break
     }
   }
 }
 end(){
   if(!this.playing)return
   const s=this.s,p=this.p,stats=this.ui.stats
   this.playing=false;this.modal()
   this.sound.setMode('end')
   this.ui.collect(s)
   if(s.phase==='won'){
     stats.wins++;stats.best=Math.min(s.t,stats.best||Infinity)
     if(!this.net)put('save-c'+s.chapter,null)
     put('result-c'+s.chapter,Math.max(get('result-c'+s.chapter,0),proofCount(s)===3?2:1))
     if(proofCount(s)===3)stats.trueWins++
     this.sound.play('thunder',.19,.87)
   }else{stats.losses++;this.sound.play('bell',.44,.64)}
   stats.rescues+=p.rescues;put('stats',stats)
   this.desk.end(s,p)
 }
 update(dt,clock){
   const playing=this.ui.mode==='play'
   const realTime=this.ui.mode==='mechanism'&&this.desk.current==='premiere'
   if(!this.net&&!playing&&!realTime){
     if(this.events.length||this.sim?.events.length)this.sim.drain().forEach(e=>this.fx(e))
     return
   }
   let input=this.input.read(dt)
   if(this.net)this.sync(dt,input)
   else{
     this.sim.input(this.id,input);this.acc+=dt
     while(this.acc>=STEP){
       this.sim.tick();this.acc-=STEP
     }
     this.events.push(...this.sim.drain())
   }
   if(!this.p)return
   const {s,p}=this
   for(const e of this.events.splice(0))this.fx(e)
   if(s.phase!=='play')return this.end()
   if(this.sim&&(this.sim.toSave||s.t-(this.savedAt||0)>19&&s.ghost.mode!=='hunt'))this.save()
   if(this.lastDocs!==s.docs.length){this.ui.collect(s);this.lastDocs=s.docs.length}
   this.sound.update(s,p,s.players.filter(a=>a.id!==p.id))
   if(realTime)this.desk.inspection?.update()
   const showing=this.ui.mode==='play'
   if(showing||clock-this.lastMix>125){
     // Display the partial physics step without changing any saved progress,
     // collisions, timers, or server-authoritative player data.
     let eye=p
     if(!this.net&&showing&&!(s.ghost.mode==='attack'&&s.ghost.target===p.id)){
       eye=Object.assign(this.preview??={},p,{yaw:this.input.yaw,pitch:this.input.pitch})
       if(this.acc>1e-6&&p.captured<0)advancePlayer(eye,{ax:input.ax,az:input.az,mask:input.mask,yaw:eye.yaw,pitch:eye.pitch},this.acc,s.doorMask)
     }
     this.hud.refresh(s,p,clock)
     this.stage.draw(s,eye,dt,{fixed:!showing})
     if(this.ui.mode==='map'&&$('plan'))this.desk.updateMap(s,p)
     this.lastMix=clock
   }
 }
 frame(clock){
   const dt=clamp((clock-this.prev)*.001,.00001,.16)
   this.prev=clock;requestAnimationFrame(this.frame)
   if(this.playing)this.update(dt,clock)
   else this.ui.animate(clock*.001,dt)
 }
}
const game=new Game()
if(/HuiLing\//.test(navigator.userAgent)){
 window.addEventListener('ward-back',()=>game.back())
 window.addEventListener('ward-pause',()=>{
   game.input.reset()
   if(game.playing&&game.ui.mode==='play')game.pause()
   game.save(true)
 })
}
if(import.meta.env.DEV)window.ward=game
