import {present,caseLights} from './cases.js'
import {isOpen} from './layout.js'
import * as T from 'three'
import {makeBuilding} from './scene/index.js'
import {LightRig} from './scene/light.js'
import {Occlusion} from './scene/visibility.js'
import {Air} from './scene/air.js'
import {Finish} from './scene/post.js'
import {Hand,loadGlove} from './scene/hand.js'
import {v,HALF,PI} from './scene/builder.js'
import {createGhost,createSurvivor} from './characters.js'
import {ground,RISE,clamp,wrap,range,beds,items,byId,onStair} from './layout.js'

const ease=(cur,to,k,dt)=>cur+(to-cur)*(1-Math.exp(-dt*k))
const slide=x=>x*x*(3-2*x)
const cap=(x,max=1)=>Math.min(max,Math.max(0,x))
function setWorldData(b){
 for(const m of b.stat.children){
   const bb=m.geometry.boundingBox
   m.userData.only=bb.max.y<RISE-.082?0:bb.min.y>=RISE-.04?1:-1
   m.userData.box=bb
 }
}
function glints(scene,b,air){
 const out=[]
 for(const it of items){
   if(!['document','collect','tape','supply'].includes(it.kind))continue
   const sp=new T.Sprite(new T.SpriteMaterial({map:air.tex,transparent:true,depthWrite:false,opacity:0,blending:T.AdditiveBlending,color:it.kind==='supply'?0xffc480:it.kind==='collect'?0xffcb93:0xffeed7}))
   sp.position.set(it.x,ground(it)+it.h+(it.kind==='supply'?.121:.049),it.z)
   scene.add(sp)
   out.push({sp,it,shift:Math.random()*6.4})
 }
 return out
}
export class Stage{
 constructor(canvas,settings){
   this.settings=settings
   const r=this.r=new T.WebGLRenderer({canvas,powerPreference:'high-performance',antialias:false,stencil:false,alpha:false,depth:true})
   r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;r.shadowMap.autoUpdate=false
   r.info.autoReset=false
   this.cam=new T.PerspectiveCamera(68,innerWidth/innerHeight,.045,46)
   this.scene=new T.Scene()
   this.scene.background=new T.Color(0x132023)
   this.scene.fog=new T.FogExp2(0x203135,.049)
   this.finish=new Finish(r,this.cam)
   this.sight=new Occlusion();this.party=new Map()
   this.scale=1;this.quality='high';this.frame=0;this.lastReflect=-10
   this.smoothMs=0
   this.reset()
   this.resize()
 }
 async load(progress){
   const [room,glove]=await Promise.all([makeBuilding(progress),loadGlove().catch(()=>null)])
   this.b=room
   const {b,scene}=this
   scene.add(b.stat,b.movers)
   setWorldData(b)
   const rig=this.rig=new LightRig(this.r,b,scene)
   this.air=new Air(scene,b,this.finish)
   this.glints=glints(scene,b,this.air)
   this.hand=new Hand(b,glove)
   progress(.88)
   this.role=1;this.nurse=createGhost(1)
   rig.attach(this.nurse.root);scene.add(this.nurse.root)
   this.nurse.contact=this.air.contact(this.nurse.root,1.27)
   await this.nurse.ready
   this.resize()
   progress(.91)
   await this.r.compileAsync(scene,this.cam)
   progress(.957)
 }
 async cast(s,localId){
   this.reset()
   if(this.role!==s.chapter){
     const old=this.nurse
     this.role=s.chapter
     this.nurse=createGhost(this.role)
     this.rig.attach(this.nurse.root);this.scene.add(this.nurse.root)
     this.nurse.contact=this.air.contact(this.nurse.root,1.27)
     old.contact.geometry.dispose();old.contact.material.dispose();old.dispose()
     await this.nurse.ready
   }
   for(let [i,m] of this.party)if(!s.players.some(q=>q.id===i&&q.id!==localId)){
     this.party.delete(i);m.contact.geometry.dispose();m.contact.material.dispose();m.dispose()
   }
   for(const q of s.players){
     if(q.id===localId||this.party.has(q.id))continue
     let model=createSurvivor(q.id)
     this.rig.attach(model.root);this.scene.add(model.root)
     model.contact=this.air.contact(model.root,1.045)
     this.party.set(q.id,model)
     await model.ready
   }
 }
 reset(){
   this.move=0;this.eye=1.623;this.phase=0;this.yaw0=0;this.lastPitch=0;this.previousSeat=-1
   this.follow=v(0,0,-1);this.danger=0;this.fov=68;this.shock=0;this.storm=-50;this.flick=-50;this.bulb=-50;this.burst=0
   this.prevTime=-1;this.cross=-100;this.rattle=-100;this.shadow=-100;this.rattleAt=null;this.kick=-10;this.animTime=0;this.force=true
   this.perf=0;this.frames=0;this.warmup=this.pre==='low'?14:56;this.stableSamples=0
   this.b?.night?.reset()
   this.lastFloor=-1;this.lastReflect=-3;this.black=0;this.glimmer=0
 }
 effect(what,t,at=null){
   if(what==='bulb'){this.bulb=t;this.burst=at}
   if(what==='rattle'){this.rattleAt=at;this.rattle=t}
   if(what==='shadow')this.shadow=t
   if(what==='cross')this.cross=t
   if(what==='storm')this.storm=t
   if(['cross','knock','shiver','lastBell','switch','shadow'].includes(what))this.flick=t
   if(what==='caught'||what==='shake')this.kick=t
 }
 resize(){
   if(this.pre!==this.settings.quality){
     this.pre=this.settings.quality;this.scale=1;this.warmup=this.pre==='low'?14:60
     this.frames=0;this.perf=0;this.stableSamples=0
     this.quality=this.pre==='auto'?(innerWidth<950?'mid':'high'):this.pre
   }
   const high=this.quality==='high',low=this.quality==='low'
   const w=innerWidth||1280,h=innerHeight||720,ratio=Math.min(window.devicePixelRatio||1,high?1.6:1.16,Math.sqrt((high?2390000:low?689000:1410000)/(w*h)))*this.scale
   this.floorScale=Math.min(1,Math.max(.71,286/(Math.min(w,h)*ratio/this.scale)))
   this.maxW=Math.floor(w*ratio);this.maxH=Math.floor(h*ratio)
   this.r.setSize(this.maxW,this.maxH,false)
   this.cam.aspect=w/h;this.cam.updateProjectionMatrix()
   this.finish.resize(this.maxW,this.maxH)
   this.finish.u.low.value=low?1:0
   if(this.rig){
     let shadow=this.rig.flash.shadow,d=high?1280:low?512:896
     shadow.mapSize.set(d,d);shadow.radius=low?1.22:2.09
     this.r.shadowMap.needsUpdate=true
   }
   this.lastReflect=-5;this.force=true
 }
 adapt(dt){
   const budget=this.pre==='low'
   if((!budget&&this.pre!=='auto')||dt<=0||dt>.25)return
   if(this.warmup>0){this.warmup--;return}
   this.perf+=dt;this.frames++
   if(this.perf<(budget?1.51:2.1)||this.frames<12)return
   const ms=this.smoothMs=this.perf*1000/this.frames
   this.frames=0;this.perf=0
   if(budget){
     // The 3-D drawing buffer can contract on a hot or slow phone while
     // the HUD, touch hit areas and journal always keep their native size.
     const old=this.scale
     this.stableSamples=ms<22?this.stableSamples+1:0
     if(ms>35)this.scale=Math.max(this.floorScale,old*(ms>52?.77:.9))
     else if(this.stableSamples>=3)this.scale=Math.min(1,old+.085)
     if(old!==this.scale){
       this.stableSamples=0;this.warmup=12;this.resize()
     }
     return
   }
   if(ms>30||ms>24&&this.quality==='high'){
     if(this.scale>.76)this.scale=Math.max(.7,this.scale*.84)
     else if(this.quality==='high'){this.quality='mid';this.scale=.879}
     else if(this.quality==='mid'){this.quality='low';this.scale=.95}
     else return
   }else if(ms<18.3&&this.scale<1){this.scale=Math.min(1,this.scale+.06)}
   else return
   this.warmup=35;this.resize()
 }
 updateCamera(s,p,dt,t){
   const {cam,settings:is}=this,g=s.ghost
   const attack=g.mode==='attack'&&g.target===p.id
   const lunge=attack?cap(g.attack):0
   const trapped=p.captured>=0
   if(this.previousSeat!==p.captured){this.force=true;this.previousSeat=p.captured}
   this.move=ease(this.move,p.speed||0,12,dt)
   this.eye=ease(this.eye,trapped?1.23:p.hiding?1.726:p.crouch?1.012:1.624,13,dt)
   const moving=cap(this.move*.381),run=cap(.48*(this.move-2.38))
   let steady=!is.bob||attack||trapped||p.hiding
   const amount=steady?0:moving
   this.phase+=dt*(4.73+this.move*1.435)
   const sway=Math.sin(this.phase)*.018*amount
   const breath=Math.sin(t*(p.stamina<.22?3.82:1.95))
   const hop=amount*((.016+run*.012)*Math.sin(2*this.phase-.308)-.006)
   let pitch=p.pitch+(steady?0:breath*.00195+hop*.139),yaw=p.yaw,roll=sway*.34
   let height=ground(p)+this.eye+(steady?0:breath*.0053)+hop
   let fov=is.fov-7+run*3.91+clamp((1.05-cam.aspect)*35,0,21)
   if(attack){
      const turn=is.gentle?0:slide(cap(lunge*5.7+.125))
      yaw+=wrap(Math.atan2(g.x-p.x,p.z-g.z)-yaw)*turn
      pitch+=(.282-.079*slide(lunge)-pitch)*turn
      height+=(ground(p)+1.65-height)*turn
      fov+=(57-fov)*turn
   }
   if(p.hiding){
     const a=PI-byId(p.hiding).rot
     yaw=a+clamp(wrap(yaw-a),-.936,.936)
     pitch=clamp(pitch,-.35,.31)
   }
   const jitter=is.gentle?0:cap(1-(t-this.kick)*1.21)
   yaw+=Math.sin(t*81.304)*jitter*.017;roll+=Math.sin(t*53.9)*jitter*.052
   pitch+=Math.cos(t*74.67)*jitter*.019
   this.fov=ease(this.fov,fov,10,dt)
   if(Math.abs(cam.fov-this.fov)>.011){cam.fov=this.fov;cam.updateProjectionMatrix()}
   cam.position.set(p.x+sway*Math.cos(yaw),height,p.z+sway*Math.sin(yaw))
   cam.rotation.set(pitch,-yaw,roll,'YXZ')
   cam.updateMatrixWorld(true)
   let dir=cam.getWorldDirection(v())
   this.dx=wrap(yaw-this.yaw0);this.yaw0=yaw
   this.follow.lerp(dir,this.force||Math.abs(this.dx)>1.9?1:1-Math.exp(-dt*14.7)).normalize()
   if(this.follow.dot(dir)<.82)this.follow.copy(dir)
   this.aim=dir
   this.activeAttack=attack
   this.lunge=lunge
   const danger=g.mode==='hunt'&&g.target===p.id?.646:attack?1:g.mode==='rush'?.38*cap(1-range(p,g)/24):0
   this.danger=ease(this.danger,danger,2.67,dt)
   let u=this.finish.u
   u.clock.value=t;u.adrenaline.value=is.gentle?0:Math.max(lunge,.21*this.danger)
   u.danger.value=this.danger*(.88+.12*Math.sin(10.5*t))
   u.exposure.value=Math.pow(is.brightness*.01,1.805)
   u.black.value=cap(this.black)
   u.hide.value=p.hiding?1:0
 }
 entities(s,p,dt,t){
   const {rig,nurse,cam}=this
   const g=s.ghost,root=nurse.root
   const show=t-this.cross
   const crossing=show>=0&&show<1.74&&g.mode==='asleep'
   root.visible=crossing||g.mode!=='asleep'&&(g.mode!=='stun'||g.until-s.t<3)&&range(g,p)<(this.quality==='low'?23:34)
   const attack=this.activeAttack
   if(root.visible&&!attack&&!crossing&&this.lastFloor===g.f&&this.sight.around(g,1.26,range(g,p)))root.visible=false
   this.liveShadow=root.visible
   if(root.visible){
     const key=g.mode==='check'?'walk':g.mode==='rush'?'hunt':g.mode
     let x=g.x,y=ground(g),z=g.z,yaw=g.yaw
     if(crossing){x=3.51-show*4.25;y=0;z=-4.67;yaw=-HALF+.14}
     if(attack){
       yaw=Math.atan2(p.x-x,z-p.z)
       const dist=.992-.083*slide(this.lunge)
       x=p.x-Math.sin(yaw)*dist;z=p.z+Math.cos(yaw)*dist
       y=ground(p)
     }
     root.position.set(x,y,z);root.rotation.y=PI-yaw
     nurse.animate(t,{mode:crossing?'walk':key,speed:crossing?1.86:g.speed,attack:g.attack})
     const rim=rig.rim
     const f=attack?.735:.6
     rim.position.set(x+Math.sin(yaw)*f,y+(attack?1.69:1.956),z-Math.cos(yaw)*f)
     rim.color.set(attack?0xffd3b4:0xbadadd)
     rim.intensity=attack?.426:crossing?.32:g.mode==='hunt'?.315:.177
   }else rig.rim.intensity=0
   for(let m of rig.mates)m.intensity=0
   let index=0
   for(let q of s.players){
     if(q.id===p.id)continue
     const actor=this.party.get(q.id)
     if(!actor)continue
     const dist=range(q,p)
     actor.root.visible=!!(q.online&&!q.hiding&&dist>.34&&dist<(this.quality==='low'?23:34))
     if(!actor.root.visible)continue
     if(this.lastFloor===q.f&&this.sight.around(q,1.06,dist)){actor.root.visible=false;continue}
     this.liveShadow||=dist<15
     const tied=q.captured>=0
     const y=ground(q)
     actor.root.position.set(q.x,y,q.z)
     actor.root.rotation.y=tied?beds[q.captured].rot:PI-q.yaw
     actor.animate(t,{speed:q.speed,pitch:q.pitch,crouch:q.crouch,light:q.light,mode:tied?'trapped':q.help>=0?'rescue':'normal'})
     if(q.light&&dist<15&&q.f===p.f&&index<rig.mates.length){
       const light=rig.mates[index++]
       const dir=actor.flashlight.getWorldDirection(v())
       actor.flashlight.getWorldPosition(light.position)
       light.position.addScaledVector(dir,.086)
       light.target.position.copy(light.position).add(dir)
       light.intensity=4.82
     }
   }
 }
 building(s,p,dt,t){
   const {b,rig,cam}=this,g=s.ghost
   const groundLevel=ground(p)
   const level=groundLevel<.15?0:groundLevel>RISE-.15?1:-1
   const ux=Math.abs(p.x),stair=(Math.abs(ux-16.5)<4.6||Math.abs(ux-55.5)<4.6)&&Math.abs(p.z)<7.4
   const cx=Math.floor(p.x*10),cz=Math.floor(p.z*10),low=this.quality==='low'
   if(this.force||this.lastFloor!==level||stair!==this.stair||this.cx!==cx||this.cz!==cz||this.cullQuality!==this.quality){
     this.cx=cx;this.cz=cz;this.cullQuality=this.quality
     const radius=low?21:32,rr=radius*radius
     const view=this.sight,lod=low?4.9:this.quality==='high'?12.5:8.2
     view.update(p,stair?-1:level,radius)
     for(let o of b.stat.children){
       const q=o.userData
       const box=q.box
       const x=clamp(p.x,box.min.x,box.max.x)-p.x,z=clamp(p.z,box.min.z,box.max.z)-p.z
       const dist2=x*x+z*z
       o.visible=(stair||level===-1||q.only===-1||q.only===level)&&dist2<rr&&!view.box(box,Math.sqrt(dist2))
       if(o.visible&&q.detail){
         const d=q.detail
         d.far=dist2>(lod+(d.far?-.43:.43))**2
         o.geometry.setDrawRange(d.far?d.high:0,d.far?d.low:d.high)
       }
     }
     for(const a of b.swing){
       const d=range(a.d,p)
       a.base.visible=(stair||a.d.f===level)&&d<radius&&!view.around(a.d,a.d.width+.08,d)
     }
     this.lastFloor=level;this.stair=stair
   }
   for(const {d,pivot,base} of b.swing){
     if(!base.visible)continue
     const a=isOpen(s.doorMask,d.index)?HALF*1.05:0
     pivot.rotation.y=this.force?a:ease(pivot.rotation.y,a,7.5,dt)
     const h=t-this.rattle
     if(!a&&h>=0&&h<.94&&this.rattleAt&&range(this.rattleAt,d)<.42&&!this.settings.gentle)
       pivot.rotation.y=.038*Math.sin(h*44.8)*Math.exp(-2.4*h)
   }
   const roll=t-this.shadow
   for(let {base,q} of b.wheels){
      base.visible=(stair||q.f===level)&&range(p,q)<22&&!this.sight.around(q,1.02,range(p,q))
      const wave=roll<3.6&&!this.settings.gentle?Math.sin(PI*cap(roll/3.6))**2:0
      const d=.234*wave*(1+.051*Math.cos(roll*5))
      base.position.x=q.x+Math.sin(q.rot)*d
      base.position.z=q.z+Math.cos(q.rot)*d
      base.rotation.y=q.rot-.148*wave
      base.rotation.z=.013*wave*Math.cos(roll*9)
   }
   b.equipment.update(s,p,this.sight,low)
   const k=b.interact,m=b.materials
   k.films.visible=s.chapter===1&&!s.films&&range(byId('films'),p)<19;k.fuse.visible=s.chapter===1&&!s.fuse&&range(byId('fuse'),p)<19;k.viewer.visible=s.chapter===1&&s.filmRead
   for(const {it,g} of b.loot)g.visible=present(s,it)&&range(it,p)<19&&it.f===p.f
   const gates=caseLights(s)
   for(const {panel,chapter} of b.indicators){panel.visible=s.chapter===chapter;panel.position.y=1.116+(s.gate?slide(cap(1-(s.gate-s.t)/4.2))*2.51:0)}
   k.exit.position.y=s.gate?slide(cap(1-(s.gate-s.t)/4.2))*2.51:0
   for(let i=0;i<3;i++){
     k['gate'+i].material=gates[i][1]?m.lampGreen:m.lampRed
     k['bulb'+i].material=!s.power?m.lampOff:s.rules.order.indexOf(i)<s.answered?m.lampGreen:m.lampRed
   }
   for(let {it,sp,shift} of this.glints){
     let near=range(it,p)
     sp.visible=(present(s,it)&&near<6.7&&near>1.18&&p.f===it.f&&!s[it.id]&&!s.docs.includes(it.id))
     if(sp.visible){
       let v=cap((Math.cos(t*1.613+shift)-.956)*22.7272)
       sp.material.opacity=it.kind==='supply'?.13+v*.72:v*.64
       sp.scale.setScalar((it.kind==='supply'?.147:.108)+v*.119)
     }
   }
   const f=t-this.flick,h=t-this.storm,red=this.settings.gentle
   let flicker=1+.014*Math.sin(t*6.8)*Math.cos(t*18.38),thunder=0
   if(!red){
     if(f<1.19)flicker*=clamp(.79+.485*Math.sin(14.13*f)*Math.cos(8*f)-.42*Math.exp(-2*f),.083,1.15)
     if(h<1.82)thunder=cap(2.77*Math.exp(-h*5)+.94*Math.exp(-Math.abs(h-.39)*13),1.74)
   }
   const pulse=red?0:this.burst*Math.exp(-Math.max(t-this.bulb,0)*12)
   if(pulse>.001)thunder+=pulse*.97
   b.night.update(s,p,t,dt,low,red)
   rig.ambient(t,s.power,flicker,thunder)
   const light=rig.flash
   const active=p.light&&p.captured<0&&!p.hiding
   light.position.set(.115,-.082,-.038).applyQuaternion(cam.quaternion).add(cam.position)
   light.target.position.copy(cam.position).addScaledVector(this.follow,3.785)
   let intensity=active?26.3*(this.activeAttack?.056:1)*(red?1:cap(.8+.2*flicker,1)):0
   light.intensity=intensity+Math.max(0,pulse-.002)*112
   this.air.update(t,active?1:0,flicker,thunder,this.maxH,this.quality==='low')
 }
 draw(s,p,delta,opts={}){
   if(!p||!this.nurse)return
   const {r,cam,rig,finish}=this
   r.info.reset()
   const dt=clamp(delta,.0001,.105)
   if(!opts.fixed)this.adapt(delta)
   this.animTime=opts.time??(this.animTime+dt)
   const t=this.animTime
   this.updateCamera(s,p,dt,t)
   this.building(s,p,dt,t)
   this.entities(s,p,dt,t)
   const low=this.quality==='low',high=this.quality==='high'
   if(this.force||this.doorStamp!==s.doorMask){this.doorStamp=s.doorMask;this.swingTime=t}
   const quiet=low&&!this.liveShadow&&this.move<.04&&t-this.swingTime>.7&&t-this.rattle>.96
   const reuse=low&&quiet&&this.lastBeam&&this.lastBeam.dot(this.follow)>.99996&&this.lastLamp.distanceToSquared(rig.flash.position)<.00015&&t-this.lampTime<.163
   if(rig.flash.intensity>0&&(this.force||!this.litFrame||!low||!reuse&&this.frame%2===0)){
     r.shadowMap.needsUpdate=true
     if(low){
       ;(this.lastBeam??=v()).copy(this.follow)
       ;(this.lastLamp??=v()).copy(rig.flash.position)
       this.lampTime=t
     }
   }
   this.litFrame=rig.flash.intensity>0
   const reflect=high&&this.lastFloor!==-1&&!this.stair&&!this.activeAttack&&p.pitch<.659
   if(reflect&&(this.force||t-this.lastReflect>.036||Math.abs(this.dx)>.04||this.lastR!==this.lastFloor||opts.fixed)){
      rig.reflect(cam,RISE*this.lastFloor,this.maxW,this.maxH)
      this.lastReflect=t;this.lastR=this.lastFloor
   }else if(!reflect){rig.U.hShine.value=0;this.lastReflect=-3}
   r.setRenderTarget(finish.src)
   r.render(this.scene,cam)
   if(!opts.noHand)this.hand.draw(r,cam,t,p,this.move,this.phase,this.activeAttack,dt,this.settings.bob,this.dx,s.power?1:0)
   finish.output(cam,this.air)
   this.frame++;this.force=false
 }
 project(x,y,z){
    const m=v(x,y,z).project(this.cam)
    return {x:(m.x+1)*.5,y:(1-m.y)*.5,visible:m.z>0&&m.z<1&&Math.abs(m.x)<1&&Math.abs(m.y)<1}
 }
}
