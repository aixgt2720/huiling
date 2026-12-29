import * as T from 'three'
import {RISE,random,clamp} from '../layout.js'
import {PI,HALF,TAU,joinStatic} from './builder.js'

// Printed onto small transparent surfaces at world scale. The same four
// swatches get mirrored, faded and rotated independently at every site.
function stainSheet(){
 const r=random(17171),c=document.createElement('canvas')
 c.width=1024;c.height=1024
 const a=c.getContext('2d')
 a.lineCap='round';a.lineJoin='round'
 function ellipse(x,y,w,h,rad=0,alpha=1){
   a.globalAlpha=alpha;a.beginPath();a.ellipse(x,y,w,h,rad,0,TAU);a.fill()
 }
 function streak(x,y,d,w,dx=0){
   let k=0,n=5+(r()*26|0)
   for(let i=0;i<n;i++){
      const t=i/n
      a.beginPath();a.moveTo(x+k,y+t*d)
      const b=dx*t+(r()-.5)*w*.43
      a.lineWidth=Math.max(.5,w*(1-.81*t)*(.5+r()*.62));a.globalAlpha=.16+.75*r()
      a.lineTo(x+b,y+(i+1.35)/n*d);a.stroke()
      k=b
   }
   ellipse(x+k,y+d,1+r()*w*.27,w*.62,0,.84)
 }
 for(let i=0;i<4;i++){
   a.save();a.translate(i%2*512,i<2?0:512);a.beginPath();a.rect(10,10,492,492);a.clip()
   const red=i===3?'#231913':i?'#6d1b10':'#582113'
   a.fillStyle=red;a.strokeStyle=red
   if(i===0){
     // Right bare foot, heel, outside edge, the ball and five toe pads.
     for(const [x,y,w,h,o] of [[269,407,56,64,-.31],[303,312,32,83,.152],[270,206,75,81,-.29],
       [237,157,74,46,.456],[191,69,31,40,-.12],[240,58,21,28,-.03],[279,72,17,24,.12],
       [308,91,16,22,-.12],[331,116,12,19,.02]])ellipse(x,y,w,h,o,.87)
     for(let j=0;j<29;j++)streak(197+102*r(),161+r()*61,r()*124,1.1+r()*3,36)
     for(let j=0;j<140;j++)ellipse(165+r()*207,30+r()*450,1+3*r(),2+r()*7,.2,r()*.54)
   }else if(i===1){
     // A palm that slipped down the tile. Finger pads leave different prints.
     ellipse(242,207,99,80,-.12,.86)
     ellipse(194,250,53,71,-.61,.79);ellipse(314,222,50,69,.32,.9)
     ellipse(355,196,54,24,-.88,.81);ellipse(391,147,19,37,.56)
     for(const [x,y,dx] of [[125,116,36],[172,67,35],[231,45,9],[300,64,-10]]){
       ellipse(x,y,16,26,-dx*.012,.87);ellipse(x+dx*.5,y+39,15,17,-dx*.012,.86)
       ellipse(x+dx*.7,y+76,18,21,0,.63)
       for(let k=0;k<8;k++)streak(x-13+r()*26,y,95+r()*223,2+r()*3.2,dx+r()*19)
     }
     for(let j=0;j<54;j++)streak(157+178*r(),202+r()*59,47+r()**2*142,1.25+r()*6,11+r()*22)
     for(let j=0;j<6;j++)streak(168+151*r(),260,143+80*r(),2+r()*4,6)
   }else if(i===2){
     // Pitted scratches and dirt caught in missing flecks of paint.
     for(let j=0;j<5;j++){
       const x=84+j*61+21*r(),y=37+r()*91
       a.strokeStyle='#251916'
       for(let k=0;k<3;k++)streak(x+r()*9,y+r()*11,233+r()*135,3+5*r(),121+r()*26)
       a.strokeStyle='#a98866';streak(x+8,y+6,302,1.8,132)
       a.strokeStyle=red
       for(let n=0;n<5;n++)streak(x+49+r()*47,y+96+r()*47,48+r()*162,2+r()*2.7,3)
     }
   }else {
     for(let j=0;j<440;j++){
       let t=r()*TAU,d=r()**2*186
       ellipse(256+d*Math.cos(t),246+d*Math.sin(t),3+31*r(),1+24*r(),r(),.04+r()*.26)
     }
     for(let j=0;j<115;j++)ellipse(34+r()*442,26+r()*452,r()*6,1+r()*5,r(),r()*.83)
   }
   a.globalCompositeOperation='destination-out'
   for(let j=0;j<3500;j++)ellipse(r()*512,r()*512,1+r()*5,1+r()*7,r(),.13+r()*.77)
   for(let j=0;j<100;j++)ellipse(81+r()*350,23+r()*471,2+5*r(),4+r()*24,r(),r()*.4)
   a.restore()
 }
 const tex=new T.CanvasTexture(c)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return tex
}

