// The table mark and camera use a single pocket, independent of story keys.
// Numbers stay fixed in rejoin snapshots and in older chapter save files.
export const CAMERA=1,CLOCK=2,WEDGE=3,CLAMP=4,SHOES=5
export const DELAY=5, DISTANCE=7, MUFFLE_TIME=20
export const equipment=[null,
 {name:'镁光相机',short:'镁光',icon:'camera',hint:'对准七米内的鬼，闪光能让它停下',desc:'只剩一颗闪光泡。对准七米内的追踪者，可让它短暂停步。隔墙无效，落空时快门声会暴露你。'},
 {name:'发条闹钟',short:'闹钟',icon:'timer',hint:'放下五秒后响铃，把鬼引走',desc:'留在脚边，五秒后响铃。先躲开它的视线，或把闹钟放在救援点外的岔路。'},
 {name:'木门楔',short:'门楔',icon:'wedge',hint:'在门边使用，拖住撞门的鬼',desc:'靠近房门便可合门下楔。门口要留空，鬼撞碎它需要几秒。自己人开门也会拔掉楔子。'},
 {name:'止血钳',short:'钳子',icon:'clamp',hint:'在椅旁或受困时使用，扩大红区',desc:'在受困同伴身边夹住束带，或被绑时给自己用。此次解扣和挣脱的红区都会加宽，三次操作仍要完成。'},
 {name:'软底鞋套',short:'鞋套',icon:'boots',hint:'二十秒内跑动也不会发出脚步声',desc:'二十秒内不留脚步声。照到它的手电、开门声和椅上的警铃仍然会暴露你。'}
]
export const gearAt=(s,it)=>it?.kind==='supply'?Number(s.supplies?.[it.index])||0:0
export const labelOf=(s,it)=>equipment[gearAt(s,it)]?.name||it?.name
export const struggleSpan=(s,v)=>Math.min(.42,[.32,.245,.185][s.difficulty]*(v.forceps?1.46:1))
export const wedgeDelay=s=>[4.6,3.9,3.3][s.difficulty]
export const flashSeconds=s=>[2.95,2.54,2.18][s.difficulty]
// Slots anchor to the actual furniture. The fixed selection at each end of
// the hall stays familiar. Each block of five gets the whole range once.
const seats=[
 ['bench',0,4.85,9.3,CAMERA,.573],
 ['bench',0,-4.82,10.11,CLOCK,-.573],
 ['cart',0,10.46,3.86,WEDGE],
 ['cart',0,-11.36,.58,CLAMP],
 ['cart',0,-.76,-8.65,SHOES],
 ['bench',0,-6.88,-3.85,WEDGE],
 ['cart',1,-8.7,-10.91,CLAMP],
 ['bench',1,4.81,-9.53,CLOCK],
 ['cart',1,1.39,10.61,CAMERA],
 ['bench',1,11.34,.61,SHOES],
 ['cart',0,-21.57,7.42,0],
 ['trunk',0,-28.83,-15.79,0],
 ['bench',0,-43.31,15.89,0],
 ['trunk',1,-48.14,-15.73,0],
 ['cart',1,-33.96,5.99,0],
 ['cart',0,21.57,7.42,0],
 ['bench',0,37.48,11.58,0],
 ['cart',0,49.76,2.4,0],
 ['bench',1,43.52,-7.21,0],
 ['cart',1,28.28,-13.14,0],
]
export const slots=[]
export function placeSupplies(furniture,item){
 for(const [kind,f,x,z,start,offset] of seats){
   const q=furniture.find(o=>o.kind===kind&&o.f===f&&Math.abs(o.x-x)<.01&&Math.abs(o.z-z)<.01)
   if(!q)throw new Error('Missing supply surface '+kind+' '+x)
   const u=offset??(kind==='cart'?.135:0),w=kind==='bench'?.075:kind==='trunk'?.08:-.006
   const height=({bench:.471,cart:.802,trunk:.83})[kind]
   const t=q.rot,index=slots.length,base=q.y+height*q.scale
   slots.push(item('kit'+index,'supply','随身物件',f,
     q.x+(u*Math.cos(t)+w*Math.sin(t))*q.scale,q.z+(w*Math.cos(t)-u*Math.sin(t))*q.scale,
     base+.107,{index,base,start,rot:t+Math.sin(index*7+1)*.126,surface:kind,reach:2.03}))
 }
}
export function kitLoadout(seed,chapter,rng){
 const choose=rng(seed^(chapter*48611)^128143)
 const keys=seats.map(s=>s[4])
 for(let i=0;i<keys.length;i+=5){
   if(keys[i])continue
   const set=[CAMERA,CLOCK,WEDGE,CLAMP,SHOES]
   for(let j=0;j<5;j++)keys[i+j]=set.splice(Math.floor(choose()*set.length),1)[0]
 }
 return keys.join('')
}
export function equipState(s,rng){
 if(typeof s.supplies!=='string'||s.supplies.length!==seats.length||!/^[0-5]+$/.test(s.supplies))s.supplies=kitLoadout(s.seed,s.chapter,rng)
 s.chimes??=[];s.wedges??=[]
 for(const p of s.players){p.gear??=0;p.muffled??=0;p.forceps??=false}
 return s
}

