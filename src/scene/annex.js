import * as T from 'three'
import {byId,items,RISE,random,CEILING} from '../layout.js'
import {HALF,TAU,PI} from './builder.js'

function band(b,g,m,x,y,z,r,d,rot=0,num=24){
 return b.mesh(g,b.geo('band'+[r,d,num],()=>new T.TorusGeometry(r,d,6,num)),m,x,y,z,0,rot)
}
function gauge(b,g,x,y,z,r=.14,angle=.47){
 const q=b.group(g,x,y,z)
 q.scale.setScalar(r/.14)
 b.cylinder(q,'black',0,0,0,.148,.08,.147,22,HALF)
 b.cylinder(q,'paper',0,0,.044,.134,.012,.132,26,HALF)
 band(b,q,'brass',0,0,.051,.14,.009)
 for(let j=-5;j<6;j++){
   let a=j*.423
   b.box(q,j===4||j===5?'red':'black',Math.sin(a)*.111,Math.cos(a)*.111,.051,.006,j%2?.014:.026,.004).rotation.z=-a
 }
 b.rod(q,'red',[0,0,.057],[Math.sin(angle)*.104,Math.cos(angle)*.104,.057],.006,5)
 b.cylinder(q,'brass',0,0,.06,.018,.01,.018,10,HALF)
}
export function handwheel(b,g,x,y,z,r=.254){
 let h=b.group(g,x,y,z)
 band(b,h,'red',0,0,0,r,.025,0,32)
 for(let i=0;i<5;i++){
   let a=i*TAU/5+.38
   b.rod(h,'red',[0,0,-.054],[r*Math.sin(a),r*Math.cos(a),0],.016)
 }
 b.cylinder(h,'brass',0,0,-.053,.064,.077,.062,12,HALF)
 b.cylinder(h,'iron',0,0,-.003,.033,.044,.033,6,HALF)
 return h
}
export function spool(b,g,x,y,z,r=.164,flat=false){
 const base=b.group(g,x,y,z,0,flat?-HALF:0)
 base.scale.setScalar(r/.164)
 b.cylinder(base,'black',0,0,0,.146,.037,.146,24,HALF)
 for(const k of [-1,1]){
   b.cylinder(base,'tin',0,0,k*.023,.165,.011,.165,30,HALF)
   band(b,base,'metal',0,0,k*.031,.153,.006)
   for(let i=0;i<6;i++){
      const a=i*TAU/6
      b.cylinder(base,'black',.095*Math.sin(a),.095*Math.cos(a),k*.029,.036,.004,.036,10,HALF)
   }
 }
 b.cylinder(base,'brass',0,0,0,.041,.085,.041,10,HALF)
 b.cylinder(base,'black',0,0,0,.014,.088,.014,8,HALF)
 return base
}
function projector(b,g,p){
 let q=b.group(g,0,0,0,-HALF)
 b.box(q,'black',0,.113,0,.62,.17,.59,.029)
 b.cylinder(q,'steelBlue',0,.507,0,.164,.816,.21,14)
 b.box(q,'iron',0,.949,0,.704,.105,.55,.024)
 b.box(q,'steelBlue',-.118,1.284,0,.827,.58,.45,.048)
 for(let i=0;i<7;i++)b.box(q,'black',-.425+i*.047,1.27,.231,.019,.24,.018)
 b.plate(q,-.194,1.028,.235,.29,.064,'华 光  16-D','mini')
 for(let s of [-1,1]){
   b.rod(q,'iron',[s*.23,1.27,0],[s*.455,1.72,0],.047)
   spool(b,q,s*.455,1.719,.121,.259)
   b.cylinder(q,'brass',s*.232,1.57,.176,.043,.081,.039,12,HALF)
 }
 b.cable(q,'black',[[-.456,1.96,.122],[-.209,1.61,.164],[.026,1.48,.181],[.189,1.601,.164],[.456,1.96,.122]],.01)
 for(const [x,r,w,k] of [[.28,.158,.094,'black'],[.41,.092,.225,'nickel'],[.51,.105,.102,'black'],[.56,.119,.054,'brass'],[.59,.085,.026,'lcd']])b.cylinder(q,k,x,1.288,0,r,w,r,28,0,HALF)
 for(const y of [1.164,1.361]){
   b.cylinder(q,'black',.105,y,.248,.075,.079,.071,22,HALF)
   b.cylinder(q,'tin',.105,y,.287,.047,.015,.047,22,HALF)
 }
 b.cable(q,'black',[[-.4,1.004,0],[-.54,.521,-.249],[-.644,.039,-.239],[-.984,.031,.18],[-1.443,.031,.471]],.016,16)
 if(!p.f)b.addLight(p.x-.69,1.35,p.z,[.28,.38,.27],2.23,.072)
}
function tub(b,g){
 // Draw an enamel bath in section, with a rolled lip, shallow sloped back and mineral tidemark.
 const profile=[[.45,.19,1.12],[.592,.68,1.275],[.624,.769,1.292],[.62,.81,1.298],[.524,.812,1.21],[.49,.77,1.17],[.468,.66,1.14],[.378,.32,1.045]]
 let pos=[],uv=[],index=[],n=32
 for(let j=0;j<profile.length;j++){
   const [rx,y,rz]=profile[j]
   for(let i=0;i<=n;i++){
     const a=i*TAU/n,s=Math.sin(a),t=Math.cos(a),ease=v=>Math.sign(v)*Math.pow(Math.abs(v),.65)
     pos.push(rx*ease(s),y,rz*ease(t));uv.push(i/n*3,j*.19)
     if(i&&j){const k=j*(n+1)+i;index.push(k-n-2,k-n-1,k,k-n-2,k,k-1)}
   }
 }
 const mesh=b.geo('slipperbath',()=>{
   const m=new T.BufferGeometry()
   m.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   m.setAttribute('uv',new T.Float32BufferAttribute(uv,2));m.setIndex(index);m.computeVertexNormals();return m
 })
 b.mesh(g,mesh,'enamel')
 b.box(g,'pool',0,.57,0,.875,.04,2.12,.019)
 for(const k of [-1,1]){
   for(const l of [-1,1])b.cylinder(g,'black',k*.32,.137,l*.77,.079,.272,.059)
   b.rod(g,'iron',[k*.21,.17,-1.14],[k*.21,.987,-1.14],.034)
   b.cylinder(g,k===1?'red':'steelBlue',k*.21,1.029,-1.14,.064,.049)
 }
 b.rod(g,'nickel',[-.21,.942,-1.14],[.21,.942,-1.14],.037)
 b.cable(g,'nickel',[[0,.942,-1.14],[0,1.06,-1.04],[0,.934,-.827]],.032,10)
 b.cable(g,'black',[[.39,.806,.6],[.49,.824,.04],[.61,.82,.53],[.7,.22,.57],[.73,.046,.738]],.018)
}
function board(b,g,kind){
 const pbx=kind==='patch'
 b.box(g,'oak',0,.52,-.057,2.39,.94,1.064,.023,1.35)
 b.box(g,'black',0,1.317,-.254,2.334,.974,.524,.016)
 b.box(g,'shelf',0,.951,0,2.466,.133,1.249,.018,1.2)
 for(const k of [-1,1])b.box(g,'wood',k*1.192,1.33,-.271,.059,1.037,.695,.019)
 for(let i=0;i<3;i++){
   const x=(i-1)*.726
   b.box(g,'tin',x,1.383,.011,.669,.647,.033)
   b.plate(g,x,1.657,.032,.426,.076,['甲  01','乙  02','丙  03'][i],'mini')
   for(let j=0;j<6;j++){
     const dx=x+(j-2.5)*.101
     b.cylinder(g,(j+i)%5?'lampOff':'lampWarm',dx,1.516,.033,.024,.032,.024,10,HALF)
     for(let r=0;r<3;r++){
       const y=1.401-r*.116
       b.cylinder(g,'brass',dx,y,.038,.038,.026,.038,8,HALF)
       b.cylinder(g,'black',dx,y,.052,.023,.01,.023,8,HALF)
     }
   }
   b.cable(g,i===0?'cord':'black',[[x+.031,1.4,.054],[x+.07,1.28,.327],[x+.38,1.049,.518],[x+.24,1.03,.72],[x+.11,.612,.79],[x-.22,.549,.811],[x-.19,.97,.388]],.012,20)
   for(let j=0;j<4;j++)b.cylinder(g,j===1?'red':'black',x-.211+j*.143,1.047,.247,.047,.068,.042)
 }
}
function cupboard(b,g,p){
 b.box(g,'shelf',0,.973,-.067,1.226,1.803,.526,.022,1.96)
 for(let k of [-1,1]){
   for(let z of [-.214,.211])b.cylinder(g,'oak',k*.506,.091,z,.074,.182,.051)
   const x=k*.293
   b.box(g,'oak',x,1.09,.229,.566,1.42,.087,.009,1.356)
   for(const y of [.685,1.378]){
     b.box(g,'shelf',x,y,.273,.448,y<1?.421:.721,.012,0,.799)
     b.box(g,'wood',x,y,.286,.397,y<1?.385:.684,.018,.009,1.226)
   }
   b.box(g,'brass',k*.064,1.061,.288,.043,.176,.023,.006)
   b.sphere(g,'brass',k*.064,1.08,.319,.039)
   for(const y of [.561,1.625])b.box(g,'rust',k*.572,y,.28,.044,.075,.012)
   b.box(g,'oak',k*.596,1.003,.226,.062,1.731,.117)
 }
 b.box(g,'wood',0,.249,.236,1.153,.204,.092,.009,1.02)
 for(const x of [-.361,.361])band(b,g,'brass',x,.235,.311,.042,.008)
 for(const [h,w] of [[.127,1.275],[1.827,1.259],[1.892,1.303],[1.943,1.332]])b.box(g,'oak',0,h,0,w,.071,.623,.012,1.072)
 // An ordinary inventory label and tiny escutcheon. No collectable glint on the exterior.
 b.plate(g,-.403,1.683,.302,.184,.066,'槐安　023','mini')
 b.cylinder(g,'black',-.075,.964,.286,.014,.026,.014,8,HALF)
}
function machinery(b,g,k,p){
 if(k==='valve'){
   b.box(g,'iron',0,1.112,-.162,1.072,1.577,.137,.023)
   b.cylinder(g,'rust',0,.532,0,.093,1.062,.096,20)
   for(const y of [.137,.741,1.29])b.cylinder(g,'black',0,y,-.017,.138,.075,.138)
   b.cylinder(g,'iron',0,1.069,0,.134,1.108,.148,18,0,HALF)
   b.sphere(g,'rust',0,1.071,0,.225,.2,.201)
   for(const s of [-1,1]){
     b.cylinder(g,'brass',s*.38,1.069,0,.172,.087,.172,16,0,HALF)
     b.rod(g,'iron',[s*.39,.73,-.047],[s*.39,1,-.047],.021)
   }
   gauge(b,g,0,1.596,0,.175)
   handwheel(b,g,0,1.08,.294,.277)
   b.plate(g,-.344,1.714,-.089,.251,.115,p.z<-14?'排 水':'调 压','red')
 }else if(k==='tank'||k==='vat'){
   const wide=k==='vat',h=wide?1.25:2.51,r=wide?1.247:.675
   b.cylinder(g,wide?'tilewall':'steelBlue',0,h*.5,0,r,h,r,30)
   for(const y of [.06,h*.32,h*.788,h-.06])b.cylinder(g,'iron',0,y,0,r+.038,.062,r+.038,30)
   if(wide){
     b.cylinder(g,'pool',0,h+.009,0,r-.064,.02,r-.064,32)
     band(b,g,'rust',0,h+.034,0,r-.048,.074,HALF,32)
     for(const x of [-.216,.216])b.cable(g,'iron',[[x,.339,1.32],[x,1.34,1.31],[x,1.44,1.14],[x,1.17,.96]],.033,10)
     for(const y of [.34,.66,.98,1.24])b.rod(g,'metal',[-.214,y,1.32],[.214,y,1.32],.021)
   }else{
     b.sphere(g,'steelBlue',0,h,0,r,.202,r,20)
     b.cable(g,'rust',[[0,h,0],[0,2.972,0],[.481,3.078,0],[1.39,3.078,0]],.068,12)
     b.cylinder(g,'brass',0,h+.246,0,.115,.065)
     gauge(b,g,0,1.681,r,.205,-.857)
     b.plate(g,0,1.121,r+.008,.454,.218,'压 力 容 器','red')
   }
 }else if(k==='pump'){
   b.box(g,'iron',0,.105,0,2.34,.21,.961,.039)
   b.cylinder(g,'steelBlue',-.461,.568,0,.403,1.021,.41,24,0,HALF)
   for(let i=0;i<18;i++){
     const q=b.group(g,-.461,.568,0,0,i*TAU/18)
     b.box(q,'steelBlue',0,.413,0,.79,.069,.037)
   }
   b.cylinder(g,'black',0,.568,0,.121,2.18,.121,18,0,HALF)
   b.cylinder(g,'rust',.521,.574,0,.518,.394,.514,32,0,HALF)
   b.cylinder(g,'iron',.524,.577,0,.379,.628,.379,24,0,HALF)
   b.cable(g,'iron',[[.49,.58,.13],[.49,.581,.461],[.817,.47,.495],[1.04,.06,.492]],.104,12)
   b.cylinder(g,'rust',.706,.51,.502,.144,.075,.144,12,0,HALF)
   b.rod(g,'brass',[-.329,.86,0],[-.329,1.19,0],.026);gauge(b,g,-.329,1.19,0,.121,.077)
   b.plate(g,-.439,.649,.444,.329,.131,'水 泵　02','mini')
 }
}
export function annexProp(b,g,p){
 const k=p.kind
 if(k==='tank'||k==='vat'||k==='valve'||k==='pump')machinery(b,g,k,p)
 else if(k==='patch')board(b,g,k)
 else if(k==='altar'){
    b.box(g,'oak',0,.786,0,1.197,.087,.483,.018)
    for(const x of [-.494,.494])for(const z of [-.141,.141])b.box(g,'shelf',x,.376,z,.07,.753,.07)
    b.box(g,'wood',0,.659,0,1.016,.17,.393)
    b.box(g,'wood',0,1.114,-.139,.406,.562,.053,.014)
    b.panel(g,'photo',0,1.12,-.108,.347,.517)
    for(const x of [-.472,-.308]){b.cylinder(g,'red',x,.945,.088,.032,.233);b.sphere(g,'lampWarm',x,1.081,.09,.014,.04,.014,6)}
 }else if(k==='vase'){
    b.sphere(g,'enamel',0,.155,0,.136,.171,.136)
    b.cylinder(g,'enamel',0,.279,0,.044,.143,.082)
    b.cylinder(g,'brass',0,.354,0,.057,.016)
    for(let j=0;j<5;j++){
      let x=(j-2)*.072,y=.498+.17*b.rng()
      b.rod(g,'rust',[0,.35,0],[x,y,0],.003,5)
      for(let l=0;l<4;l++)b.sphere(g,'burgundy',x+.031*Math.sin(l*HALF),y,.026*Math.cos(l*HALF),.024,.046,.018,6)
    }
 }else if(k==='wardrobe')cupboard(b,g,p)
 else if(k==='projection')projector(b,g,p)
 else if(k==='tub')tub(b,g)
 else if(k==='spool')spool(b,g,0,.03,0,.17,true)
 else if(k==='audience'){
   for(let i=0;i<4;i++){
     const x=(i-1.5)*.742
     b.box(g,'black',x,.338,0,.048,.672,.426)
     b.box(g,'iron',x,.047,.018,.118,.087,.641)
     b.box(g,'oak',x,.683,0,.102,.072,.571,.011)
   }
   for(let i=-1;i<=1;i++){
     const x=i*.742
     const back=b.group(g,x,.68,-.287,0,-.117)
     b.box(back,'shelf',0,0,0,.68,.699,.087,.021)
     b.box(back,'burgundy',0,.024,.052,.589,.593,.094,.031)
     const fold=b.rng()<.18
     const q=b.group(g,x,.381,-.177,0,fold?-1.308:.062)
     b.box(q,'oak',0,0,.25,.677,.069,.56,.012)
     b.box(q,'burgundy',0,.047,.249,.641,.083,.537,.026)
     b.plate(back,0,.24,-.05,.101,.063,String(3*Math.round((Math.abs(p.x)-29.51)/1.54)+i+2),'mini',PI)
   }
 }else if(k==='backdrop'){
    b.box(g,'black',0,1.614,0,4.25,2.49,.153)
    b.box(g,'cloth',0,1.61,.089,4.106,2.361,.047)
    for(const a of [-1,1])b.box(g,'iron',a*1.935,.31,-.043,.068,.59,.134)
    const curtains=b.geo('redcurtain',()=>{
      const v=new T.PlaneGeometry(1.21,3.18,68,14),pos=v.attributes.position
      for(let j=0;j<pos.count;j++){
        let u=pos.getX(j),y=pos.getY(j)
        pos.setX(j,u+.06*Math.cos(y*1.49))
        pos.setY(j,y+.052*Math.sin(29*u))
        pos.setZ(j,.126*Math.sin(u*38+y*.3)+.044*Math.sin(u*48+y*.7))
      }
      v.computeVertexNormals();return v
    })
    for(const a of [-1,1]){
      b.mesh(g,curtains,'burgundy',a*2.432,1.623,.128)
      b.cable(g,'brass',[[a*1.936,1.111,.216],[a*2.379,1.007,.323],[a*2.965,1.23,.183]],.026,12)
    }
    b.cylinder(g,'iron',0,3.241,.14,.047,6.618,.047,10,0,HALF)
 }else if(k==='horn'){
    b.box(g,'shelf',0,.301,0,.48,.602,.409,.019)
    for(const [y,r] of [[.205,.154],[.469,.079]]){
     b.cylinder(g,'black',0,y,.21,r,.038,r*1.11,24,HALF)
     b.cylinder(g,'iron',0,y,.23,r*.208,.052,r*.397,18,HALF)
     band(b,g,'brass',0,y,.229,r,.012)
    }
    for(let i=-5;i<=5;i++)b.box(g,'wood',i*.04,.302,.245,.012,.569,.018)
 }else if(k==='rostrum'){
    b.box(g,'oak',0,.527,0,.925,1.031,.469,.018)
    b.box(g,'shelf',0,.537,.239,.799,.77,.025)
    b.box(g,'wood',0,1.053,.01,1.02,.11,.613,.022).rotation.x=-.129
    b.cylinder(g,'black',.28,1.174,.12,.092,.054)
    b.cable(g,'iron',[[.28,1.17,.127],[.28,1.45,.122],[.146,1.491,-.044]],.015,12)
    b.rod(g,'black',[.133,1.49,-.023],[.08,1.485,-.156],.034)
    b.plate(g,0,.56,.256,.539,.32,'槐 安','red')
 }else if(k==='trunk'){
    b.box(g,'oak',0,.408,0,1.37,.79,.769,.027,1.16)
    b.box(g,'wood',0,.756,0,1.382,.145,.787,.014)
    for(const x of [-.486,.486]){
      b.box(g,'rust',x,.426,0,.073,.819,.805)
      b.box(g,'brass',x,.672,.411,.094,.134,.022,.008)
      b.cylinder(g,'black',x,.651,.432,.021,.029,.021,8,HALF)
    }
    b.plate(g,.017,.476,.39,.488,.178,'槐安　院产','mini')
    b.rod(g,'iron',[-.114,.741,.43],[.114,.741,.43],.017)
 }else if(k==='filmRack'){
    for(const a of [-.801,.801])b.box(g,'iron',a,.946,0,.074,1.89,.581)
    b.box(g,'shelf',0,.946,-.263,1.61,1.86,.034)
    for(let j=0;j<=4;j++){
     const h=.096+j*.446
     b.box(g,'wood',0,h,0,1.596,.041,.577)
     if(j===4)continue
     for(let i=0;i<4;i++){
       const x=(i-1.5)*.369
       let n=Math.floor(b.rng()*6)
       for(let a=0;a<n;a++){
         b.cylinder(g,a%3?'tin':'black',x,h+.053+a*.068,.071,.169,.064,.172,14)
         if(a%3&&i%2)b.box(g,'paper',x,h+.053+a*.068,.244,.091,.031,.004)
       }
     }
    }
 }else if(k==='wash'){
    b.box(g,'tilewall',0,.422,0,2.33,.84,.641,.018)
    b.box(g,'enamel',0,.869,0,2.38,.106,.696,.021)
    for(const x of [-.634,0,.634]){
      b.box(g,'pool',x,.922,.034,.561,.014,.44)
      b.cable(g,'metal',[[x,.909,-.218],[x,1.205,-.218],[x,1.241,-.09],[x,1.138,.01]],.022,12)
      b.cylinder(g,'brass',x,.949,-.218,.062,.048)
    }
 }else if(k==='relay'){
   b.box(g,'steelBlue',0,1.07,0,1.205,2.11,.688,.026)
   b.box(g,'black',0,1.302,.363,1.066,1.379,.043)
   for(const x of [-.252,.252]){
     gauge(b,g,x,1.661,.416,.143,-.552+x)
     for(let j=0;j<6;j++)b.box(g,'tin',x,.817+j*.096,.409,.422,.031,.062)
     b.cylinder(g,'lampRed',x,1.369,.419,.048,.043,.052,10,HALF)
   }
 }else return false
 return true
}
export function annexDress(b,{bulb,beacon,fluorescent}){
 const rng=random(34661)
 for(let f=0;f<2;f++)for(const k of [-1,1]){
   const x=u=>u*k,base=f*RISE,east=k>0,lit=east?'cyan':'amber'
   for(const n of [-1,1]){
     // High line with drooping power cable and bolted couplings.
     for(const a of [0,.22]){
       const h=3.015+base,z=n*(5.86-a)
       b.rod(b.stat,east?'rust':'iron',[x(21.11),h,z],[x(53.79),h,z],a?.046:.073,10)
       for(let j=22.5;j<54;j+=3.09)b.cylinder(b.stat,'black',x(j),h,z,a?.074:.102,.141,a?.074:.102,10,0,HALF)
     }
     for(let j=23;j<51;j+=4){
       b.rod(b.stat,'iron',[x(j),base+3.37,n*5.95],[x(j),base+2.905,n*5.95],.016)
       b.rod(b.stat,'iron',[x(j),base+2.905,n*5.95],[x(j),base+2.905,n*5.48],.019)
       b.cable(b.stat,'black',[[x(j),base+3.05,n*5.57],[x(j+1.8),base+2.65+rng()*.31,n*5.46],[x(j+4),base+3.04,n*5.57]],.014,8)
     }
     for(const u of [26.24,35.42,46.81]){
        const mood=(u===35.42&&n<0||u>40&&n>0)?'dead':u<30?'cold':lit
        fluorescent(b,f,x(u),n*5.06,mood,0,.433)
     }
     bulb(b,f,x(52.28),10.12*n,east?'cold':'amber',.619,.334)
     for(const u of [28.76,37.34,46.48]){
        if(east&&u>30)fluorescent(b,f,x(u),n*11.44,lit,HALF,.447)
        else bulb(b,f,x(u),n*11.69,u===37.34?'cold':'amber',.698,.434)
        const pr=b.group(b.stat,x(u-2.01),base+1.998,n*6.483,n>0?PI:0)
        b.plate(pr,0,0,0,.563,.827,east?'水 疗|请先登记|严禁独浴|按时离池':'静 场|严禁吸烟|保持安静|散场有序','poster')
     }
     const z=n*10
     beacon(b,f,x(24.26),k>0?z-1.19:z+1.19,-k*HALF,'warn',2.351,.704)
     for(let d=0;d<6;d++){
       const u=15.51+d*.978
       b.rod(b.stat,'black',[x(u),base+2.96,z+.95],[x(u),base+2.96,z-.95],.022)
     }
     b.cable(b.stat,'black',[[x(15.12),base+3.084,z-.49],[x(17.36),base+2.488,z-.56],[x(18.18),base+2.941,z-.49],[x(20.97),base+3.1,z-.5]],.017,21)
     b.plate(b.stat,x(15.241),base+3.174,z,1.42,.249,'住 院 部','gold',k*HALF)
   }
   beacon(b,f,x(50.733),-1.317,k*HALF,'warn',2.173,.94)
   fluorescent(b,f,x(22.59),0,'pale',HALF,.481)
   bulb(b,f,x(47.55),.18,east?'cyan':'amber',.749,.514)
   if(east){
     fluorescent(b,f,27.55,.04,'cyan',0,.617)
     fluorescent(b,f,32.22,.04,'dead')
     fluorescent(b,f,36.72,.04,'cold',0,.396)
     beacon(b,f,39.367,2.619,-HALF,'warn',2.253,.768)
     // Pipes, hanging showers and drainage channels in the hydrotherapy ward.
     if(!f)for(const u of [26.74,30.04,33.44,36.82]){
       b.rod(b.stat,'rust',[u,3.39,0],[u,2.539,0],.026)
       b.cylinder(b.stat,'iron',u,2.53,0,.088,.097,.202,20)
       b.cylinder(b.stat,'black',u,2.473,0,.193,.017,.193,18)
       for(const a of [-1,1]){
         b.box(b.stat,'metal',u,.006,a*1.93,2.64,.012,.191)
         for(let j=-1.16;j<1.17;j+=.087)b.box(b.stat,'black',u+j,.014,a*1.93,.036,.006,.145)
       }
     }
   }else{
     for(let n of [-1,1]){
       beacon(b,f,-34.04,n*3.62,n>0?PI:0,'warn',2.18,.537)
       for(const u of [28,32,36,40]){
         b.box(b.stat,'shelf',-u,base+3.19,0,.217,.379,7.436,0,1.79)
         b.cylinder(b.stat,'metal',-u,base+2.93,2.72*n,.071,.227,.144,15)
         b.sphere(b.stat,'lampWarm',-u,base+2.803,2.72*n,.056,.041,.056,8)
         b.addLight(-u,base+2.708,2.71*n,[1.83,.71,.203],4,.136,-1)
       }
     }
     b.addLight(-39.46,base+1.964,0,[1.409,2.91,3.52],6.01,.47)
     bulb(b,f,-26.19,0,'cold',.529,.252)
   }
 }
 // Carryable objects belong to a single case and are removed for every peer on collection.
 b.loot=[]
 for(const it of items)if(it.kind==='collect'&&it.chapter>1){
   const g=b.group(b.movers,it.x,it.f*RISE+it.h,it.z,it.id==='headset'?-.46:.32)
   if(it.id==='hub'){let h=handwheel(b,g,0,-.016,0,.202);h.rotation.x=-HALF}
   if(it.id.startsWith('reel'))spool(b,g,0,-.027,0,.186,true)
   if(it.id==='headset'){
     band(b,g,'black',0,.003,0,.161,.019,HALF)
     for(const x of [-.118,.118]){
       b.cylinder(g,'brass',x,.02,.058,.066,.053,.074)
       b.cylinder(g,'black',x,.053,.058,.073,.025,.071)
     }
     b.cable(g,'black',[[.119,.021,.039],[.274,.021,.26],[.415,-.111,.326],[.251,-.509,.317]],.006,17)
   }
   b.loot.push({it,g})
 }
}
