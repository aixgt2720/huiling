// Metres, Y up. X goes east, +Z goes south. Heading 0 looks north.
// This is the single source of truth for the building, nav mesh, map and interaction trace.
import {placeSupplies} from './supplies.js'
import {buildWings} from './wings.js'
export const RISE = 3.72, CEILING = 3.42, STAIR_RUN = 3.3, RADIUS = .255
export const N=0, E=Math.PI*.5, S=Math.PI, W=-Math.PI*.5
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
export const planar=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
export function random(seed){
  let s=seed|0
  return ()=>{s=(Math.imul(s,1664525)+1013904223)|0;return (s>>>0)/4294967296}
}
export const PALETTE=['#edbf76','#7fd3bd','#ef8780','#92b4e6']
export const SPAWN=[[-.1,10.55],[1.18,10.78],[-1.34,10.75],[.4,11.76]]
export const rooms=[],walls=[],doors=[],colliders=[],items=[],furniture=[],windows=[],beds=[],lockers=[],lights=[]
const objectMap=Object.create(null)
export const byId=id=>objectMap[id]
export const pos=(x,z,f=0)=>({x,z,f})
// Wall normals and furniture front vectors use the conventional +Z forward.
export function roomAt({x,z,f}){
  const u=Math.abs(x)
  if(onStair(x,z))return u>50?(x>0?'水疗楼梯':'礼堂楼梯'):(x>0?'东楼梯':'西楼梯')
  if(u>15&&u<21)return (x>0?'东':'西')+(z<0?'北':'南')+'连廊'
  return rooms.find(r=>r.f===f&&x>=r.l&&x<=r.r&&z>=r.t&&z<=r.b)?.name ||
    (u>=21? (x>0?'水疗楼':'礼堂')+(z<0?'北廊':'南廊'):u>11.9? (x>0?'东廊':'西廊'):z<=-3.45?'北廊':z>=3.45?'南廊':'中央廊')
}
export function stairID(x,z){
  const u=Math.abs(x)
  if(Math.abs(z)>6.56)return 0
  return u>=15&&u<=18?Math.sign(x):u>=54&&u<=57?Math.sign(x)*2:0
}
export function onStair(x,z){return stairID(x,z)!==0}
export function inside(x,z){
 const u=Math.abs(x),v=Math.abs(z)
 return (u<=15&&v<=13)||(u>=21&&u<=54&&v<=16.5)||(u<=21&&u>=15&&Math.abs(v-10)<=1.44)||onStair(x,z)
}
export function ground(p){return onStair(p.x,p.z)?RISE*clamp(.5-p.z/(2*STAIR_RUN),0,1):p.f*RISE}
export function normFloor(x,z,f){return onStair(x,z)?(z<0?1:0):f}
export function range(a,b){return Math.hypot(a.x-b.x,a.z-b.z,ground(a)-ground(b))}
function block(f,x,z,w,d,h=2,kind='prop',id=''){
  const c={f,x,z,w,d,h,id,kind,l:x-w*.5,r:x+w*.5,t:z-d*.5,b:z+d*.5}
  colliders.push(c);return c
}
function item(id,kind,name,f,x,z,h,extra={}){
  let it={id,kind,name,x,z,h,f,...extra}
  items.push(it);objectMap[id]=it
  return it
}
function makeRoom(f,id,name,l,t,r,b,type='ward'){rooms.push({id,f,name,l,t,r,b,type})}
// wall axis along X or Z. Openings are [centre, width, room name, normal sign, hasDoor, initiallyOpen].
function wall(f,axis,line,start,end,holes=[],type='normal'){
  const X=axis==='x',point=v=>X?[v,line]:[line,v]
  function section(a,b){
    const len=b-a
    if(len<.01)return
    const [x,z]=point((a+b)*.5)
    const c=block(f,x,z,X?len:.18,X?.18:len,CEILING,'wall')
    walls.push({...c,axis,line,a,b,type})
  }
  let last=start
  for(const [center,width,sign,face=1,door=false,open=false] of holes.sort((a,b)=>a[0]-b[0])){
    let a=center-width*.5,b=center+width*.5
    section(last,a); last=b
    let [x,z]=point(center)
    let d={index:doors.length,axis,face,sign,width,open,panel:door}
    const id='d'+d.index
    if(door){
      const c=block(f,x,z,X?width:.105,X?.105:width,2.38,'door',id)
      c.door=d.index;d.collider=c
    }
    let it
    if(door)it=item(id,'door',sign,f,x,z,1.2,{...d,reach:2.12})
    else it={id,x,z,f,...d}
    doors.push(it)
  }
  section(last,end)
}
function win(f,axis,line,c,w,side,style='sash',y=.92,height=2.06){
  windows.push({f,axis,line,c,w,side,style,y,height})
}
for(let f=0;f<=1;f++){
  const upper=f===1
  makeRoom(f,upper?'theatre':'electric',upper?'手术室':'配电室',-15,-13,-5.3,-6.55,upper?'operating':'service')
  makeRoom(f,upper?'head':'laundry',upper?'护士长室':'洗衣房',-5.3,-13,5.3,-6.55,upper?'office':'service')
  makeRoom(f,upper?'recovery':'pharmacy',upper?'复苏室':'药房',5.3,-13,15,-6.55)
  makeRoom(f,upper?'cage2':'quiet',upper?'隔离室':'留观室',-11.85,-3.35,-1.78,3.35,'quiet')
  makeRoom(f,upper?'gallery':'record',upper?'活动室':'病案室',1.78,-3.35,11.85,3.35,'office')
  makeRoom(f,upper?'w1':'guard',upper?'201 病房':'保卫科',-15,6.55,-5.3,13,upper?'ward':'office')
  makeRoom(f,upper?'w2':'hall',upper?'202 病房':'门厅',-5.3,6.55,5.3,13,upper?'ward':'lobby')
  makeRoom(f,upper?'w3':'radio',upper?'203 病房':'放射科',5.3,6.55,15,13,upper?'ward':'radiology')
  // exterior shell
  wall(f,'x',-13,-15.09,15.09,[],'outer')
  wall(f,'x',13,-15.09,15.09,[],'outer')
  for (const k of [-1,1]){
    wall(f,'z',k*15,-13,-11.44,[],'side')
    wall(f,'z',k*15,-8.56,8.56,[[upper?-4.94:4.94,2.73,upper?'下楼':'上楼',-k]],'side')
    wall(f,'z',k*15,11.44,13,[],'side')
    wall(f,'z',k*18,-6.65,6.65,[],'stairs')
    wall(f,'x',k*6.56,-18.09,-14.99,[],'stairEnd')
    wall(f,'x',k*6.56,14.99,18.09,[],'stairEnd')
    wall(f,'z',k*5.3,-13,-6.55)
    wall(f,'z',k*5.3,6.55,13)
    // corridor windows have their own sealed colliders
    win(f,'z',k*15,upper?4.9:-4.9,2.4,-k,'sash',.72,2.35)

    for(const t of [-10.3,10.2])win(f,'x',13*k,t,3.85,-k,(!upper&&k<0)?'bars':'sash')
    if(k===1)win(f,'x',-13,0,5,1,'sash',.75,2.38)
    win(f,'z',k*18,upper?-3.9:3.9,3.12,-k,'sash',1.06,1.99)
  }
  if(upper)win(f,'x',13,0,4.5,-1,'sash',.83,2.23)
  else for(const t of [-3.5,3.5])win(f,'x',13,t,2.25,-1,'bars',1.1,1.89)
  wall(f,'x',-6.55,-15,15,[
    [-9.25,1.5,upper?'手术室':'配电室',1,true,upper],
    [-3.35,1.42,upper?'护士长室':'洗衣房',1,upper,false],
    [3.35,1.42,upper?'护士长室':'洗衣房',1,upper,false],
    [9.25,1.5,upper?'复苏室':'药房',1,true,!upper]])
  win(f,'x',-6.55,0,3.96,1,'inside',1.04,1.72)
  wall(f,'x',6.55,-15,15,[
    [-9.25,1.46,upper?'201 病房':'保卫科',-1,true,false],
    [0,upper?1.46:8.65,upper?'202 病房':'',-1,upper,upper],
    [9.25,1.46,upper?'203 病房':'放射科',-1,true,false]])
  const a=upper?'隔离室':'留观室',b=upper?'活动室':'病案室'
  for(const k of [-1,1]){
    wall(f,'x',k*3.35,-11.85,-1.78,[[k<0?-4.15:-9.38,1.45,a,k,k===1,false]])
    wall(f,'x',k*3.35,1.78,11.85,[[k<0?9.38:4.15,1.45,b,k,k===-1,true]])
    wall(f,'z',k*11.85,-3.35,3.35)
    wall(f,'z',k*1.78,-3.35,3.35)
    win(f,'z',k*1.78,0,3.1,-k,'inside',1.18,1.41)
    win(f,'x',k*3.35,k<0?-8.24:-5.47,2.66,k,'inside',1.22,1.4)
  }
}
export const PROPS={
  wardrobe:[1.27,.65,1.95],tank:[1.46,1.46,2.7],valve:[1.14,.52,1.67],tub:[1.25,2.56,.95],pump:[2.42,1.15,1.24],
  relay:[1.27,.76,2.14],patch:[2.45,1.24,1.81],audience:[2.29,.78,1.03],projection:[1.25,.84,1.93],
  rostrum:[1.04,.59,1.25],wash:[2.39,.71,1.1],trunk:[1.4,.79,.84],filmRack:[1.67,.62,1.92],
  vat:[2.53,2.53,1.32],spool:[.32,.32,.05],horn:[.59,.45,.66],backdrop:[4.3,.36,2.93],
  bed:[1,2.10,1.15],gurney:[.74,2,1.14],wheelchair:[.72,1,1],iv:[.36,.36,1.2],
  cabinet:[1.1,.46,1.95],desk:[1.65,.78,.82],chair:[.5,.52,.95],shelf:[1.3,.5,2.05],
  bench:[1.8,.6,.86],cart:[.83,.48,.95],sink:[.66,.51,1.12],radiator:[1.2,.22,.76],
  phone:[.29,.24,.2],recorder:[.43,.25,.2],fan:[.4,.28,.55],monitor:[.48,.36,.38],lamp:[.3,.32,.44],
  wheel:[.78,1,1.1],bedframe:[.92,2.02,1.2],crutch:[.4,.25,1.61],kit:[.53,.35,.12],
  scope:[.11,.19,.4],gen:[.82,.57,.58],box:[.38,.42,.51],tv:[.4,.35,.41],board:[.23,.34,.04],
  tools:[.4,.29,.35],bag:[.53,.46,.58],alarm:[.22,.17,.18],chest:[1.72,1.01,1.09],
  clock:[.38,.09,.4],radio:[.72,.19,.47],telephone:[.36,.18,.49],tape:[.05,.05,.03],
  locker:[.88,.68,2.15],washer:[1.2,1.05,1.38],control:[1.4,.45,2.1],partition:[1.81,.14,1.86],
  benchlab:[2.1,.67,.91],safe:[.78,.66,1.34],callbox:[.2,.15,.27],files:[.43,.28,.16],
  medical:[1.3,.45,1.93],cranial:[.23,.28,.3],shroud:[1.82,.14,2.22],
  rack:[1.6,.6,1.56],seat:[.78,.92,1.2],reception:[3.12,.85,1.13],vase:[.3,.3,.42],
  banner:[.8,.05,1.7],altar:[1.2,.5,.83],bucket:[.36,.36,.42],drum:[.55,.55,.93],stool:[.36,.36,.53],
}
function prop(kind,f,x,z,rot=0,y=0,scale=1,solid=y<.4){
  const [w,d,h]=PROPS[kind]||[.65,.6,1]
  const co=Math.abs(Math.cos(rot)),si=Math.abs(Math.sin(rot))
  let p={kind,x,z,f,rot,y,scale,w:w*scale,d:d*scale,h:h*scale,index:furniture.length}
  furniture.push(p)
  if(solid){
    const cb=block(f,x,z,(w*co+d*si)*scale,(w*si+d*co)*scale,h*scale+y,kind)
    p.collider=cb
  }
  return p
}
const note=(id,name,f,x,z,h=.84,ang=0)=>item(id,'document',name,f,x,z,h,{ang,reach:2.04})
function hide(f,x,z,rot=0){
  prop('locker',f,x,z,rot)
  const index=lockers.length
  lockers.push(item('hide'+index,'hide','更衣柜',f,x+.35*Math.sin(rot),z+.35*Math.cos(rot),1.3,{rot,index,reach:1.72}))
}
function restraint(f,x,z,rot=0){
  prop('seat',f,x,z,rot)
  beds.push({x,z,rot,f})
}
// Ground floor. The parked wheelchair and IV line are the first sight line.
const a=(...t)=>{const [kind,x,z,...p]=t;return prop(kind,0,x,z,...p)}
a('reception',-2.92,8.13,.06)
a('phone',-3.76,8.14,.45,1.13)
a('lamp',-2.05,8.13,-.67,1.13)
a('files',-4.17,8.31,.12,1.13)
a('chair',-3.55,7.16,S+.21)
a('wheel',1.11,6.94,-.58)
a('iv',1.91,6.84)
a('bench',4.85,9.3,W)
a('radiator',3.7,12.73,S)
a('bench',-4.82,10.11,E)
a('bag',-4.62,11.78)
a('crutch',4.8,10.64,W)
a('clock',0,12.39,S,2.863,1.13,false)
item('exit','exit','门厅铁闸',0,0,12.72,1.28,{reach:2.54})
note('handover','交班簿',0,-2.82,8.3,1.142,.15)
item('frontCall','tape','值班电话',0,-3.75,8.14,1.27)
// West and east circuits
a('gurney',-5.65,4.02,1.66)
a('cart',10.46,3.86,.06)
a('bench',-6.88,-3.85,S)
a('bag',-11.38,-5.9)
a('bedframe',12.67,.38,-.09)
a('wheelchair',-14.18,-1.31,1.07)
a('radiator',-14.73,-4.98,E)
a('radiator',14.73,-4.98,W)
a('iv',-1.36,-2.03)
a('cabinet',6.28,-6.19)
a('stool',-13.85,2.9)
a('bucket',.94,-6.04)
a('telephone',-1.51,2.18,E,1.22,1,false)
hide(0,14.38,2.57,W)
hide(0,-14.37,1.57,E)
hide(0,-10.94,-3.91,S)
hide(0,7.36,6.02,S)
// Isolation, records
restraint(0,-10.9,-2.47,.35)
restraint(0,-6.68,-2.39,.16)
a('shroud',-8.33,-1.69,E)
a('gurney',-4.62,.15,1.72)
a('cart',-11.36,.58,E)
a('sink',-2.25,-1.9,W)
a('chair',-5,2.53,S+.15)
a('desk',-6.67,2.74,S)
a('recorder',-6.96,2.65,S,.82)
note('strap','约束带登记',0,-6.25,2.62,.837,-.06)
a('iv',-7.43,-2.63)
a('iv',-10.94,-.33)
a('cabinet',-2.21,1.71,W)
a('desk',6.63,.42,0)
a('chair',6.18,-.52,S+.39)
a('lamp',7.11,.39,.38,.82)
a('files',5.99,.32,-.03,.82)
note('calls','夜间呼叫记录',0,6.52,.55,.842,-.12)
for(let i=0;i<4;i++)a('shelf',2.77+1.38*i,-2.97)
for(let i=0;i<2;i++)a('shelf',6.31+1.43*i,2.966,S)
a('chest',11.13,.66,W)
a('tv',11.08,1.08,W,1.09)
a('stool',3.14,-.96)
hide(0,2.31,-2.24,E)
// Power, laundry and dispensary
a('control',-12.82,-12.51)
item('power','power','分路闸箱',0,-12.82,-12.14,1.36,{reach:2.12})
a('gen',-10.63,-11.83,.24,0,1.24)
a('drum',-14.18,-7.43)
a('drum',-13.49,-7.34)
a('rack',-5.83,-9.45,W)
a('desk',-7.08,-12.31)
a('tools',-6.71,-12.24,.13,.82)
note('repair','电工手记',0,-7.57,-12.22,.843,.12)
a('box',-14.52,-7.57,E,1.15,1,false)
hide(0,-6.54,-7.1,S)
for(let i=0;i<3;i++)a('washer',-3.81+1.48*i,-12.12)
a('benchlab',2.86,-12.38)
a('rack',4.76,-9.43,W)
a('bucket',-2.31,-10.87)
a('bag',-4.58,-11.08)
a('bag',-4.26,-10.17,.22,0,1.1)
a('cart',-.76,-8.65,.36)
a('sink',-4.86,-8.33,E)
item('fuse','collect','瓷芯保险管',0,-2.35,-11.98,1.405,{reach:2.04})
a('tools',2.46,-12.42,-.05,.91)
a('shroud',1.15,-9.76,-.68)
for(let i=0;i<4;i++)a('cabinet',7.24+1.21*i,-12.54)
a('benchlab',10.7,-9.42,.05)
a('kit',11.32,-9.41,0,.91)
a('tape',10.8,-9.48,0,.91)
a('scope',10,-9.42,.5,.91)
a('sink',14.52,-7.65,W)
a('desk',13.45,-12.43,.0)
a('lamp',14,-12.52,.1,.82)
a('chair',12.9,-11.43,-2.65)
note('dose','领药单',0,13.21,-12.31,.834,.2)
hide(0,6.13,-7.14,S)
// South rooms
a('safe',-13.59,12.39,S)
item('safe','safe','保卫科钥匙柜',0,-13.59,11.98,1.02,{reach:2.1})
a('desk',-10.6,10.53,S)
a('chair',-10.51,11.52,.5)
a('tv',-11.08,10.49,2.7,.82)
note('safeNote','胶片袋背面',0,-10.2,10.38,.839,-.11)
a('alarm',-9.97,10.69,-3.4,.82)
a('shelf',-5.78,10.46,W)
a('chest',-6.78,12.27,S)
a('radio',-6.85,12.53,S,1.09)
a('cabinet',-13.64,6.99)
hide(0,-14.47,7.91,E)
a('benchlab',14.14,12.43,S,0,.72)
a('monitor',14.19,12.41,S,.655)
a('bed',10.4,10.44,-1.45)
a('partition',12.21,8.48,.18)
a('sink',12.83,12.54,S)
a('desk',6.07,10.28,E)
a('chair',7.05,10.04,W-.25)
a('lamp',6.15,10.84,E,.82)
note('xnote','借片条',0,6.21,9.9,.842,.24)
item('viewer','viewer','观片灯',0,7.83,12.7,1.54,{reach:2.18})
a('cabinet',6.54,7.02)
hide(0,13.58,7.08)
// Infirmary floor
const b=(kind,x,z,...p)=>prop(kind,1,x,z,...p)
b('bench',-12.37,-.43,W)
b('gurney',-1.95,-5.76,1.41)
b('cart',-.86,1.03,E)
b('bench',2.28,-3.87,S)
b('wheel',12.85,-1.66,-.85)
b('bag',13.53,-1.37)
b('radiator',-14.74,4.81,E)
b('radiator',14.74,4.81,W)
b('clock',0,-6.35,0,2.87,1,false)
b('bedframe',-6.36,5.85,1.67)
b('iv',4.73,3.86)
hide(1,14.44,2.58,W)
hide(1,-14.44,-1.64,E)
hide(1,6.32,-5.97)
hide(1,-10.74,3.87)
// Operating theatre and matron's study
b('gurney',-10.37,-9.92,.29)
b('monitor',-7.2,-12.21,.03,.91)
b('benchlab',-7.2,-12.34)
b('iv',-11.08,-10.99)
b('cart',-8.7,-10.91,.08)
b('shroud',-12.38,-9.37,-1.15)
b('sink',-14.53,-12.19,E)
b('cabinet',-14.54,-7.69,E)
b('desk',-11.88,-12.38)
b('lamp',-12.45,-12.45,-.1,.82)
item('films','collect','牛皮纸片袋',1,-11.65,-12.28,.855)
b('tape',-11.26,-12.52,0,.82)
b('kit',-6.62,-12.33,.12,.91)
b('wheelchair',-6.51,-8.04,-1.8)
b('chest',3.73,-12.17,.12)
b('desk',-.5,-9.3)
b('chair',-.78,-10.41,.33)
b('lamp',.14,-9.27,-.86,.82)
b('files',-1.06,-9.21,.16,.82)
note('order','封门通知',1,-.48,-9.18,.84,-.25)
b('shelf',-4.85,-11.68,E)
b('shelf',-4.85,-10.25,E)
b('bench',4.81,-9.53,W)
b('recorder',3.62,-12.07,.0,1.09)
item('testimony','tape','缺口磁带',1,3.62,-11.95,1.28)
hide(1,-3.73,-12.44)
// Recovery and isolation
b('bed',8.24,-11.67)
b('bed',11.74,-11.6,.12)
b('bedframe',13.9,-11.5)
b('benchlab',6.04,-9.69,E)
b('cart',9.75,-11.68)
b('iv',7.21,-12.02)
b('partition',10.59,-11.66,E)
b('desk',12.62,-7.22,S)
b('board',13,-7.2,S,.82)
note('empty','空床清单',1,12.25,-7.29,.84,-.02)
hide(1,14.37,-7.8,W)
restraint(1,-10.68,-2.4,.44)
restraint(1,-6.54,-2.39,.15)
b('shroud',-8.53,-1.54,E)
b('iv',-7.48,-2.4)
b('sink',-2.25,-1.98,W)
b('bedframe',-4.74,1.79,.24)
b('cabinet',-6.57,2.97,S)
b('desk',-11.21,.84,E)
b('kit',-11.29,.43,E,.82)
note('name','被折起的照片',1,-11.09,1.22,.847,.25)
// Old recreation room
b('bench',11.34,-1.58,W)
b('bench',11.34,.61,W)
b('chest',2.61,-.82,E)
b('tv',2.64,-.97,E,1.09,1.43)
b('wheelchair',6.44,-.32,-1.15)
b('chair',8.77,.93,-1.61)
b('chair',8.64,-.34,-1.33)
b('desk',6.44,-2.79)
b('radio',6.01,-2.82,.14,.82)
item('music','tape','旧收录机',1,6.08,-2.58,1.09)
b('shelf',9.57,2.93,S)
hide(1,2.44,2.37,E)
for(let i=0;i<3;i++){
  let x=(i-1)*10.12
  b('bed',x+.22,11.65,S)
  b('iv',x+1.15,12.1)
  b('benchlab',x+3.16,12.48,S)
  b('monitor',x+3.51,12.54,S,.91)
  b('partition',x-1.12,11.43,E)
  b(i===0?'bedframe':'bed',x-2.79,11.71,S)
  b('cart',x+1.39,10.61,-.35)
  b('chair',x-3.85,8.45,1.83)
  b('cabinet',x+2.67,6.99)
  if(i===1)b('wheel',x+2.24,8.6,-1.76)
  if(i===0)b('crutch',x+3.79,9.79,-1.35)
  hide(1,x-3.31,7.11)
  b('callbox',x+.93,12.69,S,1.13,1,false)
  item('bell'+i,'bell',(201+i)+' 床头铃',1,x+.93,12.57,1.27,{index:i,reach:2.4})
  note('bed'+i,['一张欠条','电报底稿','家书'][i],1,x+2.79,12.37,.927,.15)
}
// Keep all original door, locker, chair and furniture indices stable for legacy saves.
for(const p of items)if(!['door','hide','exit'].includes(p.kind))p.chapter=1
buildWings({wall,win,makeRoom,prop,item,hide,restraint,note})
placeSupplies(furniture,item)
export const activeDoorMask=doors.map(d=>d.panel?'1':'0').join('')
export const initialDoors=doors.map(d=>d.panel&&d.open?'1':'0').join('')
export const isOpen=(mask,i)=>typeof mask==='string'?mask.charCodeAt(i)===49:i<26&&!!(mask>>i&1)
export function doorsFromSave(bits){
 if(typeof bits==='string'&&bits.length===doors.length&&/^[01]+$/.test(bits))return bits
 if(!Number.isInteger(bits))return initialDoors
 return doors.map(({index:i})=>i<26?(isOpen(bits,i)?'1':'0'):initialDoors[i]).join('')
}
export const setDoor=(bits,i,open)=>bits.slice(0,i)+(open?'1':'0')+bits.slice(i+1)
// Collision filtering without allocation. Map is divided into 2 metre bins.
const bins=new Map()
const hash=(f,i,j)=>(f+1)*65536+(i+128)*256+j+128
for(const c of colliders){
  for(let i=Math.floor((c.l-.58)/2);i<=Math.floor((c.r+.58)/2);i++)
  for(let j=Math.floor((c.t-.58)/2);j<=Math.floor((c.b+.58)/2);j++){
    const k=hash(c.f,i,j)
    if(!bins.has(k))bins.set(k,[])
    bins.get(k).push(c)
  }
}
const none=[]
export const around=(x,z,f)=>bins.get(hash(f,Math.floor(x/2),Math.floor(z/2)))||none
export function blocked(x,z,f,doorMask,r=RADIUS){
  if(!inside(x,z))return true
  for(const c of around(x,z,f)){
    if(c.kind==='door'&&isOpen(doorMask,c.door))continue
    const dx=Math.max(c.l-x,0,x-c.r),dz=Math.max(c.t-z,0,z-c.b)
    if(dx*dx+dz*dz<r*r)return true
  }return false
}
export function move(p,dx,dz,mask,r=RADIUS){
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.105))
  for(let i=0;i<steps;i++){
    const {f}=p
    let x=p.x+dx/steps,z=p.z+dz/steps
    for(let pass=0;pass<2;pass++){
      let hit=false
      for(const c of around(x,z,f)){
        if(c.kind==='door'&&isOpen(mask,c.door))continue
        const a=x-clamp(x,c.l,c.r),b=z-clamp(z,c.t,c.b),len2=a*a+b*b
        if(len2>=r*r)continue
        hit=true
        if(len2<1e-10){x=p.x;z=p.z;break}
        const k=r/Math.sqrt(len2)-1
        x+=a*k;z+=b*k
      }if(!hit)break
    }
    const next=normFloor(x,z,f)
    if(!inside(x,z))break
    p.x=x;p.z=z;p.f=next
  }
}
// Straight segment vs closed wall slabs. Handles both props and doors.
export function cut(a,b,c,pad=0){
  const u=b.x-a.x,v=b.z-a.z
  let lo=0,hi=1
  if(Math.abs(u)<1e-7){if(a.x<c.l-pad||a.x>c.r+pad)return false}
  else{const t=(c.l-pad-a.x)/u,t2=(c.r+pad-a.x)/u;lo=Math.max(lo,Math.min(t,t2));hi=Math.min(hi,Math.max(t,t2))}
  if(Math.abs(v)<1e-7){if(a.z<c.t-pad||a.z>c.b+pad)return false}
  else{const t=(c.t-pad-a.z)/v,t2=(c.b+pad-a.z)/v;lo=Math.max(lo,Math.min(t,t2));hi=Math.min(hi,Math.max(t,t2))}
  return hi>=lo
}
export function clear(a,b,mask,limit=1.34,skipId='',pad=0){
  const stair=stairID(a.x,a.z)&&stairID(a.x,a.z)===stairID(b.x,b.z)
  if(a.f!==b.f&&!stair)return false
  const l=Math.min(a.x,b.x)-pad,r=Math.max(a.x,b.x)+pad,t=Math.min(a.z,b.z)-pad,d=Math.max(a.z,b.z)+pad
  for(const c of colliders){
    if(c.f!==a.f||c.h<limit||c.l>r||c.r<l||c.t>d||c.b<t||(skipId!==''&&c.id===skipId))continue
    if(c.kind==='door'&&isOpen(mask,c.door))continue
    if(cut(a,b,c,pad))return false
  }return true
}
export function canReach(p,it,mask){
  if(!it||p.f!==it.f||range(p,it)>(it.reach||1.96)+.12)return false
  return clear(p,it,mask,2.21,it.id)
}
