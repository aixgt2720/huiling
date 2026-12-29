import {caseGoal} from './cases.js'
import {rooms,walls,doors,roomAt,PALETTE,byId,range} from './layout.js'

// Pencil annotations give places. Only the needle bearer gets a live pursuer overlay.
export function marginNote(s,p){
 const lead=(id,label)=>({at:[byId(id)],label})
 const trapped=s.players.filter(q=>q.id!==p.id&&q.online&&q.captured>=0).sort((a,b)=>range(p,a)-range(p,b))
 if(trapped.length&&p.captured===-1)return {at:[trapped[0]],label:roomAt(trapped[0])+' · 受困的同伴'}
 if(p.captured>=0)return {at:[p],label:roomAt(p)+' · 约束椅'}
 if(s.chapter>1){
   const q=caseGoal(s,p);return lead(q.id,roomAt(q.at)+' · '+q.at.name)
 }
 if(!s.docs.includes('handover')&&!s.power&&!s.fuse&&!s.films&&!s.docs.includes('calls'))return lead('handover','门厅 · 交班簿')
 if(!s.fuse)return lead('fuse','洗衣房 · 洗衣机顶')
 if(!s.power)return lead('power','配电室 · 分路闸箱')
 if(!s.docs.includes('calls')&&s.answered<3&&p.f===0)return lead('calls','病案室 · 夜间呼叫记录')
 if(!s.films)return lead('films','手术室 · 牛皮纸片袋')
 if(!s.filmRead&&p.f===0)return lead('viewer','放射科 · 观片灯')
 if(s.filmRead&&!s.key&&p.f===0)return lead('safe','保卫科 · 钥匙柜')
 if(s.answered<3){
   if(!s.docs.includes('calls'))return lead('calls','病案室 · 夜间呼叫记录')
   return {at:[0,1,2].filter(i=>!s.rules.order.slice(0,s.answered).includes(i)).map(i=>byId('bell'+i)),label:'病房 · 尚未应答的床头铃'}
 }
 if(!s.filmRead)return lead('viewer','放射科 · 观片灯')
 if(!s.key)return lead('safe','保卫科 · 钥匙柜')
 return lead('exit','门厅 · 铁闸')
}
function ring(x,y,rx=39,ry=24,tilt=-13){
 return `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${rx/39} ${ry/24})" fill="none" stroke="#932c19" stroke-linecap="round">
 <path d="M24 -19C1 -32 -35 -23 -39 -2S-12 28 14 22S50 -5 31 -17Q22 -24 10 -24" stroke-width="2.3" opacity=".88"/>
 <path d="M-35 -12C-53 19 -10 33 21 18M-3 -23Q15 -29 33 -15" stroke-width="1.4" opacity=".67"/></g>`
}
export const zoneAt=p=>p.x<-18?'west':p.x>18?'east':'core'
export const zoneName=z=>({all:'全院',west:'旧礼堂',core:'住院部',east:'水疗楼'})[z]
export function plan(s,p,f,lead=null,zone='all'){
 const [l,h]=({all:[-59,59],west:[-58,-14],core:[-22,22],east:[14,58]})[zone]||[-59,59]
 const inFrame=x=>x>=l&&x<=h
 const all=zone==='all'
 const scale=18,px=(x)=>(x+19)*scale,py=(y)=>(y+14)*scale
 const wallsF=walls.filter(w=>w.f===f)
 const rect=(x,z,w,h,fill)=>`<rect x="${px(x)}" y="${py(z)}" width="${w*scale}" height="${h*scale}" fill="${fill}"/>`
 const label=(x,z,name,size=20)=>`<text x="${px(x)}" y="${py(z)+size*.32}" text-anchor="middle" font-size="${size}" fill="#283f3b">${name}</text>`
 let svg=''
 for(let r of rooms.filter(i=>i.f===f&&inFrame((i.l+i.r)*.5))){
   const current=p&&roomAt(p)===r.name&&p.f===f
   svg+=rect(r.l,r.t,r.r-r.l,r.b-r.t,current?'#ae40292e':'#39615114')
   svg+=label((r.l+r.r)/2,(r.t+r.b)/2-(r.id==='hall'?.23:0),r.name,all?24:21)
 }
 for(let k of [-1,1])for(let mid of [16.5,55.5]){
   if(!inFrame(k*mid))continue
   for(let i=-11;i<12;i++)svg+=rect(k*mid-1.4,i*.28,2.8,.06,'#76827a')
   svg+=label(k*mid,f?-4.73:4.73,f?'下楼':'上楼',16)
 }
 for(const k of [-1,1])for(const t of [-10,10])
   if(inFrame(k*18))svg+=label(k*18,t,k===1?'东连廊':'西连廊',16)
 for(let w of wallsF)if(w.r>=l&&w.l<=h)svg+=rect(w.l,w.t,w.w+(all?.08:0),w.d+(all?.08:0),'#374943')
 for(let d of doors)if(d.f===f&&d.panel&&inFrame(d.x)){
   const c=d.width*.5
   svg+=`<path d="M${px(d.x-(d.axis==='x'?c:0))} ${py(d.z-(d.axis==='z'?c:0))}l${d.axis==='x'?scale*2*c:0},${d.axis==='z'?scale*2*c:0}" stroke="#52645b" stroke-width="2" stroke-dasharray="5 3"/>`
 }
 if(!f)svg+=label(0,12.14,'铁 闸',15)
 svg+=label(0,-4.9,'北　廊',14)+label(0,4.9,'南　廊',14)
 if(lead){
   if(lead.at[0].f===f){
      for(const it of lead.at){
        svg+=ring(px(it.x),py(it.z),it.kind==='bell'?26:31,it.kind==='bell'?14:17)
        if(it.kind)svg+=`<path d="M${px(it.x)-5} ${py(it.z)}h10m-5 -5v10" stroke="#8e2c14" stroke-width="2.75" stroke-linecap="round"/>`
      }
   }else if(p&&p.f===f){
     for(const k of [-1,1])for(const mid of [16.5,55.5])if(inFrame(k*mid))svg+=ring(px(k*mid),py(f?-4.73:4.73),23,16)
   }
 }
 svg+=`<g transform="translate(${px(h-2.1)} ${py(-14.62)})" fill="#48554d"><text y="-19" text-anchor="middle" font-size="16">北</text><path d="M0 -9 L7 12 L0 8 L-7 12Z M-.6 8h1.2v15H-.6Z"/></g>`
 for(const c of s.chimes||[])if(c.f===f&&inFrame(c.x))svg+=`<g transform="translate(${px(c.x)} ${py(c.z)})" stroke="#773328" stroke-width="2.3" fill="#ebcc9b" role="img" aria-label="发条闹钟"><circle r="10"/><path d="M0 -7V0L5 3M-11 -8l5 -4m12 0 5 4"/></g>`
 for(const i of s.wedges||[]){
   const d=doors[i]
   if(d?.f===f&&inFrame(d.x))svg+=`<path d="M${px(d.x)-8} ${py(d.z)+5}l16 -10v10z" fill="#9a4729" stroke="#602516" stroke-width="2" aria-label="木门楔"/>`
 }
 for(const q of s.players.filter(q=>q.online&&q.f===f&&inFrame(q.x))){
   const color=q.captured>=0?'#c33723':q.id===p.id?'#862822':PALETTE[q.id]
   svg+=`<g transform="translate(${px(q.x)} ${py(q.z)})" stroke="#fcf4db" fill="${color}" stroke-width="2">${q.captured>=0?'<circle r="14" stroke="#9e2e19" fill="none" stroke-width="3"/>':''}<circle r="${all?13:9}"/><path d="M-6 -10L0 -23L6 -10Z" transform="rotate(${q.yaw*180/Math.PI})"/></g>`
 }
 for(const m of s.markers)if(m.f===f)svg+=`<circle fill="none" cx="${px(m.x)}" cy="${py(m.z)}" r="16" stroke="#ab3120" stroke-width="2.5"/>`
 if(p&&s.needleOwner===p.id&&s.ghost.f===f&&inFrame(s.ghost.x)){
   const g=s.ghost
   svg+=`<g class="watcher" transform="translate(${px(g.x)} ${py(g.z)}) scale(${all?1.55:1.16})" aria-label="指怪针 · 鬼的位置"><circle class="trace" fill="none" r="21" stroke="#a01411" stroke-width="2.8"/><path d="M-19 0Q0 -25 19 0Q0 25-19 0Z" fill="#351210" stroke="#f4e5c1" stroke-width="2"/><circle r="9" fill="#e02e1e"/><circle r="4.1" fill="#22120e"/></g>`
 }
 return `<svg class="plan" role="img" aria-label="${f+1} 楼疏散图" viewBox="${px(l)} ${py(-17.7)} ${(h-l)*scale} ${35.4*scale}" xmlns="http://www.w3.org/2000/svg">${svg}</svg>`
}
