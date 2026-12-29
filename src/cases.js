import {byId,roomAt,random,range,canReach} from './layout.js'
import {chapterOf,chapters,valveIDs,rollIDs,extIDs,parts,lineNames,landmarks,faceTime,rhythmNames} from './chapters.js'

export function manifest(seed,chapter){
 const c=chapterOf(chapter), rng=random(seed^0x6c94bc07)
 const pick=n=>Math.floor(rng()*n)
 const shuffle=(a)=>{for(let i=a.length-1;i>0;i--){let j=pick(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
 if(c===2){
   let pressure=shuffle([3,4,5,6,7]).slice(0,3),trim=shuffle([-2,-1,1,2]).slice(0,3)
   let solved=pipeTemplates[pick(pipeTemplates.length)]
   let pipes=solved.map(a=>turnPipe(a,pick(4)))
   if(pipeTrace(pipes).pass)pipes[4]=turnPipe(pipes[4])
   return {pressure,trim,pipes}
 }
 if(c===3){
   const frames=shuffle([0,1,2,3])
   const pairs=shuffle(frames.slice(1).map((n,i)=>pick(2)?[frames[i],n]:[n,frames[i]]))
   if(pairs.every((q,i)=>q[0]===frames[i]))pairs[0].reverse()
   return {frames,pairs}
 }
 if(c===4){
   let routing=shuffle([0,1,2]),sockets=shuffle([1,2,3,4,5,6]).slice(0,3),pulses=[4,5,5].map(n=>{
     let a=[pick(3)]
     while(a.length<n)a.push((a.at(-1)+1+pick(2))%3)
     return a.join('')
   })
   return {routing,sockets,pulses,clock:(pick(12)*60+pick(12)*5),fast:5*(1+pick(5))}
 }
 return {}
}
export function tuning(base,c){
 if(!c||c===1)return base
 return {...base,speed:Math.min(4.06,base.speed+[0,0,.19,.3,.4][c]),walk:base.walk+[0,0,.23,.29,.37][c],
  ears:base.ears*[0,0,1.17,1.09,1.31][c],sight:base.sight+(c===3?-.42:c===4?1.85:.84),
  grace:Math.max(12,Math.round(base.grace*[0,0,.84,.77,.7][c])),lost:base.lost+(c-1)*.41}
}
// Edges in clockwise order, north=1, east=2, south=4, west=8. Match inlet to outlet through both gauges.
export const turnPipe=(n,r=1)=>((n<<r)|(n>>>(4-r)))&15
export const pipeTemplates=[
 [6,12,6,12,3,5,5,3,6,3,9,12],
 [6,10,10,12,3,6,12,3,3,9,3,9],
 [6,12,6,12,12,5,5,6,3,9,3,9],
 [6,12,6,12,12,3,9,6,3,10,10,9]
]
// Build paths from hand-drawn centre lines to avoid ambiguous corners.
const tracks=[
 [4,0,1,5,9,10,6,2,3,7],
 [4,8,9,5,1,2,6,10,11,7],
 [4,5,9,10,11,7],
 [4,8,9,5,6,2,3,7]
]
const bit=d=>({1:2,'-1':8,4:4,'-4':1}[d])
tracks.forEach((t,j)=>t.forEach((n,i)=>{pipeTemplates[j][n]=(i===0?8:bit(t[i-1]-n))|(i===t.length-1?2:bit(t[i+1]-n))}))
export function pipeTrace(b){
 const wet=[],fail=()=>({wet,pass:false})
 let n=4,from=8
 while(n>=0&&n<12&&!wet.includes(n)){
    if(!(b[n]&from))break
    wet.push(n)
    const out=b[n]^from
    if(n===7&&out===2)return {wet,pass:wet.includes(5)&&wet.includes(9)}
    if(n%4===0&&out===8||n%4===3&&out===2)return fail()
    n+=({1:-4,2:1,4:4,8:-1}[out]??0);from=turnPipe(out,2)
 }
 return fail()
}
export const tubeShape=a=>[5,10].includes(a)?1:[3,6,9,12].includes(a)?2:0
export function validPipes(r,b){return Array.isArray(b)&&b.length===12&&b.every((v,i)=>Number.isInteger(v)&&tubeShape(v)===tubeShape(r.pipes[i]))&&pipeTrace(b).pass}
// Signed reels are 1-based. Negative orientation plays a strip tail first.
export function strip(r,i){const q=r.pairs[Math.abs(i)-1];return i<0?[q[1],q[0]]:q}
export function solutionFilm(r){
 return r.frames.slice(0,-1).map((n,i)=>{
   const j=r.pairs.findIndex(pair=>pair.includes(n)&&pair.includes(r.frames[i+1]))
   return (j+1)*(r.pairs[j][0]===n?1:-1)
 })
}
export const connection=r=>r.routing.map(i=>r.sockets[i]).join('')
export const valveSetting=(r,i)=>r.pressure[i]-r.trim[i]
export const focusPhase=(s,t=s.t)=>Math.abs(((t-s.showStart)*(.51+.032*s.exposed))%2-1)
export const focusWidth=s=>[.199,.151,.116][s.difficulty]+(s.trips>=3?.035:0)
export const tripWire=s=>s.chapter===4&&s.dialled&&s.transmitted<8
export const gotAll=(s,ids)=>ids.every(id=>s[id])
export const chapterProof=s=>chapters[chapterOf(s.chapter)].facts
export function readyExit(s){
 switch(s.chapter){
   case 2:return s.drained&&s.key
   case 3:return s.exposed===3&&s.key
   case 4:return s.transmitted>=8
   default:return s.power&&s.key&&s.answered===3
 }
}
export function caseInit(chapter){
 const c=chapterOf(chapter)
 return {chapter:c,needleOwner:-1,...(c===3?{exposed:0,showStart:-1}:c===4?{transmitted:0,dialled:false}:{})}
}
export function present(s,it){
 if(!it||it.chapter&&it.chapter!==(s.chapter||1))return false
 if(it.kind==='supply')return Number(s.supplies?.[it.index])>0
 if(it.kind==='collect'&&s[it.id])return false
 if(it.id==='finish')return !!s.chron
 if(it.id==='intro4'&&s.chron)return false
 return true
}
const point=q=>({x:q.x,z:q.z,f:q.f})
function stageOK(sim,p,it,note,key='switch',loud=23){
 const s=sim.s
 s[it.id]=true;sim.toSave=true
 if(note)sim.see(p,note,false)
 sim.emit('fx',{key,...point(it)})
 sim.emit('step',{id:it.id,who:p.id})
 sim.noise(it,loud,true)
}
function locked(s,id){
 switch(id){
   case 'lineA':case 'lineB':case 'lineC':return !s.hub?'轴芯空着。黄铜手轮还在一楼器械间。':!s.docs.includes('flow')?'旁边夹着张借条。实压表随水疗登记簿送回接待了。':null
   case 'manifold':return !gotAll(s,valveIDs)?'三只压力表还没全部回到刻度上。':null
   case 'drain':return !s.manifold?'上面没通。调压室的管线还没接好。':null
   case 'seal':return !s.drained?'水压抵着匣盖。泵站的排水阀还没开。':null
   case 'splice':return !s.docs.includes('ticket')?'片窗里只留了一行字。请验票根。':!gotAll(s,rollIDs)?'检片台上还空着片槽。放映员把片子分开藏了。':null
   case 'premiere':return !s.splice?'机芯空转。先在楼上接好三卷片。':null
   case 'tin':return s.exposed<3?'卡榫被银幕的继电器扣住了。':null
   case 'echoC':case 'echoE':case 'echoW':return !s.headset?'插孔边刻着“耳机由护士长代管”。':!s.docs.includes('wireLog')?'病案室的账簿上还没签名。':null
   case 'pbx':return !gotAll(s,extIDs)?'接线板上压着三张空回单。':null
   case 'chron':return !s.pbx?'指针被锁在总机的回路里。':null
   case 'finish':return !s.chron?'听筒没有声音。':null
 }
}
export function caseInteract(sim,p,it){
 const s=sim.s,id=it.id,info=locked(s,id)
 if(info)return sim.hint(p,info)
 if(s[id]){
    if(extIDs.includes(id))return sim.see(p,id)
    if(id==='pbx')return sim.see(p,'unplug')
    if(id==='premiere')return sim.see(p,'shown')
    if(id==='seal')return sim.see(p,'drowned')
    return sim.hint(p,'机关已经扣紧了。')
 }
 if(id==='drain'){
    stageOK(sim,p,it,null,'drain',90);sim.emit('haunt',{effect:'storm'})
    s.drained=true;return
 }
 if(id==='tin'||id==='seal'){
    stageOK(sim,p,it,null,'locker',31);s.key=true
    sim.emit('pickup',{id,who:p.id,...point(it)})
    if(id==='seal')sim.see(p,'drowned')
    return
 }
 if(id==='finish'){
    if(s.dialled)return sim.hint(p,'送话中。留在值班台旁边。')
    s.dialled=true;sim.toSave=true;sim.emit('fx',{key:'tape',...point(it)})
    sim.emit('step',{who:p.id,id:'broadcast'})
    callHunter(sim,it);return
 }
 if(id==='premiere'&&s.showStart<0){
   s.showStart=s.t;sim.emit('fx',{key:'reel',...point(it)})
   callHunter(sim,it)
 }
 if(extIDs.includes(id)&&!sim.cooldown(p,'phone',2)){sim.emit('fx',{key:'tape',...point(it)});sim.noise(it,40,true)}
 sim.emit('panel',{id},p.id)
}
function callHunter(sim,at){
 const {s}=sim,g=s.ghost
 if(g.mode==='attack'||g.mode==='rush'||g.mode==='hunt')return
 if(g.mode==='asleep'||g.mode==='stun')g.mode='walk'
 sim.noise(at,240,true)
}
export function caseSubmit(sim,p,it,value,when){
 const {s}=sim,r=s.rules,id=it.id
 if(it.kind!=='device'||!present(s,it)||locked(s,id)||s[id])return sim.emit('result',{id,ok:false,line:s[id]?'同伴已经完成了。':'条件尚未满足。',done:!!s[id]},p.id)
 if(sim.cooldown(p,'case',id==='premiere'?.25:.5,when))return
 let ok=false,note=null,fail='没有接通。'
 if(valveIDs.includes(id)){
   ok=value===valveSetting(r,valveIDs.indexOf(id));fail='表针偏了。留意表上的误差。'
 }else if(id==='manifold'){
   ok=validPipes(r,value);fail='有一段管路还是干的。'
 }else if(id==='splice'){
   ok=Array.isArray(value)&&value.length===3&&value.every((v,i)=>v===solutionFilm(r)[i])
   fail='齿孔对不上。看首尾两帧。'
 }else if(id==='premiere'){
   if(s.showStart<0)return
   ok=Math.abs(focusPhase(s)-.5)<=focusWidth(s)
   fail='跑片了。白线再近一点。'
   if(ok){
     s.exposed++;sim.toSave=true;sim.emit('fx',{key:'switch',...point(it)})
     if(s.exposed<3){sim.emit('step',{id:'frame',who:p.id,n:s.exposed});return}
     note='shown';callHunter(sim,it)
   }
 }else if(extIDs.includes(id)){
   ok=value===r.pulses[extIDs.indexOf(id)];note=id;fail='回音不对。听筒里又响了一遍。'
 }else if(id==='pbx'){
   ok=value===connection(r);note='unplug';fail='线路交叉。账簿的登记顺序还在吗？'
 }else if(id==='chron'){
   ok=r.clock===value;fail='时针弹回来了。钟比实际走得快。'
 }else return
 if(ok){
   const cue=valveIDs.includes(id)||id==='manifold'?'valve':id==='splice'?'reel':id==='pbx'||extIDs.includes(id)?'relay':'switch'
   stageOK(sim,p,it,note,cue,id==='premiere'?115:28)
   if(id==='manifold'||id==='splice'||id==='pbx')s.power=true
   if(extIDs.includes(id))callHunter(sim,it)
 }else{
   s.trips++;sim.noise(it,41,true);sim.emit('fx',{key:'deny',...point(it)})
 }
 sim.emit('result',{id,ok,line:ok?'':fail,note:ok?note:null},p.id)
}
export function tickCase(sim,dt){
 const {s}=sim
 if(!tripWire(s))return
 const it=byId('finish'),any=s.players.find(p=>p.online&&!p.hiding&&p.captured<0&&range(p,it)<3.35&&p.f===0&&canReach(p,{...it,reach:3.35},s.doorMask))
 if(any)s.transmitted=Math.min(8,s.transmitted+dt)
 else s.transmitted=Math.max(0,s.transmitted-dt*.42)
 if(s.transmitted>=8){
   stageOK(sim,any,it,null,'relay',66);s.key=true;s.answered=3
   sim.emit('haunt',{effect:'storm'});sim.toSave=true
 }
}
export function caseGoal(s,p){
 const goal=(id,line,help)=>({id,at:byId(id),title:line,hint:help,label:(byId(id).f+1)+' F　'+roomAt(byId(id))})
 if(readyExit(s))return goal('exit',s.opened?'在门厅集合':s.gate?'铁闸正在升起':'打开门厅铁闸',s.opened?'所有人都要站到闸口前':'别忘了还被绑着的同伴')
 const c=s.chapter,read=id=>s.docs.includes(id)
 if(!read('intro'+c)&&!s.power&&!s.hub&&!s.reelA&&!s.headset&&s.docs.length===0)return goal('intro'+c,'接听值班台的电话','左边木台上，台灯旁有一部黑色座机')
 const nearest=list=>list.slice().sort((a,b)=>(Math.abs(p.f-byId(a).f)-Math.abs(p.f-byId(b).f))*17+range(p,byId(a))-range(p,byId(b)))[0]
 if(c===2){
   if(!read('flow'))return goal('flow','核对水疗登记簿','穿过放射科，沿东南连廊去水疗接待')
   if(!s.hub)return goal('hub','取走黄铜手轮','器械间，工作台上靠近发电机的那一侧')
   if(!gotAll(s,valveIDs)){
     const id=nearest(valveIDs.filter(i=>!s[i])),i=valveIDs.indexOf(id)
     return goal(id,'校准'+parts[i]+'阀　'+valveIDs.filter(k=>s[k]).length+' / 3','转动手轮，让实压指在 '+s.rules.pressure[i]+' 格')
   }
   if(!s.manifold)return goal('manifold','接通调压歧管','旋转管节，让水从左经两处表头到右')
   if(!s.drained)return goal('drain','启动底池排水泵','泵站北墙那只红色手轮')
   return goal('seal','打开沉淀池的样本匣','圆池后面靠墙的木匣内有钥匙')
 }
 if(c===3){
   if(!read('ticket'))return goal('ticket','取回最后一张票','穿过保卫科，去西南连廊另一头的售票处')
   if(!read('edit')&&!gotAll(s,rollIDs))return goal('edit','寻找放映员的手记','上礼堂的二楼，检查放映室的台灯旁')
   if(!gotAll(s,rollIDs)){
     const id=nearest(rollIDs.filter(k=>!s[k]))
     return goal(id,'找回'+byId(id).name+'　'+rollIDs.filter(k=>s[k]).length+' / 3',['位置在道具间正中的箱子上','暗房洗片池旁，靠近窗户','录音机旁边的小桌上'][rollIDs.indexOf(id)])
   }
   if(!s.splice)return goal('splice','将三卷片接成一卷','参照票根的首尾，拼合相邻两帧')
   if(!s.premiere)return goal('premiere','在礼堂放映　'+s.exposed+' / 3','光标扫过中心时定格。开机声会引来放映员')
   return goal('tin','从后台取走钥匙','银幕后面的胶片铁盒已经解锁')
 }
 if(c===4){
   if(!read('wireLog'))return goal('wireLog','查阅长途账簿','中央廊右手边，病案室的台灯旁')
   if(!s.headset)return goal('headset','取走话务员耳机','护士长室，写字台上留着一副耳机')
   if(!gotAll(s,extIDs)){
     const id=nearest(extIDs.filter(k=>!s[k]))
     return goal(id,'回拨'+lineNames[extIDs.indexOf(id)]+'副机　'+extIDs.filter(k=>s[k]).length+' / 3','找到墙上电话。记住灯和音调，再按原顺序回拨')
   }
   if(!s.pbx)return goal('pbx','回到零号总机接线','按长途账簿次序，接入三张回单的孔号')
   if(!s.chron)return goal('chron','校准门厅挂钟','抬头看铁闸上方。按话务记录，把时针往回拨')
   if(!s.dialled)return goal('finish','接起最后一通电话','接通后有人守住值班台八秒，其他人掩护')
   return goal('finish','维持广播　'+Math.floor(s.transmitted)+' / 8','留在听筒三米以内，进度会被干扰')
 }
}
export function assistCase(s,id){
 const r=s.rules
 if(valveIDs.includes(id)){const i=valveIDs.indexOf(id);return parts[i]+'阀刻度调到 '+valveSetting(r,i)+'，使实压等于 '+r.pressure[i]+' 格'}
 if(id==='manifold')return '从左侧蓝口接入。水流必须经过两枚金圈，再从右侧红口流出。'
 if(id==='splice')return '画面顺序　'+r.frames.map(i=>landmarks[i]).join(' › ')
 if(id==='premiere')return '白色游标到红框中心时按下定格，之前成功的帧不会丢失。'
 if(extIDs.includes(id))return r.pulses[extIDs.indexOf(id)].split('').map(i=>rhythmNames[i]).join('　›　')
 if(id==='pbx')return r.routing.map(i=>lineNames[i]+' '+r.sockets[i]).join('　›　')
 if(id==='chron')return '实际时刻　'+faceTime(r.clock)
 return ''
}
export function caseLights(s){
 if(s.chapter===2)return [['阀组',gotAll(s,valveIDs)],['水泵',!!s.drained],['铜匙',s.key]]
 if(s.chapter===3)return [['接片',!!s.splice],['放映',s.exposed===3],['铜匙',s.key]]
 if(s.chapter===4)return [['总机',!!s.pbx],['校时',!!s.chron],['送话',s.transmitted>=8]]
 return [['市电',s.power],['保卫科铜匙',s.key],['楼上呼叫',s.answered===3]]
}
