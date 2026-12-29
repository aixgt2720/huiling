import {blocked, clear, normFloor, onStair, planar, activeDoorMask, ground} from './layout.js'

// Two superimposed 30 cm navigation grids, with one continuous surface on the stairs.
// Edge costs deliberately prefer open doorways over pushing a shut door.
const stride=.30, cols=381, rows=113, slab=cols*rows, n=slab*2
const idx=(x,z,f)=>f*slab+cols*z+x
const nodes=new Array(n)
const cost=new Float32Array(n),score=new Float32Array(n),parent=new Int32Array(n),done=new Uint8Array(n)
const heap=new Int32Array(n),at=new Int32Array(n)
let size=0, built=false
function occupy(i,v){heap[i]=v;at[v]=i}
function offer(v){
  let i=at[v]===-1?size++:at[v]
  while(i>0){let p=(i-1)>>1;if(score[heap[p]]<=score[v])break;occupy(i,heap[p]);i=p}
  occupy(i,v)
}
function pop(){
  let out=heap[0],v=heap[--size],i=0
  while(i*2+1<size){
    let k=i*2+1
    if(k+1<size&&score[heap[k+1]]<score[heap[k]])k++
    if(score[heap[k]]>=score[v])break
    occupy(i,heap[k]);i=k
  }
  if(size)occupy(i,v)
  at[out]=-1
  return out
}
export function bakeNav(){
  if(built)return
  for(let f=0;f<2;f++)for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const x=(i-190)*stride,z=(j-56)*stride
    if(normFloor(x,z,f)!==f||blocked(x,z,f,activeDoorMask,.285))continue
    const key=idx(i,j,f),p={x,z,f,key,i,j,adj:[]}
    p.y=ground(p);nodes[key]=p
  }
  for(const p of nodes)if(p){
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
      if(dx===0&&dz===0)continue
      const f=normFloor(p.x+dx*stride,p.z+dz*stride,p.f)
      const q=nodes[idx(p.i+dx,p.j+dz,f)]
      if(!q||Math.abs(q.y-p.y)>.24)continue
      if(dx&&dz&&(!nodes[idx(q.i,p.j,p.f)]||!nodes[idx(p.i,q.j,q.f)]))continue
      if(blocked((p.x+q.x)/2,(p.z+q.z)/2,p.f,activeDoorMask,.275))continue
      p.adj.push(q.key,dx&&dz?1.4142:1)
    }
  }
  // Keep interaction approaches and bindings off isolated strips behind built-in furniture.
  const apron=[idx(190,91,0)],live=new Uint8Array(n)
  live[apron[0]]=1
  for(let i=0;i<apron.length;i++){
    const here=nodes[apron[i]]
    for(let j=0;j<here.adj.length;j+=2){
      const next=here.adj[j];if(!live[next]){apron.push(next);live[next]=1}
    }
  }
  for(let k=0;k<n;k++)if(!live[k])nodes[k]=undefined
  built=true
}
export function nearest(p,r=9,mask=activeDoorMask,filter){
  bakeNav()
  let best,metric=1e6
  const i=Math.round(p.x/stride)+190,j=Math.round(p.z/stride)+56
  for(let a=Math.max(0,i-r);a<=Math.min(i+r,cols-1);a++)for(let b=Math.max(0,j-r);b<=Math.min(j+r,rows-1);b++){
    const q=nodes[idx(a,b,p.f)]
    if(!q)continue
    const d=(q.x-p.x)**2+(q.z-p.z)**2
    if(d>=metric||blocked(q.x,q.z,q.f,mask,.265)||(filter&&!filter(q)))continue
    metric=d;best=q
  }
  return best
}
export function pathTo(start,end){
  bakeNav()
  let s=nearest(start,5),g=nearest(end)
  if(!s||!g)return []
  const finish=g.key
  size=0; cost.fill(1e6);at.fill(-1);parent.fill(-1);done.fill(0)
  cost[s.key]=score[s.key]=0;offer(s.key)
  while(size){
    const k=pop(),a=nodes[k]
    if(k===finish)break
    done[k]=1
    for(let i=0;i<a.adj.length;i+=2){
      const to=a.adj[i],v=cost[k]+a.adj[i+1]
      if(done[to]||v>=cost[to])continue
      const b=nodes[to]
      const dx=Math.abs(b.i-g.i),dz=Math.abs(b.j-g.j)
      cost[to]=v
      score[to]=v+Math.max(dx,dz)+.414*Math.min(dx,dz)
      parent[to]=k;offer(to)
    }
  }
  if(s!==g&&parent[finish]===-1)return []
  const list=[]
  for(let k=finish;k!==s.key;k=parent[k])list.push(nodes[k])
  list.reverse()
  if(!list.length)return [{x:g.x,z:g.z,f:g.f}]
  let path=[],from=start
  // String pull against expanded obstacles, keeping both landings on opposite floors.
  for(let i=0;i<list.length;){
    let k=Math.min(i+23,list.length-1)
    while(k>i&&!clear(from,list[k],activeDoorMask,0,'',.267))k--
    let q=list[k]
    path.push({x:q.x,z:q.z,f:q.f})
    from=q;i=k+1
  }
  return path
}
export function approach(target,mask=activeDoorMask,r=.86){
  const p=nearest(target,10,mask,q=>planar(q,target)>r&&clear(q,target,mask,2.2,target.id))
  return p&&{x:p.x,z:p.z,f:p.f}
}
export function openSpot(pos,mask,r=.32){
  let p=nearest(pos,7,mask,q=>!blocked(q.x,q.z,q.f,mask,r))
  return p&&{x:p.x,z:p.z,f:p.f}
}
