import {annexDress} from './annex.js'
import * as T from 'three'
import {random,RISE,CEILING,rooms,doors,items,furniture,byId} from '../layout.js'
import {PI,TAU,HALF} from './builder.js'

const colors={
  cyan:[4.65,8.1,8.3],pale:[5.1,7,6.48],
  amber:[8.7,4.42,1.78],warn:[4.17,.158,.054],cold:[3.73,5.5,7.31]
}
const glow={cyan:0xacf3ef,pale:0xe7ffda,amber:0xffb262,warn:0xff2413,cold:0xabcfff}
function fluorescent(b,f,x,z,mode='cyan',a=0,level=1){
  const y=RISE*f+CEILING
  const g=b.group(b.stat,x,y-.749,z,a)
  b.model(g,'fixture',0,0,0)
  if(mode==='dead')return
  const color=colors[mode].map(v=>v*level)
  let lamp=mode==='amber'?'lampWarm':mode==='warn'?'lampRed':'lampWhite'
  for(let k of [-.073,.073]){
    b.cylinder(g,lamp,0,.025,k,.018,1.034,.018,12,0,HALF)
  }
  b.addLight(x,y-.867,z,color,6.8,.27,-1)
  b.halo(x,y-.795,z,glow[mode],2.63,level*.216)
}
function bulb(b,f,x,z,col='amber',cord=.65,intensity=.83){
  const y=f*RISE+CEILING
  const g=b.group(b.stat,x,y-cord,z)
  b.cylinder(g,'iron',0,cord-.029,0,.152,.056,.118,16)
  b.rod(g,'black',[0,cord,0],[0,.1,0],.012)
  b.cylinder(g,'black',0,.134,0,.049,.097,.057)
  b.cylinder(g,'green',0,.055,0,.074,.14,.275,34)
  b.cylinder(g,'metal',0,-.016,0,.28,.022,.281,36)
  b.sphere(g,col==='amber'?'lampWarm':col==='warn'?'lampRed':'lampWhite',0,-.033,0,.065,.097,.065,19)
  b.addLight(x,y-cord-.14,z,colors[col].map(n=>n*intensity),5.9,.097,-1)
  b.halo(x,y-cord-.12,z,glow[col],1.91,.37)
}
function beacon(b,f,x,z,angle,col='warn',h=2.46,level=1){
  const group=b.group(b.stat,x,RISE*f+h,z,angle)
  b.box(group,'iron',0,0,.06,.205,.291,.122,.019)
  b.cylinder(group,'black',0,.141,.178,.085,.054,.161,20)
  b.cylinder(group,'metal',0,-.162,.178,.127,.022,.127,20)
  b.sphere(group,col==='warn'?'lampRed':'lampWarm',0,-.018,.17,.092,.168,.088,22)
  for(let i=0;i<9;i++){
    const c=Math.cos(i*TAU/9)*.119,s=Math.sin(i*TAU/9)*.119
    b.rod(group,'iron',[c,-.16,.179+s],[c,.12,.179+s],.006,6)
  }
  for(let y of [.051,-.069]){
    b.mesh(group,b.geo('cage',()=>new T.TorusGeometry(.117,.006,5,20)),'iron',0,y,.18,0,HALF)
  }
  const nx=Math.sin(angle),nz=Math.cos(angle)
  b.addLight(x+.354*nx,RISE*f+h,z+.354*nz,colors[col].map(n=>n*level),4.69,.104)
  b.halo(x+.29*nx,RISE*f+h,z+.29*nz,glow[col],2.12,.69,[nx,nz])
}
// Each lamp includes a distinct emitter, glow, and area source for the static light transport.
export function lighting(b){
 fluorescent(b,0,.1,3.729,'cyan',0,.81)
 fluorescent(b,0,0,-3.943,'dead')
 fluorescent(b,0,0,-1.461,'cyan',0,.43)
 bulb(b,0,-2.712,8.09,'amber',.771,.23)
 beacon(b,0,1.905,3.689,0,'warn',2.316,1.34)
 beacon(b,0,1.813,12.842,PI)
 for(let f=0;f<2;f++){
    for(let k of [-1,1]){
      fluorescent(b,f,8.512*k,4.96,k>0?'pale':'dead',0,.76)
      fluorescent(b,f,6.734*k,-4.88,k<0?'cyan':'dead',0,.54)
      fluorescent(b,f,13.52*k,-.04,k>0?'dead':'pale',HALF,.43)
      beacon(b,f,11.96*k,-2.48,k*HALF,'warn',2.39,1.2)
      beacon(b,f,10.762*k,6.437,PI,'warn',2.38,k>0?.92:.72)
      if(f===1)bulb(b,f,10.14*k,10.47,'amber',.77,.42)
    }
 }
 bulb(b,0,-12.26,-10.025,'amber',.748,.654)
 bulb(b,0,1.79,-9.84,'cold',.498,.66)
 fluorescent(b,0,10.82,-9.403,'pale',.012,.655)
 fluorescent(b,0,-7.49,-.471,'cold',0,.435)
 beacon(b,0,-11.74,.81,HALF,'warn',2.41,.92)
 bulb(b,0,7.56,.13,'pale',.833,.34)
 bulb(b,0,-12.324,10.45,'amber',.625,.35)
 fluorescent(b,0,10.465,9.16,'cold',0,.52)
 fluorescent(b,1,-10.15,-9.89,'pale',HALF,.74)
 fluorescent(b,1,1.72,8.86,'dead')
 bulb(b,1,1.477,10.874,'amber',.75,.36)
 bulb(b,1,1.477,-9.7,'amber',.818,.36)
 fluorescent(b,1,10.22,-9.64,'cyan',0,.542)
 fluorescent(b,1,0,4.743,'cold',0,.83)
 fluorescent(b,1,0,-4.78,'dead')
 fluorescent(b,1,0,.06,'pale',HALF,.28)
 beacon(b,1,-1.955,3.667,0,'warn',2.344,1.54)
 beacon(b,1,-11.643,-1.703,HALF,'warn',2.469,1.13)
 beacon(b,1,4.915,-6.45,0,'warn',2.48,.9)
 fluorescent(b,1,-5.467,.07,'cold',0,.45)
 bulb(b,1,5.669,-.773,'amber',.675,.34)
 for(let p of furniture.filter(p=>p.kind==='lamp')){
   let y=p.f*RISE+p.y+.313
   b.addLight(p.x,y,p.z+.017,[1.5,.87,.32],2.93,.079,-1)
   b.halo(p.x,y+.038,p.z+.025,0xffb550,.913,.41)
   b.sphere(b.stat,'lampWarm',p.x,y+.036,p.z,.086,.029,.084)
 }
 for(let i=0;i<3;i++){
    let p=byId('bell'+i)
    b.addLight(p.x,p.h+RISE+.092,p.z-.204,[.46,.024,.009],1.9,.072)
    b.halo(p.x,p.h+RISE,p.z-.083,0xff2f17,.719,.63)
 }
 // Hand-wired red emergency circuit on the east wall at the top of the stair
 for(const k of [-1,1]){
    beacon(b,1,k*16.5,-6.439,0,'warn',2.916,.67)
    beacon(b,0,k*16.5,6.432,PI,'warn',2.916,.68)
 }
}
function signage(b){
 for(let f=0;f<2;f++){
  const Y=f*RISE
  for(let k of [-1,1]){
    let span=k*6.66
    let unit=b.group(b.stat,span,Y+2.781,k<0?-5.14:5.18)
    // Slim suspension wires. Wayfinding text is available from either direction.
    for(const s of [-1,1])b.cylinder(unit,'black',s*.846,.341,0,.009,.598,.009,6)
    b.box(unit,'iron',0,0,0,2.08,.466,.102,.012)
    let labels=f?(k<0?'手术室　　护士长室':'住 院 部　201 – 203'):(k<0?'配 电 室　　洗衣房':'病 案 室　　放射科')
    for(let s of [-1,1])b.plate(unit,0,0,s*.055,2.038,.423,labels,f?'gold':'door',s<0?PI:0)
    const x=k*1.645
    let dir=f?(k>0?'活动室|复苏室|203 病房':'隔离室|手术室|201 病房'):
      (k>0?'病案室|药　房|放射科':'留观室|配电室|保卫科')
    b.box(b.stat,'wood',x,Y+1.886,-2.46,.086,1.094,.8)
    b.plate(b.stat,x-k*.049,Y+1.886,-2.46,.769,1.047,dir,'directory',-k*HALF)
    const z=k*3.491
    let text=f?(k===1?'住院部|201 ～ 203':'无菌病区|请勿喧哗'):(k===1?'门厅　　保卫科|值班台　 放射科':'配电室　 洗衣房|药房　　 东廊')
    const group=b.group(b.stat,0,Y+2.66,z)
    b.box(group,'iron',0,0,0,2.43,.493,.095,.012)
    for(const s of [-1,1])b.cylinder(group,'iron',s*.97,.359,0,.012,.399)
    for(const s of [-1,1])b.plate(group,0,0,s*.053,2.397,.448,text,'door',s<0?PI:0)
    b.plate(b.stat,14.898*k,Y+1.81,f?-2.47:2.66,.898,1.167,
     f?'二 楼|住院病区|南廊　病房|北廊　手术室':'一 楼|门诊大厅|南廊　放射科|北廊　洗衣房','directory',-k*HALF)
    b.plate(b.stat,12.68*k,Y+1.948,-6.435,.73,1.107,'安 静|关门轻一点|走路轻一点|说话轻一点','poster')
    b.plate(b.stat,2.767*k,Y+1.934,3.455,.686,1.014,k>0?'警 告|非值班人员|夜 间|禁止外出':'防 火|配 电 重 地|经常检查|人人有责','poster')
    b.plate(b.stat,11.742*k,Y+1.98,1.441,.73,1.07,'院 规|探视时间|十六点至十七点|请服从安排','poster',-k*HALF)
  }
 }
 b.plate(b.stat,-5.19,1.996,9.82,1.41,1.12,'槐安疗养院|出 入 须 知|夜间门禁　请至值班台登记|探视时间　十六时至十七时','directory',HALF)
 b.plate(b.stat,4.19,2.165,-12.89,1.387,.485,'洗 衣 房','white')
 b.plate(b.stat,0,2.994,-6.44,1.469,.271,'洗　衣　房','door')
 b.plate(b.stat,0,2.991+RISE,-6.44,1.469,.271,'护士长办公室','gold')
 // Lightbox with negative clips, chassis, switch and hanging wire.
 let frame=b.group(b.stat,7.836,1.539,12.758,PI)
 b.box(frame,'metal',0,0,0,1.792,1.015,.147,.038)
 b.box(frame,'black',0,.012,.081,1.721,.927,.032)
 b.box(frame,'grey',0,.014,.1,1.645,.859,.014)
 b.box(frame,'tin',0,.421,.123,1.61,.039,.051)
 for(let i=0;i<3;i++)b.box(frame,'iron',-.541+i*.541,.412,.161,.092,.058,.022)
 b.cable(frame,'black',[[.718,-.48,.023],[.72,-.72,0],[.68,-1.065,.053],[.79,-1.427,.015],[1.44,-1.488,.018],[1.59,-1.042,.01]],.014)
 b.interact.viewer=b.panel(b.movers,'xray',7.836,1.553,12.635,1.625,.814,PI)
 b.plate(frame,-.749,-.465,.11,.173,.053,'放射科','mini')
}


