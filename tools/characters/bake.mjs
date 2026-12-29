// Contact shadows baked at several different animation poses to prevent
// wrist or hair motion from casting permanent shadows on other surfaces.
import * as THREE from 'three';
import {createGhost,createSurvivor} from '../../src/characters.js';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const rays = Number(process.argv[2] || 192);
if (!Number.isInteger(rays) || rays < 1 || rays > 4096) throw Error('Use a ray count of 1 to 4096.');
if (os.endianness() !== 'LE') throw Error('The input format uses little-endian numbers.');
const parent = process.cwd();
const folder = fs.mkdtempSync(path.join(os.tmpdir(),'huiling-characters-'));
const binary = path.join(folder,process.platform==='win32'?'bake.exe':'bake');
try {
  process.chdir(folder);
  const source=fileURLToPath(new URL('bake.cpp',import.meta.url));
  execFileSync(process.env.CXX||'c++',['-std=c++20','-O3','-ffast-math','-pthread',source,'-o',binary]);
  bake();
} finally {
  process.chdir(parent);
  fs.rmSync(folder,{recursive:true,force:true});
}

function bake(){
  const result=[];
  const asBuf=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
  const avg=a=>a.reduce((s,x)=>s+x,0)/a.length;
  const metadata = new Uint32Array(9);
  metadata[0]=0x324f4143;
  for(let slot=-4;slot<=3;slot++){
   const ghost=slot<0;
   const body=ghost?createGhost(slot+5):createSurvivor(slot);
   const mesh=body.mesh,geo=mesh.geometry,att=geo.attributes, count=att.position.count;
   metadata[slot+5]=count;
   const idx=new Uint32Array(geo.index.array);
   const snapshots=ghost?[
    {mode:'idle',speed:0,time:1.23},
    {mode:'hunt',speed:2.77,time:3.21},
    {mode:'attack',speed:0,time:4.82,attack:1},
    {mode:'walk',speed:1.14,time:7.91},
   ]:[{mode:'normal',speed:.12,time:1.14},{mode:'normal',speed:3.73,time:3.773,pitch:-.316}];
   const occlusion=[];
   const vi=new Float32Array(count*7);
   for(const state of snapshots){
    const tag='ao_'+(slot+4)+'_'+occlusion.length;
    for(let j=0;j<90;j++)body.animate(state.time-(89-j)/60,state);
    body.root.updateMatrixWorld(true);
    const pos=new THREE.Vector3(),nor=new THREE.Vector3();
    for(let i=0;i<count;i++){
     mesh.getVertexPosition(i,pos).toArray(vi,7*i);
     mesh.getVertexAttribute('normal',i,nor).normalize().toArray(vi,7*i+3);
     const u=att.uv.getX(i),v=att.uv.getY(i),y=att.position.getY(i);
     let reach=ghost?.152:.121;
     if(v>.5625&&u>.875)reach=.052;
     else if(v>.5625&&u<.375)reach=.052;
     else if(v>.5625&&u<.625)reach=.092;
     else if(y>(ghost?1.805:1.526))reach=.064;
     else if(y<.224)reach=.073;
     else if(v<.21&&u>.875)reach=.089;
     vi[7*i+6]=reach;
    }
    fs.writeFileSync('input.raw',Buffer.concat([asBuf(new Uint32Array([count,idx.length])),asBuf(vi),asBuf(idx)]));
    const start=performance.now();
    execFileSync(binary,['input.raw',tag+'.vis',String(rays)]);
    const file=fs.readFileSync(tag+'.vis');
    const raw=new Float32Array(file.buffer,file.byteOffset,count);
    console.log(tag, count,'vertices',rays,'rays',Math.round(performance.now()-start)+'ms',(100*avg(raw)).toFixed(1)+'% visible');
    occlusion.push(raw);
   }
   const weights=new Float32Array(count);
   for(let i=0;i<count;i++){
     let vals=occlusion.map(a=>a[i]);
     const high=Math.max(...vals);
     const v=.66*high+.34*avg(vals);
     const u=att.uv.getX(i),t=att.uv.getY(i);
     const floor=u>.875&&t>.5625?.24:.205;
     weights[i]=floor+(1-floor)*v**1.155;
   }
   // Edge-aware smoothing, preserving narrow shadow pockets.
   const aa=new Float32Array(count),mass=new Float32Array(count);
   const n=att.normal.array;
   for(let k=0;k<2;k++){
    aa.set(weights); mass.fill(1);
    for(let j=0;j<idx.length;j+=3)for(let p=0;p<3;p++){
     const i=idx[j+p],q=idx[j+(p+1)%3],a=3*i,b=3*q;
     const sim=Math.max(0,n[a]*n[b]+n[a+1]*n[b+1]+n[a+2]*n[b+2]);
     const w=.202*sim*sim;
     mass[i]+=w;mass[q]+=w;
     aa[i]+=weights[q]*w;aa[q]+=weights[i]*w;
    }
    for(let i=0;i<count;++i)weights[i]=aa[i]/mass[i];
   }
   result.push(Buffer.from(Uint8Array.from(weights,x=>Math.round(255*Math.max(.18,Math.min(1,x))))));
   body.dispose();
  }
  const bytes=Buffer.concat([asBuf(metadata),...result]);
  console.log('AO bytes',bytes.length,metadata);
  fs.writeFileSync(fileURLToPath(new URL('../../public/models/char-ao.bin',import.meta.url)), bytes);
}
