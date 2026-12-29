import * as fs from 'node:fs'
import {gzipSync} from 'node:zlib'
import {MeshoptSimplifier as lod}from 'three/addons/libs/meshopt_simplifier.module.js'
import {makeBuilding}from '../src/scene/index.js'
import {geomKey}from '../src/scene/detail.js'
await lod.ready
const b=await makeBuilding(()=>{},f=>Uint8Array.from(fs.readFileSync('public/'+f)).buffer)
const map=new Map(),chunk=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
const stream=[chunk(new Uint32Array([0x31444c48]))]
let triangles=0,lighter=0,saved=0
b.stat.traverse(o=>{
  if(!o.isMesh)return
  const g=o.geometry,p=g.attributes.position,key=geomKey(g),n=g.index?.count??p.count
  triangles+=n/3
  if(!key){lighter+=n/3;return}
  if(map.has(key)){const obj=map.get(key);if(obj.n!==n||obj.k!==p.count)throw Error('different geometry');lighter+=obj.len/3;return}
  let v=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){v[i*3]=p.getX(i);v[i*3+1]=p.getY(i);v[i*3+2]=p.getZ(i)}
  let [idx,err]=lod.simplify(g.index.array,v,3,3*Math.floor(n*.101),.0083,['RegularizeLight','Prune'])
  if(idx.length<n*.82&&idx.length>=15){
    stream.push(chunk(new Uint32Array([key,idx.length,p.count])),chunk(new Uint16Array(idx)))
    saved++
  }else idx=g.index.array
  map.set(key,{n,k:p.count,len:idx.length})
  lighter+=idx.length/3
})
const data=gzipSync(Buffer.concat(stream),{level:9})
fs.writeFileSync('public/models/detail.bin',data)
console.log({unique:map.size,saved,triangles,lighter,bytes:data.length})
