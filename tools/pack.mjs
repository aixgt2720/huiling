// Pack already-compressed files in a few content-addressed streams. Browsers
// on HTTP/1.1 can download full chunks instead of queueing dozens of requests.
import {createHash} from 'node:crypto'
import {readdirSync,readFileSync} from 'node:fs'
export function packs(){
 const manifest=[],files=[]
 const previews=JSON.parse(readFileSync('tools/preview/manifest.json','utf8'))
 const hash=src=>createHash('sha256').update(src).digest('hex')
 function bytes(p,type){
   const original=readFileSync('public/'+p),name=p.split('/').pop()
   if(type==='primer'&&previews[name]===hash(original))return readFileSync('tools/preview/'+name)
   return original
 }
 function add(type,paths,count){
   const group=Array.from({length:count},()=>({parts:[],items:[],size:0}))
   const entries=paths.map(p=>[p,bytes(p,type)]).sort((a,b)=>b[1].length-a[1].length)
   for(const [key,src] of entries){
     let dst=group.reduce((a,b)=>a.size<=b.size?a:b)
     dst.items.push([key,dst.size,src.length])
     dst.size+=src.length;dst.parts.push(src)
   }
   for(const {items,parts,size} of group){
     const source=Buffer.concat(parts)
     const hash=createHash('sha256').update(source).digest('hex').slice(0,13)
     const fileName='assets/'+type+'-'+hash+'.bin'
     manifest.push({type,items,size,url:fileName})
     files.push({fileName,source})
   }
 }
 const ls=(path,re)=>readdirSync('public/'+path).filter(p=>!p.startsWith('.')&&re.test(p)).sort().map(p=>path+'/'+p)
 add('models',ls('models',/\.(glb|bin)$/).filter(k=>k!=='models/glove.bin'),2)
 add('glove',['models/glove.bin'],1)
 const maps=ls('textures',/\.webp$/)
 add('primer',maps,1)
 // The second layer arrives during play on devices using higher quality.
 add('surfaces',maps.filter(file=>previews[file.split('/').pop()]),3)
 add('props',ls('art',/^(photo|film|storm)\.webp$/),1)
 add('fx',ls('sound',/\.mp3$/).filter(f=>!/(title|ward|hunt)\./.test(f)),1)
 add('score',['sound/ward.mp3','sound/hunt.mp3'],1)
 add('main',['sound/title.mp3'],1)
 return {name:'ward-content',apply:'build',
    config(){return {define:{__WARD_PACKS__:JSON.stringify(manifest)}}},
    generateBundle(){for(const f of files)this.emitFile({type:'asset',...f})}
 }
}
