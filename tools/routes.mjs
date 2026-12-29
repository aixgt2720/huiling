import {Simulation,proofCount} from '../src/game.js'
import {traverse} from './autowalk.js'
const list=process.argv.slice(2).map(Number)
for(const c of (list.length?list:[1,2,3,4]))for(const mode of ['all','guide']){
 const seed=(mode==='all'?[0,237,237,237,328]:[0,419,237,328,419])[c]
 const sim=new Simulation([{name:'qa'}],1,seed,null,c),{s}=sim
 s.guided=mode==='guide'
 try{
   const stats=traverse(sim,{run:true,full:mode==='all',guided:mode==='guide'})
   const {phase,traveled,t,history}=stats
   console.log(c,mode,phase,t,traveled,'evidence',proofCount(s),history.slice(-18).join(' → '))
   if(phase!=='won')process.exitCode=1
 }catch(e){
   console.log('failed',c,mode,e.message,JSON.stringify(s.docs),'at',s.players[0].x,s.players[0].z)
   process.exitCode=1
 }
}
