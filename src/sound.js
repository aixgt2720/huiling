import {clear,clamp,range,wrap,ground,onStair,planar} from './layout.js'
import {pathTo} from './path.js'
import {soundBytes,discardAudio} from './assets.js'
const LOOPS=['ward','title','hunt','seep']
const SOUNDS=['title','ward','hunt','stinger','breath','step','bell','creak','thunder','bang','step2','step3','stair','stair2','stair3','ghoststep1','ghoststep2','ghoststep3','marble','strap','tired','phone','wheels','valve','relay','reel','seep','bulb','timer','latchwood','fracture','ratchet','booties']
export class Soundscape{
 constructor(settings){
   this.settings=settings;this.loaded={};this.loops={};this.mode='title'
   this.nextStep={};this.nextPulse=0;this.duck=0;this.thunderAt=13;this.gStep=0;this.history={};this.pant=0;this.was=false
 }
 start(){
   if(!window.AudioContext&&!window.webkitAudioContext)return
   if(!this.ctx){
     let ctx=this.ctx=new (window.AudioContext||window.webkitAudioContext)()
     const master=this.master=ctx.createGain(), limiter=ctx.createDynamicsCompressor()
     limiter.threshold.value=-9;limiter.knee.value=5;limiter.ratio.value=9;limiter.attack.value=.003;limiter.release.value=.19
     master.connect(limiter).connect(ctx.destination)
     const room=this.wet=ctx.createConvolver(),decay=ctx.createBuffer(2,ctx.sampleRate*1.38,ctx.sampleRate)
     for(let ch=0;ch<2;ch++){let f=decay.getChannelData(ch);for(let i=0;i<f.length;i++)f[i]=(2*Math.random()-1)*Math.pow(1-i/f.length,3.4)}
     room.buffer=decay
     const mix=ctx.createGain();mix.gain.value=.185;room.connect(mix).connect(master)
     this.updateMaster()
     const noise=this.noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
     let buf=noise.getChannelData(0)
     for(let i=0;i<buf.length;i++)buf[i]=Math.random()*2-1
     // A click straight through the title screen should not put an unused
     // music loop ahead of the scene or the footsteps on slower links.
     this.foley=Promise.all(SOUNDS.filter(name=>!LOOPS.includes(name)).map(name=>this.load(name)))
     this.titleTimer=setTimeout(()=>{this.canPlayTitle=true;this.setMode(this.mode)},1000)
     this.scoreTimer=setTimeout(()=>this.score(),4700)
     if(this.mode==='play')this.score()
   }
   if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{})
 }
 score(){
   if(!this.ctx||this.scoreReady)return
   this.scoreReady=Promise.all([this.foley,this.load('ward'),this.load('hunt'),this.load('seep')])
   this.scoreReady.then(()=>{discardAudio();this.setMode(this.mode)})
 }
 async load(name){
   try{
    const bytes=await soundBytes('sound/'+name+'.mp3')
    const ctx=this.ctx,b=this.loaded[name]=await ctx.decodeAudioData(bytes)
    if(LOOPS.includes(name)){
      const node=ctx.createBufferSource(),g=ctx.createGain()
      node.buffer=b;node.loop=true;g.gain.value=0
      node.connect(g).connect(this.master)
      node.start();this.loops[name]=g
      this.setMode(this.mode)
    }
   }catch{}
 }
 setMode(mode){
    this.mode=mode
    if(!this.ctx)return
    if((mode==='title'||mode==='end')&&this.canPlayTitle&&!this.titleLoad)this.titleLoad=this.load('title')
    if(mode==='play')this.score()
    let gains=mode==='title'?{title:.38}:mode==='pause'?{ward:.095}:mode==='end'?{title:.26}:mode==='intro'?{ward:.24}:{ward:.255}
    for(let key of LOOPS)this.ramp(key,gains[key]||0,.44)
 }
 ramp(k,n,t=.13){
   let gain=this.loops[k]?.gain
   if(!gain||!this.ctx)return
   const volume=k==='ward'||k==='seep'?1:this.settings.music/100
   let target=n*volume
   if(Math.abs((this.loops[k].target??-10)-target)<.001)return
   this.loops[k].target=target
   gain.setTargetAtTime(target,this.ctx.currentTime,t)
 }
 updateMaster(){
   if(!this.ctx)return
   const v=this.settings.muted||document.hidden?0:this.settings.volume/100
   this.master.gain.setTargetAtTime(v,this.ctx.currentTime,.03)
   this.setMode(this.mode)
 }
 route(source,amp,pan=0,filter=18500,wet=true){
   let c=this.ctx,stage=source
   if(filter<18000){
     let lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=filter
     stage=stage.connect(lp)
   }
   let gain=c.createGain()
   gain.gain.value=amp;stage.connect(gain)
   if(wet)gain.connect(this.wet)
   if(typeof pan==='object'&&c.createPanner){
     const node=c.createPanner()
     node.panningModel='HRTF';node.rolloffFactor=0
     if(node.positionX){node.positionX.value=pan.x;node.positionZ.value=pan.z;node.positionY.value=pan.y}
     else node.setPosition(pan.x,pan.y,pan.z)
     gain.connect(node).connect(this.master)
   }else if(c.createStereoPanner){
     if(typeof pan==='object')pan=pan.x
     const stereo=c.createStereoPanner()
     stereo.pan.value=clamp(pan,-1,1);gain.connect(stereo).connect(this.master)
   }else gain.connect(this.master)
   return gain
 }
 play(name,volume=.5,rate=1,pan=0,filter=19000,delay=0){
   if(!this.ctx||!this.loaded[name])return
   const c=this.ctx,source=c.createBufferSource()
   source.buffer=this.loaded[name];source.playbackRate.value=rate
   this.route(source,volume,pan,filter)
   source.start(c.currentTime+delay)
 }
 // Short non-musical foley: mechanical snaps, coil chatter, pulse, glass and radio static.
 strike(freq,finish,duration,amp,lag=0,noise=false,pan=0){
   if(!this.ctx)return
   let c=this.ctx,t=c.currentTime+lag
   const s=noise?c.createBufferSource():c.createOscillator()
   let base=s
   if(noise){
     s.buffer=this.noise;s.loop=true
     const b=c.createBiquadFilter();b.type='bandpass';b.Q.value=noise===true?1:noise
     base=s.connect(b)
   }
   base.frequency.setValueAtTime(freq,t)
   base.frequency.exponentialRampToValueAtTime(finish,t+duration)
   let g=this.route(base,0,pan,19000,!!noise)
   g.gain.setValueAtTime(.0001,t)
   g.gain.exponentialRampToValueAtTime(amp,t+Math.min(duration*.14,.009))
   g.gain.exponentialRampToValueAtTime(.0001,t+duration)
   s.start(t);s.stop(t+duration+.03)
 }
 at(p,q,s){
   if(!q||!p||q.x==null)return [1,0,18700]
   let d=range(p,q),ang=Math.atan2(q.x-p.x,p.z-q.z)-p.yaw
   let wall=s&&!clear(p,q,s.doorMask,2.18)
   return [(wall?.49:1)/(1+(d/5.8)**1.8),Math.sin(ang)*.83,wall?1060:16500]
 }
 fx(key,p,event,s){
   if(!this.ctx)return
   const [v,a,lp]=this.at(p,event,s)
   const play=(n,g,r=1,d=0)=>this.play(n,g*v,r,a,lp,d)
   const strike=(f,to,d,g,t=0,n=true)=>this.strike(f,to,d,g*v,t,n,a)
   switch(key){
     case 'ui':strike(4100,830,.06,.074);strike(410,124,.053,.056);break
     case 'select':strike(2261,591,.16,.135);strike(305,75,.17,.068,.06,false);break
     case 'bulb':play('bulb',.71,1);strike(5700,540,.29,.082,.035,1.85);break
     case 'timer':play('timer',.56,.965);break
     case 'latchwood':play('latchwood',.62,.88);break
     case 'fracture':play('fracture',.67,.69);play('bang',.31,.74,.04);break
     case 'ratchet':play('ratchet',.58);break
     case 'booties':play('booties',.54);break
     case 'valve':play('valve',.7,.86+Math.random()*.26);break
     case 'drain':play('valve',.71,.81);play('bang',.43,.54,.72);strike(76,35,2.46,.39,.43,false);strike(710,170,2.3,.36,.66);break
     case 'relay':play('relay',.61,.96+Math.random()*.12);break
     case 'reel':play('reel',.61,.98);break
     case 'ping':strike(1450,1150,.17,.1,0,false);break
     case 'paper':strike(3800,480,.31,.16);strike(1200,5300,.195,.14,.084);break
     case 'switch':strike(2300,990,.085,.24);strike(920,175,.091,.24,.04);break
     case 'creak':play('creak',.48,.87+Math.random()*.25);break
     case 'locker':play('creak',.38,1.36);strike(430,50,.28,.48,.15);break
     case 'close':play('bang',.29,1.24,.08);break
     case 'bang':case 'slam':play('bang',.69,.86);break
     case 'rattle':play('bang',.5,1.55);strike(1600,160,.3,.41,.2);break
     case 'bell':play('bell',.68);break
     case 'tape':strike(1100,480,.83,.28,0,3);strike(1600,2300,1.22,.1,.32);break
     case 'marble':play('marble',.56,.99,.23);break
     case 'break':strike(42,27,.82,.4,0,false);play('bang',.67,.67);strike(2100,90,.29,.37);break
     case 'short':for(let i=0;i<6;i++)strike(4650,550,.185,.39,i*.053);play('bang',.4,1.71);break
     case 'deny':strike(210,85,.37,.25,.04,false);strike(640,320,.38,.25);break
     case 'found':strike(3600,1264,.15,.13);play('bell',.21,1.52);break
     case 'unlock':play('creak',.57,.57);strike(260,45,1.98,.57,.38,2);play('bang',.39,.73,1.4);break
     case 'clasp':
       play('strap',.32,1.41);strike(3100,1540,.076,.225,.126,1.48);strike(266,78,.13,.073,.157,false)
       break
     case 'snap':
       play('strap',.55,.76);strike(2315,476,.17,.44,.08,1.12);strike(440,130,.16,.111,.12,false);play('bang',.29,1.66,.164)
       break
     case 'tug':play('strap',.49,.92+Math.random()*.2);strike(281,88,.23,.17,.03,false);break
   }
 }
 alert(p,e,s){
   if(!this.ctx)return
   const [v,pan,lp]=this.at(p,e,s)
   this.play('bell',v*.48,1.18,pan,lp,0)
   this.play('bell',v*.21,.72,pan,lp,.139)
   this.strike(147,46,.58,.168*v,.064,false,pan)
   this.response=this.ctx.currentTime+10.3
   this.gStep=this.ctx.currentTime+.19;this.gait=0;this.lastRange=null
 }
 // Indirect sound travels round a doorway or staircase.
 acoustic(s,p,g,urgent){
    const direct=range(g,p),hz=ground(g)-ground(p)-.89
    const blocked=!clear(p,g,s.doorMask,1.62)
    let spot=g,d=direct
    if(blocked&&direct>.68&&direct<29){
      const nodes=pathTo(p,g)
      if(nodes.length){
        let route=0,prev=p
        for(const a of nodes){route+=range(prev,a);prev=a}
        route+=range(prev,g)
        d=Math.max(d,route*.777+direct*.223)
        spot=nodes.find(a=>planar(p,a)>1.3)||g
      }
    }
    const ang=wrap(Math.atan2(spot.x-p.x,p.z-spot.z)-p.yaw)
    const dir={x:Math.sin(ang),y:clamp(hz/Math.max(2,d),-.48,.76),z:-Math.cos(ang)}
    let k=urgent?1/(1+Math.pow(d/8.5,1.57)):1/(1+Math.pow(d/5.65,1.97))
    const floor=s.ghost.f!==p.f
    let lp=blocked?floor?810:1500:Math.max(4500,15500-d*534)
    k*=blocked?(urgent?.76:.51):1
    return {angle:ang,d,dir,lp,volume:k}
 }
 foot(s,p,g,urgent,t){
    const {d,angle,dir,lp,volume:k}=this.acoustic(s,p,g,urgent)
    const fast=g.mode==='hunt'||g.mode==='rush'
    this.gait=((this.gait||0)+1)%2
    const delta=this.gait?.048:-.025
    const amp=(fast?1.03:.70)*k*(this.gait?.9:1.05)
    const falling=onStair(g.x,g.z)
    this.play(this.sample('ghoststep',-1),amp,.937+delta+Math.random()*.105,dir,lp)
    if(falling)this.play(this.sample('stair','gs'),amp*.58,.86,dir,lp,.013)
    this.strike(this.gait?102:115,32,fast?.205:.283,amp*.126,.012,false,Math.sin(angle)*.55)
    if(this.gait&&Math.random()<(fast?.62:.387))this.play('bell',amp*.106,.67,dir,lp,.072)
    const urgency=clamp(1-d/25,0,1)
    const gap=fast?.351-.103*urgency:g.mode==='check'?.416:.651
    this.gStep=t+gap*(this.gait?.92:1.08)
    this.lastRange={d,t,volume:k,lp,angle}
 }
 shock(){
   if(!this.ctx)return
   this.duck=this.ctx.currentTime+2.5;this.ramp('hunt',0,.026);this.ramp('ward',.044,.045)
   this.play('stinger',this.settings.gentle?.36:.69)
   this.play('bang',.28,.7,0,10800,.02)
   this.strike(96,28,.84,.26,.02)
 }
 sample(group,id){
   let last=this.history[id]||1,c=(last+Math.floor(Math.random()*2))%3+1
   this.history[id]=c
   return group+(c===1&&group!=='ghoststep'?'':c)
 }
 update(s,p,others){
   if(!this.ctx||this.mode!=='play'||!p)return
   const t=this.ctx.currentTime,g=s.ghost,d=range(g,p)
   let urgent=g.mode==='rush'||this.response>t&&g.mode==='hunt'
   let isPrey=g.mode==='hunt'&&g.target===p.id&&!p.hiding
   let near=g.mode==='asleep'||g.mode==='stun'||p.captured>=0?0:Math.max(0,1-d/11)
   const water=clamp((p.x-17)/12,0,1)*(p.f===1?.62:1)
   this.ramp('seep',water*(s.drained?.078:.295)*(urgent||isPrey?.42:1),.86)
   if(t>this.duck){
     this.ramp('hunt',isPrey?.353:urgent?.102+near*.155:g.mode==='hunt'?.20*near:0,isPrey?.14:.56)
     this.ramp('ward',p.hiding?.12:urgent?.163:.25,.4)
   }
   if(this.nextPulse<t&&t>this.duck&&(near>.34||p.stamina<.28||isPrey||urgent)){
     let gain=isPrey?.2:.105+.052*near
     this.strike(81,33,.245,gain);this.strike(66,35,.18,gain*.68,.143)
     this.nextPulse=t+(isPrey?.48:.89-near*.3)
   }
   for(const q of [p,...others]){
     if(q.speed<.4||q.captured>=0||q.hiding||!q.online||q.muffled>s.t)continue
     let n=this.nextStep[q.id]||0
     if(n<t){
       const [v,a,b]=p.id===q.id?[1,.065*(Math.random()-.5),18500]:this.at(p,q,s)
       let run=q.speed>3
       this.play(this.sample(onStair(q.x,q.z)?'stair':'step',q.id),(q.crouch?.115:run?.435:.295)*v,.94+Math.random()*.145,a,b)
       this.nextStep[q.id]=t+(q.crouch?.68:run?.288:.438)
     }
   }
   if(g.speed>.3&&this.gStep<t&&d<(urgent?41:18))this.foot(s,p,g,urgent,t)
   if(p.stamina<.16&&t>this.pant&&p.captured<0){this.play('tired',.25,.95);this.pant=t+6.1}
   if(!this.was&&isPrey)this.play('breath',.31,.92,Math.sin(Math.atan2(g.x-p.x,p.z-g.z)-p.yaw)*.8)
   this.was=isPrey
 }
}
