import * as T from 'three'
import {v,PI} from './builder.js'
import {clamp,random} from '../layout.js'
import {fileURL} from '../assets.js'

export async function loadGlove(){
 const res=await fetch(fileURL('models/glove.bin'))
 if(!res.ok)throw Error('No torch glove')
 const data=new DataView(await res.arrayBuffer())
 if(data.getUint32(0)!==0x474c5631)throw Error('Unexpected torch glove')
 const n=data.getUint32(4,true),m=data.getUint32(8,true)
 const position=[],normal=[],color=[],uv=[],rng=random(381)
 const v0=new T.Vector3()
 for(let i=0;i<n;i++){
   const k=12+i*10
   let x=.01*data.getInt16(k,true),y=.01*data.getInt16(k+2,true),z=.01*data.getInt16(k+4,true)
   position.push(.001*x,.001*y,.001*z)
   v0.set(data.getInt8(k+6),data.getInt8(k+7),data.getInt8(k+8)).normalize()
   normal.push(v0.x,v0.y,v0.z)
   const occlusion=data.getUint8(k+9)/255
   const wear=.37*Math.max(0,(y-12)/17)+.26*Math.max(0,(-x-18)/11)
   const factor=occlusion*(.79+rng()*.212+wear)
   color.push(factor,factor*(.921-.073*wear),factor*(.833-.083*wear))
   uv.push((x*.89+y*.57+.18*z)*.0094,(z-.3*x+y*.681)*.0094)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(position,3))
 geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
 geo.setIndex(new T.BufferAttribute(new Uint16Array(data.buffer,12+n*10,m),1))
 geo.computeBoundingBox()
 return geo
}
// Folded waxed-canvas coat sleeve, lining and welt at the wrist.
function sleeve(group,b){
 const frame=new T.Group(),rng=random(7441)
 frame.position.set(.07,-.010,.071)
 frame.quaternion.setFromUnitVectors(v(0,1,0),v(.69,-.33,.86).normalize())
 group.add(frame)
 const rows=[[-10,38],[-9,43],[-7,45],[-4,44],[-3,43],[3,42],[9,44],[15,44],[17,43],[21,39],[25,38],[28,41],[32,45],[33,46],[37,47],[46,48],[56,54],[68,52],[72,54],[82,49],[89,53],[102,57],[142,58],[192,64]]
 const n=64,pos=[],uv=[],c=[],idx=[]
 for(let j=0;j<rows.length;j++){
    const [y,r]=rows[j]
    for(let k=0;k<=n;k++){
       const a=2*PI*k/n,t=Math.sin(5*a-y*.06),u=Math.cos(3*a+y*.068),d=r+t*.89+u*1.69+Math.sin(11*a)*.47+rng()*.18
       const z=d*Math.sin(a)*.91
       const v=(j===0?.09:y>17&&y<28?.39:.95)+t*.094
       c.push(v*.97,v,v*.91)
       pos.push(.001*d*Math.cos(a),.001*(y+u*1.8+t*2.7),.001*z)
       uv.push(2*k/n,(y+10)*.005)
       if(j&&k){
         let i=j*(n+1)+k,a=i-n-2
         idx.push(a,i-1,i,a,i,a+1)
       }
    }
 }
 const cloth=new T.BufferGeometry()
 cloth.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 cloth.setAttribute('color',new T.Float32BufferAttribute(c,3))
 cloth.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 cloth.setIndex(idx);cloth.computeVertexNormals()
 const mat=new T.MeshStandardMaterial({color:0x79765c,vertexColors:true,map:b.tex.chalk,bumpMap:b.tex.damp,bumpScale:.00059,side:T.DoubleSide,roughness:.89})
 frame.add(new T.Mesh(cloth,mat))
}
function hideTexture(){
 const n=256,data=new Uint8Array(n*n*4),rng=random(32)
 for(let i=0;i<n*n;i++){
   const x=i%n,y=Math.floor(i/n)
   const t=.731+.246*rng()+.024*Math.sin(x*1.73+.72*Math.cos(y*1.55))*Math.cos(y*1.78)+.016*Math.cos(x*1.34+y*1.54)
   const c=clamp(Math.round(255*t),0,255)
   data.set([c,c,c,255],4*i)
 }
 const tex=new T.DataTexture(data,n,n)
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter
 tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true
 tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true
 return tex
}
// The hand and torch share a lens and a near plane independent of the room.
export class Hand{
 constructor(b,glove){
   const s=this.scene=new T.Scene(),c=this.camera=new T.PerspectiveCamera(60,1,.132,2)
   const g=this.group=new T.Group()
   const lamp=b.models.torch.clone()
   lamp.rotation.y=PI;lamp.position.y=-.107
   g.add(lamp);s.add(g)
   if(glove){
     const grain=hideTexture()
     const leather=new T.MeshStandardMaterial({color:0x6d5746,vertexColors:true,roughness:.625,metalness:.013,map:grain,bumpMap:grain,bumpScale:.000183})
     const hand=this.mesh=new T.Mesh(glove,leather)
     g.add(hand);sleeve(g,b)
   }
   const key=this.key=new T.DirectionalLight(0xcde2f0,1.07);key.position.set(-.68,1,.21);s.add(key)
   const fill=this.fill=new T.HemisphereLight(0x667e88,0x3e3932,1.1);s.add(fill)
   const off=this.rim=new T.DirectionalLight(0xffdfac,.74)
   off.position.set(-.6,.12,-.7);s.add(off)
   this.swing=0;this.down=0;this.sway=0;this.lights=b.lights;this.tap=-60;this.hue=new T.Color(0xeaf1e8)
 }
 draw(renderer,cam,t,p,move,phase,attacking,dt,bob,dx,power){
   if(p.hiding||p.captured>=0||attacking)return
   const run=Math.max(0,(move-2.44)/2)
   const g=this.group,c=this.camera
   const v0=bob?clamp(move*.33,0,1):0
   this.down+=((p.help>=0?1.46:p.light?0:1)-this.down)*Math.min(1,dt*12)
   this.sway+=(clamp(dx*2.1,-.08,.08)-this.sway)*Math.min(1,dt*12)
   const width=clamp(cam.aspect/1.72,.45,1.04)
   const x=.242*width+v0*.013*Math.sin(phase)+this.sway*.14
   const tap=bob?Math.exp(-7*Math.max(0,t-this.tap))*Math.sin(15.6*(t-this.tap)):0
   const y=-.209-.046*tap-clamp((1.15-cam.aspect)*.075,0,.039)+Math.cos(t*1.84)*.0021-(.005+.007*run)*Math.sin(phase*2)*v0-.088*this.down
   g.position.set(x,y-.010*run,-.361-run*.02)
   g.rotation.set(.122-.066*tap+v0*.042*Math.cos(phase)-this.down*.19,.287*width+Math.sin(phase)*.058*v0+this.sway,-.086+v0*.067*Math.cos(phase),'YXZ')
   this.rim.intensity=p.light?1.03:.23
   const pos=cam.position
   let r=.32,gc=.42,b=.467
   for(const lamp of this.lights){
     const dx=pos.x-lamp[0],dy=pos.y-lamp[1],dz=pos.z-lamp[2]
     if(Math.abs(dy)>2.15)continue
     const d=dx*dx+dy*dy+dz*dz
     if(d>17.6)continue
     const k=Math.max(0,1-d*.057)/(1+d)*.67
     r+=lamp[3]*k;gc+=lamp[4]*k;b+=lamp[5]*k
   }
   const peak=Math.max(.665,r,gc,b)
   this.hue.setRGB(r/peak,gc/peak,b/peak)
   this.key.color.lerp(this.hue,Math.min(1,dt*8))
   this.key.intensity=(.78+power*.16+Math.min(.56,peak*.27))*(p.light?1:.72)
   c.aspect=cam.aspect;c.updateProjectionMatrix()
   renderer.autoClear=false;renderer.render(this.scene,c);renderer.autoClear=true
 }
}
