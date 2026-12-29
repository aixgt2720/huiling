// Signed-distance sculpt for the signal lamp. Millimetres, palm on +X,
// lamp front at -Z. Position, normal and baked ambient visibility are packed
// into 10 bytes per vertex. Regeneration is independent of the main build.
import * as T from 'three'
import {MarchingCubes} from 'three/addons/objects/MarchingCubes.js'
import {MeshoptSimplifier as simplifier} from 'three/addons/libs/meshopt_simplifier.module.js'
import fs from 'node:fs'
await simplifier.ready
const N=184,mid=[32,-7,23],R=92
const mc=new MarchingCubes(N,new T.MeshBasicMaterial(),false,false,240000)
const F=mc.field
mc.isolation=0;F.fill(-60)
const {min,max,sin,cos,abs,sqrt,round,floor,PI}=Math
const clip=x=>min(1,max(0,x)),mix=(x,y,t)=>x+(y-x)*t
const inner=(d,e,r)=>max(d,e)+max(0,r-abs(d-e))**2/(4*r)
function stamp(a,b,r,shape,k=3,mode=1){
 const [sx,sy,sz]=shape
 let lo=a.map((v,i)=>max(1,floor(min(v,b[i])-r*shape[i]-k)-mid[i]+R))
 let hi=a.map((v,i)=>min(N-2,Math.ceil(max(v,b[i])+r*shape[i]+k)-mid[i]+R))
 let u=(b[0]-a[0])/sx,v=(b[1]-a[1])/sy,w=(b[2]-a[2])/sz
 let h=1/(u*u+v*v+w*w+.00001)
 for(let z=lo[2];z<=hi[2];z++)for(let y=lo[1];y<=hi[1];y++)for(let x=lo[0];x<=hi[0];x++){
   const i=x+y*N+z*N*N
   let X=(x+mid[0]-R-a[0])/sx,Y=(y+mid[1]-R-a[1])/sy,Z=(z+mid[2]-R-a[2])/sz
   const t=clip((X*u+Y*v+Z*w)*h)
   X-=u*t;Y-=v*t;Z-=w*t
   const d=r-sqrt(X*X+Y*Y+Z*Z)
   F[i]=mode===1?inner(F[i],d,k):-inner(-F[i],d,k)
 }
}
function tube(points,r,s,k=3){
 for(let n=1;n<points.length;n++)stamp(points[n-1],points[n],r,s,k)
}
// Back of the hand, metacarpals and the heel of the palm.
tube([[35,-5,-7],[36,-3,29],[40,0,47]],20,[.83,1.15,1],6)
tube([[41,2,20],[50,-2,51],[70,-11,76]],25,[1,.92,1],9)
tube([[56,-2,50],[77,-9,80]],24,[1,1.16,1],7)
for(let i=0;i<4;i++){
 let z=[-20,2,23,43][i],rad=[10.35,10.58,10.10,9.28][i],off=[0,-2,0,2][i]
 stamp([34,-9,z],[45,6,z+13],rad*1.15,[1,1,.93],4.2)
 tube([[29,-11,z],[20,-17+off,z-.8],[4,-15+off,z],[-9,-14+off,z-.5],[-19,-10+off,z-1],[-21,1+off,z-1]],rad,[1,1,1],1.4)
 stamp([-21,1+off,z-1],[-16,7+off,z-.8],rad*.97,[1,.98,.94],1.1)
}
tube([[29,11,20],[24,17,-2],[16,20,-11],[6,19,-22]],12.8,[1,.99,1.05],4.3)
tube([[7,19,-22],[-1,14,-31],[-7,13,-39]],11.7,[1.06,.8,1],2.94)
stamp([27,9,-9],[31,6,-16],12.3,[1,1.03,1],3.2)
stamp([0,1,-48],[0,1,83],12.4,[1,.435,1],1.63,-1)
// Surface creases along each joint, compression folds at the base of the thumb.
const gauss=x=>Math.exp(-x*x)
for(let z=1;z<N-1;z++)for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++){
  const i=x+y*N+z*N*N
  if(abs(F[i])>6)continue
  const X=x+mid[0]-R,Y=y+mid[1]-R,Z=z+mid[2]-R
  const s=Y-.14*X+.21*Z
  let t=Z*.84-X*.49+sin(X*.19)+.63*cos(Y*.28)
  let noise=.12*sin(s*1.34)*cos(t*.42)+.11*cos(.55*s)*sin(.74*t)
  const ring=sin(1.13*Y+Z*.23+.45*sin(Z*.5)+X*.25)
  const joint=s+sin(X*.57+Z*.2)*.4
  let folds=0
  for(let k of [-14,-7,-2,5,14]){
     folds-=.54*gauss((joint-k)*.94)
     folds+=.27*gauss((joint-k-1.5)*.8)
  }
  let thumb=clip((Y-11)*.13)*clip((Z+40)*.12)*clip((32-X)*.09)
  let striation=.72*sin(t*.86+Y*.16)*(.5+.5*sin(X*.18))+.17*cos(t*1.83)
  noise+=clip((X-9)*.06)*(folds+.31*sin(joint*.78+X*.17))
  noise+=thumb*striation
  noise+=clip((-20-X)*.19)*(.37*ring-.39*gauss(Y*.63+cos(Z*.37)))
  F[i]+=noise
}
mc.update()
const g=mc.geometry,idx=g.index.array.slice(0,g.drawRange.count)
let raw=g.attributes.position.array
const [ids,err]=simplifier.simplify(idx,raw,3,17000*3,.023)
const [remap,n]=simplifier.compactMesh(ids)
const pos=new Float32Array(n*3),normal=new Float32Array(n*3)
for(let i=0;i<remap.length;i++){
 let k=remap[i]
 if(k>=n)continue
 for(let j=0;j<3;j++){
   pos[3*k+j]=raw[3*i+j]*R+mid[j]
   normal[3*k+j]=g.attributes.normal.array[3*i+j]
 }
}
function sample(x,y,z){
 const i=round(x-mid[0]+R),j=round(y-mid[1]+R),k=round(z-mid[2]+R)
 if(i<=0||j<=0||k<=0||i>=N||j>=N||k>=N)return -26
 return F[k*N*N+j*N+i]
}
let result=Buffer.alloc(12+n*10+ids.length*2)
result.write('GLV1');result.writeUInt32LE(n,4);result.writeUInt32LE(ids.length,8)
const dir=new T.Vector3()
for(let i=0;i<n;i++){
 let offset=12+10*i,x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2]
 dir.fromArray(normal,i*3).normalize()
 let a=0,t=0
 for(let j=0;j<88;j++){
   const u=j*.02272727-.985,w=sqrt(1-u*u)
   let dx=w*cos(j*2.39996),dy=u,dz=w*sin(j*2.39996)
   let dot=dx*dir.x+dy*dir.y+dz*dir.z
   if(dot<=0)continue
   let vis=1
   for(const r of [1.65,3.8,6.7,9.8,14.9,22,32,48]){
     let X=x+dx*r,Y=y+dy*r,Z=z+dz*r
     if(sample(X,Y,Z)>.15||Y< -47||abs(X)<12&&Y> -4&&Y<6&&Z<100&&Z>-47){vis=r/61;break}
   }
   a+=vis*dot;t+=dot
 }
 for(let k=0;k<3;k++){
    result.writeInt16LE(round(pos[3*i+k]*100),offset+k*2)
    result.writeInt8(round(dir.getComponent(k)*127),offset+6+k)
 }
 result[offset+9]=round(clip(.095+.905*a/max(.01,t))*255)
}
for(let i=0;i<ids.length;i++)result.writeUInt16LE(ids[i],12+n*10+2*i)
fs.writeFileSync('public/models/glove.bin',result)
console.log('Signal lamp, posed glove',n,'vertices',ids.length/3,'faces',result.length,'bytes, error',err)
