import {equipment} from './supplies.js'
import {objective,powerHint} from './guide.js'
import {fileURL} from './assets.js'
import {Inspection} from './inspection.js'
import {caseLights} from './cases.js'
import {chapterName} from './chapters.js'
import {plan,marginNote,zoneAt,zoneName} from './plan.js'
import {roomAt,clamp} from './layout.js'
import {proofCount,ampTotal,FUSES,cameOut} from './game.js'
import {documentFor,filmNames,evidence,titles,pickupLabels,difficulties,ending} from './story.js'
import {$,paperText,panel,button,backBtn,duration,timeStr,toast,get,put,settings} from './shell.js'
import {icon,keyTag,esc} from './icons.js'
const contain=(what,extra='')=>`<div class="dim closer"><div class="${extra}">${what}</div></div>`
const screw='<i class="screw"></i>'.repeat(4)
export class Desk{
 constructor(g){this.g=g;this.ui=g.ui;this.mode='';this.annotate=get('annotate',false)===true}
 read(id){
   const {g}=this
   g.modal()
   if(id==='film')return this.mechanism('viewer')
   this.ui.show('read',contain(paperText(documentFor(id,g.s.rules)),'paperbox'))
   g.sound.fx('paper')
 }
 mechanism(id){
   const {g}=this,s=g.s,r=s.rules
   g.modal()
   let html=''
   this.current=id
   if(id==='needleChest'||s.chapter>1&&id!=='exit'){
     this.inspection=new Inspection(this,id);return this.inspection.open()
   }
   if(id==='exit'){
     const labels=caseLights(s),vs=labels.map(v=>v[1])
     html=`<h3>夜 间 门 禁</h3><small>槐安疗养院　·　联锁装置　07</small><div class="gateled">${labels.map(([k],i)=>`<div><i class="led ${vs[i]?'yes':''}"></i><b>${k}</b>${i===2&&s.chapter===1?'<em>'+s.answered+' / 3</em>':''}</div>`).join('')}</div><div class="caution">三路接通　方可提闸</div>`
   }
   if(id==='power'){
     this.mask=this.mask||0
     html=`<h3>总 配 电 盘</h3><small>槐安疗养院　主楼 · 乙组</small>
     <div class="meter"><div>额定负载<b>${r.amps} A</b></div><div>接入负载<b id="volts">${ampTotal(this.mask)} A</b></div></div>
     <div class="switches">${FUSES.map((a,i)=>button('lever',`<i></i><b>${a} A</b>`,'lever',`aria-pressed="${!!(this.mask>>i&1)}" data-i="${i}"`)).join('')}</div>
     ${button('submit','合　闸','push')}`
   }
   if(id==='viewer')return this.ui.show('mechanism',contain(`${backBtn()}<div class="negatives"><img alt="三张旧底片" src="${fileURL('art/film.webp')}"><div>${filmNames.map((a,i)=>`<span>${a}　${r.digits[i]}</span>`).join('')}</div></div><footer>槐安疗养院　放射科　　·　　1987.07.16</footer>`,'lightbox'))
   if(id==='safe'){
     this.dials=this.dials||[0,0,0];this.selected=0
     const turn=(i,d)=>button('dial',`<i class="${d===1?'up':'down'}"></i>`,'dialturn',`data-i="${i}" data-d="${d}" aria-label="${d===1?'向上':'向下'}拨动第 ${i+1} 位"`)
     html=`<h3>钥 匙 保 险 柜</h3><small>保卫科　·　铁闸铜匙</small><div class="dials">${r.signs.map((a,i)=>`<div class="roller"><em>${filmNames[a]}</em>${turn(i,1)}<b id="d${i}">${this.dials[i]}</b>${turn(i,-1)}</div>`).join('')}</div>${button('submit','转动把手','push')}`
   }
   this.ui.show('mechanism',contain(`${screw}${backBtn()}${html}${s.guided&&['power','safe'].includes(id)?'<div class="panelhint">'+(id==='power'?'合上总数与额定负载相等的几路':'按柜门顺序填入底片上的数字')+'</div>':''}<div id="fail"></div>`,'device'))
 }
 dial(i,d,val){
   this.dials[i]=val??(this.dials[i]+d+10)%10
   $('d'+i).textContent=this.dials[i];this.selected=i
   this.g.sound.fx('switch')
 }
 key(e){
   if(this.ui.mode!=='mechanism')return
   const id=this.current
   if(this.inspection?.active())return this.inspection.key(e)
   if(e.code==='Enter'&&!e.target.closest('button')){e.preventDefault();this.action('submit');return}
   if(id==='safe'){
    if(/^[0-9]$/.test(e.key)){this.dial(this.selected,0,+e.key);this.selected=(this.selected+1)%3}
    if(e.code==='ArrowLeft'||e.code==='ArrowRight')this.selected=(this.selected+(e.code==='ArrowRight'?1:2))%3
    if(e.code==='ArrowUp'||e.code==='ArrowDown')this.dial(this.selected,e.code==='ArrowUp'?1:-1)
   }else if(id==='power'&&/^[1-5]$/.test(e.key))document.querySelector('[data-act=lever][data-i="'+(+e.key-1)+'"]')?.click()
 }
 result(ok,e={}){
   if(this.inspection?.active())return this.inspection.result(ok,e)
   if(ok){this.g.resume();return}
   let el=document.querySelector('.device')
   if(el){
     $('fail').textContent=this.current==='safe'?'锁舌卡住了。':'跳闸'
     const s=this.g.s,help=el.querySelector('.panelhint')
     if(help&&s.guided){
       help.textContent=this.current==='power'?'试试这一组　'+powerHint(s):s.filmRead?'柜门上的顺序　'+s.rules.signs.map(k=>filmNames[k]+' '+s.rules.digits[k]).join('　'):'要先到放射科查看底片。'
     }
     el.animate([{transform:'translateX(0)'},{transform:'translateX(-7px)'},{transform:'translateX(5px)'},{transform:'translateX(-2px)'},{transform:'none'}],{duration:260})
   }
 }
 mapArt(s,p){
   let note=this.annotate||s.guided?marginNote(s,p):null
   if(s.guided){
     const goal=objective(s,p)
     note=goal?.at?{at:[goal.at],label:roomAt(goal.at)+' · '+(goal.at.kind?goal.at.name:'救援')}:null
   }
   const pencil=note?`<span class="pencil">${note.at[0].f+1} F　${note.label}</span>`:''
   const tracked=s.needleOwner===p.id
   const ghost=tracked?`<button class="needlelink" data-act="zone" data-value="ghost">◉　${s.ghost.f+1} F · ${roomAt(s.ghost)}</button>`:''
   return plan(s,p,this.floor,note,this.zone)+`<div class="mapfoot"><span class="mylocation">${p.f+1} F　${roomAt(p)}</span>${ghost}${pencil||'<span>'+timeStr(s.t)+'</span>'}</div>`
 }
 updateMap(s,p){
   const scene=$('plan')
   if(!scene||!this.g.net)return
   const svg=scene.querySelector('svg.plan')
   // Keep the controls in place under the player's finger while network positions change.
   if(svg){
     const old=scene.querySelector('.needlelink')
     if(old)old.textContent='◉　'+(s.ghost.f+1)+' F · '+roomAt(s.ghost)
     const tpl=document.createElement('template')
     tpl.innerHTML=this.mapArt(s,p)
     svg.replaceWith(tpl.content.firstChild)
   }
 }
 journal(map=false,id){
   const {g,ui}=this,{s,p}=g
   g.modal()
   let found=s.docs.slice().reverse()
   let html=''
   if(map){
     if(id==null){this.floor=p.f;this.zone=zoneAt(p)}
     else this.floor=+id
     html=`<div class="floorhead"><nav class="zonetabs">${['all','west','core','east'].map(v=>button('zone',zoneName(v),'',`aria-pressed="${v===this.zone}" data-value="${v}"`)).join('')}</nav>${s.guided?'<span class="guidedmap">引导模式</span>':button('annotate',this.annotate?'收起批注':'显示线索','marknote',`aria-pressed="${this.annotate}"`)}<div>${[0,1].map(i=>button('floor',(i+1)+' F','',`data-i="${i}" aria-pressed="${i===this.floor}"`)).join('')}</div></div><div id="plan">${this.mapArt(s,p)}</div>`
   }else{
     id=id||found[0]
     const list=found.map(k=>button('leaf',esc(titles[k]),'',`aria-pressed="${id===k}" data-key="${k}"`)).join('')
     const pocket=['fuse','films','key','hub','reelA','reelB','reelC','headset','needle'].filter(k=>k==='needle'?s.needleOwner===p.id:s[k]).map(k=>`<span>${icon(['fuse','films','key'].includes(k)?k:k.startsWith('reel')?'films':'spot',17)} ${pickupLabels[k]}</span>`).join('')
     const tool=equipment[p.gear]
     html=`<div class="pockets">${tool?'<span class="pocketAid">'+icon(tool.icon,18)+' '+tool.name+'　·　'+tool.hint+'</span>':''}${pocket||(tool?'':'<span>口袋空空</span>')}<span>${icon('mote',17)} 玻璃弹珠 × ${p.decoy}</span></div>
     <div class="archive-grid"><div class="entries">${list}</div>${id?paperText(documentFor(id,s.rules),false):'<div class="noentry">'+icon('book',55)+'<p class="muted">还没有写下什么。</p></div>'}</div>`
   }
   ui.show(map?'map':'journal',contain(`${backBtn()}<div class="tabs">${button('notes','现场笔记','',`aria-pressed="${!map}"`)}${button('map','楼层平面图','',`aria-pressed="${map}"`)}${button('guide','值班手册','')}</div>${html}`,'sheet wide notebook'+(map?' mapbox':'')))
   g.sound.fx('paper')
 }
 end(s,p){
   const g=this.g,net=g.net,full=proofCount(s)===3,win=s.phase==='won',story=win?ending(full,s.chapter):['第二天的交班簿上，多了一行你的名字。']
   const title=win?[null,['第四声铃','四个人的名字'],['第十七号','池底的戒指'],['末排九座','缺失的七秒'],['又一张账单','不再占线']][s.chapter][+full]:'值班未归'
   this.ui.show('end',`<div class="end ${win?'day':''}"><div class="final"><div class="kicker">${win?full?'DAWN　 /　 终章':'AGAIN　 /　 结局':'MISSING　 /　 留观'}</div><h2>${title}</h2>
    <div class="lastlines">${story.map((l,i)=>`<p style="--i:${i}">${l}</p>`).join('')}</div>
    <div class="endstats"><span>${chapterName(s.chapter)}</span><span>${difficulties[s.difficulty].name}　${duration(s.t)}</span><span>被捕 ${p.grabs} 次</span>${net?'<span>救援 '+p.rescues+' 次</span>':''}<span>证物 ${proofCount(s)} / 3</span></div>
    <div class="btnrow">${net?(net.host?button('again','返回候诊室','btn main'):''):button(win?'retry':'retrySave',win?'再值一夜':'再试一次','btn main')}${button('leave','返回主菜单')}</div></div></div>`)
 }
 action(id,b){
   switch(id){
     case 'gear':case 'press':case 'confirmNeedle':case 'declineNeedle':case 'listen':return this.inspection?.action(id,b)
     case 'zone':{
       const link=b.dataset.value
       if(link==='ghost'){
         if(this.g.s.needleOwner!==this.g.id)return
         const g=this.g.s.ghost;this.zone=zoneAt(g);this.floor=g.f
       }else this.zone=link
       return this.journal(true,this.floor)
     }
     case 'annotate':
       this.annotate=!this.annotate;put('annotate',this.annotate)
       return this.journal(true,this.floor)
     case 'floor':return this.journal(true,b.dataset.i)
     case 'leaf':return this.journal(false,b.dataset.key)
     case 'notes':return this.journal()
     case 'map':return this.journal(true)
     case 'lever':{
       let i=+b.dataset.i
       this.mask^=1<<i;b.setAttribute('aria-pressed',!!(this.mask>>i&1))
       $('volts').textContent=ampTotal(this.mask)+' A';$('fail').textContent=''
       this.g.sound.fx('switch');return
     }
     case 'dial':return this.dial(+b.dataset.i,+b.dataset.d)
     case 'submit':
       if(this.current==='power'||this.current==='safe'){
         this.g.send('submit',{id:this.current,value:this.current==='power'?this.mask:this.dials.join('')})
       }return
   }
 }
}
