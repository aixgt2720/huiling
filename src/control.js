import {K,nearestOpenDoor} from './game.js'
import {clamp,wrap} from './layout.js'
import {$,settings,mobile} from './shell.js'
export class Control{
 constructor(game){
   this.g=game
   this.keys=new Set();this.contacts=new Map()
   this.canvas=$('world');this.yaw=0;this.pitch=0;this.reset()
   this.drag=null;this.wasLocked=false;this.pending=0;this.lockSerial=0
   this.transient=0;this.denied=false;this.mouse=$('mouseHint')
   this.usingMouse=!mobile;this.activeMouse=false;this.lockedAt=0;this.canReengage=false
   document.addEventListener('click',e=>{
     const b=e.target.closest?.('button[data-act]')
     if(b&&!b.disabled){
       if(!['dial','lever'].includes(b.dataset.act))game.sound.fx('select')
       game.act(b.dataset.act,b)
     }
   })
   window.addEventListener('keydown',e=>this.key(e))
   window.addEventListener('keyup',e=>{this.keys.delete(e.code);if(e.code==='KeyE')this.grip(false)})
   // A native overlay, an IME popup and a display resize may produce blur
   // without changing the pointer lock. Never release a good lock on blur.
   window.addEventListener('blur',()=>{
     if(!this.active())return
     clearTimeout(this.blurTimer)
     this.blurTimer=setTimeout(()=>{
       if(!this.active()||document.hasFocus()||this.locked)return
       this.reset()
       if(!game.net)game.pause()
       else this.prepare()
     },240)
   })
   window.addEventListener('focus',()=>{
     clearTimeout(this.blurTimer)
     this.prepare()
   })
   window.addEventListener('resize',()=>game.stage?.resize())
   document.addEventListener('visibilitychange',()=>{
     game.sound.updateMaster()
     if(document.hidden){this.reset();game.save();if(this.active()&&!game.net)game.pause()}
     else this.prepare()
   })
   window.addEventListener('pagehide',()=>{game.save(true);if(game.net?.stage==='play')game.net.close()})
   window.addEventListener('pageshow',e=>{if(e.persisted&&game.net?.dead)game.leave()})
   window.addEventListener('pointerdown',e=>this.down(e))
   // Locked movement is delivered as MouseEvents even in browsers that
   // don't expose movementX correctly on PointerEvent.
   window.addEventListener('mousemove',e=>{if(this.locked)this.motion(e)},{passive:true})
   window.addEventListener('pointermove',e=>{
     if(e.pointerType!=='mouse'||!this.locked)this.motion(e)
   },{passive:true})
   for(const k of ['pointerup','pointercancel'])window.addEventListener(k,e=>this.up(e))
   document.addEventListener('pointerlockchange',()=>this.lockChanged())
   document.addEventListener('pointerlockerror',()=>this.failed(this.lockSerial))
   this.canvas.addEventListener('click',()=>{if(this.active()&&!this.locked)this.lock()})
   document.addEventListener('contextmenu',e=>{if(this.active())e.preventDefault()})
   for(const kind of ['auxclick','dragstart','selectstart']){
     this.canvas.addEventListener(kind,e=>{if(this.active())e.preventDefault()})
   }
   this.canvas.addEventListener('wheel',e=>{if(this.active())e.preventDefault()},{passive:false})
 }
 get locked(){return document.pointerLockElement===this.canvas}
 lockChanged(){
   const old=this.wasLocked
   this.wasLocked=this.locked
   this.pending=0
   if(this.locked){
     if(!this.active()){this.unlock();return}
     this.lockedAt=performance.now();this.canReengage=true
     this.denied=false;this.drag=null;this.pointerHint()
     return
   }
   if(old&&this.active()){
     // Escape and browser-initiated releases must be respected. Do not
     // recursively reacquire. A deliberate click or movement key can resume.
     this.pending=0;this.denied=false;this.canReengage=false
     this.reset()
   }
   this.prepare()
 }
 active(){return this.g.playing&&this.g.ui.mode==='play'}
 reset(){
   this.keys.clear();this.contacts.clear()
   this.run=false;this.crouch=false;this.hold=false;this.latch=null;this.drag=null;this.walk=0;this.justClosed=0;this.ax=0;this.az=0;this.rush=false;this.flip=0
   const el=document.querySelector('.stick i')
   if(el){el.style.transform='';el.parentElement.style.left='';el.parentElement.style.top='';el.parentElement.classList.remove('pressed','rush')}
   document.querySelectorAll('.touchbtn.active').forEach(b=>b.classList.remove('active'))
 }
 pointerHint(){
   const active=this.active()&&this.usingMouse
   const locked=document.pointerLockElement===this.canvas
   document.documentElement.classList.toggle('aiming',active)
   const show=active&&!locked&&!this.drag&&!this.pending&&!document.hidden
   this.mouse.hidden=!show
   if(show)this.mouse.textContent=this.denied||!this.canvas.requestPointerLock?'单击锁定视角　·　受限时可按住左键拖动':'单击继续控制视角　·　P 打开菜单'
 }
 prepare(){
   clearTimeout(this.hintTimer)
   document.documentElement.classList.toggle('aiming',this.active()&&this.usingMouse)
   if(this.active()&&this.usingMouse&&!document.pointerLockElement){
     this.hintTimer=setTimeout(()=>this.pointerHint(),165)
   }else this.pointerHint()
 }
 screenChanging(){this.transient=performance.now()+980}
 screenChanged(){
   this.transient=performance.now()+490
   if(this.active()&&this.canReengage&&!document.pointerLockElement&&document.hasFocus())this.lock()
   this.prepare()
 }
 failed(serial){
   if(serial!==this.lockSerial||document.pointerLockElement===this.canvas)return
   this.pending=0;this.denied=true;this.pointerHint()
 }
 lock(){
   if(!this.usingMouse||!this.active()||document.hidden||!document.hasFocus())return
   if(document.pointerLockElement===this.canvas){this.pointerHint();return}
   if(document.pointerLockElement||!this.canvas.requestPointerLock||this.pending){this.prepare();return}
   this.canvas.focus({preventScroll:true})
   const serial=++this.lockSerial
   this.pending=serial
   this.pointerHint()
   try{
      const action=this.canvas.requestPointerLock()
      action?.catch(()=>this.failed(serial))
      setTimeout(()=>{if(this.pending===serial)this.failed(serial)},930)
   }catch{this.failed(serial)}
 }
 unlock(){
   this.reset();this.lockSerial++;this.pending=0
   clearTimeout(this.hintTimer)
   document.documentElement.classList.remove('aiming');this.mouse.hidden=true;this.canReengage=false
   if(this.locked)document.exitPointerLock?.()
 }
 set(p){this.yaw=p.yaw;this.pitch=p.pitch}
 key(e){
   const g=this.g,mode=g.ui.mode
   if(e.metaKey||e.isComposing)return
   if((e.code==='KeyV'&&!e.ctrlKey&&!e.altKey||e.altKey&&e.code==='Enter')&&!e.target.closest?.('input,textarea,select,[contenteditable]')){
     e.preventDefault()
     if(!e.repeat){if(this.active()&&!this.locked)this.lock();g.ui.expand()}
     return
   }
   if(e.altKey)return
   if(!e.repeat)g.sound.start()
   if(!this.active()){
     if(e.repeat)return
     if(mode==='guide'&&e.code==='KeyH'){g.back();return}
     if((e.code==='Space'||e.code==='Enter')&&mode==='intro'){e.preventDefault();g.begin(true);return}
     if(['KeyM','KeyJ','Tab','KeyE'].includes(e.code)&&['journal','map','mechanism','read'].includes(mode)){
       e.preventDefault()
       if(mode==='map'&&e.code==='KeyJ')g.desk.journal()
       else if(mode==='journal'&&e.code==='KeyM')g.desk.journal(true)
       else g.resume()
       return
     }
     g.desk.key(e);g.ui.key(e);return
   }
   const code=e.code
   if(e.ctrlKey&&['KeyR','KeyW','KeyA','KeyD','KeyS','KeyF','Tab'].includes(code))e.preventDefault()
   if(!/^F\d+$/.test(code))e.preventDefault()
   if(e.repeat)return
   this.keys.add(code)
   if(!mobile&&['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowRight','ArrowDown'].includes(code))this.usingMouse=true
   if(!this.locked&&['KeyW','KeyA','KeyS','KeyD','ShiftLeft','KeyF','KeyQ','KeyC','ArrowUp','ArrowLeft','ArrowRight','ArrowDown'].includes(code))this.lock()
   if(code==='Escape'){g.pause();return}
   if(code==='KeyF')g.send('light')
   if(code==='KeyQ')g.send('throw')
   if(code==='KeyR'&&!e.ctrlKey&&!e.altKey&&!e.metaKey)g.useTool()
   if(code==='KeyG')g.send('ping')
   if(code==='KeyE')this.grip(true)
   if(code==='KeyC')this.crouch=!this.crouch
   if(code==='Tab'||code==='KeyJ')g.desk.journal()
   if(code==='KeyM')g.desk.journal(true)
   if(code==='KeyH')g.ui.guide()
   if(code==='KeyP')g.pause()
 }
 down(e){
   const g=this.g;g.sound.start()
   if(!this.active())return
   let b=e.target.closest('[data-touch]')
   if(!b&&e.target!==this.canvas&&e.target!==$('touch'))return
   if(e.pointerType==='mouse'&&!b){
     this.usingMouse=true
     if(e.button===1||e.button>2){e.preventDefault();return}
     if(e.button===0&&!this.locked){
       this.drag={id:e.pointerId,x:e.clientX,y:e.clientY}
       if(!this.canvas.requestPointerLock||this.denied)try{this.canvas.setPointerCapture(e.pointerId)}catch{}
       this.lock();this.pointerHint()
     }
     if(e.button===2||e.ctrlKey&&e.button===0&&/Macintosh/.test(navigator.userAgent)){
       e.preventDefault();if(!this.locked)this.lock()
       const it=nearestOpenDoor(g.s,g.p)
       if(it)g.send('close',{id:it.id});else g.send('light')
     }
     return
   }
   if(mobile&&e.pointerType==='touch'&&this.usingMouse){this.usingMouse=false;this.unlock()}
   const left=settings.leftHanded?e.clientX>innerWidth*.57:e.clientX<innerWidth*.43
   let a=b?.dataset.touch||(left?'move':'look')
   if((a==='move'||a==='look'||a==='use')&&[...this.contacts.values()].some(c=>c.a===a))return
   e.preventDefault()
   let point={x:e.clientX,y:e.clientY,a,b}
   this.contacts.set(e.pointerId,point)
   try{e.target.setPointerCapture(e.pointerId)}catch{}
   if(a==='turn')this.flip=Math.PI
   if(a==='tool')g.useTool()
   if(a==='pause')g.pause()
   if(a==='map'||a==='notes')g.desk.journal(a==='map')
   if(a==='use')this.grip(true)
   if(a==='close'){const door=nearestOpenDoor(g.s,g.p);if(door)g.send('close',{id:door.id})}
   if(['throw','ping','light'].includes(a))g.send(a)
   if(a==='run'||a==='crouch'){
      this[a]=!this[a];b.classList.toggle('active',this[a])
      if(this[a]){const other=a==='crouch'?'run':'crouch';this[other]=false;document.querySelector('[data-touch='+other+']').classList.remove('active')}
   }
   if(a==='move'){
      let stick=document.querySelector('.stick')
      const size=stick.getBoundingClientRect().width
      point.radius=size*.35
      stick.style.left=clamp(settings.leftHanded?innerWidth-point.x:point.x,.5*size,innerWidth-.5*size)+'px';stick.style.top=clamp(point.y,.5*size,innerHeight-.5*size)+'px'
      stick.classList.add('pressed')
   }
 }
 grip(hold){
   if(hold===this.hold)return
   this.hold=hold
   if(!this.active())return
   const g=this.g
   if(hold)g.use()
   else this.latch=null
   if(g.net)g.submitInput(this.read(0))
 }
 motion(e){
   if(!this.active())return
   let dx=0,dy=0
   if(e.type==='mousemove'||e.pointerType==='mouse'){
     if(this.locked){
       dx=e.movementX;dy=e.movementY
       if(!Number.isFinite(dx)||!Number.isFinite(dy))return
       // Ignore a synthetic centre jump on acquisition only. Genuine flicks
       // thereafter must still turn, even above 320 pixels per event.
       if(performance.now()-this.lockedAt<72&&Math.max(Math.abs(dx),Math.abs(dy))>225)return
       dx=clamp(dx,-1250,1250);dy=clamp(dy,-900,900)
     }else if(this.drag&&this.drag.id===e.pointerId){
       dx=e.clientX-this.drag.x;dy=e.clientY-this.drag.y
       this.drag.x=e.clientX;this.drag.y=e.clientY
       dx*=1.77;dy*=1.77
     }
   }else{
     let c=this.contacts.get(e.pointerId)
     if(!c)return
     let x=e.clientX-c.x,y=e.clientY-c.y
     if(c.a==='move'){
       const len=Math.hypot(x,y),r=c.radius||36,k=Math.min(1,r/(len||1))
       const stick=document.querySelector('.stick')
       stick.firstChild.style.transform='translate('+x*k+'px,'+y*k+'px)'
       const power=clamp((len/r-.16)*1.32,0,1)/(len||1)
       this.ax=x*power;this.az=-y*power
       this.rush=settings.sprintPush&&!this.crouch&&len>r*(this.rush?1.26:1.58)&&this.az>.17
       stick.classList.toggle('rush',this.rush)
     }else if(c.a==='look'){
       let ratio=clamp(2250/innerWidth,1.95,4.28)
       dx=x*ratio;dy=y*ratio;c.x=e.clientX;c.y=e.clientY
     }
   }
   const mult=settings.sens*.0000226
   this.yaw=wrap(this.yaw+dx*mult);this.pitch=clamp(this.pitch+dy*mult*(settings.invert?1:-1),-1.36,1.35)
 }
 up(e){
   const c=this.contacts.get(e.pointerId)
   if(c?.a==='move'){
     this.walk=0;this.ax=0;this.az=0;this.rush=false
     const stick=document.querySelector('.stick')
     stick.firstChild.style.transform='';stick.style.left='';stick.style.top='';stick.classList.remove('pressed','rush')
   }
   if(this.drag?.id===e.pointerId){this.drag=null;this.pointerHint()}
   if(c?.a==='use')this.grip(false)
   this.contacts.delete(e.pointerId)
 }
 read(dt){
   const k=s=>this.keys.has(s),active=this.active()
   if(active&&this.wasLocked!==this.locked)this.lockChanged()
   if(active){
     if(this.flip>0){const a=Math.min(this.flip,dt*16.4);this.flip-=a;this.yaw=wrap(this.yaw+a)}
     this.yaw=wrap(this.yaw+(k('ArrowRight')-k('ArrowLeft'))*dt*2.15)
     this.pitch=clamp(this.pitch+(k('ArrowUp')-k('ArrowDown'))*dt*1.57,-1.36,1.35)
   }
   let mask=(k('KeyW')?K.FORWARD:0)|(k('KeyA')?K.LEFT:0)|(k('KeyD')?K.RIGHT:0)|(k('KeyS')?K.BACK:0)|(this.run||this.rush||k('ShiftLeft')||k('ShiftRight')?K.RUN:0)|(k('ControlLeft')||k('ControlRight')||this.crouch?K.CROUCH:0)|(this.hold?K.HOLD:0)|this.walk
   return {mask:active?mask:0,yaw:this.yaw,pitch:this.pitch,...(active&&(this.ax||this.az)?{ax:this.ax,az:this.az}:{})}
 }
}
