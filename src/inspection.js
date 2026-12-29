import {valveIDs,extIDs,parts,lineNames,rhythmNames,trimText,landmarks,reelNames,faceTime,markTime} from './chapters.js'
import {assistCase,focusPhase,focusWidth,pipeTrace,turnPipe,strip} from './cases.js'
import {backBtn,button,$,toast} from './shell.js'
import {cowardName} from './game.js'
const h=(a,b)=>`<h3>${a}</h3><small>${b}</small>`
const gear=(n,desc,label=desc,extra='',attr='')=>button('gear',label,'gear '+extra,`data-n="${n}" aria-label="${desc}" ${attr}`)
const press=(title)=>button('press',title,'push')
function compass(){
 return `<svg class="antique" viewBox="-76 -84 152 158" aria-hidden="true">
   <defs><radialGradient id="enamel"><stop stop-color="#6d664d"/><stop offset=".66" stop-color="#2b332b"/><stop offset="1" stop-color="#0d100d"/></radialGradient>
   <linearGradient id="edge"><stop stop-color="#7f4c23"/><stop offset=".26" stop-color="#ffdc99"/><stop offset=".57" stop-color="#68421b"/><stop offset=".77" stop-color="#d9a96a"/><stop offset="1" stop-color="#462c12"/></linearGradient></defs>
   <circle cy="-71" r="9" fill="none" stroke="url(#edge)" stroke-width="4"/>
   <circle r="66" fill="#120e09" stroke="url(#edge)" stroke-width="6"/>
   <circle r="60" fill="url(#enamel)" stroke="#dfb773" stroke-width="2"/>
   ${Array.from({length:72},(_,i)=>`<path d="M0 -57v${i%3?3:6}" transform="rotate(${5*i})" stroke="#c6a771" stroke-width=".8"/>`).join('')}
   <circle r="45" stroke="#ac8c51" fill="none"/><circle r="23" stroke="#ac8c51" fill="none"/>
   ${['子','卯','午','酉'].map((v,i)=>`<text x="0" y="-32" fill="#eed19d" font-size="10" text-anchor="middle" transform="rotate(${90*i})">${v}</text>`).join('')}
   <g class="npoint"><path d="M0 -53L6 0H-6Z" fill="#e94e32"/><path d="M0 53L6 0H-6Z" fill="#d5cba9"/><path d="M0 -53L6 0L0 53Z" fill="#320e0d" opacity=".36"/></g>
   <circle r="7" fill="url(#edge)" stroke="#1a1410" stroke-width="2"/><circle r="2" fill="#3c2013"/>
   <path d="M-49 -17Q-36 -55 3 -52" stroke="#fcf4d0" stroke-width="4" opacity=".09" fill="none"/>
 </svg>`
}

