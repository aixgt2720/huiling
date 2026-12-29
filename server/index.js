import http from 'node:http'
import {createReadStream,statSync} from 'node:fs'
import {extname,resolve,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {attachHost} from './host.js'
import {VERSION} from '../src/game.js'

const port=Number(process.env.PORT||18473)
const host=process.env.HOST||'127.0.0.1'
const origins=(process.env.ORIGINS||'').split(',').filter(Boolean)
const base=fileURLToPath(new URL('../dist/',import.meta.url))
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.ico':'image/x-icon','.webp':'image/webp','.woff2':'font/woff2','.json':'application/json','.svg':'image/svg+xml','.mp3':'audio/mpeg','.glb':'model/gltf-binary','.bin':'application/octet-stream','.txt':'text/plain; charset=utf-8'}
const server=http.createServer((req,res)=>{
 const end=(code,s='')=>{res.statusCode=code;res.end(s)}
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Cache-Control','no-store')
 if(req.method!=='GET'&&req.method!=='HEAD')return end(405)
 let path
 try{path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname)}catch{return end(400)}
 if(path==='/health'){
   res.setHeader('Content-Type','application/json')
   return end(200,JSON.stringify({ok:true,protocol:VERSION}))
 }
 if(process.env.ONLY_SOCKET==='1')return end(404)
 if(path==='/')path='/index.html'
 const file=resolve(base,'.'+path)
 if(path.includes('\0')||!file.startsWith(base)||!mime[extname(file)]||path.includes('/.'))return end(404)
 try{
   const stat=statSync(file)
   if(!stat.isFile())return end(404)
   res.setHeader('Content-Type',mime[extname(file)])
   res.setHeader('Content-Length',stat.size)
   if(path.startsWith('/assets/'))res.setHeader('Cache-Control','public, max-age=31536000, immutable')
   if(req.method==='HEAD')return end(200)
   createReadStream(file).on('error',()=>res.destroy()).pipe(res)
 }catch{return end(404)}
})
const controller=attachHost(server,{origins,proxy:process.env.TRUST_PROXY==='1'})
server.on('upgrade',(req,socket)=>{if(req.url.split('?')[0]!=='/socket')socket.destroy()})
server.listen(port,host,()=>console.log('The Last Bell • http://'+host+':'+port+'/'))
function shutdown(){controller.close();server.close(()=>process.exit(0));setTimeout(()=>process.exit(0),2500).unref()}
process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown)
