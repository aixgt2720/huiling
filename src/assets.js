// Standalone files are used in development, for rebuilding and as fallback.
const packs=typeof __WARD_PACKS__==='undefined'?[]:__WARD_PACKS__
const bins=new Map(),fileIndex=new Map(),objectURLs=new Map(),bytes=new Map()
const high=packs.filter(p=>p.type==='surfaces')
const visual=packs.filter(p=>['models','glove','primer','props'].includes(p.type))
const tracked=new Map()
const uiAssets=['textures/damp.webp','textures/iron.webp','textures/rust.webp','art/storm.webp','art/film.webp','art/photo.webp']
for(const pack of packs)for(const [name,start,n] of pack.items)fileIndex.set(name,{pack,start,n})
let report=null
const total=visual.reduce((n,p)=>p.size+n,0)||1
const update=(p,n)=>{
 bytes.set(p,n)
 if(report&&visual.includes(p))report(visual.reduce((k,b)=>k+(bytes.get(b)||0),0)/total)
}
function load(p){
 if(bins.has(p))return bins.get(p)
 const promise=(async()=>{
   try{
     const res=await fetch(p.url,{cache:'force-cache',priority:p.type==='fx'?'high':p.type==='surfaces'||p.type==='main'?'low':'auto'})
     if(!res.ok)throw new Error('Missing '+p.url)
     let blob
     if(res.body?.getReader){
       const input=res.body.getReader(),parts=[]
       let count=0,lastAt=0
       for(;;){
         const r=await input.read()
         if(r.done)break
         parts.push(r.value);count+=r.value.length
         if(count-lastAt>66000){lastAt=count;update(p,count)}
       }
       blob=new Blob(parts)
     }else blob=await res.blob()
     if(blob.size!==p.size)throw new Error('Short read '+p.url)
     update(p,blob.size)
     return blob
   }catch{
     update(p,p.size)
     return null
   }
 })()
 bins.set(p,promise)
 return promise
}
function mime(k){
 if(k.endsWith('.webp'))return 'image/webp'
 if(k.endsWith('.mp3'))return 'audio/mpeg'
 if(k.endsWith('.glb'))return 'model/gltf-binary'
 return 'application/octet-stream'
}
export function warm(){
 if(!visual.length||navigator.connection?.saveData||document.hidden)return
 for(const p of visual)load(p)
}
export async function packScene(progress){
 if(!visual.length){progress(1);return}
 report=progress
 await Promise.all(visual.map(async p=>{
   let data=await load(p)
   if(data)for(const [key,pos,size] of p.items){
     const url=URL.createObjectURL(data.slice(pos,pos+size,mime(key)))
     objectURLs.set(key,url)
     if(uiAssets.includes(key))document.documentElement.style.setProperty('--art-'+key.split('/').pop().split('.')[0],'url("'+url+'")')
   }
 }))
 report=null;progress(1)
}
export function fileURL(key){return objectURLs.get(key)||new URL(key,document.baseURI).href}
export function discardScene(){
 for(const [name,url] of objectURLs)if(!uiAssets.includes(name)){
   URL.revokeObjectURL(url)
   objectURLs.delete(name)
 }
 for(const p of visual)bins.delete(p)
}
export async function soundBytes(key){
 const meta=fileIndex.get(key)
 if(meta){
    const data=await load(meta.pack)
    if(data)return await data.slice(meta.start,meta.start+meta.n).arrayBuffer()
 }
 const r=await fetch(key)
 if(!r.ok)throw Error('No audio for '+key)
 return await r.arrayBuffer()
}
export function discardAudio(){
 for(const p of packs)if(['main','fx','score'].includes(p.type))bins.delete(p)
}
export const packed=visual.length>0

// Keep the small first mip in use until its full-resolution replacement is
// decoded. GPU uploads are distributed across frames rather than batched on
// the first key press. In reduced quality only the first set is needed.
export function trackMap(key,map){
 if(high.length)tracked.set(key,map)
 return map
}
let upgrading
export function enhance(renderer,quality){
 if(!high.length||quality==='low'||navigator.connection?.saveData)return
 if(upgrading)return upgrading
 const next=()=>new Promise(ok=>requestAnimationFrame(ok))
 upgrading=(async()=>{
   for(const pack of high){
     const data=await load(pack)
     if(!data)continue
     for(const [name,pos,len] of pack.items){
       const map=tracked.get(name)
       if(!map||!map.image)continue
       const imageBlob=data.slice(pos,pos+len,'image/webp')
       try{
          const old=map.image
          let image
          if(typeof createImageBitmap==='function'){
             image=await createImageBitmap(imageBlob,{imageOrientation:map.flipY?'flipY':'from-image',colorSpaceConversion:'none',premultiplyAlpha:'none'})
          }else{
             image=new Image()
             const url=URL.createObjectURL(imageBlob)
             try{image.decoding='async';image.src=url;await image.decode()}
             finally{URL.revokeObjectURL(url)}
          }
          if(old.width>=image.width){image.close?.();continue}
          await next()
          try{
             map.dispose();map.image=image;map.needsUpdate=true
             renderer.initTexture(map)
          }catch{
             map.dispose();map.image=old;map.needsUpdate=true
             image.close?.()
          }
          await next()
       }catch{
          // A corrupt HD tile should not affect a usable base texture.
       }
     }
     bins.delete(pack)
   }
   tracked.clear()
 })()
 return upgrading
}
