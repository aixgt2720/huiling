import * as T from 'three'
import {coarse}from './detail.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {random,RISE} from '../layout.js'
export const PI=Math.PI, HALF=Math.PI*.5, TAU=Math.PI*2
export const v=(x,y,z)=>new T.Vector3(x,y,z)
export const ATL_W=4096,ATL_H=4096
const matKey=(m)=>m.uuid
export class Builder{
 constructor(assets){
    Object.assign(this,assets)
    this.stat=new T.Group();this.movers=new T.Group()
    this.rng=random(13969);this.charts=[];this.lights=[];this.halos=[];this.rays=[]
    this.swing=[];this.interact={};this.entries=[];this.cordPoints=[]
    this.geocache=new Map();this.plateCache=new Map();this.sheets=[]
    this.nodes=0;this.draws=0;this.labels=0
 }
 group(parent,x=0,y=0,z=0,ry=0,rx=0,rz=0){
    const g=new T.Group();g.position.set(x,y,z);g.rotation.set(rx,ry,rz,'YXZ')
    parent.add(g);return g
 }
 mesh(parent,geo,key,x=0,y=0,z=0,ry=0,rx=0,rz=0){
    const m=typeof key==='string'?this.materials[key]:key
    if(!m)throw Error('Missing material '+key)
    const obj=new T.Mesh(geo,m);obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz,'YXZ')
    obj.castShadow=!!m.isMeshStandardMaterial&&!m.transparent
    obj.receiveShadow=!!m.isMeshStandardMaterial
    parent.add(obj);return obj
 }
 geo(code,create){
    if(this.geocache.has(code))return this.geocache.get(code)
    const g=create();this.geocache.set(code,g);return g
 }
 box(parent,key,x,y,z,w,h,d,round=0,uv=1){
    let geo=this.geo([w,h,d,round,uv].join(','),()=>{
      const g=round?new RoundedBoxGeometry(w,h,d,1,round):new T.BoxGeometry(w,h,d)
      let map=g.attributes.uv,pos=g.attributes.position,norm=g.attributes.normal
      if(uv){
        for(let i=0;i<map.count;i++){
          let a=Math.abs(norm.getX(i)),b=Math.abs(norm.getY(i)),c=Math.abs(norm.getZ(i))
          let u=pos.getX(i),v=pos.getY(i)
          if(a>b&&a>c)u=pos.getZ(i)
          if(b>c&&b>=a)v=pos.getZ(i)
          map.setXY(i,.313+u/uv,.617+v/uv)
        }
      }
      return g
    })
    return this.mesh(parent,geo,key,x,y,z)
 }
 cylinder(parent,key,x,y,z,rt,h,rb=rt,s=12,rx=0,rz=0){
    let g=this.geo('c'+[rt,h,rb,s],()=>new T.CylinderGeometry(rt,rb,h,s))
    return this.mesh(parent,g,key,x,y,z,0,rx,rz)
 }
 rod(parent,key,a,b,r=.02,s=9){
    const start=v(...a),end=v(...b),dir=end.clone().sub(start)
    const c=start.clone().lerp(end,.5)
    const m=this.cylinder(parent,key,c.x,c.y,c.z,r,dir.length(),r,s)
    m.quaternion.setFromUnitVectors(v(0,1,0),dir.normalize())
    return m
 }
 sphere(parent,key,x,y,z,a,b=a,c=a,s=12){
    const geo=this.geo('s'+s,()=>new T.SphereGeometry(1,s,Math.ceil(s*.67)))
    const m=this.mesh(parent,geo,key,x,y,z);m.scale.set(a,b,c);return m
 }
 cable(parent,key,points,radius=.012,seg=24,ring=6){
    let path=new T.CatmullRomCurve3(points.map(p=>v(...p)))
    return this.mesh(parent,new T.TubeGeometry(path,seg,radius,ring,false),key)
 }
 panel(parent,key,x,y,z,w,h,ry=0,rx=0,rz=0){
    let geo=this.geo('q'+[w,h],()=>new T.PlaneGeometry(w,h))
    return this.mesh(parent,geo,key,x,y,z,ry,rx,rz)
 }
 // An architectural surface gets metric UVs and a second set of packed lightmap UVs.
 surface(parent,key,x,y,z,w,h,ry=0,rx=0,uv=2.4,u0=0,v0=0,ppm=32){
    if(w<.002||h<.002)return
    const g=new T.PlaneGeometry(w,h),coord=g.attributes.uv
    for(let i=0;i<4;i++)coord.setXY(i,(u0+coord.getX(i)*w)/uv,(v0+coord.getY(i)*h)/uv)
    const m=this.mesh(parent,g,key,x,y,z,ry,rx)
    m.castShadow=true
    const u=Math.max(2,Math.ceil(w*ppm*1.068)),d=Math.max(2,Math.ceil(h*ppm*1.068))
    this.charts.push({u,d,w,h,m,idx:this.charts.length})
    return m
 }
 chartsDone(){
    this.stat.updateMatrixWorld(true)
    let row=0,l=0,line=0
    const out=[]
    for(let c of this.charts.slice().sort((a,b)=>b.d-a.d||b.u-a.u||a.idx-b.idx)){
      const {u,d,w,h,m}=c
      const pad=3,total=u+pad*2
      if(l+total>ATL_W){row+=line;l=0;line=0}
      let col=l+pad,top=row+pad
      line=Math.max(line,d+pad*2)
      const lm=new T.BufferAttribute(new Float32Array(8),2)
      const ux=(col+.5)/ATL_W,vy=(top+.5)/ATL_H
      const ex=(col+u-.5)/ATL_W,ey=(top+d-.5)/ATL_H
      lm.setXY(0,ux,vy);lm.setXY(1,ex,vy);lm.setXY(2,ux,ey);lm.setXY(3,ex,ey)
      m.geometry.setAttribute('chart',lm)
      const origin=v(-w*.5,h*.5,0).applyMatrix4(m.matrixWorld)
      const dx=v(w*.5,h*.5,0).applyMatrix4(m.matrixWorld).sub(origin)
      const dy=v(-w*.5,-h*.5,0).applyMatrix4(m.matrixWorld).sub(origin)
      out.push([col,top,u,d,...origin.toArray(),...dx.toArray(),...dy.toArray()])
      l+=total
    }
    this.fill=row+line
    if(this.fill>ATL_H)throw Error('Atlas is full '+this.fill)
    this.atlas=out
    if(this.sheet)this.sheet.mat.map.needsUpdate=true
 }
 model(parent,k,x,y,z,ry=0,s=1){
    let obj=this.models[k].clone()
    obj.position.set(x,y,z);obj.rotation.y=ry;obj.scale.setScalar(s);parent.add(obj)
    return obj
 }
 addLight(x,y,z,color,radius,soft=.12,dy=0){
    this.lights.push([x,y,z,...color,radius,soft,dy]);return this
 }
 halo(x,y,z,tint,scale,alpha=.35,dir=null){
    this.halos.push({x,y,z,tint,scale,alpha,dir})
 }
 // Printed enamel and paper signs share a canvas atlas to make their draw count independent of the number of labels.
 plate(parent,x,y,z,w,h,txt,style='door',rot=0,rx=0,rz=0){
    if(this.offline)return
    const code=JSON.stringify([w,h,txt,style])
    let desc=this.plateCache.get(code)
    if(!desc){
      const paper=style==='page'||style==='paper'||style==='poster'
      const ph=style==='poster'?480:paper?280:style==='directory'?360:style==='mini'?64:108
      let pw=Math.min(832,Math.max(60,Math.ceil(ph*w/h)))
      const height=Math.ceil(Math.min(ph,pw*h/w))
      const size=2048
      let s=this.sheet
      if(s&&s.x+pw+8>size){s.x=4;s.y+=s.row;s.row=0}
      if(!s||s.y+height+8>size){
        if(s)s.mat.map.needsUpdate=true
        const c=document.createElement('canvas');c.width=c.height=size
        const mat=new T.MeshStandardMaterial({name:'print',map:new T.CanvasTexture(c),roughness:.75,metalness:.018})
        mat.map.anisotropy=6;mat.map.colorSpace=T.SRGBColorSpace
        s=this.sheet={c,mat,x:4,y:4,row:0}
        this.sheets.push(s)
      }
      const g=s.c.getContext('2d')
      g.save();g.beginPath();g.rect(s.x-2,s.y-2,pw+4,height+4);g.clip()
      g.translate(s.x,s.y)
      paintSign(g,pw,height,txt,style,this.labels++)
      g.restore()
      const geom=new T.PlaneGeometry(w,h),uv=geom.attributes.uv
      for(let i=0;i<4;i++)uv.setXY(i,(s.x+uv.getX(i)*pw)/size,1-(s.y+(1-uv.getY(i))*height)/size)
      desc={geom,mat:s.mat};this.plateCache.set(code,desc)
      s.x+=pw+8;s.row=Math.max(s.row,height+8)
    }
    const m=this.mesh(parent,desc.geom,desc.mat,x,y,z,rot,rx,rz)
    m.castShadow=false
    return m
 }
}
/** Flat merging after authoring keeps all curved geometry and AO colours.
 * Source transforms, including normalized meshopt int16 vertices, are baked.
 */
