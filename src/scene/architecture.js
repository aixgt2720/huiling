import * as T from 'three'
import {walls,windows,doors,rooms,RISE,CEILING,STAIR_RUN,random,byId} from '../layout.js'
import {PI,HALF,TAU} from './builder.js'

const DIR=(axis,face)=>(axis==='x'?(face>0?0:PI):face*HALF)
const WALL=.09, SHOULDER=1.29
const shades=['plaster','plaster','mildew','plaster','mildew','brick']
const NW=0x93ddec,red=0xff2919,yellow=0xffb873
const winter=[1.14,2.18,2.44],signal=[3.85,.148,.045]
export function buildShell(b){
 const rng=random(5112)
 for(let f=0;f<2;f++){
   let H=f*RISE
   // Tiles and contrasting strips in the sealed rooms follow a common grid.
   for(let [x1,x2] of [[-15,-5.3],[-5.3,5.3],[5.3,15]])for(let [z1,z2] of [[-13,-6.55],[-6.55,6.55],[6.55,13]]){
     const isLino=f?(z1>0||x1===-5.3&&z2<0):(x1===-15&&z1>0)
     let surf=isLino?'linoleum':'floor'
     const d=z2-z1,w=x2-x1
     b.surface(b.stat,surf,(x1+x2)/2,H,(z1+z2)/2,w,d,0,-HALF,isLino?2.66:1.96,x1,-z2,30)
   }
   b.surface(b.stat,'ceiling',0,H+CEILING,0,30.2,26.16,0,HALF,4.24,.72,0,14)
   for(const sign of [-1,1]){
      const side=15*sign
      // One continuous floor at each storey. Keep chart origins aligned across the galleries.
      const west=sign<0
      for(const z of [-10,10]){
        b.surface(b.stat,'floor',18*sign,H,z,6.05,2.9,0,-HALF,1.96,west?-21:15,-z-1.45,23)
        b.surface(b.stat,'ceiling',18*sign,H+CEILING,z,6.04,2.9,0,HALF,4.24,0,0,12)
        for(const delta of [-1.21,1.21])b.box(b.stat,'metal',18*sign,H+.005,z+delta,6,.008,.043)
        for(const u of [15,18,21]){
           b.box(b.stat,'mildew',sign*u,H+3.194,z,.282,.461,2.89,0,2.8)
           for(const a of [-1,1])b.box(b.stat,'trim',sign*u,H+1.49,z+1.38*a,.22,2.99,.214)
        }
        b.plate(b.stat,14.84*sign,H+3.131,z,1.82,.265,west?'西 连 廊　·　旧 礼 堂':'东 连 廊　·　水 疗 楼',west?'gold':'door',-sign*HALF)
      }
      for(const [u,v] of [[21,32],[32,43],[43,54]])for(const [z1,z2] of [[-16.5,-6.6],[-6.6,6.6],[6.6,16.5]]){
        const cx=sign*(u+v)*.5,cz=(z1+z2)*.5,d=z2-z1,w=v-u
        b.surface(b.stat,west?'linoleum':'floor',cx,H,cz,w,d,0,-HALF,west?2.66:1.96,west?-v:u,-z2,24)
        b.surface(b.stat,'ceiling',cx,H+CEILING,cz,w,d,0,HALF,4.24,west?-v:u,z1,11)
      }
      for(const k of [-1,1]){
        b.box(b.stat,'mildew',37.5*sign,H+3.29,k*6.6,32.95,.26,.32,0,2.2)
        for(const u of [24.45,33.1,41.9,50.55]){
          b.box(b.stat,'mildew',sign*u,H+3.25,k*8.28,.33,.345,16.48,0,3)
          b.box(b.stat,'trim',sign*u,H+1.44,k*6.6,.336,2.92,.334,0,2.3)
          for(const v of [1.34,2.91])b.box(b.stat,'metal',sign*u,H+v,k*6.6,.372,.065,.38)
        }
        for(const u of [22.68,52.29]){
          b.box(b.stat,'mildew',sign*u,H+3.18,k*5.07,3.63,.48,.24,0,2.4)
          b.plate(b.stat,sign*u,H+3.127,k*5.207,1.48,.26,'住 院 部　·　连 廊','door')
          b.plate(b.stat,sign*u,H+3.127,k*4.94,1.48,.26,west?'旧 礼 堂':'水 疗 楼','gold',PI)
        }
      }
      if(sign===1)for(const z of [-6.60,-3.32,3.32,6.60]){
        b.box(b.stat,'mildew',0,H+3.25,z,30,.36,.36,0,2.75)
        b.box(b.stat,'trim',0,H+3.085,z,.62,.046,.39)
      }
      for(let i=0;i<2;i++){
        const z=(i?1:-1)*4.45
        b.box(b.stat,'mildew',side*.791,H+3.21,z,.4,.42,4.22,0,2.42)
      }
   }
   for(const x of [-12,-1.87,1.87,12]){
     b.box(b.stat,'mildew',x,H+3.27,0,.31,.34,6.5,0,2.43)
     for(const z of [-3.375,3.375]){
       b.box(b.stat,'green',x,H+.65,z,.4,1.3,.4,0,1.67)
       b.box(b.stat,'mildew',x,H+2.31,z,.384,2.04,.384,0,2.1)
       b.box(b.stat,'trim',x,H+1.33,z,.414,.094,.415,.014)
       b.box(b.stat,'iron',x,H+.08,z,.42,.156,.42)
     }
   }
 }
 for(const w of walls){
   const [a,z,f]=[w.axis,w.line,w.f]
   let g=b.group(b.stat,w.x,f*RISE,w.z,a==='x'?0:HALF)
   const base=(w.b+w.a)*.5,dir=a==='x'?1:-1
   const frame=windows.filter(q=>q.axis===a&&q.line===z&&q.f===f&&q.c>w.a&&q.c<w.b).map(q=>({...q,u:(q.c-base)*dir})).sort((a,b)=>a.u-b.u)
   const inner=w.type==='normal'
   // Interior dividers are two-sided. Omit unseen exterior faces.
   const sides=inner?[1,-1]:w.type==='side'?[1,-1]:[a==='x'?(w.line>0?-1:1):Math.sign(w.line)*-1]
   let variation=shades[Math.floor(rng()*shades.length)]
   if(w.type==='stairs')variation='mildew'
   const len=w.b-w.a
   function slice(lo,hi,bottom=0,top=CEILING){
     if(hi-lo<.01||top-bottom<.01)return
     const wid=hi-lo,c=(lo+hi)*.5,ht=top-bottom
     for(const side of sides){
       const rot=side<0?PI:0
       const lower=Math.min(top,SHOULDER)
       if(bottom<lower){
         let mat=w.type==='normal'||w.type==='side'?'tilewall':'green'
         b.surface(g,mat,c,(lower+bottom)*.5,side*WALL,wid,lower-bottom,rot,0,mat==='tilewall'?1.04:1.7,side*(base+c)-wid*.5,bottom,24)
       }
       if(top>SHOULDER){
         const low=Math.max(SHOULDER,bottom)
         b.surface(g,variation,c,(low+top)*.5,side*WALL,wid,top-low,rot,0,3.26,side*(base+c)-wid*.5,low+f*.65,25)
       }
       if(bottom===0){
         b.box(g,'trim',c,.067,side*.114,wid,.134,.065,0,1.23)
         b.box(g,'iron',c,.145,side*.118,wid,.023,.05,0,1.46)
       }
       if(bottom<SHOULDER&&top>SHOULDER){
         b.box(g,'wood',c,SHOULDER,side*.108,wid,.089,.068,0,.95)
         b.box(g,'trim',c,SHOULDER-.058,side*.11,wid,.03,.039,0,1.32)
         if(wid>.88&&w.type==='normal'){
           b.box(g,'oak',c,.854,side*.162,wid,.081,.073,.014,1.28)
           for(let k=-wid/2+.27;k<wid/2;k+=1.27)b.box(g,'iron',c+k,.807,side*.134,.035,.096,.096)
         }
       }
     }
     // narrow jamb returns; both the static baker and shadow map see a closed wall
     for(const edge of [lo,hi])b.panel(g,'plaster',edge,bottom+ht*.5,0,.18,ht,edge===lo?-HALF:HALF)
   }
   let start=-len/2
   for(const win of frame){
     const left=win.u-win.w*.5,right=win.u+win.w*.5
     slice(start,left);slice(left,right,0,win.y);slice(left,right,win.y+win.height)
     start=right
     windowFrame(b,win)
   }
   slice(start,len/2)
   if(w.type==='side'){
     // close the stair-side wall between floor slab and ceiling
     b.box(g,'mildew',0,CEILING+.15,0,len,.30,.18,0,2.85)
   }
 }
 for(const d of doors)entrance(b,d)
 stairs(b)
 frontGate(b)
 servicePipes(b)
}
function windowFrame(b,win){
 const {axis,line,c,w,side,style,y,height:h,f}=win,Y=RISE*f
 const x=axis==='x'?c:line,z=axis==='x'?line:c
 const g=b.group(b.stat,x,Y+y+h/2,z,DIR(axis,side))
 const inside=style==='inside'
 // Thick worn window casings, paired panes and slide latches.
 b.box(g,'wood',0,-h/2+.02,.025,w+.19,.1,.325,.018,.99)
 b.box(g,'trim',0,h/2-.02,0,w+.095,.09,.237,0,.91)
 const n=Math.max(2,Math.round(w/.77))
 for(let i=0;i<=n;i++){
   const center=i===0||i===n||i===n/2
   b.box(g,'wood',-w/2+w/n*i,0,0,center?.084:.046,h,center?.233:.156,0,.9)
 }
 for(const u of [.24,-.236])b.box(g,'wood',0,u*h,.026,w,.047,.13,0,.99)
 for(let k of [-1,1]){
    b.box(g,'brass',k*.059,-.047,.126,.04,.136,.014,.004)
    b.rod(g,'brass',[k*.06,-.076,.15],[k*.135,-.109,.15],.014)
 }
 if(inside){
   b.panel(g,'frost',0,0,0,w,h)
   for(let i=-w/2+.135;i<w/2;i+=.235)b.cylinder(g,'iron',i,0,-.064,.012,h,.012,7)
   return
 }
 const p=b.panel(g,'rain',0,0,-.087,w,h)
 p.castShadow=false
 if(style==='bars')for(let i=-w/2+.1;i<w/2;i+=.21)b.cylinder(g,'rust',i,0,.113,.019,h)
 if((Math.round(Math.abs(c)*5)+f)%3!==1){
   for(let i=0;i<7;i++){
     const t=b.box(g,'iron',-.016,.45*h-i*.086,.142,w-.058,.024,.084,0,.56)
     t.rotation.x=.33+i*.038
   }
   b.cable(g,'trim',[[w*.37,h*.46,.151],[w*.37,h*.12,.171],[w*.37,-.27,.175]],.005,5,4)
 }
 const nX=axis==='x'?0:side,nZ=axis==='x'?side:0
 const weight=w>3?.93:1.53
 const intensity=(Math.abs(line)===18?1.4:1.07)*weight
 for(let k of [-1,1]){
   let a=x+nX*.26+k*(nX?0:1)*w*.242,d=z+nZ*.26+k*(nZ?0:1)*w*.242
   b.addLight(a,Y+y+.58*h,d,winter.map(n=>n*intensity),6.9,.48)
 }
 b.halo(x+nX*.215,Y+y+h*.6,z+nZ*.215,NW,w*1.67,.20,[nX,nZ])
 b.rays.push({x:x+nX*.16,y:Y+y+h*.62,z:z+nZ*.16,w,nX,nZ})
}
function entrance(b,d){
 const {x,z,width:w,f,sign,axis,face,panel}=d,base=f*RISE
 const ry=DIR(axis,face)
 const g=b.group(b.stat,x,base,z,ry),open=w>2.45
 const h=open?2.89:2.37
 b.box(g,'mildew',0,h+(CEILING-h)*.5,0,w,CEILING-h,.181,0,2.3)
 for(let k of [-1,1]){
   b.box(g,'trim',k*(w/2-.012),h/2,0,.092,h,.242,.007,1.66)
   b.box(g,'wood',k*(w/2+.05),h/2,.119,.076,h,.052,.009,1.24)
   b.box(g,'wood',k*(w/2+.05),h/2,-.119,.076,h,.052,.009,1.24)
   if(!open)b.box(g,'iron',k*(w/2-.034),.178,0,.12,.355,.282,.011)
 }
 b.box(g,'wood',0,h,.0,w+.21,.126,.257,.013,1.1)
 b.box(g,'metal',0,.009,0,w,.016,.225)
 if(!open){
   let hue=f?'gold':'door'
   if(sign==='留观室'||sign==='隔离室'||sign==='手术室')hue='red'
   b.box(g,'iron',0,2.676,.147,1.19,.348,.09,.017)
   b.plate(g,0,2.676,.194,1.155,.326,sign,hue)
   for(const a of [-.43,.43])b.cylinder(g,'nickel',a,2.86,.153,.014,.16,.014,8)
   if([2,6,8,12,15,19,20,21,16,4].includes(d.index)){
     b.box(g,'iron',0,2.955,.205,.739,.071,.264,.011)
     b.box(g,'lampWarm',0,2.91,.279,.633,.034,.092)
     const dx=Math.sin(ry),dz=Math.cos(ry)
     b.addLight(x+dx*.405,base+2.854,z+dz*.405,[.35,.267,.171],2.6,.12,-1)
     b.halo(x+dx*.34,base+2.9,z+dz*.34,yellow,.71,.25,[dx,dz])
   }
   b.plate(g,0,2.625,-.104,.82,.24,'出　口','black',PI)
   if(panel)doorLeaf(b,d,ry,w,h)
 }else if(sign){
    b.plate(g,0,3.08,.112,1.27,.24,Math.abs(x)===21?'住 院 部':f?'1F　下 楼':'2F　上 楼','door')
 }else{
    b.plate(g,0,3.04,-.14,2.78,.27,'槐 安 疗 养 院　住 院 部','gold',PI)
 }
}
function doorLeaf(b,d,angle,w,h){
 const base=b.group(b.movers,d.x,d.f*RISE,d.z,angle)
 const pivot=b.group(base,-w*.5+.065,0,0)
 const dx=w-.131
 const g=b.group(pivot,dx*.5,0,0)
 b.box(g,'door',0,.677,0,dx,1.32,.084,.012,1.24)
 b.box(g,'door',0,2.18,0,dx,.24,.084,.01,1.26)
 for(const k of [-1,1]){
   b.box(g,'door',k*(dx*.5-.12),1.697,0,.24,.75,.084,.01,1.18)
   b.box(g,'iron',k*(dx*.5-.238),1.697,0,.034,.747,.105)
   b.box(g,'iron',0,1.69+k*.364,0,dx-.426,.036,.112)
   b.box(g,'iron',0,.155,k*.045,dx-.06,.221,.014)
   for(const r of [-1,1]){
     b.box(g,'trim',r*dx*.36,.785,k*.048,.046,.831,.019,.006)
     b.box(g,'trim',0,.785+r*.412,k*.048,dx*.77,.052,.019,.006)
   }
   b.box(g,'metal',dx*.5-.126,.987,k*.053,.086,.242,.028,.012)
   b.sphere(g,'brass',dx*.5-.126,1.028,k*.111,.05,.05,.064)
   b.cylinder(g,'nickel',dx*.5-.126,.927,k*.079,.016,.034,.016,10,HALF)
   b.cylinder(g,'metal',-dx*.5,.775+k*.52,0,.026,.158)
 }
 for(let i=-dx*.5+.32;i<dx*.5-.25;i+=.133)b.cylinder(g,'iron',i,1.685,0,.012,.78,.012,8)
 b.panel(g,'frost',0,1.68,0,dx-.45,.77)
 pivot.rotation.y=d.open?HALF*1.05:0
 b.swing.push({d,base,pivot})
}


