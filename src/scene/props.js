import {annexProp} from './annex.js'
import * as T from 'three'
import {createProp} from '../props.js'
import {RISE,items,furniture,lockers,random,byId} from '../layout.js'
import {PI,TAU,HALF} from './builder.js'

function rack(b,g,p){
 const iron=p.kind==='rack',w=p.w,h=p.h,d=p.d
 const skin=iron?'iron':'oak'
 for(const x of [-1,1])for(const z of [-1,1]){
   b.box(g,skin,(w/2-.038)*x,h*.49,(d/2-.036)*z,.058,h*.98,.062,.008)
   b.box(g,'black',(w/2-.038)*x,.06,(d/2-.036)*z,.065,.115,.072)
 }
 for(let i=0;i<(iron?4:2);i++){
   let height=h-.03-i*(iron?.43:h-.23)
   b.box(g,skin,0,height,0,w,.058,d,.011,1.04)
   b.box(g,'metal',0,height-.051,d*.5-.025,w,.051,.026)
   if(i&&iron)for(let j=0;j<5;j++){
     let w0=.164+.09*b.rng(),h0=.168+.16*b.rng()
     b.box(g,j%2?'wood':'grey',-.57+j*.28,height+h0*.5+.03,-.01,w0,h0,.44,.007,.95)
     b.box(g,'paper',-.57+j*.28,height+h0*.5+.04,.214,w0*.72,.077,.008)
   }
 }
 if(p.kind==='benchlab'){
   for(let j=0;j<3;j++){
     const x=(j-1)*.679
     b.box(g,'green',x,.758,0,.662,.198,.643,.006)
     b.box(g,'brass',x,.761,.347,.193,.03,.041,.007)
   }
 }
}
function locker(b,g,p){
 b.box(g,'iron',0,1.129,0,.859,2.016,.642,.021,1.33)
 b.box(g,'black',0,1.111,.326,.81,1.936,.031)
 b.box(g,'green',0,1.111,.345,.795,1.92,.031,.009,1.45)
 for(const x of [-1,1])for(const z of [-1,1])b.box(g,'iron',x*.336,.066,z*.256,.075,.135,.078)
 for(let y of [.318,1.703])for(let j=0;j<5;j++){
   let h=y+j*.046
   b.box(g,'black',0,h,.362,.52,.021,.011)
   let slat=b.box(g,'iron',0,h+.015,.375,.53,.022,.021)
   slat.rotation.x=-.31
 }
 for(let k=0;k<2;k++)b.cylinder(g,'metal',-.399,.43+k*1.26,.359,.023,.15)
 b.box(g,'metal',.296,.97,.369,.064,.26,.035,.005)
 b.box(g,'black',.296,.97,.426,.034,.183,.038,.007)
 for(let q of [1,-1])b.box(g,'iron',.296,.97+.091*q,.41,.03,.036,.107)
 b.box(g,'iron',0,1.495,.372,.345,.135,.026,.009)
 b.plate(g,0,1.495,.388,.31,.115,'更 衣','mini')
 for(let k of [-1,1])b.box(g,'iron',k*.41,1.119,.321,.05,2,.042)
 b.plate(g,0,1.329,.366,.19,.069,'职工专用','ink')
}
function washer(b,g){
 b.box(g,'grey',0,.742,0,1.152,1.277,.978,.044,1.32)
 b.box(g,'iron',0,.142,0,1.178,.218,1.03,.027)
 b.box(g,'nickel',0,1.362,0,1.211,.046,1.066,.019)
 b.box(g,'tin',0,1.169,.494,1.11,.238,.046,.015)
 for(let i=0;i<3;i++){
    b.cylinder(g,'iron',.06+i*.173,1.168,.544,.062,.065,.062,25,HALF)
    b.box(g,'pvc',.06+i*.173,1.193,.58,.014,.042,.009)
 }
 b.cylinder(g,'iron',0,.654,.493,.386,.118,.386,44,HALF)
 b.cylinder(g,'nickel',0,.654,.549,.35,.088,.356,44,HALF)
 b.cylinder(g,'black',0,.654,.592,.298,.034,.296,44,HALF)
 b.sphere(g,'frost',0,.657,.583,.293,.292,.113,34)
 b.box(g,'black',.339,.695,.619,.079,.272,.058,.016)
 b.plate(g,-.277,1.17,.521,.422,.122,'槐安　洗涤组','black')
 b.cable(g,'black',[[.38,1.06,-.46],[.544,.775,-.51],[.71,.023,.03],[.34,.023,.571],[.63,.023,.657]],.029)
}
function seat(b,g){
 for(let k of [-1,1]){
   for(let m of [-1,1]){
     b.rod(g,'iron',[.323*k,0,.335*m],[k*.304,.76,.246*m],.028,12)
     b.cylinder(g,'black',k*.324,.035,m*.334,.042,.069)
     b.cylinder(g,'brass',k*.308,.669,.253*m,.031,.067)
   }
   b.box(g,'oak',k*.307,.765,.044,.11,.072,.729,.014)
   b.rod(g,'iron',[k*.287,.385,-.29],[k*.287,1.237,-.368],.027,14)
   b.box(g,'black',k*.307,.766,.208,.117,.083,.142,.011)
   for(let m of [-1,1]){
     b.cable(g,'cord',[[.25*k,.725,.18],[.25*k,.826,.16],[.31*k,.857,.19],[.371*k,.821,.19],[.369*k,.714,.197]],.011)
   }
 }
 b.box(g,'oak',0,.416,0,.668,.112,.651,.028)
 b.box(g,'green',0,.474,0,.657,.073,.64,.026)
 let pad=b.box(g,'wood',0,.9,-.374,.632,.688,.094,.031)
 pad.rotation.x=-.093
 b.box(g,'black',0,1.173,-.296,.47,.176,.104,.047)
 b.box(g,'iron',0,.145,.389,.63,.033,.29,.009)
 b.cable(g,'cord',[[.23,.26,.33],[.298,.196,.417],[.35,.031,.492],[.42,.018,.7],[.18,.018,.8],[.28,.016,.905],[-.214,.021,.88]],.014)
}
function safe(b,g){
 b.box(g,'black',0,.098,0,.809,.153,.698,.019)
 b.box(g,'iron',0,.735,0,.781,1.208,.66,.022,1.19)
 b.box(g,'black',0,.748,.334,.721,1.09,.04,.018)
 b.box(g,'tin',0,.753,.356,.684,1.043,.023,.014,1.45)
 b.box(g,'black',0,.851,.382,.586,.221,.029,.012)
 for(let y of [.36,1.13]){
   b.cylinder(g,'metal',-.329,y,.37,.04,.124)
   b.box(g,'iron',-.308,y,.384,.089,.07,.036)
 }
 for(let i=0;i<3;i++){
   b.cylinder(g,'brass',.164*(i-1),.851,.406,.068,.063,.068,20,HALF)
   for(let j=0;j<12;j++){
    let angle=j*PI/6
    b.box(g,'iron',.164*(i-1)+Math.cos(angle)*.061,.851+Math.sin(angle)*.061,.426,.011,.011,.042)
   }
 }
 b.plate(g,0,1.105,.375,.469,.131,'铁闸钥匙','black')
 b.cylinder(g,'iron',.01,.523,.414,.089,.138,.094,24,HALF)
 b.rod(g,'nickel',[-.222,.523,.488],[.213,.523,.488],.022,12)
 b.sphere(g,'black',-.208,.523,.488,.047)
 for(let x of [-1,1])for(let y of [.287,1.2])b.cylinder(g,'brass',x*.266,y,.375,.018,.026,.018,6,HALF)
}
function breaker(b,g){
 b.box(g,'iron',0,1.12,0,1.376,1.99,.434,.014,1.7)
 b.box(g,'black',0,1.15,.214,1.308,1.887,.064,.003,1.17)
 b.box(g,'green',0,1.14,.259,1.272,1.835,.041,.007,1.41)
 for(let i=0;i<5;i++){
   const x=(i-2)*.219
   b.box(g,'black',x,1.24,.318,.195,.489,.118,.008)
   for(let k of [1,-1]){
     b.box(g,'metal',x,1.24+.147*k,.387,.153,.104,.057)
     b.cylinder(g,'metal',x,1.24+.15*k,.427,.029,.034,.029,6,HALF)
   }
   b.box(g,'red',x,1.221,.433,.113,.148,.09,.02)
   b.plate(g,x,.912,.292,.153,.068,[2,3,5,7,11][i]+' A','mini')
   b.cable(g,i%2?'cord':'black',[[x,1.54,.302],[x+.015,1.669,.372],[x-.062,1.781,.321],[x-.073,1.88,.22]],.014)
 }
 for(let i of [1,-1]){
   b.cylinder(g,'iron',i*.4,.113,0,.104,.236)
   b.cylinder(g,'iron',i*.41,2.737,-.08,.071,1.47)
   b.cylinder(g,'metal',i*.41,2.56,-.08,.09,.159)
   b.cylinder(g,'black',i*.32,.517,.29,.112,.045,.111,18,HALF)
   b.cylinder(g,'red',i*.32,.517,.339,.092,.064,.092,18,HALF)
 }
 b.plate(g,0,1.889,.388,.89,.211,'主 楼　配 电','red')
 b.plate(g,0,.493,.293,.286,.218,'当心|触电','mini')
}
function cloth(b,g,key){
 const cols=56,rows=18,wd=1.68,hi=key==='shroud'?2.16:1.82
 const geo=new T.PlaneGeometry(wd,hi-.32,cols,rows)
 const p=geo.attributes.position
 let seed=b.rng()*PI
 for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),r=1-(y/(hi-.32)+.5)
    const phase=x*39+Math.cos(seed+x*4.5)*1.53+Math.sin(r*3)*.3
    p.setXYZ(i,x+.052*Math.sin(x+seed)*r*r,y+.031*Math.sin(phase*.8)*r**4,.052*Math.sin(phase)+.02*Math.cos(x*9)+.047*Math.sin(x*5+r*2+seed)*r)
 }
 geo.computeVertexNormals()
 b.mesh(g,geo,'tattered',0,hi*.5+.033,0)
 for(const x of [-.88,.88]){
   b.rod(g,'iron',[x,.1,0],[x,hi,0],.019)
   b.rod(g,'iron',[x,.064,-.24],[x,.064,.24],.019)
   for(const z of [-.226,.226])b.cylinder(g,'black',x,.043,z,.042,.051,.042,12,0,HALF)
 }
 b.rod(g,'iron',[-.87,hi,0],[.87,hi,0],.016)
 for(let i=-.79;i<=.8;i+=.155)b.cylinder(g,'metal',i,hi-.066,0,.007,.153)
}
export function placeFurniture(b){
 b.wheels=[]
 let count=0,slot=0
 for(const p of furniture){
   const moving=!b.offline&&(p.kind==='wheel'||p.kind==='wheelchair')
   const g=b.group(moving?b.movers:b.stat,p.x,p.y+RISE*p.f,p.z,p.rot)
   if(moving)b.wheels.push({base:g,q:p})
   g.scale.setScalar(p.scale)
   const k=p.kind
   if(b.models[k]){
     b.model(g,k,0,0,0,0,k==='wheel'?.955:1)
   }else if(k==='locker')locker(b,g,p)
   else if(k==='washer')washer(b,g)
   else if(k==='seat')seat(b,g)
   else if(k==='safe')safe(b,g)
   else if(k==='control')breaker(b,g)
   else if(k==='partition'||k==='shroud')cloth(b,g,k)
   else if(k==='rack'||k==='benchlab')rack(b,g,p)
   else if(k==='reception'){
     b.box(g,'oak',0,.586,0,3.05,1.06,.77,.018,1.65)
     b.box(g,'metal',0,.092,0,3.08,.14,.79)
     b.box(g,'wood',0,1.101,0,3.12,.057,.85,.018,1.46)
     for(let i=-1.45;i<1.48;i+=.115)b.box(g,'shelf',i,.631,.398,.086,.861,.044,.007,1.11)
     b.box(g,'iron',0,.762,.434,1.39,.375,.071,.021)
     b.plate(g,0,.762,.472,1.34,.33,'夜 间 值 班','door')
     b.plate(g,0,.762,-.398,1.34,.33,'夜 间 值 班','door',PI)
   }else if(k==='files'){
     for(let i=0;i<4;i++){
       const f=b.group(g,.05*b.rng(),i*.044,0,.24*b.rng())
       b.box(f,'paper',0,.02,0,.409,.04,.27)
       b.box(f,'wood',0,.042,0,.423,.006,.279)
       b.box(f,'cord',0,.022,0,.014,.047,.285)
     }
   }else if(k==='callbox'){
     b.box(g,'green',.48,-.268,-.053,1.72,1.468,.123,.018,1.47)
     b.box(g,'trim',.48,.468,-.045,1.72,.06,.17)
     for(let dx of [.42,1.34]){
       b.rod(g,'nickel',[dx,.446,.04],[dx,.891,.098],.024)
       b.box(g,'iron',dx,.425,.05,.068,.066,.077,.008)
     }
     b.box(g,'grey',0,.107,0,.207,.278,.145,.019)
     b.cylinder(g,'black',0,.124,.08,.072,.036,.072,18,HALF)
     b.interact['bulb'+count]=b.sphere(b.movers,'lampOff',p.x,p.y+RISE*p.f+.124,p.z-.113,.056,.056,.043)
     b.cable(g,'cord',[[0,.04,0],[.011,-.26,.093],[.024,-.48,.271],[.24,-.62,.33],[.41,-.45,.53]],.014)
     b.box(g,'red',.41,-.47,.566,.071,.139,.067,.019)
     b.box(g,'wood',.89,.765,.129,1.13,.34,.042,.011)
     b.plate(g,.89,.765,.154,1.078,.292,(201+count)+' · '+['顾小满','李素英','胡兰'][count],'white')
     count++
   }else if(k==='drum'){
     b.cylinder(g,'rust',0,.461,0,.279,.92,.278,25)
     for(let y of [.03,.31,.66,.9])b.cylinder(g,'black',0,y,0,.295,.032,.295,25)
   }else if(k==='stool'){
     b.cylinder(g,'oak',0,.481,0,.202,.051,.202,24)
     for(let i=0;i<4;i++){
       let x=Math.sin(i*HALF),z=Math.cos(i*HALF)
       b.rod(g,'iron',[x*.199,0,z*.199],[x*.144,.474,z*.144],.02)
     }
   }else if(k==='bucket'){
     b.cylinder(g,'iron',0,.192,0,.19,.37,.141,24)
     b.cylinder(g,'dark',0,.379,0,.174,.007,.174,24)
     b.cable(g,'metal',[[-.172,.345,0],[0,.573,.06],[.172,.345,0]],.008)
   }else{
     if(!annexProp(b,g,p))g.add(createProp(k,119+p.index))
   }
 }
}
