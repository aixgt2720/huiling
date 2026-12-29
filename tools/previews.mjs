// Optional asset pipeline. Regenerate the first mip set with libwebp cwebp
// only after changing original texture files. The included previews work as-is.
import {execFileSync} from 'node:child_process'
import {mkdirSync,readdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const names=readdirSync('public/textures').filter(x=>x.endsWith('.webp'))
const dir='tools/preview'
const summary={}
mkdirSync(dir,{recursive:true})
for(const x of names){
 const f='public/textures/'+x,b=readFileSync(f)
 if(['light.webp','volume.webp'].includes(x)||b.length<27500)continue
 const atlas=/^(char|prop)-/.test(x)
 const edge=atlas?896:/^(tile|damp|chalk)\.webp$/.test(x)?640:448
 const args=['-quiet','-q',atlas?'83':'81','-resize',String(edge),'0','-m','5',f,'-o',dir+'/'+x]
 execFileSync('cwebp',args)
 summary[x]=createHash('sha256').update(b).digest('hex')
}
writeFileSync(dir+'/manifest.json',JSON.stringify(summary,null,2)+'\n')

