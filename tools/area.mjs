// Grid sample of walkable square metres on each surface. Stair landings count once.
import * as L from '../src/layout.js'
import assert from 'node:assert/strict'
const res = 10, key=(x,z,f)=>(f*400+z+200)*1200+x+600
function measure(l){
 const free=new Set(), queue=[]
 const widths=[0,0]
 for(let f=0;f<2;f++)for(let j=-180;j<180;j++)for(let i=-580;i<580;i++){
   let x=(i+.5)/res,z=(j+.5)/res
   if(l.normFloor(x,z,f)!==f||l.blocked(x,z,f,l.activeDoorMask))continue
   const p=key(i,j,f)
   free.add(p)
   if(i===0&&j===100&&f===0)queue.push(p)
 }
 const total=free.size;free.delete(queue[0])
 for(let k=0;k<queue.length;k++){
    const p=queue[k],i=p%1200-600,j=Math.floor(p/1200)%400-200,f=p>=480000?1:0
    widths[f]++
    for(const v of [-1,1,1200,-1200]){
      let q=p+v
      if((j===0&&v===-1200||j===-1&&v===1200)&&l.onStair((i+.5)/res,(j+.5)/res))q+=f?-480000:480000
      if(free.delete(q))queue.push(q)
    }
 }
 return {total:total/res**2,reachable:queue.length/res**2,lower:widths[0]/res**2,upper:widths[1]/res**2,rooms:l.rooms.length,doors:l.doors.filter(d=>d.panel).length,lockers:l.lockers.length}
}
const result=measure(L)
console.log(result)
if(process.argv[2]){
 const old=measure(await import(process.argv[2]))
 console.log(old,'ratio',result.reachable/old.reachable)
 assert(result.reachable>=3*old.reachable)
}
