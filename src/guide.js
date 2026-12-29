import {caseGoal} from './cases.js'
import {isOpen} from './layout.js'
// Optional task guidance selected at room creation. All objectives are derived
// from current authoritative inventory rather than a client-side counter.
import {byId,roomAt,range,planar,activeDoorMask,doors,clear,cut,clamp,ground,wrap,onStair} from './layout.js'
import {canStruggle,ampTotal,FUSES,codeOf} from './game.js'
import {approach,pathTo} from './path.js'
import {marginNote} from './plan.js'
export function powerHint(s){
 let mask=Array.from({length:32},(_,i)=>i).find(m=>ampTotal(m)===s.rules.amps)
 return FUSES.filter((_,i)=>(mask>>i)&1).join(' + ')+' = '+s.rules.amps+' A'
}
export function objective(s,p,touch=false){
 if(!s.guided||s.phase!=='play')return
 const E=touch?'点手掌':'按 E',mark=touch?'点标记':'按 G'
 if(p.captured>=0){
   if(canStruggle(s,p))return {title:'挣脱束带',hint:'指针进入红区时'+E+'，成功三次'}
   const left=Math.ceil(70-s.t+p.heldSince)
   return {title:'等待同伴解扣',hint:mark+' 发出求救信号'+(p.knots&&left>0?'　·　'+left+' 秒后可自救':'')}
 }
 if(p.hiding)return {title:'躲在更衣柜里',hint:'等脚步声走远，再'+E+' 离开'}
 let note=marginNote(s,p),item=note.at[0]
 if(item.kind==='bell')item=byId('bell'+s.rules.order[s.answered])
 const rescue=item.captured>=0
 if(rescue){
   const other=s.players.some(q=>q.id!==p.id&&q.help===item.id)
   return {id:'rescue'+item.id,at:item,title:other?'掩护正在救人的同伴':'救出受困的同伴',
     hint:other?(touch?'扔出玻璃弹珠':'按 Q 扔出弹珠')+' 引走她':(touch?'按住手掌':'停下，按住 E')+'，红区松手　'+item.belts+' / 3'}
 }
 if(s.chapter>1)return caseGoal(s,p)
 const label=(item.f+1)+' F　'+roomAt(item)
 const id=item.id
 const tip=(title,hint)=>({id,title,hint,at:item,label})
 switch(id){
    case 'handover':return tip('翻看值班台的交班簿','走到左侧台灯旁，对准桌上的本子'+E)
    case 'fuse':return tip('拿到瓷芯保险管','沿中央廊往北，在洗衣机顶上找')
    case 'power':return tip('接通大楼电源','拨动分路闸，让总数等于 '+s.rules.amps+' A')
    case 'calls':return tip('查阅夜间呼叫记录','查看台灯旁的登记表，记住三个呼叫时间')
    case 'films':return tip('取走牛皮纸片袋','在手术台后方的窗下，找到桌上的底片')
    case 'viewer':return tip('将底片放上观片灯','对准墙上的灯箱'+E+'，记下三组铅字')
    case 'safe':return tip('取出铁闸铜匙','按照柜门的部位排序，转动密码盘')
    case 'exit':return tip(s.opened?'在铁闸前集合':s.gate?'等铁闸升起':'回门厅，打开铁闸',
        s.gate?'全员靠近出口，脚步声还没停':E+' 提闸，让所有人回到门前')
    default:
       if(item.kind==='bell'){
         const seq=s.rules.order.map(k=>201+k)
         return tip('按响 '+(201+item.index)+' 床头铃　'+s.answered+' / 3',seq.join(' → ')+'　·　枕边的红钮')
       }
 }
}
const stands={handover:[-2.84,9.75],fuse:[-2.89,-10.29],power:[-12.95,-10.7],films:[-11.53,-10.9],calls:[6.52,1.85],viewer:[7.76,11.18],safe:[-13.58,10.5],exit:[0,11.19]}
function access(q){
 const st=stands[q.id]
 if(st)return {x:st[0],z:st[1],f:q.f}
 return approach(q,activeDoorMask,1.27)||q
}
export class Route {
 next(s,p,task){
   const q=task?.at
   if(!q)return null
   let near=range(q,p)
   if(near<4.35&&clear(p,q,s.doorMask,2.21,q.id)){
     const mix=clamp(1-1.77/near,0,1)
     if(near<1.88||clear(p,{x:p.x+(q.x-p.x)*mix,z:p.z+(q.z-p.z)*mix,f:p.f},s.doorMask,0,'',.265))
       return {point:q,distance:near,final:true}
   }
   if(this.id!==task.id||!this.origin||s.doorMask!==this.mask||range(p,this.origin)>1.08||s.t<this.t||s.t-this.t>1.15){
     this.nodes=pathTo(p,access(q));this.mask=s.doorMask
     this.t=s.t;this.id=task.id
     this.origin={x:p.x,z:p.z,f:p.f}
   }
   const path=this.nodes
   while(path.length>1&&(planar(p,path[0])<.142||range(p,path[0])<1.18&&clear(p,path[1],activeDoorMask,0,'',.267)))path.shift()
   let next=path[0]||q
   let total=0,cur=p
   for(const wp of path){total+=range(cur,wp);cur=wp}
   total+=range(cur,q)
   if(path.length===1&&range(p,next)<.2)return {point:q,distance:near,final:true}
   for(const d of doors){
     if(d.panel&&d.f===p.f&&!(isOpen(s.doorMask,d.index))&&cut(p,next,d.collider,.187)){
        return {point:d,door:true,distance:total}
     }
   }
   return {point:next,distance:total,final:next===q,stairs:p.f!==q.f}
 }
}
export function marker(camera,p,wp){
 const at=wp.point
 const markerHeight=wp.final?(at.h??1.17):wp.door?1.24:(p.crouch?1.01:1.62)-Math.min(.66,.156*planar(at,p))
 const pt=camera.project(at.x,ground(at)+markerHeight,at.z)
 const dir=wrap(Math.atan2(at.x-p.x,p.z-at.z)-p.yaw)
 const on=pt.visible&&pt.x>.075&&pt.x<.925&&pt.y>.15&&pt.y<.84
 if(on)return {left:pt.x,top:pt.y,dir:0}
 if(Math.abs(dir)<.55&&pt.y>.84)return {left:clamp(pt.x,.15,.85),top:.789,dir:180}
 if(Math.abs(dir)<.55&&pt.y<.15)return {left:clamp(pt.x,.15,.85),top:.236,dir:0}
 return {left:dir>0?.89:.11,top:.46,dir:dir>0?90:-90}
}