function stairs(b){
 const n=22,step=STAIR_RUN*2/n,rise=RISE/n
 for(const centre of [16.5,55.5])for(const k of [-1,1]){
   const x=k*centre,section=k<0?'旧 礼 堂':'水 疗 楼'
   b.surface(b.stat,'floor',x,0,4.985,3.0,3.37,0,-HALF,1.96,0,0)
   b.surface(b.stat,'floor',x,RISE,-4.985,3,3.37,0,-HALF,1.96,0,0)
   b.surface(b.stat,'ceiling',x,CEILING+RISE,0,3,13.2,0,HALF,3.28,0,0,12)
   // return walls enclosing the dead volume under and above each landing
   b.box(b.stat,'mildew',x,1.5,-3.39,3,4.18,.12)
   b.box(b.stat,'mildew',x,CEILING+RISE-.24,3.36,3,.48,.19)
   b.box(b.stat,'green',x,1.52,-6.46,3,3.3,.1)
   b.box(b.stat,'mildew',x,RISE*1.5,6.46,3.06,RISE,.19,0,3.35)
   for(const z of [-6.56,6.56])b.box(b.stat,'mildew',x,CEILING+.15,z,3,.33,.18)
   b.box(b.stat,'mildew',k*(centre+1.5),CEILING+.15,0,.18,.33,13.2,0,2.7)
   for(let i=0;i<n;i++){
     const z=STAIR_RUN-step*(i+.5),height=rise*(i+1)
     b.surface(b.stat,'mildew',x,height-rise*.5,z+step*.5,3,rise,0,0,1.98,i*.23,i*.34,19)
     b.surface(b.stat,'floor',x,height,z,3,step,0,-HALF,1.96,0,-z-step*.5,25)
     b.box(b.stat,'metal',x,height+.006,z+step*.5-.022,2.98,.024,.05,.006,.48)
     for(const a of [-.97,.97])b.box(b.stat,'iron',x+a,height+.007,z,.076,.012,step)
     if(i%2===0)for(let a of [-1.26,1.26]){
        b.cylinder(b.stat,'iron',x+a,height+.456,z,.024,.93,.024,10)
        b.cylinder(b.stat,'brass',x+a,height+.046,z,.045,.092)
     }
   }
   for(const a of [-1.26,1.26]){
     for(let h of [.64,.995])b.rod(b.stat,h>.9?'wood':'iron',[x+a,h,STAIR_RUN],[x+a,h+RISE,-STAIR_RUN],h>.9?.053:.021,14)
     for(let sign of [-1,1]){
       const y=sign>0?.99:RISE+.99
       b.rod(b.stat,'wood',[x+a,y,sign*STAIR_RUN],[x+a,y,sign*(STAIR_RUN+.27)],.054,14)
     }
   }
   b.plate(b.stat,x,RISE+1.97,-6.452,1.32,.99,'2 F|'+(centre>40?section:'住 院 病 区'),'door')
   b.plate(b.stat,x,1.98,6.453,1.32,.99,'1 F|'+(centre>40?section:'门 诊 大 厅'),'door',PI)
   b.addLight(x,RISE+.62,.8,[1.14,.63,.255],6,.26)
   b.halo(x,RISE+.8,.81,yellow,1.76,.13)
   b.rod(b.stat,'iron',[x,RISE+3.4,.8],[x,RISE+1.03,.8],.012)
   b.cylinder(b.stat,'black',x,RISE+.97,.8,.068,.181,.31,32)
   b.sphere(b.stat,'lampWarm',x,RISE+.86,.8,.081)
 }
}
function frontGate(b){
 let g=b.group(b.stat,0,0,12.795,PI)
 b.box(g,'iron',0,1.39,0,3.29,2.81,.19)
 b.box(g,'trim',0,1.25,.13,3.09,2.59,.09)
 b.panel(g,'rain',0,1.36,.19,2.85,2.47)
 for(let a of [-1,1]){
    b.box(g,'trim',a*1.62,1.37,.16,.15,2.74,.27,.017)
    for(let i=0;i<8;i++){
      b.cylinder(g,'iron',a*(.133+i*.19),1.28,.258,.023,2.56)
    }
    b.box(g,'iron',0,1.32+a*.84,.261,3.09,.08,.073,.013)
 }
 b.box(g,'iron',0,2.66,.12,3.32,.35,.34,.034,1.4)
 b.box(g,'black',0,2.646,.304,1.26,.28,.048,.014)
 b.plate(g,0,2.646,.333,1.22,.245,'安 全 出 口','door')
 b.box(g,'lampGreen',0,2.464,.267,1.13,.017,.056)
 const gate=b.group(b.movers,0,0,12.42,PI)
 b.interact.exit=gate
 for(let i=0;i<12;i++){
   const x=-1.43+i*.26
   for(let u of [-1,1]){
     b.box(gate,'iron',x+.033*u,1.28,.0,.036,2.51,.04)
     for(let j=0;j<3;j++){
       const t=b.box(gate,'metal',x,1.275+(j-1)*.82,u*.036,.033,.864,.014)
       t.rotation.z=.31*u
       b.cylinder(gate,'nickel',x,1.275+(j-1)*.82,.062,.025,.016,.025,10,HALF)
     }
   }
 }
 b.box(gate,'black',0,1.25,.072,.108,2.48,.14)
 b.box(gate,'iron',0,1.22,.183,1.25,.635,.11,.023)
 b.box(gate,'black',0,1.22,.242,1.17,.541,.02)
 for(let i=0;i<3;i++){
    const x=(i-1)*.36
    if(!b.offline){
      if(!b.indicators)b.indicators=[]
      for(const [j,labels] of [['市电','铜匙','回铃'],['阀组','水泵','铜匙'],['接片','放映','铜匙'],['总机','校时','送话']].entries()){
        const panel=b.group(b.movers,-x,1.116,12.161,PI)
        b.plate(panel,0,0,0,.331,.123,labels[i],'mini')
        b.indicators.push({panel,chapter:j+1})
      }
    }
    b.cylinder(gate,'nickel',x,1.338,.267,.092,.05,.092,20,HALF)
    b.interact['gate'+i]=b.sphere(gate,'lampRed',x,1.338,.307,.073,.073,.04)
 }
 b.addLight(0,2.29,11.98,[.35,1.13,.68],4.6,.24)
 b.halo(0,2.492,12.19,0x92ffd9,1.5,.28,[0,-1])
}
function servicePipes(b){
 const rng=random(8016)
 for(let f=0;f<2;f++){
   const h=RISE*f
   for(let k of [-1,1]){
     for(let z of [3.97*k,5.79*k]){
       const Y=h+(Math.abs(z)<4?2.966:3.01)
       b.rod(b.stat,'rust',[-14.9,Y,z],[14.9,Y,z],.061,14)
       b.rod(b.stat,'iron',[-14.9,Y-.026,z+.154*k],[14.9,Y-.026,z+.154*k],.031,12)
       for(let j=-14;j<=14;j+=2.29){
          b.box(b.stat,'black',j,Y-.087,z+.039,.053,.024,.348)
          b.cylinder(b.stat,'iron',j,(Y+h+3.35)/2,z+.177,.012,h+3.42-Y+.15)
          b.cylinder(b.stat,'iron',j,Y,z,.076,.151,.076,12,0,HALF)
       }
       for(let j=-12;j<=10;j+=4.58){
          const drop=.114+rng()*.39
          b.cable(b.stat,'black',[[j,Y,z],[j+.52,Y-drop*.51,z-.14],[j+1.808,Y-drop,z-.191],[j+3.27,Y-.09,z],[j+3.9,Y-.021,z]],.013,14)
       }
     }
     const offset=k*1.35
     b.rod(b.stat,'rust',[offset,h+2.98,-3.91],[offset,h+2.98,3.91],.065,17)
     b.rod(b.stat,'iron',[offset-.17*k,h+2.976,-3.91],[offset-.17*k,h+2.976,3.91],.036,12)
     for(let z=-3.3;z<3.5;z+=2.2){
       b.cylinder(b.stat,'metal',offset,h+2.98,z,.087,.165,.087,16,HALF)
       b.rod(b.stat,'black',[offset,h+3.04,z],[offset,h+3.38,z],.015)
     }
     b.cylinder(b.stat,'rust',k*12.16,h+1.68,2.88,.061,3.36)
     b.cylinder(b.stat,'metal',k*12.16,h+1.7,2.88,.078,.16)
     b.rod(b.stat,'iron',[k*12.38,h+3.008,-6.45],[k*12.38,h+3.008,6.45],.06)
     b.rod(b.stat,'rust',[k*14.78,h+2.951,-6.41],[k*14.78,h+2.951,6.41],.048,14)
     for(let z=-6.21;z<6;z+=1.86)b.cylinder(b.stat,'iron',k*14.78,h+2.951,z,.068,.13,.068,12,HALF)
     for(let z of [-8.26,7.24]){
       b.cylinder(b.stat,'rust',k*14.59,h+1.7,z,.061,3.41)
       b.cylinder(b.stat,'iron',k*14.59,h+1.51,z,.083,.18)
     }
   }
   b.cable(b.stat,'cord',[[-1.3,h+2.98,2.51],[-.77,h+2.72,2.29],[.43,h+2.61,2.37],[1.34,h+2.99,2.62]],.013,29)
   b.cable(b.stat,'black',[[1.34,h+2.95,-2.35],[.41,h+2.83,-2.17],[-.69,h+2.39,-2.22],[-1.28,h+2.97,-2.34]],.019,23)
   b.cable(b.stat,'black',[[-1.03,h+2.54,-2.24],[-1.08,h+2.37,-2.27],[-1.06,h+2.15,-2.22],[-1.16,h+1.88,-2.32]],.009,12)
 }
}
