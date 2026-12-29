import {outfit} from './equipment.js'
import {readDetail,releaseDetail} from './detail.js'
import {Builder,optimize} from './builder.js'
import {assetBundle} from './materials.js'
import {placeFurniture} from './props.js'
import {buildShell} from './architecture.js'
import {traces,NightShift} from './traces.js'
import {dress} from './dressing.js'
export async function makeBuilding(progress=()=>{},offline=null){
 const [a]=await Promise.all([assetBundle(f=>progress(f*.705),offline),offline?null:readDetail()])
 const b=new Builder(a)
 // Yield between the large CPU steps so touch input, loading status and
 // network replies continue to run even on slower mobile devices.
 let previous=performance.now()
 const checkpoint=async fraction=>{
   progress(fraction)
   if(offline||performance.now()-previous<48)return
   await new Promise(r=>setTimeout(r,0))
   previous=performance.now()
 }
 buildShell(b);await checkpoint(.741)
 placeFurniture(b);await checkpoint(.81)
 dress(b);b.chartsDone();await checkpoint(.86)
 if(!offline){
   b.equipment=outfit(b);await checkpoint(.863)
   traces(b);b.night=new NightShift(b)
   await checkpoint(.865)
   optimize(b.stat)
   await checkpoint(.87)
   for(const d of b.swing)optimize(d.pivot,true)
   for(const seat of b.wheels)optimize(seat.base,true)
   for(const k of ['exit','films','fuse']){
     const g=b.interact[k]
     if(k==='exit'){
       const bulbs=[0,1,2].map(i=>b.interact['gate'+i])
       g.remove(...bulbs);optimize(g,true);g.add(...bulbs)
     }else optimize(g,true)
   }
   // All static vertices and UVs are now in the render chunks.
   b.geocache.clear();b.plateCache.clear();b.charts=[];b.atlas=null
   b.models={torch:a.models.torch}
   releaseDetail()
 }
 return b
}
