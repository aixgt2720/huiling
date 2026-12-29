import {fileURL} from '../assets.js'
// Precomputed, indexed alternatives for the most detailed props. Each set
// reuses the full vertex buffer. Validate the topology before applying one.
export function geomKey(g){
 const a=g.attributes.position,idx=g.index?.array
 if(!idx||idx.length<630||a.count>65535)return 0
 if(g.userData.detailKey)return g.userData.detailKey
 let key=Math.imul(a.count+1,2654435761)^idx.length
 const mix=q=>{key=Math.imul(key^q,16777619)}
 for(let i=0;i<idx.length;i+=11)mix(idx[i])
 for(let i=0;i<a.count;i+=17){
   mix(a.getX(i)*1e5|0);mix(a.getY(i)*1e5|0);mix(a.getZ(i)*1e5|0)
 }
 return g.userData.detailKey=key>>>0
}
let index=null
export async function readDetail(){
 if(!globalThis.DecompressionStream)return
 try{
  const file=await fetch(fileURL('models/detail.bin'))
  if(!file.ok)return
  const buf=await new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const tab=new DataView(buf),out=new Map()
  if(tab.getUint32(0,true)!==0x31444c48)return
  let cursor=4
  while(cursor<buf.byteLength){
    const key=tab.getUint32(cursor,true),n=tab.getUint32(cursor+4,true),count=tab.getUint32(cursor+8,true)
    cursor+=12
    if(n%3||n>2000000)return
    const a=new Uint16Array(buf,cursor,n)
    for(const i of a)if(i>=count)return
    out.set(key,a);cursor+=n*2
  }
  index=out
 }catch{}
}
export function coarse(g){return index?.get(geomKey(g))}
export function releaseDetail(){index=null}