const pathMap={3:'M25 0V16Q25 25 34 25H50',6:'M50 25H34Q25 25 25 34V50',9:'M0 25H16Q25 25 25 16V0',12:'M0 25H16Q25 25 25 34V50',5:'M25 0V50',10:'M0 25H50'}
export class Inspection{
 constructor(d,id){this.desk=d;this.g=d.g;this.id=id;this.s=this.g.s;this.r=this.s.rules;this.failed=false;this.playing=false}
 active(){return this.g.playing&&this.g.ui.mode==='mechanism'&&this.desk.inspection===this&&this.desk.current===this.id}
 open(){
  const {id,s,r,g}=this
  this.value=valveIDs.includes(id)?0:id==='manifold'?[...r.pipes]:id==='splice'?[1,2,3]:id==='chron'?(r.clock+r.fast)%720:''
  this.chosen=0
  this.line=''
  if(id==='premiere')g.sound.setMode('play')
  g.ui.show('mechanism',`<div class="dim closer"><div class="device apparatus ${id}" role="dialog" aria-modal="true">${'<i class="screw"></i>'.repeat(4)}${backBtn()}<div id="face"></div><div class="panelhint" id="assist" hidden></div><div id="fail" aria-live="polite"></div></div></div>`)
  this.paint()
  if(extIDs.includes(id))this.listen()
 }
 paint(){
   const {id,r,s,g,value:v}=this,face=$('face')
   if(!face||!this.active())return
   let content=''
   if(id==='needleChest'){
     const locked=g.p.name.match(/^懦夫 [1-4] 号$/),nick=locked?g.p.name:cowardName(g.id+1)
     content=`<div class="inlay">${compass()}<div><small>槐 安　·　柜 023</small><h3>指怪针</h3><p>此物品为外挂，拾取后自动变成懦夫，以后你的昵称就叫做<b>${nick}</b></p><div class="itemnote">仅你可以在地图上看见鬼。每局一枚，改名将在这台设备上保留。</div></div></div><div class="btnrow">${button('declineNeedle','放弃使用','btn')}${button('confirmNeedle','确定使用','btn main')}</div>`
   }
   if(valveIDs.includes(id)){
     const i=valveIDs.indexOf(id),a=v+r.trim[i],ang=-110+a*22
     const ticks=Array.from({length:11},(_,j)=>{let t=(j*22-110)*Math.PI/180;return `<text x="${140+83*Math.sin(t)}" y="${119-83*Math.cos(t)}" font-size="14" text-anchor="middle">${j}</text><path d="M140 13v11" stroke="#513323" stroke-width="2" transform="rotate(${j*22-110} 140 114)"/>`}).join('')
     content=h(parts[i]+' 号调压阀','实压表　 /　表差 '+trimText(r,i)+' 格')+`<div class="vplate"><svg viewBox="0 0 280 168">${ticks}<path d="M140 114L137 46L140 16L143 46Z" transform="rotate(${Math.min(134,Math.max(-134,ang))} 140 114)" fill="#ae3325"/><circle cx="140" cy="114" r="8"/><text x="140" y="75" font-size="12" text-anchor="middle">实压</text><text x="140" y="151" font-size="19" text-anchor="middle">${a} 格</text></svg></div>
     <div class="wheelrow">${gear(-1,'刻度降低','−')}<b>手轮　${v}</b>${gear(1,'刻度升高','＋')}</div>
     <p class="refcard">登记簿　 /　${parts.map((a,j)=>a+'　'+r.pressure[j]).join('　　')}</p>${press('锁紧阀门')}`
   }else if(id==='manifold'){
     const {wet}=pipeTrace(v)
     content=h('调压歧管','转动管节　·　两处表头均须通水')+`<div class="pipeface">${v.map((q,i)=>{
       const sensor=i===5||i===9,live=wet.includes(i)
       return gear(i,'管节 '+(i+1),`<svg viewBox="0 0 50 50"><path d="${pathMap[q]}" fill="none" stroke="#181b16" stroke-width="17"/><path d="${pathMap[q]}" fill="none" stroke="${live?'#67bdbe':'#937a5c'}" stroke-width="13"/><path d="${pathMap[q]}" fill="none" stroke="${live?'#caeece':'#cdaa7e'}" stroke-width="3"/>${sensor?`<circle cx="25" cy="25" r="11" fill="${live?'#20665a':'#302b20'}" stroke="#ffc269" stroke-width="3"/><path d="M25 25l${live?'5 -4':'-5 -4'}" stroke="#ffe3aa" stroke-width="2"/>`:''}</svg>`)
     }).join('')}</div>${press('接通水路')}`
   }else if(id==='splice'){
     content=h('检 片 台','票根　 /　'+landmarks[r.frames[0]]+'　→　'+landmarks[r.frames[3]])+`<div class="filmwork">${v.map((n,i)=>{
        const [a,b]=strip(r,n)
        return `<div class="bitrow"><small>${reelNames[Math.abs(n)-1]}</small><div class="reelpiece"><b>${landmarks[a]}</b>⟶<b>${landmarks[b]}</b></div>${gear(i,'翻面第 '+(i+1)+' 卷','翻面')}${gear(3+i,'上移第 '+(i+1)+' 卷','↑','',i===0?'disabled':'')}${gear(6+i,'下移第 '+(i+1)+' 卷','↓','',i===2?'disabled':'')}</div>`
     }).join('')}</div>${press('接合胶片')}`
   }else if(id==='premiere'){
     content=h('银 幕 定 格','放映中　·　不要让他靠近')+`<div id="focusStill">${[0,1,2].map(n=>`<i class="${n<s.exposed?'fixed':''}">0${n+1}</i>`).join('')}</div><div class="focusTrack"><i style="width:${focusWidth(s)*200}%"></i><b id="focusMark"></b></div>${press('定　格')}<div class="realtime">定格时追逐仍在继续，可暂时撤离</div>`
   }else if(extIDs.includes(id)){
     const e=extIDs.indexOf(id),beats=r.pulses[e]
     content=h(lineNames[e]+' · 副机','按来电的音调与顺序回拨')+`<div class="tonebank">${rhythmNames.map((n,i)=>gear(i,n,`<i class="echoLed"></i><b>${n}</b>`,'tone')).join('')}</div><p class="tones">${beats.split('').map((_,i)=>`<b>${v[i]!=null?rhythmNames[v[i]]:'·'}</b>`).join('')}</p><div class="phoneline">${button('listen','重听','btn')}${gear(-1,'删除上一音','退格')}${press('回拨')}</div>`
   }else if(id==='pbx'){
     content=h('零 号 总 机','长途账簿　 /　'+r.routing.map(i=>lineNames[i]).join('　›　'))+`<div class="wires">${parts.map((n,j)=>`<div><b>${n}</b>${Array.from({length:6},(_,i)=>gear(j*10+i+1,n+'排第'+(i+1)+'孔',`<span>${i+1}</span>`,'jack',`aria-pressed="${+v[j]===i+1}"`)).join('')}</div>`).join('')}</div>
     <p class="refcard">${lineNames.map((n,i)=>n+'　'+r.sockets[i]).join('　　')}</p>${press('合上总机')}`
   }else if(id==='chron'){
     content=h('门 厅 挂 钟','断线记录　'+markTime(r)+'　 /　快 '+r.fast+' 分钟')+`<div class="timecard"><time>${faceTime(v)}</time><div>${gear(-60,'退一小时','− 时')}${gear(60,'进一小时','＋ 时')}${gear(-5,'退五分钟','− 5 分')}${gear(5,'进五分钟','＋ 5 分')}</div></div>${press('校准挂钟')}`
   }
   face.innerHTML=content
   $('fail').textContent=this.line
   const prompt=$('assist')
   if(s.guided&&id!=='needleChest'){
     prompt.hidden=false;prompt.textContent=assistCase(s,id)
   }
   this.update()
 }
 update(){
   if(this.id!=='premiere'||!this.active())return
   const s=this.s,n=$('focusMark')
   if(!n)return
   const lag=this.g.net?Math.min(.14,this.g.net.rtt*.00065):0
   n.style.left=(focusPhase(s,s.t+lag)*100)+'%'
   if(this.phase!==s.exposed){
     this.phase=s.exposed
     document.querySelectorAll('#focusStill i').forEach((el,i)=>el.classList.toggle('fixed',i<s.exposed))
     $('fail').textContent=''
   }
 }
 key(e){
   if(this.id==='needleChest')return
   if(!this.active()||e.target.closest?.('button'))return
   if(e.code==='Space'||e.code==='Enter'){e.preventDefault();this.action('press')}
   if(extIDs.includes(this.id)&&/^[123]$/.test(e.key))this.action('gear',{dataset:{n:+e.key-1}})
   if(valveIDs.includes(this.id)&&/^Arrow(Left|Right)$/.test(e.code))this.action('gear',{dataset:{n:e.code==='ArrowRight'?1:-1}})
 }
 playTone(i){
   const n=[262,439,697][i]
   this.g.sound.strike(n,n*.995,.285,.24,0,false)
 }
 listen(){
   const ix=extIDs.indexOf(this.id)
   if(this.playing||ix===-1)return
   const pulse=this.r.pulses[ix]
   this.value='';this.playing=true;this.line='';this.paint()
   const pads=[...document.querySelectorAll('.echoLed')]
   let j=0
   const play=()=>{
     if(!this.active())return
     pads.forEach(el=>el.classList.remove('on'))
     if(j===pulse.length){this.playing=false;$('fail').textContent='请回拨';return}
     const i=+pulse[j++];pads[i].classList.add('on');this.playTone(i)
     $('fail').textContent='来电　'+j+' / '+pulse.length
     setTimeout(()=>{pads[i].classList.remove('on')},355)
     setTimeout(play,535)
   }
   setTimeout(play,413)
 }
 result(ok,e){
   if(ok||e.done){
     if(e.note)return this.desk.read(e.note)
     this.g.resume()
     return
   }
   this.line=e.line||'卡住了。';this.failed=true
   if(extIDs.includes(this.id))this.value=''
   this.paint()
   const face=$('face')
   if(face)face.animate([{transform:'translateX(-4px)'},{transform:'translateX(4px)'},{transform:'none'}],{duration:210})
 }
 action(action,b){
   if(!this.active())return
   const {id,s,g,r}=this
   if(this.playing)return
   if(id==='needleChest'){
     if(action==='confirmNeedle')g.send('needle',{value:true})
     else if(action==='declineNeedle'){g.send('needle',{value:false});g.resume()}
     return
   }
   if(action==='listen')return this.listen()
   if(action==='press'){
     if(extIDs.includes(id)&&this.value.length!==r.pulses[extIDs.indexOf(id)].length){
       this.line='还有音没填完。';this.paint();return
     }
     g.send('submit',{id,value:this.value});return
   }
   if(action!=='gear')return
   const n=Number(b.dataset.n)
   if(!Number.isInteger(n))return
   this.line=''
   if(valveIDs.includes(id))this.value=(this.value+n+10)%10
   if(id==='manifold')this.value[n]=turnPipe(this.value[n])
   if(id==='chron')this.value=(this.value+n+720)%720
   if(id==='splice'){
      if(n<3)this.value[n]*=-1
      else {
        const i=n%3,j=i+(n>=6?1:-1)
        if(j>=0&&j<3)[this.value[i],this.value[j]]=[this.value[j],this.value[i]]
      }
   }
   if(id==='pbx'){
     const i=Math.floor(n/10)
     const a=this.value.padEnd(3,'0').split('');a[i]=String(n%10);this.value=a.join('')
   }
   if(extIDs.includes(id)){
     if(n===-1)this.value=this.value.slice(0,-1)
     else if(this.value.length<r.pulses[extIDs.indexOf(id)].length){this.value+=n;this.playTone(n)}
   }else g.sound.fx('switch')
   this.paint()
 }
}