export function joinStatic(list,mat){
 let n=0,k=0,low=0,colors=false,chart=false
 for(let m of list){
    let g=m.geometry
    n+=g.attributes.position.count;k+=g.index?.count||g.attributes.position.count
    low+=coarse(g)?.length||g.index?.count||g.attributes.position.count
    colors||=!!g.attributes.color;chart||=!!g.attributes.chart
 }
 const hasLOD=low<.88*k,capacity=k+(hasLOD?low:0)
 let pos=new Float32Array(n*3),norm=new Int16Array(n*3),tex=new Float32Array(n*2),
   col=colors?new Uint8Array(n*3):null,lm=chart?new Float32Array(n*2):null,indices=n>65535?new Uint32Array(capacity):new Uint16Array(capacity)
 let vertex=0,ii=0,ll=k
 const normalMat=new T.Matrix3(),vec=new T.Vector3()
 for(const m of list){
    const g=m.geometry,{position,normal,uv,color,chart}=g.attributes,matrix=m.matrixWorld
    normalMat.getNormalMatrix(matrix)
    let len=position.count
    for(let j=0;j<len;j++){
      const i=vertex+j
      vec.fromBufferAttribute(position,j).applyMatrix4(matrix).toArray(pos,3*i)
      if(normal)vec.fromBufferAttribute(normal,j).applyNormalMatrix(normalMat).multiplyScalar(32767).toArray(norm,3*i)
      if(uv){tex[i*2]=uv.getX(j);tex[i*2+1]=uv.getY(j)}
      if(lm&&chart){lm[i*2]=chart.getX(j);lm[i*2+1]=chart.getY(j)}
      if(col){
        col[3*i]=color?Math.round(Math.min(1,color.getX(j))*255):255
        col[3*i+1]=color?Math.round(Math.min(1,color.getY(j))*255):255
        col[3*i+2]=color?Math.round(Math.min(1,color.getZ(j))*255):255
      }
    }
    if(hasLOD){
      const layer=coarse(g)||g.index?.array
      if(layer)for(let j=0;j<layer.length;j++)indices[ll++]=vertex+layer[j]
      else for(let j=0;j<len;j++)indices[ll++]=vertex+j
    }
    if(g.index)for(let j=0;j<g.index.count;j++)indices[ii++]=vertex+g.index.getX(j)
    else for(let j=0;j<len;j++)indices[ii++]=vertex+j
    vertex+=len
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(norm,3,true))
 g.setAttribute('uv',new T.BufferAttribute(tex,2));g.setIndex(new T.BufferAttribute(indices,1))
 if(col)g.setAttribute('color',new T.BufferAttribute(col,3,true))
 if(lm)g.setAttribute('chart',new T.BufferAttribute(lm,2))
 g.computeBoundingSphere();g.computeBoundingBox()
 const out=new T.Mesh(g,mat)
 if(hasLOD){
   const detail=out.userData.detail={low,high:k,far:false}
   g.setDrawRange(0,k)
   out.onBeforeShadow=()=>g.setDrawRange(k,low)
   out.onAfterShadow=()=>{if(!detail.far)g.setDrawRange(0,k)}
 }
 out.castShadow=list.some(o=>o.castShadow||o.material.isMeshStandardMaterial)&&!mat.transparent;
 out.receiveShadow=!!mat.isMeshStandardMaterial
 return out
}
export function optimize(root,dynamic=false){
 root.updateMatrixWorld(true)
 const groups=new Map(),anchor=new T.Vector3()
 const transform=dynamic?new T.Matrix4().copy(root.matrixWorld).invert():null
 root.traverse(o=>{
   if(!o.isMesh)return
   const m=o.material
   if(dynamic)o.matrixWorld.premultiply(transform)
   anchor.setFromMatrixPosition(o.matrixWorld)
   const heavy=m.name.startsWith('Ward-')||m.name==='caged_hanging_light'||o.geometry.attributes.position.count>1600
   const mid=['wood','brass','black','metal','iron','trim','oak','rust','door'].includes(m.name)
   let grid=o.geometry.attributes.chart?20:heavy?6.6:mid?10.2:23
   const sector=dynamic?'d':Math.floor((anchor.x+grid/2)/grid)+'/'+Math.floor((anchor.z+grid/2)/grid)+'/'+(anchor.y>=RISE-.1?1:0)
   const key=sector+matKey(m)+(o.geometry.attributes.chart?'b':'')
   if(!groups.has(key))groups.set(key,[])
   groups.get(key).push(o)
 })
 root.clear()
 for(const list of groups.values()){
   const merged=joinStatic(list,list[0].material)
   merged.matrixAutoUpdate=false;root.add(merged)
   if(!dynamic)merged.matrixWorldAutoUpdate=false
 }
 root.updateMatrixWorld(true)
}


