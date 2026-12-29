import {CLAMP,WEDGE,equipment,labelOf,gearAt,struggleSpan} from './supplies.js'
import {doorInReach} from './gear.js'
import {isOpen} from './layout.js'
import {objective,Route,marker} from './guide.js'
import {ground,range,roomAt,PALETTE,clamp} from './layout.js'
import {nearestOpenDoor,struggleNeedle,focusItem,cameOut,strapGauge,canStruggle} from './game.js'
import {icon,keyTag,esc} from './icons.js'
import {$,settings,mobile} from './shell.js'

const verb={supply:'拾取',needle:'打开',device:'检视',lure:'拨响',last:'接听',bell:'回铃',document:'翻看',collect:'拾取',power:'检视',viewer:'查看',tape:'听',safe:'检视',exit:'查看',hide:'藏入'}
const slot=(act,label,key=act,cls='')=>`<button type="button" class="touchbtn ${cls}" data-touch="${act}" aria-label="${label}">${icon(key,22)}${cls?`<small>${label}</small>`:''}</button>`
export class HUD{
 constructor(g){
   this.g=g;this.bar=$('hud')
   this.bar.innerHTML=`<div id="locator"></div><div id="party"></div><div id="targets"></div>
   <div id="center"></div><div id="prompt"></div><div id="hints"></div>
   <div id="workzone"><div id="message"></div><div id="brace"></div><div id="captivity"></div></div><div id="status"></div>
   <div id="vitals"><span id="pose">${icon('crouch',18)}</span><div id="energy"><i></i></div></div>
   <div id="pocket" hidden></div><div id="kitmeter" hidden></div>
   <div id="captions"></div>
   <div id="direction" hidden><div id="destfloor"></div><b id="destname"></b><span id="desthint"></span></div>
   <div id="waypoint" hidden><svg viewBox="0 0 36 36"><path d="M18 4L32 29L18 23L4 29Z" stroke="currentColor" stroke-width="1.9" fill="#17170ec9"></path></svg><small></small></div>`
   $('touch').innerHTML=`<div class="stick"><i></i><b></b><small>移动</small></div><div class="tbar">${slot('pause','暂停')}${slot('notes','笔记','book')}${slot('map','平面图')}${slot('ping','标记','spot')}</div>
   <button class="touchbtn tool" data-touch="tool" aria-label="使用道具" hidden></button>
   ${slot('turn','回身','turn','quickturn')+slot('close','关门','door','closerdoor')+slot('use','交互','hand','hand')+slot('crouch','蹲行','crouch','duck')+slot('light','手电','torch','light')+slot('throw','弹珠','mote','marble')+slot('run','疾跑','run','run')}`
   this.toolBtn=document.querySelector('.touchbtn.tool')
   this.touchStyle();this.reset()
 }
 touchStyle(){
   const root=document.documentElement
   root.classList.toggle('touch-mode',mobile)
   root.classList.toggle('swap',mobile&&!!settings.leftHanded)
   root.style.setProperty('--controls',String(settings.buttonSize/100))
   root.style.setProperty('--opacity',String(settings.buttonOpacity/100))
 }
 reset(){
   this.bar.classList.remove('captive','rescuing','has-pocket')
   this.pocketStamp='';this.meterStamp=''
   $('pocket').hidden=this.toolBtn.hidden=$('kitmeter').hidden=true
   $('touch').classList.remove('has-tool','clamped')
   this.place='';this.code='';this.held='';this.brace='';this.team=''
   this.lastStatus=0;this.opacity=0;this.since=0;this.next=0
   for(let id of ['brace','captivity','prompt','party','targets','status','message','captions','hints','locator'])$(id).innerHTML=''
   $('cover').className='';$('scare').style.opacity=0
   this.route=new Route()
   $('direction').hidden=$('waypoint').hidden=true;this.guidedUntil=0
   this.waiting=0;this.bar.hidden=true;$('touch').hidden=true
 }
 reveal(){
   this.bar.hidden=false;$('touch').hidden=!mobile
   if(settings.legend&&!mobile&&this.g.s.t<1){
     $('hints').innerHTML=[['WASD','走动'],['E','交互'],['F','手电'],['右键','关门'],['Tab','笔记'],['M','地图'],['H','手册'],['V','全屏'],['Esc','菜单']].map(([k,d])=>`<span>${keyTag(k)} ${d}</span>`).join('')
     $('hints').style.opacity=1;this.hintTime=this.g.s.t+10
   }
 }
 say(line,duration=3){
   const t=$('message');t.textContent=line;t.style.opacity=1
   this.until=performance.now()+duration*1000
 }
 caption(text,duration=2.1){
   if(!settings.subtitles)return
   $('captions').textContent='〔'+text+'〕';$('captions').style.opacity=1
   this.captionTime=performance.now()+duration*1000
 }
 scare(s,p){
   let dt=p.shock-s.t
   const enabled=!settings.gentle
   let intensity=dt>1.08&&dt<1.684&&enabled?clamp((1.684-dt)*13,0,1):0
   const a=$('scare');a.style.opacity=intensity
   if(intensity)a.style.transform='scale('+(1.01+(1.684-dt)*.35)+') translate('+(Math.sin(s.t*92)*1.48)+'%,'+(Math.sin(s.t*73)*1.6)+'%)'
   this.g.stage.black=dt>0&&(dt<=1.103||!enabled)?clamp(dt*2.58,0,1):0
 }
 refresh(s,p,t){
   if(t>this.until)$('message').style.opacity=0
   if(t>this.captionTime)$('captions').style.opacity=0
   if(s.t>this.hintTime)$('hints').style.opacity=0
   const label=roomAt(p),place=(p.f+1)+' F　'+label
   if(this.place!==place){this.place=place;this.whereTime=s.t+4;$('locator').textContent=place;$('locator').style.opacity=1}
   if(s.t>this.whereTime)$('locator').style.opacity=.0
   if(this.g.net){
     const team=s.players.filter(q=>q.id!==p.id)
     let lines=team.map(q=>`<div style="--col:${PALETTE[q.id]}"><i></i>${esc(q.name)} <span>${!q.online?'离线':q.captured>=0?'受困 · '+roomAt(q):q.hiding?'躲藏':''}</span></div>`).join('')
     if(lines!==this.team){$('party').innerHTML=lines;this.team=lines}
     this.markers(s,p)
   }
   this.scare(s,p)
   const tied=p.captured>=0,attack=s.ghost.mode==='attack'&&s.ghost.target===p.id
   const hidden=!!p.hiding
   $('cover').className=hidden?'locker':''
   const it=attack||tied?null:focusItem(s,p)
   const spot=$('center')
   spot.hidden=hidden||attack||tied||!settings.reticle
   spot.className=it?'focused':''
   let message=''
   if(it&&it.kind!=='rescue'){
      let w=verb[it.kind]
      if(it.kind==='door')w=isOpen(s.doorMask,it.index)?'关门':s.wedges?.includes(it.index)?'拔楔开门':'开门'
      if(it.kind==='supply'&&p.gear)w=p.gear===gearAt(s,it)?'已有':'换取'
      if(it.kind==='exit'&&cameOut(s))w=s.gate?s.opened?'离开':'正在升起':'提闸'
      if(hidden)w='离开'

      message=(mobile?'':keyTag('E'))+'<span>'+w+'</span><b>'+esc(labelOf(s,it))+'</b>'
   }
   this.kit(s,p,it,attack,hidden,tied)
   if(message!==this.code){$('prompt').innerHTML=message;this.code=message}
   if(mobile){
     const hand=document.querySelector('.touchbtn.hand')
     hand.classList.toggle('lit',!!it||tied)
     let word=tied?'挣脱':hidden?'离开':it?.kind==='rescue'?'长按救援':it?.kind==='door'?(isOpen(s.doorMask,it.index)?'关门':'开门'):verb[it?.kind]||'交互'
     if(it?.kind==='supply'&&p.gear)word='换取'
     if(it?.kind==='door'&&s.wedges?.includes(it.index))word='拔楔'
     if(hand.lastChild.textContent!==word)hand.lastChild.textContent=word
     const marble=document.querySelector('.touchbtn.marble'),count='弹珠 '+p.decoy
     if(marble.lastChild.textContent!==count)marble.lastChild.textContent=count
     $('touch').classList.toggle('held',tied||attack||hidden)
     $('touch').classList.toggle('saving',p.help>=0)
     document.querySelector('.touchbtn.closerdoor').hidden=!nearestOpenDoor(s,p)||attack
     document.querySelector('.touchbtn.light').classList.toggle('lit',p.light)
   }
   $('pose').hidden=!p.crouch
   $('energy').firstElementChild.style.transform='scaleX('+p.stamina+')'
   $('energy').className=p.tired?'tired':''
   $('energy').style.opacity=p.stamina>.993?0:.84
   this.help(s,p,it?.kind==='rescue'?it.player:null,t)
   this.guide(s,p,it,t,attack)
   this.restraint(s,p)
   if(s.dialled&&!s.gate)$('status').textContent=s.transmitted>=8?'广播已送出　·　铁闸解除':'送话中　'+(s.transmitted||0).toFixed(1)+' / 8　·　不要离开值班台'
   if(s.gate){
    const remain=s.players.filter(q=>q.online&&(q.captured>=0||q.hiding||range(q,{f:0,x:0,z:12.72})>3.52)).length
    const name=s.opened?(remain?'门厅铁闸已开　·　还差 '+remain+' 人':''):'铁闸正在升起'
    if($('status').textContent!==name)$('status').textContent=name
   }
 }
 kit(s,p,it,attack,hidden,tied){
   const tool=equipment[p.gear],clampReady=p.gear===CLAMP&&tied&&!p.forceps
   const available=!!tool&&!attack&&!hidden&&(!tied||clampReady)
   const door=p.gear===WEDGE&&available?doorInReach(s,p):null
   const hot=p.gear===CLAMP?(clampReady||it?.kind==='rescue'&&!it.player.forceps):door&&!s.wedges?.includes(door.index)
   const stamp=available?[p.gear,!!hot,tied].join('.'):'-'
   if(stamp!==this.pocketStamp){
     this.pocketStamp=stamp
     const box=$('pocket'),btn=this.toolBtn,layer=$('touch')
     box.hidden=mobile||!available;btn.hidden=!mobile||!available
     layer.classList.toggle('has-tool',available)
     this.bar.classList.toggle('has-pocket',available)
     layer.classList.toggle('clamped',clampReady)
     if(available){
       if(mobile){
         btn.setAttribute('aria-label','使用'+tool.name)
         btn.innerHTML=icon(tool.icon,23)+'<small>'+tool.short+'</small>'
         btn.classList.toggle('ready',!!hot)
       }else{
         box.classList.toggle('ready',!!hot)
         box.innerHTML=icon(tool.icon,24)+'<b>'+tool.name+'</b>'+keyTag('R')
         $('hints').style.opacity=0;this.hintTime=0
       }
     }
   }
   const clock=s.chimes?.find(c=>c.who===p.id),time=Math.ceil(p.muffled-s.t)
   const labels=[]
   if(!hidden&&!attack&&!tied&&p.help<0){
     if(time>0)labels.push('静步 '+time+' 秒')
     if(clock)labels.push(clock.when>s.t?'闹钟 '+Math.ceil(clock.when-s.t)+' 秒':'闹钟响了')
   }
   const meter=labels.join('　·　')
   if(meter!==this.meterStamp){
     this.meterStamp=meter
     $('kitmeter').textContent=meter;$('kitmeter').hidden=!meter
   }
 }
 guide(s,p,it,now,attack){
   let info=$('direction'),pin=$('waypoint')
   if(!s.guided||attack||this.g.ui.mode!=='play'){
     if(!info.hidden)info.hidden=true
     if(!pin.hidden)pin.hidden=true
     return
   }
   const goal=objective(s,p,mobile)
   if(!goal){info.hidden=pin.hidden=true;return}
   const wp=this.route.next(s,p,goal)
   const set=(el,val)=>{if(el.textContent!==val)el.textContent=val}
   const area=goal.at?((goal.at.f+1)+' F　'+roomAt(goal.at)):''
   let hint=goal.hint
   if(wp?.door&&range(p,wp.point)<2.12)hint=mobile?'对准房门，点手掌开门':'对准房门，按 E 开门'
   else if(wp?.stairs)hint=goal.at.f===1?'沿路标走到楼梯，上二楼':'沿路标走到楼梯，下一楼'
   else if(it&&it.id===goal.id&&it.kind!=='exit')hint=mobile?'点手掌 '+verb[it.kind]:'按 E '+verb[it.kind]+it.name
   set($('destfloor'),'引导'+(area?'　 /　 '+area:''))
   set($('destname'),goal.title)
   set($('desthint'),hint)
   info.hidden=false
   if(!wp||it?.kind==='rescue'||wp.final&&it?.id===goal.id||s.gate&&goal.id==='exit'&&range(goal.at,p)<3.25){
     pin.hidden=true;return
   }
   const {left,top,dir}=marker(this.g.stage,p,wp)
   // On narrow screens keep a transient pickup notice readable. Restore
   // the true bearing when it fades, without moving the marker off target.
   if(mobile&&now<this.until&&Math.abs(left-.5)<.268){
     const upper=innerWidth<=777||innerWidth<innerHeight*1.6
     if(upper?top>.245&&top<.49:top>.59&&top<.88){pin.hidden=true;return}
   }
   pin.hidden=false
   pin.style.left=(100*left).toFixed(2)+'%'
   pin.style.top=(100*top).toFixed(2)+'%'
   pin.style.setProperty('--turn',dir+'deg')
   pin.classList.toggle('goal',!!wp.final&&!dir)
   let text=wp.door?'开门':wp.final&&wp.distance<3.2?(goal.at.name||'救援'):Math.ceil(wp.distance)+' m'
   set(pin.lastElementChild,text)
 }
 help(s,p,v,now){
    const ctrl=this.g.input,el=$('brace')
    const other=v&&s.players.find(q=>q.help===v.id&&q.online&&q.id!==p.id)
    const id=v?[v.id,v.belts,other?.id,v.grabs,v.forceps].join('/'):''
    if(id!==this.brace){
      this.brace=id;el.innerHTML=''
      this.bar.classList.toggle('rescuing',!!v)
      if(!v)return
      if(other){
        el.innerHTML=`<div class="bheading">${esc(other.name)} 正在解扣</div>`
        return
      }
      const a=strapGauge(s,v)
      let clasps=[0,1,2].map(i=>`<i class="snaplock ${i<a.i?'free':i===a.i?'now':''}"></i>`).join('')
      el.innerHTML=`<div class="bheading"><span>${esc(v.name)}　·　${['左腕扣','右腕扣','腰带锁'][a.i]}</span><div class="clasps">${clasps}</div></div>
        <div class="tension"><i class="thread"></i><div class="notch" style="left:${100*a.lo}%;width:${200*a.span}%"></div><div class="hook"></div></div>
        <div class="tugtip"><span>${mobile?icon('hand',19):keyTag('E')}　按住拉紧</span><span class="aimline">${v.forceps?'已夹紧 · ':''}红区松手</span></div>`
    }
    if(!v||other)return
    const a=strapGauge(s,v)
    let active=ctrl.hold&&ctrl.latch?.id===v.id&&ctrl.latch?.count===v.belts
    const f=active?clamp((now-ctrl.latch.since)*.001/a.time,0,1):0
    let hook=el.querySelector('.hook')
    if(!hook)return
    hook.style.left=(f*100)+'%'
    el.querySelector('.thread').style.transform='scaleX('+f+')'
    el.classList.toggle('aligned',f>=a.lo&&f<=a.hi)
    el.classList.toggle('past',f>a.hi)
 }
 latch(e){
   const el=$('brace')
   if(!el.textContent)return
   if(e.ok)el.animate([{filter:'brightness(1.8)'},{filter:'brightness(1)'}],{duration:300})
   else if(!settings.gentle)el.animate([{translate:'-5px'},{translate:'4px'},{translate:'-2px'},{translate:'0'}],{duration:215})
 }
 restraint(s,p){
    const g=this.g,q=s.players.find(u=>u.help===p.id)
    let tied=p.captured>=0
    let free=tied&&canStruggle(s,p)
    let key=tied?[p.struggle,p.knots,p.belts,free,q?.id,p.forceps].join('/'):''
    if(key!==this.held){
      this.held=key
      this.bar.classList.toggle('captive',tied)
      const width=200*struggleSpan(s,p)
      $('captivity').innerHTML=!tied?'':`<div class="tied">${icon('cross',19)} ${roomAt(p)}　·　${p.forceps?'已夹紧':'束缚'}</div>
      ${q?esc(q.name)+' 正在解扣　'+p.belts+' / 3':free?`<div class="needle"><i style="width:${width}%"></i><b id="pin"></b></div><p>${mobile?'按手掌':keyTag('E')}　挣脱　${'◆'.repeat(p.struggle)+'◇'.repeat(3-p.struggle)}</p>`:'等待救援　'+p.belts+' / 3'}${g.net?'<div class="small">'+(mobile?'点标记':keyTag('G'))+'　求救</div>':''}`
    }
    let pin=tied&&$('pin')
    if(pin)pin.style.left=100*struggleNeedle(s.t+(g.net?Math.min(.23,g.net.rtt/1000+.015):0),p)+'%'
 }
 markers(s,p){
   let layer=$('targets'),dots=[]
   for(let m of s.markers){
      dots.push({id:m.by,at:m,name:m.label})
   }
   for(let q of s.players){
     if(q.id===p.id||!q.online)continue
     if(range(q,p)<1.97&&q.captured>=0)continue
     if(q.captured>=0)dots.push({id:q.id,at:q,name:'救援 · '+q.name})
     else if(q.f===p.f&&range(q,p)<6&&!q.hiding)dots.push({id:q.id,at:q,name:q.name,short:true})
   }
   while(layer.children.length>dots.length)layer.lastChild.remove()
   dots.forEach(({at,short,name,id},i)=>{
     let el=layer.children[i]||layer.appendChild(document.createElement('div'))
     const coord=this.g.stage.project(at.x,ground(at)+(short?at.crouch?1.43:2.06:1.55),at.z)
     let x=coord.x,y=coord.y,back=!coord.visible
     if(back&&!short){
       const a=Math.atan2(at.x-p.x,p.z-at.z)-p.yaw
       x=Math.sin(a)>.0?.9:.10;y=.55
     }
     const readout=short&&y<.32&&(!s.guided?x>.72:x<.37||x>.72)
     el.hidden=short&&(back||readout||y>.81)
     el.style.left=clamp(x,.12,.88)*100+'%';el.style.top=clamp(y,.1,.87)*100+'%'
     el.style.color=PALETTE[id];el.className=short?'ally':'target'
     let cap=short?name:'◇ '+name+'　'+Math.ceil(range(at,p))+' m'
     if(el.textContent!==cap)el.textContent=cap
   })
 }
}