function paperwork(b){
 for(const it of items){
   const y=it.f*RISE+it.h
   if(it.kind==='document'&&it.id!=='wireLog'){
     const g=b.group(b.stat,it.x,y,it.z,it.ang||.15)
     b.box(g,'paper',0,-.005,0,.254,.008,.334)
     b.plate(g,0,.001,0,.251,.332,it.name.slice(0,6),'page',0,-HALF)
     b.box(g,'red',.104,.003,-.145,.038,.003,.076)
     if(it.id==='name')b.panel(g,'photo',-.028,.006,.026,.254,.162,-.2,-HALF)
     else if(it.id==='handover'){
        b.box(g,'oak',-.015,-.011,0,.51,.022,.368,.009)
        b.plate(g,-.137,.003,0,.231,.32,'槐安疗养院','paper',0,-HALF)
        b.plate(g,.116,.003,.006,.236,.32,'交 班 簿','page',0,-HALF)
        b.cable(g,'cord',[[.006,.012,-.153],[0,.009,.065],[.013,.015,.21],[.004,-.072,.236],[-.013,-.138,.228]],.005)
     }
   }
   if(it.id==='films'){
      const g=b.interact.films=b.group(b.movers,it.x,y,it.z,-.313)
      b.box(g,'paper',0,-.016,0,.439,.036,.346,.01)
      b.plate(g,0,.004,.029,.428,.28,'放 射 科|病 员 资 料','white',0,-HALF)
      for(let z of [-.068,-.107])b.cylinder(g,'red',0,.005,z,.023,.008,.023,16)
      b.rod(g,'brass',[0,.009,-.068],[0,.009,-.107],.003)
   }else if(it.id==='fuse'){
      const g=b.interact.fuse=b.group(b.movers,it.x,y+.031,it.z,.34)
      b.cylinder(g,'pvc',0,0,0,.049,.211,.049,24,0,HALF)
      b.cylinder(g,'red',0,0,0,.05,.031,.05,24,0,HALF)
      for(const k of [-1,1]){
        b.cylinder(g,'brass',k*.124,0,0,.052,.053,.052,20,0,HALF)
        b.cylinder(g,'nickel',k*.154,0,0,.029,.02,.029,16,0,HALF)
      }
   }
 }
}
function scatter(b){
 let rng=random(3105)
 let batches=[[-5.031,.31,0],[4.5,2.239,0],[-9.95,8.45,0],[.83,7.3,0],[-2.46,8.97,0],[11.3,-4.53,0],
 [6.28,.762,0],[4.995,-1.992,0],[-14,-2.62,0],[-12.7,-10.67,0],[3.5,-11.6,0],[.75,-6.32,0],[-6.682,1.7,1],[-6,4.09,1],[8.51,.95,1],[.98,-10.37,1],[6,-5.96,1],[12,-7.437,1],[-1.018,2.21,1],[1.15,8.7,1]]
 for(let [x,z,f] of batches){
   const n=4+Math.floor(rng()*6)
   for(let i=0;i<n;i++){
     let ax=x+(rng()-.5)*2.22,az=z+(rng()-.5)*1.42
     if(Math.abs(ax)>14.86||Math.abs(az)>12.88)continue
     b.plate(b.stat,ax,RISE*f+.0042+i*.0011,az,.227,.314,'','paper',rng()*TAU,-HALF)
   }
 }
 const shapes=[new T.DodecahedronGeometry(1),new T.TetrahedronGeometry(1),new T.OctahedronGeometry(1)]
 for(let i=0;i<873;i++){
   let [x,z,f]=batches[Math.floor(rng()*batches.length)]
   const wx=x+(rng()-.5)*3.4,wz=z+(rng()-.5)*2.46
   const d=.009+rng()**2*.072
   const obj=b.mesh(b.stat,shapes[i%3],['grey','trim','mildew','brick'][i%4],wx,f*RISE+.002,wz,rng()*TAU)
   obj.scale.set(d,.002+d*.212,d*(.15+rng()*.92))
 }
 // The lifeline leading into room 201; curled cables and engineering hose in service areas.
 b.cable(b.stat,'cord',[[1.67,.124,6.92],[1.56,.052,7.34],[1.47,.014,7.677],[1.224,.014,8.337],[.57,.014,8.813],[.29,.014,9.427],[.32,.014,9.99],[.108,.015,10.399],[-.344,.014,10.424],[-.502,.014,10.16]],.012,86,7)
 const bell=b.group(b.stat,-.526,.048,10.11,.47,.16)
 b.cylinder(bell,'red',0,0,0,.058,.079,.064,24)
 b.cylinder(bell,'brass',0,.043,0,.047,.012,.053,26)
 b.cylinder(bell,'red',0,.054,0,.031,.022,.031,19)
 for(let arm=0;arm<3;arm++){
   const line=[[ -12.65+arm*.1,.21,-12.44],[-12.79,.025,-11.2+arm*.1],[-11.3+arm*.097,.026,-10.3+arm*.31],[-11.53,.023,-9.019],[-10.12,.025,-9.32],[-10.73,.023,-10.442],[-10.59,.32,-11.67]]
   b.cable(b.stat,arm?'black':'cord',line,.019,48,8)
 }
 for(let f of [0,1])for(let k of [-1,1]){
   b.cable(b.stat,'black',[[k*14.662,f*RISE+1.523,1.9],[k*14.647,f*RISE+.072,1.83],[k*13.894,f*RISE+.031,2.119],[k*13.043,f*RISE+.024,2.841],[k*12.976,f*RISE+.018,3.3],[k*12.266,f*RISE+.021,4.013],[k*12.17,f*RISE+.441,3.163]],.021,48)
 }
}
function clinical(b){
 const o=b.group(b.stat,-10.53,RISE+2.371,-9.91,.3)
 b.rod(o,'nickel',[-.7,1.048,0],[-.7,.538,0],.058)
 b.rod(o,'metal',[-.7,.541,0],[.04,.541,0],.064)
 b.cylinder(o,'iron',0,.351,0,.062,.367)
 let lamp=b.group(o,0,.134,0,.509,-.291,.137)
 b.cylinder(lamp,'green',0,.143,0,.12,.216,.526,40)
 b.cylinder(lamp,'nickel',0,.006,0,.528,.083,.528,40)
 b.cylinder(lamp,'black',0,-.033,0,.511,.023,.511,40)
 for(let i=0;i<7;i++){
   let x=Math.sin(i*TAU/7)*.352,z=Math.cos(i*TAU/7)*.352
   b.cylinder(lamp,'nickel',x,-.052,z,.132,.019,.132,20)
   b.sphere(lamp,i%2?'lampWhite':'pvc',x,-.058,z,.112,.033,.112,17)
 }
 b.cylinder(lamp,'iron',0,-.151,0,.036,.24)
 b.addLight(-10.51,RISE+2.056,-9.79,[2.76,3.85,3.22],3,.24,-1)
 b.halo(-10.51,RISE+2.27,-9.79,0xc4f9ec,1.55,.3)
 // Patient privacy curtains hung on tracks in the recovery bay.
 for(let k of [-1,1]){
   let x=11.52+k*1.42
   b.rod(b.stat,'metal',[x,RISE+2.84,-12.85],[x,RISE+2.84,-9.93],.024)
   for(let z of [-12.71,-10.07])b.rod(b.stat,'iron',[x,RISE+2.84,z],[x,RISE+3.385,z],.014)
   let geom=new T.PlaneGeometry(1.508,2.18,55,14),att=geom.attributes.position
   for(let i=0;i<att.count;i++){
     let a=att.getX(i),y=att.getY(i)
     att.setXYZ(i,a+.06*Math.sin(a*4)*y,y+.019*Math.cos(a*22),.049*Math.sin(a*48+Math.sin(y*2))+.078*Math.cos(a*8+y))
   }
   geom.computeVertexNormals()
   b.mesh(b.stat,geom,'tattered',x,RISE+1.64,-11.98,HALF)
   for(let z=-12.55;z<-11.29;z+=.134)b.cylinder(b.stat,'black',x,RISE+2.78,z,.009,.165)
 }
}
export function dress(b){
 signage(b);scatter(b);paperwork(b);lighting(b);clinical(b);annexDress(b,{bulb,fluorescent,beacon})
}
