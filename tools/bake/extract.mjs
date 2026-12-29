import fs from 'node:fs'
import {resolve} from 'node:path'
import {Vector3,Matrix4} from 'three'
import {makeBuilding} from '../../src/scene/index.js'
import {ATL_H,ATL_W} from '../../src/scene/builder.js'

const path=resolve(process.argv[2]||'../bake4')
fs.mkdirSync(path,{recursive:true})
const b=await makeBuilding(()=>{},f=>Uint8Array.from(fs.readFileSync('public/'+f)).buffer)
let total=0,meshes=[]
b.stat.traverse(o=>{
 if(!o.isMesh||o.material.transparent||o.material.isMeshBasicMaterial)return
 const g=o.geometry
 let count=g.index?.count||g.attributes.position.count
 total+=count;meshes.push(o)
})
let d=new Float32Array(total*3),k=0,pt=new Vector3()
for(const m of meshes){
 let g=m.geometry,coords=g.attributes.position,idx=g.index
 let count=idx?.count||coords.count
 for(let j=0;j<count;j++){
   pt.fromBufferAttribute(coords,idx?idx.getX(j):j).applyMatrix4(m.matrixWorld)
   d[k++]=pt.x;d[k++]=pt.y;d[k++]=pt.z
 }
}
fs.writeFileSync(path+'/triangles.bin',new Uint8Array(d.buffer))
fs.writeFileSync(path+'/chart.txt',[[ATL_W,ATL_H,b.atlas.length,b.lights.length],...b.atlas,...b.lights].map(v=>v.join(' ')).join('\n'))
console.log({triangles:total/3,lights:b.lights.length,maps:b.atlas.length,atlasHeight:b.fill})
