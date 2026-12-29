import {valveIDs,extIDs} from '../src/chapters.js'
import {solutionFilm,connection,pipeTemplates,focusPhase,validPipes,valveSetting,caseGoal} from '../src/cases.js'
import {isOpen} from '../src/layout.js'
// QA driver. Uses exactly the same character controller, collision mesh, interaction
// raycasts and puzzle interface as keyboard play. It never writes world state.
import {approach,pathTo} from '../src/path.js'
import {byId,doors,cut,activeDoorMask,range,planar,wrap} from '../src/layout.js'
import {K,focusItem,ampTotal,struggleNeedle,canStruggle,codeOf} from '../src/game.js'
export const solvePower=a=>Array.from({length:32},(_,i)=>i).find(m=>ampTotal(m)===a)
export function objectiveList(s,full=true){
 const extra=a=>full?a:[]
 if(s.chapter===2)return ['intro2','flow','hub','lineA',...extra(['witness2']),'lineB','lineC',...extra(['xRay2']),'manifold','drain','seal','exit']
 if(s.chapter===3)return ['intro3','ticket','edit','reelB','reelC',...extra(['retouch']),'reelA',...extra(['voice3']),'splice','premiere','tin','exit']
 if(s.chapter===4)return ['intro4','wireLog','headset','echoC',...extra(['file4']),'echoE',...extra(['log4']),'echoW',...extra(['wire4']),'pbx','chron','finish','exit']
 return ['handover','fuse','power','calls','films',...(full?['order','testimony','name']:[]),...s.rules.order.map(k=>'bell'+k),'viewer','safe','exit']
}
// Face the surface of an object instead of the rear wall or the back of a cabinet.
const stand={handover:[-2.84,9.75],fuse:[-2.89,-10.29],power:[-12.95,-10.7],films:[-11.53,-10.9],calls:[6.52,1.85],viewer:[7.76,11.18],safe:[-13.58,10.5],exit:[0,11.19],order:[-.54,-7.72],name:[-9.94,1.05],testimony:[3.63,-10.49]}
function stop(it){
 if(stand[it.id]){const [x,z]=stand[it.id];return {x,z,f:it.f}}
 return approach(it,activeDoorMask,it.chapter>1?1.07:1.27)
}
const aim=(p,q)=>({yaw:Math.atan2(q.x-p.x,p.z-q.z),pitch:q.h?Math.atan2(q.h-1.61,planar(p,q)):-.068})
export class Walk{
 constructor({full=true,run=true,delay=.42,guided=false}={}){
  this.guided=guided
  this.full=full;this.run=run;this.delay=delay
  this.route=[];this.current=null;this.previous=0;this.nextUse=0;this.pass=0
  this.prevDoor=0;this.did=0;this.started=0;this.errors=0;this.idle=0
 }
 next(s,p,mode='play'){
   if(!this.goals)this.goals=objectiveList(s,this.full)
   const stopMoving={mask:0,pitch:p.pitch,yaw:p.yaw}
   if(!s||s.phase!=='play')return stopMoving
   if(p.captured>=0){
     this.route=[];this.have=false
     if(canStruggle(s,p)&&s.t-p.heldSince>1.24&&s.t-this.did>.54&&Math.abs(struggleNeedle(s.t,p)-.5)<.083){
        this.did=s.t
        return {...stopMoving,k:'struggle'}
     }
     return stopMoving
   }
   if(s.ghost.mode==='attack'&&s.ghost.target===p.id)return stopMoving
   if(mode!=='play')return stopMoving
   if(!this.current||this.complete(s,this.current)){
     this.current=this.guided&&s.chapter>1&&!s.gate?caseGoal(s,p).id:this.goals.find(id=>!this.complete(s,id))
     this.have=false
     this.route=[];this.started=s.t;this.nextUse=s.t+this.delay*.65
   }
   const id=this.current
   if(!id)return stopMoving
   let it=byId(id)
   if(!this.have){
     this.route=pathTo(p,stop(it))
     this.have=true
     this.near=NaN;this.still=0
   }
   if(s.t-this.started>108)throw Error('Timed out at '+id)
   while(this.route.length&&planar(p,this.route[0])<.135)this.route.shift()
   if(this.route.length){
      const q=this.route[0],d=planar(p,q)
      if(Math.abs(this.near-d)<.004)this.still++
      else this.still=0
      this.near=d
      if(this.still>9){
         this.have=false
         if(++this.errors>45)throw Error('Stuck '+JSON.stringify({id,x:p.x,z:p.z,q}))
      }
      const door=doors.find(it=>it.panel&&it.f===p.f&&planar(p,it)<1.51&&!(isOpen(s.doorMask,it.index))&&cut(p,q,it.collider,.267))
      if(door){
        const face=aim(p,door)
        if(s.t-this.prevDoor>.48&&s.t-this.did>.4){
           if(focusItem(s,{...p,...face})?.id===door.id){
             this.prevDoor=this.did=s.t;this.idle=s.t+.23
             return {...face,k:'use',id:door.id,mask:0}
           }
        }else return {...face,mask:0}
      }
      const run=this.run===true||this.run==='flee'&&s.ghost.mode==='hunt'&&s.ghost.target===p.id
      return {...aim(p,q),mask:s.t<this.idle?0:(K.FORWARD|(run&&d>.46?K.RUN:0))}
   }
   const face=aim(p,it)
   if(id==='premiere'&&s.showStart>=0&&s.exposed<3){
     if(s.t-this.did>.45&&Math.abs(focusPhase(s)-.5)<.04){
       this.did=s.t;return {...face,mask:0,k:'submit',id}
     }
     return {...face,mask:0}
   }
   if(id==='finish'&&s.dialled&&s.transmitted<8)return {...face,mask:0}
   if(s.t>=this.nextUse&&s.t-this.did>.45){
      const focus=focusItem(s,{...p,...face})
      if(focus?.id!==id){
        throw Error('Aim failed '+JSON.stringify({id,hit:focus?.id,x:p.x,z:p.z,goal:stop(it)}))
      }
      this.nextUse=s.t+.67;this.did=s.t
      return {...face,k:'use',id,mask:0}
   }
   return {...face,mask:0}
 }
 complete(s,id){
    if(id.startsWith('bell'))return s.rules.order.slice(0,s.answered).includes(Number(id.slice(-1)))
    switch(id){
      case 'fuse':case 'power':case 'films':return !!s[id]
      case 'safe':return s.key
      case 'viewer':return s.filmRead
      case 'finish':return s.transmitted>=8
      case 'drain':return s.drained
      case 'exit':return !!s.gate&&range(s.players[0],byId('exit'))<=2.65
      default:return (s.chapter>1&&!!s[id])||s.docs.includes(id)
    }
 }
}
export function traverse(sim,opt={}){
 const pilot=new Walk(opt),{s}=sim,p=s.players[0],history=[]
 let t=0,d=0
 for(let k=0;k<40*450&&s.phase==='play';k++){
   const m=pilot.next(s,p)
   sim.input(p.id,m);t+=.025
   if(m.k)sim.action(p.id,m,t)
   sim.tick()
   for(let e of sim.drain()){
     if(e.type==='panel'){
        if(s.chapter>1&&e.id!=='premiere'){
           const id=e.id,r=s.rules;
           const value=valveIDs.includes(id)?valveSetting(r,valveIDs.indexOf(id)):
            extIDs.includes(id)?r.pulses[extIDs.indexOf(id)]:
            id==='manifold'?pipeTemplates.find(q=>validPipes(r,q)):id==='splice'?solutionFilm(r):
            id==='pbx'?connection(r):id==='chron'?r.clock:undefined
           if(value!==undefined){t+=2;sim.action(p.id,{k:'submit',id,value},t)}
        }
        if(e.id==='power'||e.id==='safe'){
           t+=2;sim.action(p.id,{k:'submit',id:e.id,value:e.id==='power'?solvePower(s.rules.amps):codeOf(s.rules)},t)
        }
     }
     if(e.type==='caught'||e.type==='tied'||e.type==='release')history.push(e.type)
   }
   if(m.k==='use'&&!m.id.startsWith('d'))history.push(m.id+' ('+s.t.toFixed(1)+')')
   d+=p.speed*.025
 }
 return {phase:s.phase,t:Math.round(s.t),traveled:Math.round(d),grabs:p.grabs,history}
}
