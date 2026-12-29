import * as T from 'three'
import {HALF,PI,TAU,optimize} from './builder.js'
import {CAMERA,CLOCK,WEDGE,CLAMP,SHOES,gearAt,slots} from '../supplies.js'
import {doors,ground,range,random} from '../layout.js'

// All distances are in metres. Each of the five templates is baked into
// material batches once, then shared by the four physical copies in a run.
function ring(b,g,m,x,y,z,r,w,rx=0,ry=0,segments=26){
 const geo=b.geo('ring/'+[r,w,segments],()=>new T.TorusGeometry(r,w,6,segments))
 return b.mesh(g,geo,m,x,y,z,ry,rx)
}
function printed(name,w,h,color,paint){
 const c=document.createElement('canvas');c.width=w;c.height=h
 const ctx=c.getContext('2d');paint(ctx,w,h)
 const rng=random(1725)
 for(let i=0;i<w*h*.19;i++){
   ctx.fillStyle=i%3?'#2819051c':'#ffffed20'
   ctx.fillRect(rng()*w,rng()*h,1+rng()*1.72,rng()*1.17)
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return new T.MeshStandardMaterial({map:tex,name,roughness:.86,color})
}
function clockFace(){
 return printed('ward-timer',384,384,0x908468,(c,w)=>{
  const r=w*.5
  const paper=c.createRadialGradient(r*.78,r*.66,28,r,r,r)
  paper.addColorStop(0,'#fff3d5');paper.addColorStop(.8,'#dfd1ae');paper.addColorStop(1,'#867451')
  c.fillStyle=paper;c.fillRect(0,0,w,w)
  c.translate(r,r);c.strokeStyle='#392c20';c.fillStyle='#221b13'
  c.textAlign='center';c.textBaseline='middle'
  c.font='bold 42px Georgia, serif'
  for(let i=0;i<60;i++){
   const a=i*TAU/60
   c.save();c.rotate(a)
   c.lineWidth=i%5?1.8:5;c.beginPath()
   c.moveTo(0,-176);c.lineTo(0,i%5?-165:-156);c.stroke();c.restore()
   if(i%5===0)c.fillText(i?i/5:12,Math.sin(a)*128,-Math.cos(a)*128+2)
  }
  c.font='18px Georgia, serif';c.fillStyle='#684334';c.fillText('H U A I   A N',0,-63)
  c.strokeStyle='#83281e';c.lineWidth=3;c.beginPath();c.arc(0,66,29,0,TAU);c.stroke()
  c.beginPath();c.moveTo(0,66);c.lineTo(-9,43);c.stroke()
 })
}
function clock(b,g){
 const face=clockFace()
 b.cylinder(g,'red',0,.094,0,.089,.065,.089,32,HALF)
 for(const z of [-.032,.033])ring(b,g,'metal',0,.094,z,.086,.0044)
 b.cylinder(g,face,0,.094,.033,.081,.004,.081,36,HALF)
 const lens=b.materials.frost.clone();lens.name='timer-lens';lens.opacity=.019;lens.roughness=.69
 const rim=b.mesh(g,b.geo('dial-dome',()=>new T.SphereGeometry(.079,22,9)),lens,0,.094,.04)
 rim.scale.z=.135
 for(const [a,len,w,z,m] of [[-.89,.048,.007,.037,'black'],[2.34,.068,.004,.039,'black'],[-2.79,.073,.002,.041,'red']]){
   const hand=b.box(g,m,Math.sin(a)*len*.42,.094+Math.cos(a)*len*.42,z,w,len,.002);hand.rotation.z=-a
 }
 b.cylinder(g,'brass',0,.094,.042,.006,.01,.006,12,HALF)
 for(const k of [-1,1]){
   b.rod(g,'brass',[k*.04,.045,0],[k*.062,.006,0],.005)
   b.sphere(g,'black',k*.063,.005,0,.012,.005,.018)
   const head=b.group(g,k*.052,.173,0,0,0,-k*.505)
   b.cylinder(head,'metal',0,0,0,.004,.058)
   b.sphere(head,'red',0,.017,0,.038,.021,.038,17)
   ring(b,head,'brass',0,.014,0,.038,.0022,HALF)
   b.cylinder(head,'metal',0,.04,0,.006,.006)
   b.cylinder(g,'metal',k*.028,.095,-.043,.005,.024,.005,8,HALF)
   b.box(g,'brass',k*.028,.095,-.056,.009,.029,.005,.001)
 }
 b.cable(g,'brass',[[-.051,.169,-.006],[-.03,.21,-.006],[0,.219,-.006],[.03,.21,-.006],[.051,.169,-.006]],.003,14)
 b.cylinder(g,'black',0,.192,0,.003,.033)
 b.rod(g,'nickel',[-.012,.206,0],[.012,.206,0],.007)
}
function camera(b,g){
 const body=b.group(g,-.018,0,-.019)
 b.box(body,'black',0,.068,0,.212,.115,.083,.011,.165)
 for(const y of [.013,.124])b.box(body,'tin',0,y,0,.217,.021,.09,.005,.215)
 for(const x of [-.074,.071]){
  b.cylinder(body,'nickel',x,.142,0,.021,.015,.021,19)
  b.cylinder(body,'black',x,.15,0,.014,.003,.014,18)
  for(let i=0;i<16;i++){
    const a=i*TAU/16
    b.cylinder(body,'metal',x+.021*Math.sin(a),.142,.021*Math.cos(a),.0013,.013,.0013,4)
  }
 }
 b.box(body,'tin',-.009,.137,0,.059,.043,.084,.006)
 b.box(body,'black',-.009,.139,.043,.038,.021,.004,.002)
 b.box(body,'pool',-.01,.14,.045,.026,.013,.002)
 b.cylinder(body,'red',.037,.139,.021,.008,.012)
 for(const [key,y,z,r,d] of [['metal',.064,.044,.051,.014],['black',.064,.058,.048,.019],['brass',.064,.068,.045,.005],['black',.064,.079,.041,.022],['nickel',.064,.091,.042,.004],['black',.064,.092,.036,.005],['pool',.064,.096,.027,.004]]){
   b.cylinder(body,key,-.008,y,z,r,d,r,24,HALF)
 }
 for(let i=0;i<24;i++){
   const a=i*TAU/24
   b.box(body,'tin',-.008+Math.cos(a)*.042,.064+Math.sin(a)*.042,.079,.002,.003,.012).rotation.z=a
 }
 b.sphere(body,'black',-.008,.064,.099,.022,.022,.005)
 b.sphere(body,'pvc',-.015,.071,.104,.006,.002,.0007,8)
 b.cylinder(body,'brass',.127,.121,0,.009,.181,.011)
 b.box(body,'black',.112,.073,0,.044,.055,.054,.005)
 const flash=b.group(body,.127,.219,0,-.12,-.16)
 b.cylinder(flash,'tin',0,0,0,.084,.047,.023,24,HALF)
 b.cylinder(flash,'tin',0,0,.024,.081,.003,.081,24,HALF)
 ring(b,flash,'metal',0,0,.026,.082,.0038)
 for(let i=0;i<16;i++){
   const a=i*TAU/16
   b.rod(flash,'nickel',[Math.cos(a)*.022,Math.sin(a)*.022,.026],[Math.cos(a)*.079,Math.sin(a)*.079,.026],.0011,4)
 }
 b.cylinder(flash,'metal',0,0,.034,.017,.019,.017,14,HALF)
 b.sphere(flash,'lampOff',0,0,.049,.022,.022,.025)
 b.sphere(flash,'pvc',0,0,.053,.017,.017,.023)
 b.cable(body,'burgundy',[[-.103,.108,.016],[-.138,.043,.013],[-.134,.014,.058],[-.092,.01,.115],[-.061,.012,.1],[-.096,.031,.012]],.0057,21)
 // Back door, film tab and rivets are visible to players approaching from the side.
 b.box(body,'tin',0,.069,-.043,.179,.079,.007,.003)
 b.box(body,'black',0,.07,-.048,.167,.072,.007,.001)
 b.box(body,'red',-.022,.079,-.053,.056,.019,.003)
 for(let k of [-1,1])b.cylinder(body,'brass',.079*k,.067,-.051,.0035,.008,.0035,7,HALF)
}
function wedge(b,g){
 // A bevelled, tapering section of timber with two bands and a pull cord.
 const wood=b.group(g,0,0,0,0)
 const geom=new T.BoxGeometry(.255,.084,.105,1,1,1),a=geom.attributes.position
 for(let i=0;i<a.count;i++){
   const x=a.getX(i),y=a.getY(i)
   a.setY(i,y<0?.002:x<0?.012:.088)
 }
 geom.computeVertexNormals()
 b.mesh(wood,geom,'wood')
 for(let i=0;i<2;i++){
   const band=b.box(wood,i?'burgundy':'red',.066+.038*i,.072+.0114*i,0,.019,.004,.106)
   band.rotation.z=.291
   for(let k of [-1,1])b.box(wood,'burgundy',.066+.038*i,.034+.005*i,k*.053,.019,.064+.011*i,.002)
 }
 b.cylinder(wood,'brass',.129,.042,0,.012,.009,.012,9,0,HALF)
 ring(b,wood,'metal',.14,.042,0,.013,.003,0,HALF,14)
 b.cable(wood,'cord',[[.14,.047,.003],[.154,.016,.057],[.096,.008,.088],[.019,.009,.079],[.13,.012,.059],[.14,.036,.006]],.0055,16)
}
function clampTool(b,g){
 const wrap=b.box(g,'green',0,.009,0,.282,.012,.164,.004,.25)
 wrap.rotation.y=-.078
 for(let k of [-1,1])b.box(g,'black',-.097,.017,k*.062,.062,.002,.007)
 for(let k of [-1,1]){
   const hand=b.group(g,0,.02+.003*k,0)
   ring(b,hand,'metal',-.109,0,k*.037,.024,.0057,HALF).scale.x=1.156
   ring(b,hand,'nickel',-.109,.0005,k*.037,.018,.002,HALF,0,20).scale.x=1.156
   b.cable(hand,'nickel',[[-.091,0,k*.034],[-.068,0,k*.025],[.014,.003,0],[.091,.005,-.016*k],[.128,.012,-.007*k]],.0057,17)
   b.rod(hand,'tin',[-.081,.003,k*.031],[.017,.006,.001*k],.0025,6)
   b.box(hand,'metal',-.071,.002,k*.012,.011,.005,.031)
   b.rod(hand,'pvc',[.103,.011,-.014*k],[.125,.013,-.007*k],.0049)
 }
 b.cylinder(g,'brass',.016,.026,0,.011,.015)
 b.cylinder(g,'nickel',.016,.036,0,.005,.005)
}
function covers(b,g){
 const cloth=b.materials.green.clone();cloth.name='Teal canvas';cloth.color.set(0x75adad);cloth.side=T.DoubleSide
 for(let k of [-1,1]){
   const bag=b.group(g,.066*k,.007,0,0,0,.022*k)
   const prof=[[0,.023,.049],[.007,.047,.082],[.022,.054,.087],[.043,.052,.079],[.066,.045,.073],[.076,.04,.061],[.08,.041,.06],[.09,.032,.049],[.084,.029,.046],[.065,.03,.048],[.017,.035,.058]]
   const verts=[],uv=[],index=[],n=32
   for(let j=0;j<prof.length;j++){
     const [h,r,d]=prof[j]
     for(let i=0;i<=n;i++){
       const a=i*TAU/n,t=Math.sin(a*7+j*.57)+Math.cos(11*a-j*.35)*.61
       const ruffle=1+t*(j<4?.035:.081)
       verts.push(Math.cos(a)*r*ruffle,h+t*.0033,d*Math.sin(a)*ruffle+(j<4?.003:-.008))
       uv.push(.25*i/n,j*.044)
       if(i&&j){
         const l=j*(n+1)+i
         index.push(l-n-2,l-1,l,l-n-2,l,l-n-1)
       }
     }
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
   geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(index);geo.computeVertexNormals()
   b.mesh(bag,geo,cloth)
   b.sphere(bag,'black',0,.021,0,.04,.009,.065)
   ring(b,bag,'cloth',0,.086,-.009,.042,.004,HALF).scale.set(.854,1.26,1)
   b.cable(bag,'cloth',[[.02,.085,.024],[.012,.076,.056],[.026,.096,.068],[.012,.086,.039],[-.026,.07,.068],[0,.084,.047],[-.007,.074,.072]],.0026,21)
   for(let j=-3;j<=3;j++)b.box(bag,'gauze',.051*k,.04,.017*j,.003,.004,.006)
 }
}

function tray(b,g){
 // The same folded hospital sheet and inventory tab tie the five pickups together.
 b.box(g,'burgundy',0,.005,0,.329,.011,.224,.005,.42)
 b.box(g,'cloth',0,.014,0,.309,.012,.213,.006,.36)
 b.box(g,'metal',-.141,.022,0,.013,.003,.182)
 b.box(g,'burgundy',.149,.021,-.007,.006,.003,.184)
 const tag=printed('ward-loan',224,92,0xcbaf95,(c,w,h)=>{
   c.fillStyle='#a73024';c.fillRect(0,0,w,h);c.strokeStyle='#fee8b2';c.lineWidth=2
   c.strokeRect(6,6,w-12,h-12)
   c.font='600 42px HuiSong,serif';c.textAlign='center';c.fillStyle='#f7e6c0';c.fillText('夜 班',w/2,61)
 })
 const tail=b.group(g,.071,.007,.122,.024,.15)
 b.box(tail,'burgundy',0,0,0,.11,.005,.05)
 b.panel(tail,tag,0,.003,0,.105,.044,0,-HALF)
}
export function outfit(b){
 const batch=fn=>{
   const o=new T.Group();fn(b,o);optimize(o,true)
   return o
 }
 const proto=[null,...[camera,clock,wedge,clampTool,covers].map(batch)]
 const rack=batch(tray)
 const anchors=slots.map(it=>{
   const o=rack.clone();o.position.set(it.x,ground(it)+it.base,it.z);o.rotation.y=it.rot
   if(it.surface==='bench')o.rotation.x=-.054
   b.movers.add(o);o.visible=false;return o
 })
 const pools=proto.map(o=>o?Array.from({length:4},()=>{
   const obj=o.clone()
   obj.visible=false;b.movers.add(obj)
   return obj
 }):[])
 const next=[0,0,0,0,0,0]
 function place(key,x,y,z,rot,scale=1,tilt=0){
   const obj=pools[key]?.[next[key]++];if(!obj)return
   obj.visible=true;obj.scale.setScalar(scale)
   obj.position.set(x,y,z);obj.rotation.set(tilt,rot,0,'YXZ')
 }
 return {
   pools,anchors,
   update(s,p,view,low){
     next.fill(0)
     const max=low?11.5:16
     for(let i=0;i<slots.length;i++){
       const it=slots[i],a=anchors[i],id=gearAt(s,it)
       const distance=id?range(it,p):Infinity
       a.visible=it.f===p.f&&distance<max&&!view.around(it,.37,distance)
       if(!a.visible)continue
       place(id,it.x,ground(it)+it.base+.022,it.z,it.rot,id===CAMERA?.93:1,it.surface==='bench'?-.054:0)
     }
     for(const c of s.chimes||[]){
       const dist=range(c,p)
       if(c.f!==p.f||dist>max||view.around(c,.3,dist))continue
       const shake=c.step?.043*Math.sin(s.t*106):0
       place(CLOCK,c.x,ground(c)+.003,c.z,c.angle+shake,1,shake)
     }
     for(const i of s.wedges||[]){
       const d=doors[i],dist=range(p,d)
       if(dist>max||d.f!==p.f||view.around(d,.48,dist))continue
       const sign=d.face*(d.axis==='x'?1:-1)
       const x=d.axis==='x'?d.x-.41*sign:d.x+.083*sign,z=d.axis==='x'?d.z+.083*sign:d.z-.41*sign
       place(WEDGE,x,ground(d)+.004,z,d.axis==='x'?-HALF*sign:sign<0?PI:0,1.14)
     }
     for(let j=1;j<=5;j++)for(let i=next[j];i<4;i++)pools[j][i].visible=false
   }
 }
}