export function traces(b){
 const mat=new T.MeshStandardMaterial({map:stainSheet(),transparent:true,depthWrite:false,roughness:.54,metalness:.088,
   vertexColors:true,name:'old marks',polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 const rng=random(20283)
 function print(i,f,x,y,z,ry,rx,rz,w,h,flip=false,fade=1){
   const g=new T.PlaneGeometry(w,h)
   const uv=g.attributes.uv,color=new T.BufferAttribute(new Float32Array(12),3)
   for(let j=0;j<4;j++){
     uv.setXY(j,((flip?1-uv.getX(j):uv.getX(j))*.96+.02+i%2)*.5,(uv.getY(j)*.96+.02+(i<2?1:0))*.5)
     color.setXYZ(j,fade,fade,.91*fade)
   }
   g.setAttribute('color',color)
   const n=b.mesh(b.stat,g,mat,x,f*RISE+y,z,ry,rx,rz)
   n.castShadow=false
 }
 function path(f,x,z,a,n,bend=.008){
   for(let i=0;i<n;i++){
     const s=i%2===0?1:-1,step=.36+.257*rng(),heel=.084+.091*rng()
     print(0,f,x+s*heel*Math.cos(a),.005,z-s*heel*Math.sin(a),a,-HALF,s*(.072+.117*rng()),.302,.302,s<0,.92-i/n*.41)
     if(i===0||i===n-2)print(3,f,x+.06,.004,z,a,-HALF,rng(),.44,.73,false,.76)
     x-=Math.sin(a)*step;z-=Math.cos(a)*step;a+=bend+(rng()-.5)*.082
   }
 }
 path(0,.083,7.221,-.028,10,-.021)
 path(0,-11.71,4.92,-1.55,6)
 path(0,-2.86,-5.17,1.62,11)
 path(1,-.145,9.88,-.05,7,.04)
 path(1,11.95,-4.38,1.62,10)
 path(0,26.27,2.131,-1.636,15,.018)
 path(0,42.46,-4.64,-1.45,8)
 path(1,49.35,5.08,1.68,9,-.02)
 path(0,-38.15,-.19,-1.512,9,.002)
 path(0,-24.034,9.63,.111,5,.08)
 path(1,-33.82,-5.385,.176,6)
 path(1,-47.27,9.43,.072,6)
 const mark=(i,f,x,z,y,a,d,s=0)=>print(i,f,x,y,z,a,0,s,d,d,rng()>.5)
 mark(1,0,-1.679,1.84,1.715,HALF,.57,-.215)
 mark(1,0,-1.679,2.34,1.88,HALF,.52,.24)
 mark(1,0,2.27,3.454,1.66,0,.683,-.24)
 mark(2,0,-2.229,3.454,1.98,0,.868,.14)
 mark(1,0,-8.241,-6.449,1.793,0,.546,.27)
 mark(1,1,2.271,6.449,1.746,PI,.639,-.11)
 mark(2,1,10.92,-6.449,1.831,0,.81)
 mark(1,1,-3.124,6.449,1.764,PI,.57,-.17)
 for(const side of [-1,1])for(const f of [0,1]){
   mark(1,f,side*26.35,6.499,1.731,PI,.53,.22)
   mark(2,f,side*35.71,-6.499,1.827,0,.74,-.06)
   mark(1,f,side*49.11,-6.499,1.671,0,.51,.43)
   mark(1,f,side*41.07,6.499,1.781,PI,.52,-.18)
   mark(2,f,side*24.299,-11.09,1.862,-side*HALF,.761)
   for(let i=0;i<32;i++){
     const x=side*(22+rng()*30),z=(i%2?1:-1)*(4.01+rng()*2.31)
     print(3,f,x,.003,z,rng()*TAU,-HALF,.4,.41+rng(),.8+rng(),false,.63)
   }
 }
}


// The empty seats face the screen. In the interrupted projection the
// occupants face the booth. One seat, number 17, is always vacant.
function patrons(b,shade,eyes){
 const group=new T.Group(),rnd=random(15987)
 for(const [j,x] of [29.51,31.05,32.59,34.13,35.67,37.21].entries()){
   for(const k of [-1,1])for(let i=-1;i<2;i++){
     if((j===5&&i===0&&k<0)||rnd()<.22)continue
     const q=b.group(group,33.4-x,.024*rnd(),k*1.97+i*.742,HALF+.21*(rnd()-.5),0,.072*(rnd()-.5))
     q.scale.setScalar(.92+.11*rnd())
     // Sloped shoulders, high collars, necks and skulls.
     b.sphere(q,shade,0,.838,.026,.213,.31,.162,12)
     b.sphere(q,shade,0,1.013,.017,.257,.13,.13,14)
     b.cylinder(q,shade,0,1.146,.011,.068,.224,.104,9)
     const head=b.group(q,0,1.29,.022,.33*(rnd()-.5),-.29*rnd(),.49*(rnd()-.5))
     b.sphere(head,shade,0,.014,.006,.109,.147,.123,15)
     b.sphere(head,shade,0,-.048,.039,.092,.093,.093,13)
     b.sphere(head,shade,0,-.021,.123,.014,.03,.024,8)
     if(rnd()<.5)b.sphere(head,shade,0,-.038,-.057,.122,.185,.123,11)
     if(rnd()<.74)for(const s of [-1,1]){
       b.sphere(head,eyes,s*.043,.004,.121,.0052,.0049,.0052,6)
     }
   }
 }
 group.updateMatrixWorld(true)
 const out=b.group(b.movers,-33.4,0,0)
 for(const mat of [shade,eyes]){
    const meshes=[];group.traverse(o=>{if(o.isMesh&&o.material===mat)meshes.push(o)})
    const inst=joinStatic(meshes,mat);inst.castShadow=false;out.add(inst)
 }
 return out
}
export class NightShift{
 constructor(b){
   const flat=(c,mode=T.NormalBlending)=>new T.MeshBasicMaterial({color:c,blending:mode,transparent:true,depthWrite:false})
   this.bodies=flat(0x050707);this.pupils=flat(0xf8edda,T.AdditiveBlending)
   this.crowd=patrons(b,this.bodies,this.pupils)
   const projected=flat(0xf2dcc5,T.AdditiveBlending)
   projected.map=b.tex.photo
   this.screen=b.panel(b.movers,projected,-41.674,1.62,0,3.448,2.294,HALF)
   this.screen.renderOrder=1
   this.lantern={visible:false,strength:0}
   const glow=flat(0xf7dfbd,T.AdditiveBlending)
   this.glow=b.mesh(b.movers,new T.SphereGeometry(.048,10,6),glow,-27.538,1.288,0)
   const water=flat(0x81c8bf,T.AdditiveBlending)
   const drops=this.drops=new T.InstancedMesh(new T.SphereGeometry(1,6,5),water,4)
   const rings=this.rings=new T.InstancedMesh(new T.RingGeometry(.93,1,31),water,8)
   b.movers.add(drops,rings)
   drops.frustumCulled=rings.frustumCulled=false
   this.temp=new T.Object3D();this.fade=new T.Color()
   this.reset()
 }
 reset(){
   this.screen.visible=this.lantern.visible=this.glow.visible=this.crowd.visible=false
   this.drops.visible=this.rings.visible=false
   this.foundAt=-100;this.aisle=false;this.spell=0
 }
 update(s,p,t,dt,low,gentle){
    const inside=p.f===0&&p.x< -22&&p.x> -43&&Math.abs(p.z)<5.97
    const showing=inside&&s.chapter===3&&s.showStart>=0
    const replay=showing&&s.premiere
    this.screen.visible=showing
    this.glow.visible=showing
    this.lantern.visible=showing&&!low
    if(showing){
      const wobble=gentle?1:.925+.02*Math.cos(t*18.3)+.055*Math.sin(t*8)
      this.screen.material.opacity=wobble*(replay?.92:.72)
      this.lantern.strength=wobble
      this.glow.material.opacity=wobble*.96
    }
    const inAisle=inside&&p.x< -24.42&&Math.abs(p.z)<3.74
    if(inAisle&&!this.aisle)this.foundAt=t
    this.aisle=inAisle
    let age=t-this.foundAt
    const seen=inside&&!gentle&&((p.x> -29.16&&age<3.27&&age>.18)||showing&&!replay||replay&&(s.t-s.showStart)%17<2.45)
    this.spell=clamp(this.spell+dt*(seen?4.5:-5.13),0,1)
    this.crowd.visible=this.spell>0
    this.bodies.opacity=this.spell*.992;this.pupils.opacity=this.spell*.432
    const wet=!low&&p.f===0&&p.x>21&&p.x<40&&Math.abs(p.z)<5.55&&!s.drained
    this.drops.visible=this.rings.visible=wet
    if(!wet)return
    const n=this.temp
    n.rotation.set(0,0,0)
    for(let i=0;i<4;i++){
      const x=[26.74,30.04,33.44,36.82][i],a=(s.t+i*.453)%(1.437+.164*i)
      const h=Math.max(.598,2.446-4.905*a*a)
      n.position.set(x,h,0)
      const size=a>.612?0:.0059
      n.scale.set(size,size*(1+a*4.98),size);n.updateMatrix()
      this.drops.setMatrixAt(i,n.matrix)
    }
    n.rotation.x=-HALF
    for(let i=0;i<4;i++)for(let j=0;j<2;j++){
      const delay=1.437+.164*i
      const age=(s.t+i*.453+delay-.614-j*.12)%delay
      const radius=clamp(age*.49,.005,.414)
      n.position.set([26.74,30.04,33.44,36.82][i],.593,0)
      n.scale.setScalar(radius);n.updateMatrix()
      this.rings.setMatrixAt(2*i+j,n.matrix)
      const a=.132*Math.max(0,1-age*1.42)
      this.rings.setColorAt(2*i+j,this.fade.setRGB(a,a,a))
    }
    this.drops.instanceMatrix.needsUpdate=this.rings.instanceMatrix.needsUpdate=this.rings.instanceColor.needsUpdate=true
 }
}
