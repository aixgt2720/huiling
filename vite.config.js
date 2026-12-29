import {defineConfig} from 'vite'
import {packs} from './tools/pack.mjs'
import {attachHost} from './server/host.js'
export default defineConfig({
  base:'./',
  server:{host:'127.0.0.1',port:5168},
  build:{target:'es2022',chunkSizeWarningLimit:870},
  plugins:[packs(),{name:'huiling-local-lobby',configureServer(vite){
    let game=attachHost(vite.httpServer)
    vite.httpServer.on('close',()=>game.close())
  }}]
})
