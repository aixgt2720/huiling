import {wetWindow} from './weather.js'
import * as T from 'three'
import {v} from './builder.js'

export const uniform=v=>({value:v})
const probeCode=`
 uniform sampler2D hProbes;
 vec3 cellLight(vec2 q, float floorY) {
   vec2 tile=vec2(mod(floorY,5.0),floor(floorY/5.0));
   return texture2D(hProbes,(q+tile)/vec2(5.,8.)).rgb;
 }
 vec3 sampleLight(vec3 p){
   float y=clamp(p.y*5.0+0.5,0.0,38.999);
   vec2 q=clamp(p.xz/vec2(116.,36.)+.5,vec2(.001,.003),vec2(.999,.997));
   vec3 r=mix(cellLight(q,floor(y)),cellLight(q,floor(y)+1.0),fract(y));
   return r*r*r*8.;
 }
`
const gradeCommon=`
 uniform float hCurrent;
 uniform float hTime;
 uniform float hVoltage;
 uniform float hLightning;
 varying vec3 hWorld;
`
const floorCommon=`
 uniform sampler2D hReflection;
 uniform sampler2D hGrime;
 uniform float hShine;
 uniform mat4 hReflectVP;
 float hash21(vec2 p){
   vec3 p3=fract(vec3(p.xyx)*.1031);
   p3+=dot(p3,p3.yzx+33.33);
   return fract((p3.x+p3.y)*p3.z);
 }
 float noise2(vec2 p){
   vec2 ip=floor(p),f=fract(p);
   f=f*f*(3.-2.*f);
   return mix(mix(hash21(ip),hash21(ip+vec2(1,0)),f.x),mix(hash21(ip+vec2(0,1)),hash21(ip+1.),f.x),f.y);
 }
`
const overlay=`
  vec2 coords=hWorld.xz;
  float patches=noise2(coords*.86)*.71+noise2(coords*3.6)*.21+noise2(coords*12.)*.08;
  float wet= smoothstep(.29,.63,patches);
  vec3 dust=texture2D(hGrime,coords*.227+vec2(.244,.127)).rgb;
  diffuseColor.rgb*=clamp(.56+dust*.784,.54,1.28)*(1.06-.277*wet);
  roughnessFactor=clamp(mix(roughnessFactor+.185,.173,wet*.87),.162,.94);

`
const reflected=`
  vec4 floorClip=hReflectVP*vec4(hWorld,1.0);
  vec2 fuv=floorClip.xy/max(floorClip.w,.001)*.5+.5;
  float fresnel=pow(clamp(1.-dot(normal,geometryViewDir),0.,1.),3.);
  vec2 ripple=(normal.xy-nonPerturbedNormal.xy)*(.023+.013*(1.-wet));
  vec3 rfloor=texture2D(hReflection,clamp(fuv+ripple,.002,.998)).rgb;
  float inView=smoothstep(.0,.066,min(min(fuv.x,1.-fuv.x),min(fuv.y,1.-fuv.y)));
  float reflectStrength=(.061+fresnel*.47)*(.13+wet*.71)*hShine*inView;
  outgoingLight+=rfloor*reflectStrength;
`
const radiance=`
  float cool=clamp(3.4*(baked.g-baked.r)+.06,0.,1.);
  float redLamp=clamp(1.57*(baked.r-baked.g),0.,1.);
  float pulse=.86+.14*sin(hTime*3.1+2.*hWorld.z);
  baked*=mix(1.,pulse,redLamp);
  float fluctuation=mix(hCurrent,1.,redLamp);
  baked*=mix(hVoltage,1.,redLamp)*fluctuation;
  baked+=vec3(.78,1.,1.21)*hLightning*(cool*.9+.17)*(.11+baked);
  irradiance+=baked;
`
function applyMat(mat,uniforms,baked,wet){
 if(mat.userData.hLight)return
 mat.userData.hLight=true
 mat.customProgramCacheKey=()=>baked?(wet?'lampFloor2':'lampChart2'):'lampVolume2'
 mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms)
   shader.vertexShader=`varying vec3 hWorld;
    ${baked?'attribute vec2 chart; varying vec2 hChart;':''}
   `+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    hWorld=(modelMatrix*vec4(transformed,1.)).xyz;
    ${baked?'hChart=chart;':''}
   `)
   let f=gradeCommon+(baked?'uniform sampler2D hBaked; varying vec2 hChart;\n':probeCode)+(wet?floorCommon:'')+shader.fragmentShader
   f=f.replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
    ${baked?
     'vec3 baked=texture2D(hBaked,hChart).rgb;baked=baked*baked*baked*8.;':
     'vec3 worldN=inverseTransformDirection(normal,viewMatrix);vec3 baked=sampleLight(hWorld+worldN*.109)*(.985+worldN.y*.36);'}
    ${radiance}
   `)
   if(wet){
     f=f.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+overlay)
      .replace('#include <opaque_fragment>',reflected+'\n#include <opaque_fragment>')
   }
   shader.fragmentShader=f
 }
}
export class LightRig{
 constructor(renderer,b,scene){
   this.scene=scene;this.renderer=renderer;this.b=b
   this.mirror=new T.PerspectiveCamera()
   const target=this.target=new T.WebGLRenderTarget(512,288,{type:T.UnsignedByteType,depthBuffer:true})
   this.U={
    hProbes:uniform(b.tex.volume),hBaked:uniform(b.tex.light),hGrime:uniform(b.tex.damp),
    hCurrent:uniform(1),hVoltage:uniform(1),hTime:uniform(0),hLightning:uniform(0),
    hReflection:uniform(target.texture),hReflectVP:uniform(new T.Matrix4()),hShine:uniform(0)
   }
   wetWindow(b.materials.rain,this.U.hTime)
   this.floor=[];this.lit=new Map()
   this.attach(b.stat);this.attach(b.movers)
   this.flash=new T.SpotLight(0xfff4df,10,19,.485,.5,1.44)
   const f=this.flash
   f.map=lightCookie()
   f.castShadow=true
   f.shadow.mapSize.set(1024,1024);f.shadow.camera.near=.065;f.shadow.camera.far=18
   f.shadow.normalBias=.011;f.shadow.bias=-.00014;f.shadow.radius=2.32;f.shadow.intensity=.87
   scene.add(f,f.target)
   this.mates=[]
   for(let i=0;i<2;i++){
     const o=new T.SpotLight(0xffe2ba,0,11,.48,.55,1.64)
     scene.add(o,o.target);this.mates.push(o)
   }
   const point=this.rim=new T.PointLight(0x8facb2,0,3.45,1.32)
   scene.add(point)
   this.black=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1)
   this.black.needsUpdate=true
   this.lights=[]
   for(let k of ['lampWhite','lampWarm','rain']){
     const m=b.materials[k]
     this.lights.push({m,base:m.color.clone()})
   }
 }
 attach(root){
   root.traverse(o=>{
     if(!o.isMesh||!o.material.isMeshStandardMaterial)return
     const baked=!!o.geometry.attributes.chart,mat=o.material
     const wet=baked&&(mat.name==='floor'||mat.name==='linoleum')
     if(baked){
       if(!this.lit.has(mat)){
         const cm=mat.clone()
         cm.userData.hLight=false;this.lit.set(mat,cm)
       }
       o.material=this.lit.get(mat)
     }
     if(wet)this.floor.push(o)
     applyMat(o.material,this.U,baked,wet)
   })
 }
 ambient(t,power,flicker,thunder){
   const u=this.U
   u.hTime.value=t
   u.hCurrent.value=flicker
   u.hVoltage.value=power?.81:.572
   u.hLightning.value=thunder
   for(const {m,base} of this.lights)m.color.copy(base).multiplyScalar(m.name==='rainGlass'?1.12+thunder*3.3:flicker*(power?1.185:.76))
 }
 reflect(cam,h,width,height){
   const {U,target,scene,renderer:r,mirror:c}=this
   const w=Math.round(width*.37),ht=Math.round(height*.37)
   if(target.width!==w||target.height!==ht)target.setSize(w,ht)
   c.position.copy(cam.position);c.position.y=h*2-c.position.y
   const dir=cam.getWorldDirection(v());dir.y*=-1
   c.up.set(0,1,0).applyQuaternion(cam.quaternion);c.up.y*=-1
   c.lookAt(c.position.clone().add(dir))
   c.updateMatrixWorld(true)
   c.projectionMatrix.copy(cam.projectionMatrix)
   const plane=new T.Plane(v(0,1,0),-h-.012).applyMatrix4(c.matrixWorldInverse)
   const clip=new T.Vector4(...plane.normal.toArray(),plane.constant)
   const a=c.projectionMatrix.elements
   const q=new T.Vector4((Math.sign(clip.x)+a[8])/a[0],(Math.sign(clip.y)+a[9])/a[5],-1.,(1+a[10])/a[14])
   clip.multiplyScalar(2/clip.dot(q))
   a[2]=clip.x;a[6]=clip.y;a[10]=clip.z+1.;a[14]=clip.w
   c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
   U.hReflectVP.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
   U.hReflection.value=this.black
   for(let f of this.floor){f.userData.beforeReflection=f.visible;f.visible=false}
   const previous=r.getRenderTarget()
   r.setRenderTarget(target);r.render(scene,c)
   r.setRenderTarget(previous)
   for(let f of this.floor)f.visible=f.userData.beforeReflection
   U.hReflection.value=target.texture
   U.hShine.value=1
 }
}
function lightCookie(){
 const size=512,c=document.createElement('canvas');c.width=c.height=size
 const ctx=c.getContext('2d'),a=ctx.createImageData(size,size)
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
   const x=i/size-.493,y=j/size-.508,r=2*Math.hypot(x,y),arg=Math.atan2(y,x)
   let d=r*(1+.01*Math.cos(arg*5)+.012*Math.sin(arg*11))
   let value=.05+.94*Math.exp(-d*d*5.35)+.15*Math.exp(-((d-.5)**2)*120)+.12*Math.exp(-((d-.266)**2)*212)
   value*=1+.063*Math.sin(arg*24)+.01*Math.cos(arg*12)+.013*Math.sin(d*170)+.032*Math.random()
   const k=(i+j*size)*4
   a.data[k]=Math.round(value*255);a.data[k+1]=Math.round(value*252);a.data[k+2]=Math.round(value*239)
   a.data[k+3]=255
 }
 ctx.putImageData(a,0,0)
 return new T.CanvasTexture(c)
}
