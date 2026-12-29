import {Simulation} from '../src/game.js'
import{traverse}from './autowalk.js'
const count=Number(process.argv[2]||16)
const selected=process.argv.slice(3).map(Number)
for(let chapter of selected.length?selected:[1,2,3,4])for(let run of [true,'flee'])for(let mode=0;mode<3;mode++){
 let victories=0,seconds=0,traps=0,skips=0
 for(let n=0;n<count;n++){
   const s=new Simulation([{name:'qa'}],mode,1145+n*1337,null,chapter)
   try{
      let a=traverse(s,{run,full:false,guided:true})
      if(a.phase==='won'){victories++;seconds+=a.t}
      if(a.phase==='play')skips++
      traps+=a.grabs
   }catch(e){if(++skips<3)console.log('Warning',e.message)}
 }
 console.log(JSON.stringify({chapter,run,mode,won:victories,total:count,meanTime:Math.round(seconds/(victories||1)),captures:traps/count,skips}))
}
