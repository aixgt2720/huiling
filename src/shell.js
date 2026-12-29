import {equipment} from './supplies.js'
import {chapters,chapterOf,chapterName} from './chapters.js'
import {caseLights} from './cases.js'
import {doorsFromSave} from './layout.js'
import {cowardName} from './game.js'
import {fileURL} from './assets.js'
import {icon,keyTag,esc,iButton} from './icons.js'
import {PALETTE,roomAt,clamp} from './layout.js'
import {difficulties,documentFor,storyIds,titles,ending,prologue,evidence} from './story.js'
import {VERSION,proofCount,cleanName} from './game.js'
import {codeOK} from './room.js'
import sources from './sources.json'
import {activeRooms,refreshSeats} from './link.js'

export const $=id=>document.getElementById(id)
export const q=s=>document.querySelector(s)
export const get=(k,v)=>{try{return JSON.parse(localStorage.getItem('huiling-'+k))??v}catch{return v}}
export const put=(k,v)=>{try{if(v==null)localStorage.removeItem('huiling-'+k);else localStorage.setItem('huiling-'+k,JSON.stringify(v));globalThis.dispatchEvent?.(new Event('ward-stored'));return true}catch{return false}}
export const mobile=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0&&innerWidth<900
const defaults={volume:72,music:76,muted:false,sens:100,brightness:100,quality:mobile?'low':'auto',gentle:false,bob:true,reticle:true,legend:true,subtitles:true,fov:74,invert:false,buttonSize:100,buttonOpacity:78,leftHanded:false,sprintPush:true}
export const settings={...defaults,...get('prefs',{})}
export const storePrefs=()=>put('prefs',settings)
export const duration=t=>String(Math.floor(t/60)).padStart(2,'0')+'′ '+String(Math.floor(t)%60).padStart(2,'0')+'″'
export const timeStr=t=>{const s=Math.floor(t)+2*3600+6*60;return [Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60].map(i=>String(i).padStart(2,'0')).join(':')}
export const lockedName=()=>{const id=get('needle-name',0);return [1,2,3,4].includes(id)?cowardName(id):''}
export function runSave(chapter=chapterOf(get('last-solo',1))){
 let s=get('save-c'+chapter,null)
 if(!s&&chapter===1&&!get('migrated-c1',false)){
   s=get('save',null)
   if((s?.version===4||s?.version===5)&&s.players?.length===1){
     if(s.version===4)s.players[0].belts=0
     s.version=VERSION;s.chapter=1;s.needleOwner=-1;s.doorMask=doorsFromSave(s.doorMask)
     if(put('save-c1',s))put('migrated-c1',true)
   }
 }
 if(s?.version!==VERSION||s.phase!=='play'||s.players?.length!==1||s.chapter!==chapter||!s.rules||!s.ghost)return null
 if(lockedName())s.players[0].name=lockedName()
 s.doorMask=doorsFromSave(s.doorMask)
 return s
}
export function savedChapter(){
 const recent=chapterOf(get('last-solo',1))
 return runSave(recent)?recent:[1,2,3,4].find(c=>runSave(c))||0
}
export const button=(id,label,cls='btn',att='')=>`<button class="${cls}" data-act="${id}" ${att}>${label}</button>`
export const backBtn=()=>`<div class="back">${iButton('back','返回','close')}</div>`
const band=(id,cn,sub='')=>`<button data-act="${id}"><span class="brush"></span><span class="marker"></span><span class="navtext">${cn}</span>${sub?' <small>'+sub+'</small>':''}</button>`
export const panel=(eng,title,html,{extra='',wide=false,back=true,cls=''}={})=>`<div class="dim"><section class="sheet ${wide?'wide':''} ${cls}" role="dialog" aria-label="${esc(title)}" aria-modal="true">${back?backBtn():''}<div class="panelhead"><div class="kicker">${eng}</div><h2>${title}</h2>${extra?' <p>'+extra+'</p>':''}</div>${html}</section></div>`
export function paperText(doc,close=true){
  const pic=doc.id==='name'?`<img class="snap" src="${fileURL('art/photo.webp')}" alt="三位女病人和沈棠的合影">`:''
  return `<article class="paper ${doc.id==='calls'?'ledger':''}">${close?backBtn():''}<header><h3>${doc.title}</h3><p>${doc.stamp}</p></header>${pic}<div class="writing">${esc(doc.body)}</div><footer>${doc.sign}</footer><i class="chop">槐安<br>疗养院</i></article>`
}
function grain(){
  const c=document.createElement('canvas')
  c.width=c.height=144;let ctx=c.getContext('2d')
  const bits=ctx.createImageData(144,144)
  for(let i=0;i<bits.data.length;i+=4){
    const a=Math.random()*110
    bits.data[i]=bits.data[i+1]=bits.data[i+2]=a
    bits.data[i+3]=Math.random()*255
  }
  ctx.putImageData(bits,0,0)
  $('filmgrain').style.backgroundImage='url('+c.toDataURL()+')'
}
let to
export function toast(s,ms=2800){
  clearTimeout(to)
  $('float').textContent=s;$('float').classList.add('show')
  to=setTimeout(()=>$('float').classList.remove('show'),ms)
}
const BINDINGS=[
 ['走动','W A S D'],['观察','鼠标 / 方向键'],['交互 · 挣脱','E'],['解扣 · 红区松手','按住 E'],['随手关门','鼠标右键'],['手电筒','F'],['切换全屏','V'],['疾跑','Shift'],['蹲行','C / Ctrl'],['投出玻璃弹珠','Q'],['使用随身道具','R'],['队内标记 · 求救','G'],['现场笔记','Tab / J'],['值班手册','H'],['楼层平面图','M'],['暂停 · 返回','Esc']
]
export class Shell{
 constructor(game){
   this.game=game;this.page=$('page');this.mode='';this.level=1;this.prev='home';this.sel=0;this.nextFlash=9
   this.archive=get('archive',{});this.stats=get('stats',{wins:0,trueWins:0,losses:0,best:null,rescues:0})
   this.name=lockedName()||get('name','');this.chapter=chapterOf(get('chapter',1));this.createGuided=false;this.soloGuided=false
   this.dust=Array.from({length:96},()=>[Math.random(),Math.random(),Math.random()*.35+.3,Math.random()*2.4,.3+Math.random()*.8])
   window.addEventListener('ward-storage-failed',()=>toast('无法保存本机进度，请检查可用空间。',5400))
   const wake=()=>{
     if(!document.hidden&&this.mode==='home'&&performance.now()-(this.seatProbe??-5000)>3000)this.checkRooms()
   }
   document.addEventListener('visibilitychange',wake)
   window.addEventListener('online',()=>{if(this.mode==='home')this.checkRooms()})
   grain();this.home()
   let opts=new URLSearchParams(location.search),code=(opts.get('room')||'').trim().toUpperCase()
   if(codeOK(code))this.online(code)
   window.addEventListener('pointermove',e=>{
     if(!document.body.classList.contains('play')&&e.pointerType==='mouse'){
       this.targetX=clamp((e.clientX/innerWidth-.5)*-14,-7,7)
       this.targetY=clamp((e.clientY/innerHeight-.5)*-9,-4.5,4.5)
     }
   })
   document.addEventListener('pointerover',e=>{
     if(this.mode==='home'&&e.target.closest('.mainnav button')){
       this.select([...document.querySelectorAll('.mainnav button')].indexOf(e.target.closest('button')))
     }
   })
   document.addEventListener('focusin',e=>{if(e.target.matches?.('.mainnav button'))this.select([...document.querySelectorAll('.mainnav button')].indexOf(e.target))})
   const resized=()=>{
     this.system()
     for(const el of document.querySelectorAll('.screenmode'))el.innerHTML=this.screenCaption()
     requestAnimationFrame(()=>this.game.stage?.resize())
     this.game.input?.screenChanged()
   }
   document.addEventListener('fullscreenchange',resized)
   document.addEventListener('webkitfullscreenchange',resized)
   this.page.addEventListener('input',e=>this.input(e.target))
   if(mobile){
     const viewport=window.visualViewport
     let nativeKeyboard=false
     const fitting=()=>{
       const h=viewport?.height??innerHeight
       const compact=nativeKeyboard||innerHeight-h>80||innerHeight<256
       this.page.classList.toggle('entering',compact)
       if(compact)this.page.style.setProperty('--ime-top',(viewport?.offsetTop||0)+'px')
     }
     window.addEventListener('ward-keyboard',e=>{nativeKeyboard=e.detail===true;fitting()})
     window.addEventListener('resize',fitting)
     viewport?.addEventListener('resize',fitting)
     viewport?.addEventListener('scroll',fitting)
     fitting()
   }
 }
 animate(t,dt){
   if(document.body.classList.contains('play')||document.hidden||t-(this.lastArt||0)<1/35)return
   dt=Math.min(.09,t-(this.lastArt||0));this.lastArt=t
   const art=$('titleScene'),canvas=$('dust')
   if(canvas.width!==innerWidth||canvas.height!==innerHeight){canvas.width=innerWidth;canvas.height=innerHeight}
   const w=canvas.width,h=canvas.height,c=canvas.getContext('2d')
   c.clearRect(0,0,w,h)
   if(settings.gentle)return
   this.x=(this.x||0)+((this.targetX||0)-(this.x||0))*.054
   this.y=(this.y||0)+((this.targetY||0)-(this.y||0))*.054
   art.style.setProperty('--dx',(this.x+Math.sin(t*.23)*1.26)+'px')
   art.style.setProperty('--dy',this.y+'px')
   for(let p of this.dust){
     p[0]+=dt*.0018*(Math.sin(t*.6+p[2]*14)+.45)
     p[1]+=dt*.0097*p[4]
     if(p[1]>1){p[1]=0;p[0]=Math.random()}
     let x=p[0]*w+Math.sin(t*.14+p[3]*10)*12,y=p[1]*h
     c.fillStyle='rgba(215,221,202,'+(.075+p[2]*.43*(.5+.5*Math.sin(t*.77+p[3]*9)))+')'
     c.beginPath();c.arc(x,y,.45+p[3]*.45,0,Math.PI*2);c.fill()
   }
   if(t>this.nextFlash){
     this.nextFlash=t+15+Math.random()*18
     $('lightning').animate([{opacity:0},{opacity:.35,offset:.08},{opacity:.07,offset:.19},{opacity:.22,offset:.32},{opacity:0}],{duration:1200})
     this.game.sound.play('thunder',.178,.95,0,9500,.51)
   }
 }
 show(mode,html,remember=true){
   if(remember)this.prev=this.mode
   document.body.dataset.home=String(mode==='home');this.mode=mode;this.page.innerHTML=html;this.system()
 }
 get fullscreen(){return !!(document.fullscreenElement||document.webkitFullscreenElement)}
 screenCaption(){
   return icon(this.fullscreen?'shrink':'expand',17)+' '+(this.fullscreen?'退出全屏':'进入全屏')+(mobile?'':' '+keyTag('V'))
 }
 screenButton(){if(/HuiLing\//.test(navigator.userAgent))return '';return button('expand',this.screenCaption(),'plain screenmode')}
 async expand(){
   const root=document.documentElement
   const leave=this.fullscreen
   const fn=leave?document.exitFullscreen||document.webkitExitFullscreen:root.requestFullscreen||root.webkitRequestFullscreen
   if(!fn)return toast('此浏览器不支持网页全屏。可用独立浏览器打开。')
   this.game.input?.screenChanging()
   try{
     if(leave)await fn.call(document)
     else await fn.call(root)
   }catch{toast('浏览器未允许全屏。可在独立窗口中重试。')}
 }
 assistChoice(k){
   const group=k==='createGuided'
   return `<button class="assist-toggle" role="switch" data-act="assistance" data-k="${k}" aria-label="引导模式" aria-checked="${this[k]}">
      <span>${icon('spot',18)} 引导模式<small>${group?'为全队':'在画面中'}显示下一步和路线</small></span>
      <em>${this[k]?'已开启':'关闭'}</em><i class="toggle" aria-pressed="${this[k]}"></i>
    </button>`
 }
 system(){
   $('system').innerHTML=this.mode==='home'?
    iButton('audio',settings.muted?'打开声音':'静音',settings.muted?'mute':'audio',23)+this.screenButton():''
 }
 home(check=true){
   document.body.classList.remove('play')
   this.game.sound.setMode('title')
   this.createGuided=false;this.soloGuided=false
   const saved=savedChapter(),rooms=activeRooms()
   const fresh=band('solo',saved?'新游戏':'单人游戏')
   this.show('home',`<div class="home"><div class="homebody">
   <h1 class="logo"><img src="./art/mark.webp" width="1774" height="875" alt="回铃"><i class="seal">槐安</i><span class="english">THE LAST BELL</span></h1>
   <nav class="mainnav ${saved&&rooms.length?'many':''}" aria-label="主菜单">${rooms.length?band('return','继续游戏','联机 · '+rooms[0].code):''}${saved?band('continue',rooms.length?'继续单人':'继续游戏',chapters[saved].name):''}${fresh}${band('online','多人联机','1–4 人')}${band('archive','旧日档案')}${band('options','游戏设置')}${band('credits','制作名单')}</nav>
   </div><footer class="homefoot"><span>${icon('phones',19)}建议佩戴耳机</span><div class="version">${button('guide',icon('book',18)+' 怎么玩','homehelp')}<small>v1.1.0</small></div></footer></div>`,false)
   if(rooms.length)q('.mainnav [data-act="return"]').dataset.code=rooms[0].code
   this.sel=-1;this.select(0,false)
   if(check)this.checkRooms()
 }
 checkRooms(){
   clearTimeout(this.seatTimer)
   if(this.mode!=='home'||document.hidden)return
   this.seatProbe=performance.now()
   const refresh=rows=>{
     if(this.mode!=='home')return
     const current=q('.mainnav [data-act="return"]')?.dataset.code
     if(current!==rows[0]?.code)this.home(false)
     schedule(rows)
   }
   const schedule=rows=>{
     clearTimeout(this.seatTimer)
     if(!rows.length)return
     const until=rows[0].expiry-Date.now()
     this.seatTimer=setTimeout(()=>this.checkRooms(),Math.min(90000,Math.max(4800,until+250)))
   }
   schedule(activeRooms())
   refreshSeats(refresh)
 }
 select(i,play=true){
   if(i===this.sel)return
   this.sel=i
   const nav=[...document.querySelectorAll('.mainnav button')]
   nav.forEach((b,j)=>b.classList.toggle('active',i===j))
   if(play)this.game.sound.fx('ui')
 }
 key(e){
   if(e.key==='Escape'){this.game.back();return}
   if(this.mode==='home'){
     if(e.code==='KeyH')return this.guide()
     const n=document.querySelectorAll('.mainnav button')
     if(['ArrowUp','ArrowDown','KeyW','KeyS'].includes(e.code)){
       e.preventDefault();this.select((this.sel+(['ArrowUp','KeyW'].includes(e.code)?n.length-1:1))%n.length)
       n[this.sel].focus({preventScroll:true})
     }
     if((e.code==='Enter'||e.code==='Space')&&!e.target.closest('button,a')){
       e.preventDefault();n[this.sel]?.click()
     }
   }else if(this.mode==='online'&&(e.code==='Enter'||e.key==='Enter')&&e.target.tagName==='INPUT'&&!e.isComposing){
     e.preventDefault()
     if(mobile&&e.target.id==='name'){e.target.blur();return}
     if(e.target.id==='invite'&&!$('invite').value){e.target.blur();return}
     this.game.act($('invite')?.value?'join':'create')
   }
 }
 selection(allow=true,lobby=false){
   const n=this.chapter,c=chapters[n]
   if(!allow)return `<div class="shiftline">${chapterName(n)}<span>${c.site}</span></div>`
   return `<div class="chooser ${lobby?'compact':''}" role="group" aria-label="选择章节">
    <div class="shifts">${chapters.slice(1).map(v=>button('chapter',`<i>第${v.cn}章</i><b>${v.name}</b>`,'shift',`data-index="${v.n}" aria-pressed="${n===v.n}"`)).join('')}</div>
    ${lobby?'':`<div class="shiftbrief"><b>${c.site}</b><span>${c.brief}</span></div>`}
   </div>`
 }
 difficulty(allow=true){
   return `<div class="choice">${difficulties.map((d,i)=>button('level',d.name+'<small>'+d.tag+'</small>','',`data-index="${i}" aria-pressed="${i===this.level}" ${allow?'':'disabled'}`)).join('')}</div>`
 }
 levelChange(i){
   this.level=i
   document.querySelectorAll('[data-act=level]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.index)===i))
   if($('difDesc'))$('difDesc').textContent=difficulties[i].description
 }
 solo(){
   const s=runSave(this.chapter)
   this.show('solo',panel('THE NIGHT SHIFT','单人游戏',`<div class="stack">
    ${this.selection()}
    ${this.difficulty()}<p class="meta" id="difDesc">${difficulties[this.level].description}</p>
    ${this.assistChoice('soloGuided')}<div class="small">含突然惊吓、追逐与闪光。可在设置中减弱刺激。</div>
    <div class="shiftbuttons">${s?button('resumeChapter','继续本章　'+duration(s.t),'btn main big'):''}
    ${button('startSolo',s?'重新开始':'进入疗养院',s?'btn':'btn main big')}</div>
    ${s?'<div class="small">重新开始会覆盖本章进度。其他章节独立存档。</div>':''}
    <div class="flex between small">${button('guide','怎么玩','plain')}${button('controls','操作说明','plain')}${button('options','游戏设置','plain')}</div>
   </div>`,{cls:'shiftSolo',extra:'槐安疗养院　 /　1997.'+chapters[this.chapter].date.replace(' / ','.')}))
 }
 online(code=''){
   const saved=activeRooms()
   const rejoin=saved.length?`<section class="returnrooms"><p>已开局的联机游戏</p>${saved.map(v=>`<button data-act="return" data-code="${v.code}"><b>${v.code}</b><span>${chapters[chapterOf(v.chapter)].name}　·　${esc(v.name)}</span><strong>继续游戏</strong></button>`).join('')}</section>`:''
   this.show('online',panel('VISITORS','多人联机',`${rejoin}<div class="field">
      <label for="name">访客姓名</label><input id="name" enterkeyhint="done" maxlength="12" autocomplete="off" autocapitalize="off" value="${esc(this.name)}" ${lockedName()?'readonly':''} placeholder="留空使用匿名编号">
      </div>
      <button class="btn donefields" data-act="donefields">完成</button>
      ${this.selection()}
      ${this.assistChoice('createGuided')}
      ${button('create','创建房间','btn main big')}
      <div class="rule"></div>
      <div class="field"><label for="invite">加入已有房间</label><div class="joinform"><input id="invite" enterkeyhint="go" autocomplete="off" maxlength="6" value="${code}" spellcheck="false" placeholder="六位房间码" autocapitalize="characters">${button('join','加入房间')}</div></div>
      <div class="meta">仅凭房间码加入，最多四名访客。含追逐、闪光与突然惊吓。</div>`,{cls:'shiftOnline'}))
 }
 lobby(data){
   this.level=data.difficulty;this.chapter=chapterOf(data.chapter)
   const link=this.game.net,host=link.id===data.host,me=data.players.find(p=>p.id===link.id)
   let slots=Array.from({length:4},(_,i)=>{
     let p=data.players.find(p=>p.id===i)
     return `<div class="slot ${p?'':'idle'}" style="--tag:${p?PALETTE[i]:'#8e8e80'}">${icon(p?'person':'plus',18)}<span>${p?esc(p.name):'空位'}${p?.id===me?.id?'　·　你':''}</span>${p?.id===data.host?'<em>房主</em>':''}<i>${p?(p.ready?'已就绪':'准备中'):''}</i></div>`
   }).join('')
   const selected=host?button('startNet','开始游戏','btn main big',data.players.every(p=>p.ready)?'':'disabled'):button('ready',me?.ready?'取消准备':'准备就绪','btn main big')
   this.show('lobby',panel('VISITORS　 /　 '+data.players.length+' OF 4','夜班候诊室',`<div class="flex between wrap">
    <div class="flex"><b class="roomcode">${data.code}</b>${iButton('copy','复制房间码','copy',19)}</div>
    ${button('link','复制邀请链接','btn slim')}
   </div><div class="squad">${slots}</div>
   <div class="stack lobbyactions">${this.selection(host,true)}${this.difficulty(host)}<div class="flex between modeinfo"><span class="${data.guided?'gold':''}">${icon('spot',16)} ${data.guided?'引导模式已开启':'自由探索'}</span>${this.screenButton()}</div>${selected}<p class="small center">${host?'所有人准备好后，房主可开始游戏。':'由房主选择难度并开始。'}</p></div>`))
 }
 options(back){
   this.optionBack=back||this.mode
   const slider=(k,title,min,max)=>`<label class="opt"><span>${title}</span><div class="range"><input type="range" data-setting="${k}" min="${min}" max="${max}" value="${settings[k]}"><small>${settings[k]}</small></div></label>`
   const toggle=(k,title)=>`<div class="opt"><span>${title}</span>${button('toggle','','toggle',`aria-label="${title}" data-key="${k}" aria-pressed="${settings[k]}"`)}</div>`
   this.show('options',panel('SETTINGS','游戏设置',`<div class="options">
     ${slider('volume','主音量',0,100)}${slider('music','背景音乐',0,100)}
     ${slider('sens','视角灵敏度',20,220)}${slider('brightness','画面亮度',60,170)}
     ${slider('fov','视野角度',55,90)}
     <label class="opt"><span>画质</span><span class="drop"><select data-setting="quality">${[['auto','自动'],['high','高 · 动态反射'],['mid','均衡'],['low','流畅']].map(([k,n])=>`<option value="${k}" ${settings.quality===k?'selected':''}>${n}</option>`).join('')}</select></span></label>
     ${toggle('bob','行走晃动')}${toggle('gentle','减弱突脸与闪光')}${toggle('invert','反转垂直视角')}${toggle('muted','静音')}
     ${toggle('reticle','显示准星')}${toggle('legend','开场按键提示')}
     ${toggle('subtitles','环境音字幕')}<div class="flex">${this.screenButton()}</div>
     ${mobile?slider('buttonSize','按键大小',86,122)+slider('buttonOpacity','按键不透明度',40,100)+toggle('leftHanded','左手视角')+toggle('sprintPush','推远摇杆疾跑'):''}
    </div>
    <div class="rule"></div><div class="flex between wrap">${button('reset','恢复默认','plain')}${button('controls','操作说明','plain')}${button('back','完成','btn main')}</div>`,{wide:true}))
 }
 input(el){
   if(el.id==='name'){this.name=el.value;put('name',this.name)}
   if(el.id==='invite')el.value=el.value.toUpperCase().replace(/[^A-Z0-9]/g,'')
   let k=el.dataset.setting
   if(!(k in defaults))return
   settings[k]=el.type==='range'?Number(el.value):el.value
   if(el.type==='range')el.nextElementSibling.textContent=settings[k]
   if(k==='volume'&&settings.muted){settings.muted=false;q('[data-key=muted]')?.setAttribute('aria-pressed','false')}
   this.preferences()
 }
 preferences(){
   storePrefs();this.system();this.game.sound.updateMaster();this.game.changed?.()
 }
 controls(){
   if(mobile)return this.show('controls',panel('CONTROLS','触屏操作',`<div class="binds mobileBinds">
    ${[['run','摇杆','§SIDE按下并拖动。轻推慢走，推远可疾跑。'],['hand','交互','对准物件后点亮。救人时长按，到红区松手。'],['door','关门','跑过敞开的房门时出现，点一下关上身后的门。'],['crouch','蹲行','切换静步。蹲下时摇杆推到底也不会跑。'],['torch','手电','光束能看清线索，也会惊动放映员。'],['turn','回身','点按快速转身。'],['mote','弹珠','扔向远处，引开追踪者。'],['pack','随身道具','拾取后会出现道具图标。点它使用，手掌用来换拾。'],['spot','标记','在世界和地图上给队友留下标记。']].map(([key,label,help])=>`<div class="touchHelp">${icon(key,23)}<b>${label}</b><span>${help.replace('§SIDE',settings.leftHanded?'右边':'左边')}</span></div>`).join('')}
   </div><div class="rule"></div><p class="meta">${settings.leftHanded?'左':'右'}侧空白处滑动转头。设置中可以调节按键大小、透明度和左右手。</p>`,{wide:true}))
   this.show('controls',panel('CONTROLS','操作说明',`<div class="binds">${BINDINGS.map(([label,key])=>`<div class="flex between"><span>${label}</span>${keyTag(key)}</div>`).join('')}</div>
    <div class="rule"></div><p class="meta">鼠标无法锁定时，按住画面拖动视角。触屏使用左侧摇杆移动，右侧滑动观察，横屏体验更好。</p>
    <p class="meta">靠近并看向物件时才能交互。跑过门口时可按鼠标右键随手关门。不在门边时右键控制手电。联机中，打开笔记或菜单时游戏仍在继续。</p>`,{wide:true}))
 }
 credits(){
   this.show('credits',panel('THE LAST BELL','制作名单',`<div class="credits">
    <h3>回铃　·　槐安疗养院</h3>
    <p>一款原创第一人称合作恐怖游戏。故事、人物及地点均属虚构。</p>
    <h3>美术与声音</h3>
    <p>角色、动作、医疗器械与建筑按本作场景制作。封面、题字、特写和部分图像使用 OpenAI 图像生成工具，环境音、配乐与拟音使用 OpenAI Sound 制作。</p>
    <details><summary>Poly Haven 模型与材质　·　CC0</summary>
     <ul>${sources.map(o=>`<li><a href="${o.src}" target="_blank" rel="noopener noreferrer">${esc(o.name)}</a>　${esc(o.authors)}</li>`).join('')}</ul>
    </details>
    <h3>技术与字体</h3>
    <p>Three.js　·　Web Audio　·　Node.js　·　ws</p><p>思源宋体 Noto Serif SC　·　霞鹜文楷 TC</p>
    <p><a href="./licenses.txt" target="_blank" rel="noopener">开放许可与致谢</a></p>
    </div><div class="btnrow">${button('back','返回')}</div>`))
 }
 records(id){
   const found=storyIds.filter(k=>this.archive[k]?.signs)
   this.show('archive',panel('THE ARCHIVES','旧日档案',`
     <div class="archive-grid"><div class="entries">${storyIds.map(k=>button('record',found.includes(k)?titles[k]:'未拾获的档案','',`data-key="${k}" ${found.includes(k)?'':'disabled'}`)).join('')}</div>
     <div class="noentry" id="entry">${icon('book',56)}<p class="muted">还没有从院里带回的东西。</p></div></div>
     <div class="rule"></div><div class="flex between meta wrap"><span>档案　${found.length} / ${storyIds.length}</span><span>逃生　${this.stats.wins} 次</span><span>最快　${this.stats.best?duration(this.stats.best):'—'}</span></div>`,{wide:true}))
   if(found.length)this.record(id||found[0])
 }
 record(id){
   if(!this.archive[id])return
   document.querySelectorAll('.entries button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.key===id))
   $('entry').className='';$('entry').innerHTML=paperText(documentFor(id,this.archive[id]),false)
 }
 collect(s){
   let fresh=false
   for(const k of s.docs)if(storyIds.includes(k)&&this.archive[k]?.digits?.join('')!==s.rules.digits.join('')){this.archive[k]=s.rules;fresh=true}
   if(fresh)put('archive',this.archive)
 }
 guide(){
   const game=this.game,s=game.playing?game.s:null
   this.guideBack=this.mode
   if(game.playing)game.modal()
   game.sound.fx('paper')
   const c=s?.chapter||this.chapter,labels=caseLights(s||{chapter:c}),statuses=labels.map(v=>v[1])
   const meter=s?`<div class="locklights">${labels.map(([text],i)=>`<span><i class="led ${statuses[i]?'yes':''}"></i>${text}　${i===2&&c===1?s.answered+' / 3':statuses[i]?'已接通':'未接通'}</span>`).join('')}</div>`:''
   let lines=[
     ['gate','从门厅开始','进门左手的值班台亮着一盏台灯。翻开交班簿，再回头看一眼铁闸。三路指示灯都亮绿后，全员回到门前。'],
     ['fuse','电工的备用件','一楼北廊，洗衣机顶上的瓷芯保险管能修好隔壁的分路闸箱。配电室里只合需要的几路，安培数相加应当等于铭牌。'],
     ['films','柜号写在底片上','二楼手术室靠北窗的桌子上有一袋旧片。通电后拿到一楼放射科，用观片灯看铅字。保卫科柜门上标着三个部位，照它的顺序转动密码盘。'],
     ['bell','谁先叫过她','一楼病案室的桌上留着夜间呼叫记录。最早按铃的人最先应答。通电后去二楼三间病房，依次按亮着红灯的床头钮。顺序错了要从头再来。'],
     ['ear','脚步越来越近','跑动会惊动她。在拐角关门，等她看不见你再躲进更衣柜。玻璃弹珠可以引她去查探落点，每人只有两颗。看到她时，灭掉手电、蹲下，别留在直廊。'],
     ['cross','留观室的三道扣','救人时贴近椅子，停下脚步。按住拉紧，指针进入红区就松手。每道扣都要单独拉一次。第一下会牵动铃线，可以让另一名同伴先去引开她。已解开的扣会保留。落单时，扣眼和红线重合就点按挣脱。']
   ]
   if(s&&c===1){
     if(s.power)lines[1][2]='电流表的指针停在 '+s.rules.amps+' A。供电正常。'
     else if(s.fuse)lines[1][2]='保险管已经收好。到一楼配电室，拨动分路闸，让安培数相加等于铭牌，再合闸。'
     if(s.key)lines[2][2]='钥匙已经取出。门厅的铜匙灯应该亮了。'
     else if(s.filmRead)lines[2][2]='把显影记录和保卫科柜门上的字对一对。颅、手、胸的次序变了。'
     else if(s.films)lines[2][2]='片袋已经收好。通电后在一楼放射科找到观片灯，记下每个部位的铅字。'
     if(s.answered===3)lines[3][2]='三盏红灯都熄了。她们终于等到了人。'
     else if(s.docs.includes('calls'))lines[3][2]='翻开现场笔记里的《夜间呼叫记录》。比较三张床的时间，最早的先回。二楼病房的红钮都在靠窗的枕边。'
     if(statuses.every(Boolean))lines[0][2]='三路已通。回一楼门厅提闸，等所有人靠近出口。'
   }
   if(c>1){
     const manual={
      2:[['ear','听一听门厅的电话','从放射科往东走。水疗接待的登记簿写着三只阀的实压。'],['fuse','校准甲乙丙三只阀','手轮在一楼器械间。把表壳上标着的偏差加到手轮刻度，合计应等于登记簿的实压。'],['spot','恢复排水','二楼调压室有一排断开的水管。旋转各段，水要流过两只金色表头。'],['key','底池的样本','到一楼泵站排水，去沉淀池找样本匣，拿到钥匙后回门厅。']],
      3:[['ear','夜场票根','听完电话，从保卫科往西去售票处。首尾两帧印在票上。'],['films','三卷拷贝','二楼放映室有手记，楼下道具间、楼上暗房、录音棚各有一卷片。'],['book','检片台','上下移位和翻面，确保两侧图案首尾相接。票根决定朝向。'],['key','最后一次放映','回礼堂开机，在白线经过片窗中间时定格三次。放映声会招来鬼，躲开后可以继续。最后去后台取钥匙。']],
      4:[['ear','先查账','接起门厅的电话。到病案室看长途账簿，护士长室取耳机。'],['bell','三通回拨','找到中央廊、礼堂衣帽间、水疗楼调压室的电话，复现三种音调。回单会留在现场笔记里。'],['spot','恢复零号线','按长途账簿上的顺序把三张回单接入病案室总机。看话务记录，校准铁闸上方的钟。'],['key','最后八码','拿起门厅的听筒。至少有一个人留在值班台旁，累计送话八秒。可轮换接力，到闸门前集合。']]
     }
     lines=[...manual[c],['ear',chapters[c].villain,chapters[c].ability],lines.at(-1)]
   }
   lines.push(['pack','夜班借用单','门厅两侧的长椅各留了一件。看见红边的布垫，低头找找。每人只能带一件，换下来的会留在原处。任务物件、弹珠和指怪针另算。'+(mobile?'点手掌拾取或交换，点道具图标使用。':'按 E 拾取或交换，按 R 使用。')])
   for(const item of equipment.slice(1))lines.push([item.icon,item.name,item.desc])
   const opts=lines.map(([kind,head,body],i)=>`<details><summary>${icon(i?kind:'key',18)}<span>${head}</span></summary><p>${body}</p></details>`).join('')
   const controls=mobile?(settings.leftHanded?'右手移动，左手滑动观察。':'左手移动，右手滑动观察。')+'靠近物件，对准后按手掌，点道具图标使用。顶部可打开地图和笔记。':'靠近并对准物件，按 E 查看或拾取，R 使用道具。M 看地图，Tab 翻笔记，F 开关手电，Q 扔弹珠，鼠标右键关身边的门。'
   this.show('guide',panel('NIGHT DUTIES　/　'+chapterName(c),'值班手册',`<div class="manual"><div class="fieldhint">铁闸的三路灯亮绿，才有出路。</div>${meter}<p class="meta">${controls} 迷路时，可在地图上点「显示线索」。</p><div class="details">${opts}</div>${game.net?'<p class="small">联机时翻阅不会暂停。任务物件和笔记全队共享。</p>':''}<div class="btnrow">${s?button('map','打开地图'):''}${button('back','合上手册','btn main')}</div></div>`,{wide:false}))
 }
 paused(){
   const net=this.game.net
   this.show('pause',panel(net?'LIVE　/　 '+net.code:'THE LAST BELL',net?'游戏菜单':'暂　停',`<div class="stack">
    ${button('resume','返回游戏','btn main big')}${button('guide','值班手册　·　玩法提示','btn big')}<div class="pauseoptions">${button('options','游戏设置','btn big')}${button('controls','操作说明','btn big')}</div>
    <div class="pauseoptions">${this.screenButton()}${button('exitAsk',net?'暂离房间':'保存并退出','btn big')}</div>
    <p class="meta center">${net?'从首页点「继续游戏」原地返回。全员暂离后保留 30 分钟。':'单人游戏已暂停。'}</p></div>`,{cls:'pausebox'}))
 }
 action(id,b){
   switch(id){
    case 'audio':settings.muted=!settings.muted;this.preferences();return
    case 'expand':return this.expand()
    case 'donefields':document.activeElement?.blur();return
    case 'assistance':{
      const k=this.mode==='online'?'createGuided':this.mode==='solo'?'soloGuided':null
      if(!k||b.dataset.k!==k||this.game.playing)return
      this[k]=!this[k]
      b.setAttribute('aria-checked',this[k])
      b.querySelector('i').setAttribute('aria-pressed',this[k])
      b.querySelector('em').textContent=this[k]?'已开启':'关闭'
      return
    }
    case 'toggle':{
      const k=b.dataset.key;settings[k]=!settings[k];b.setAttribute('aria-pressed',settings[k]);this.preferences();return
    }
    case 'reset':Object.assign(settings,defaults);this.preferences();this.options(this.optionBack);return
    case 'guide':return this.guide()
    case 'solo':return this.solo()
    case 'options':return this.options()
    case 'controls':return this.controls()
    case 'online':return this.online()
    case 'credits':return this.credits()
    case 'chapter':{
      const n=chapterOf(+b.dataset.index)
      if(this.mode==='lobby')return n!==this.chapter&&this.game.net.send({t:'chapter',value:n})
      this.chapter=n;put('chapter',n)
      if(this.mode==='solo')return this.solo()
      if(this.mode==='online'){this.name=lockedName()||$('name').value;return this.online($('invite').value.replace(/[^A-Za-z0-9]/g,'').toUpperCase())}
      return
    }
    case 'level':{
     if(this.mode==='lobby')this.game.net.send({t:'difficulty',value:+b.dataset.index})
     else this.levelChange(+b.dataset.index);return
    }
    case 'record':return this.record(b.dataset.key)
    case 'archive':return this.records()
    case 'copy':case 'link':{
      const code=this.game.net?.code
      if(!code)return
      const text=id==='link'?new URL('?room='+code,location.href).href:code
      if(!navigator.clipboard)return toast(text,8500)
      navigator.clipboard.writeText(text).then(()=>toast(id==='link'?'邀请链接已复制':'房间码已复制')).catch(()=>toast(text,8500));return
    }
   }
 }
}
