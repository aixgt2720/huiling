// Conservative 2-D angular depth buffer for a single level. Rasterize
// only the solid, full-height portion of a wall. Glass, doors, stairs
// and the edges of every aperture are deliberately left unoccluded.
import {walls,windows} from '../layout.js'
const count=512,rate=count/(Math.PI*2),half=count/2,mask=count-1
const sight=[[],[]]
for(const w of walls){
  const x=w.axis==='x'
  const openings=windows.filter(a=>a.axis===w.axis&&a.f===w.f&&a.line===w.line&&a.c>w.a&&a.c<w.b).sort((a,b)=>a.c-b.c)
  let left=w.a
  const add=right=>{
    if(right-left>.16)sight[w.f].push({x,line:w.line,a:left+.024,b:right-.024})
  }
  for(const q of openings){add(q.c-q.w*.5);left=q.c+q.w*.5}
  add(w.b)
}
const invX=new Float32Array(count),invZ=new Float32Array(count)
for(let i=0;i<count;i++){
  const a=i/rate,b=(i+1)/rate
  invX[i]=1/Math.max(.0001,Math.min(Math.abs(Math.cos(a)),Math.abs(Math.cos(b))))
  invZ[i]=1/Math.max(.0001,Math.min(Math.abs(Math.sin(a)),Math.abs(Math.sin(b))))
}
export class Occlusion{
 constructor(){this.depth=new Float32Array(count);this.enabled=false}
 update(p,f,range){
   const depth=this.depth
   this.enabled=f>=0
   if(!this.enabled)return
   this.x=p.x;this.z=p.z
   depth.fill(Infinity)
   for(const w of sight[f]){
     const L=w.line-(w.x?p.z:p.x),d=Math.abs(L)
     if(d<.2||d>range)continue
     const a=w.a-(w.x?p.x:p.z),b=w.b-(w.x?p.x:p.z)
     if(a>range||b< -range)continue
     const forward=w.x?L<0:L>0
     const A=forward?a:b,B=forward?b:a
     let lo=Math.atan2(w.x?L:A,w.x?A:L)*rate
     let hi=Math.atan2(w.x?L:B,w.x?B:L)*rate
     if(hi<lo)hi+=count
     const inv=w.x?invZ:invX
     for(let n=Math.ceil(lo);n<Math.floor(hi);n++){
       const i=n&mask,r=d*inv[i]
       if(r<depth[i])depth[i]=r
     }
   }
 }
 // An AABB is hidden only when *all* the crossed bins are nearer
 // than its nearest edge. Expand by more than the camera head bob.
 hidden(l,t,r,b,near){
   if(!this.enabled||near<2.1)return false
   l-=this.x+.22;r-=this.x-.22;t-=this.z+.22;b-=this.z-.22
   if(l<=0&&r>=0&&t<=0&&b>=0)return false
   const middle=Math.atan2(t+b,l+r)*rate
   let low=middle,high=middle
   for(let i=0;i<4;i++){
     let a=Math.atan2(i&1?t:b,i&2?l:r)*rate
     if(a>middle+half)a-=count
     else if(a<middle-half)a+=count
     if(a<low)low=a
     if(a>high)high=a
   }
   const depth=this.depth
   for(let i=Math.floor(low)-1,max=Math.ceil(high)+1;i<=max;i++)if(depth[i&mask]+.31>=near)return false
   return true
 }
 box(q,d){return this.hidden(q.min.x,q.min.z,q.max.x,q.max.z,d)}
 around(q,r,d){return this.hidden(q.x-r,q.z-r,q.x+r,q.z+r,d-r*1.42)}
}