function paintSign(g,w,h,txt,style,idx){
 const rng=random(14369+idx*914)
 const colors={
   door:['#173f39','#fff5cf'],gold:['#3c2418','#f6d68e'],red:['#74271f','#f2deb3'],
   white:['#d6cba3','#272f27'],black:['#131a19','#f2ecd0'],mini:['#d4c5a8','#1b2522'],
   page:['#eee1bd','#3f382e'],paper:['#d9c8a0','#413529'],poster:['#dbd1ae','#22433c'],
   directory:['#163b35','#ece2c1'],paint:['#687061','#d1b388'],ink:['#c6baa0','#7d1812']
 }
 const [base,fg]=colors[style]||colors.door
 g.fillStyle=base;g.fillRect(-2,-2,w+4,h+4)
 const string=(t,x,y,size,align='center',font='HuiSong',max=w*.9)=>{
   g.font='700 '+Math.round(size)+'px '+font+',serif'
   g.textAlign=align;g.textBaseline='middle';g.fillText(t,x,y,max)
 }
 if(style==='paper'||style==='page'){
   g.fillStyle='#622519'
   string(style==='page'?txt:'槐 安 疗 养 院',w*.5,h*.107,h*.075)
   g.fillRect(w*.077,h*.168,w*.846,h*.009)
   g.fillStyle=fg;g.globalAlpha=.84
   for(let i=0;i<13;i++){
     if(i===3||i===10)continue
     const y=h*(.205+i*.047)
     let count=11+Math.floor(9*rng())
     for(let j=0;j<count;j++){
        g.globalAlpha=.28+rng()*.47
        let x=w*.085+w*.041*j
        g.fillRect(x,y,w*.031,h*(.005+.003*rng()))
        g.fillRect(x+.006*w,y,w*.009,h*.017);g.fillRect(x,y+.012*h,w*.03,h*.004)
     }
   }
   g.globalAlpha=.7
   g.strokeStyle='#a8140a';g.lineWidth=w*.012
   g.beginPath();g.arc(w*.7,h*.796,w*.14,0,TAU);g.stroke()
   g.fillStyle='#a8140a';string('槐安',w*.69,h*.79,w*.092,'center','WenKai')
   g.globalAlpha=1
 }else if(style==='poster'){
   g.strokeStyle=fg;g.lineWidth=w*.014;g.strokeRect(w*.042,h*.035,w*.916,h*.93)
   g.fillStyle='#8a3028';string(txt.split('|')[0],w*.5,h*.135,h*.096)
   g.fillStyle=fg
   g.beginPath();g.arc(w*.5,h*.39,w*.28,0,TAU);g.fill()
   g.fillStyle=base
   g.fillRect(w*.305,h*.363,w*.39,h*.054);g.fillRect(w*.45,h*.39-w*.19,w*.10,w*.38)
   g.fillStyle=fg
   txt.split('|').slice(1).forEach((s,i)=>string(s,w*.5,h*(.617+.081*i),w*.071))
   string('槐安疗养院　总务科',w*.5,h*.90,w*.05)
 }else{
   const b=Math.min(w,h)*.057
   if(style!=='mini'){
     g.strokeStyle=fg;g.lineWidth=Math.max(b*.24,1.4);g.globalAlpha=.8
     g.strokeRect(b,b,w-2*b,h-2*b);g.globalAlpha=1
   }
   const lines=String(txt).split('|')
   g.fillStyle=fg
   for(let i=0;i<lines.length;i++){
     const line=lines[i]
     let fs=Math.min((h*.676)/lines.length,w/(line.length+.5))
     if(style==='directory')fs*=1.03
     string(line,.5*w,h*.51+(i-(lines.length-1)*.5)*h*.79/lines.length,fs,'center',style==='ink'?'WenKai':'HuiSong',w*.84)
   }
   if(w>=h*2.1)for(let k of [.038,.962]){
     g.fillStyle='#3a362c';g.beginPath();g.arc(w*k,h*.48,h*.029,0,TAU);g.fill()
     g.strokeStyle='#b3a488';g.lineWidth=1;g.stroke()
   }
 }
 const fade=g.createLinearGradient(0,0,w,h)
 fade.addColorStop(0,'#0d170f64');fade.addColorStop(.24,'#ad8d4512');fade.addColorStop(.65,'#20160e09');fade.addColorStop(1,'#2813096b')
 g.fillStyle=fade;g.fillRect(-3,-3,w+6,h+6)
 for(let i=0;i<w*h*.048;i++){
   const x=rng()*w,y=rng()*h
   let len=.4+Math.pow(rng(),6)*w*.025
   g.fillStyle=rng()<.7?'#0f100d42':'#e3c89535'
   g.fillRect(x,y,len,.25+rng()*.96)
 }
}
