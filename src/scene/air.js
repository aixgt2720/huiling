import * as T from 'three'
import {random,clamp} from '../layout.js'
import {TAU,v} from './builder.js'
export function vignetteTex(solid=false){
 const c=document.createElement('canvas');c.width=c.height=128
 const ctx=c.getContext('2d'),r=ctx.createRadialGradient(64,64,0,64,64,64)
 const stops=solid?[[0,1],[.24,.72],[.53,.37],[.8,.09],[1,0]]:[[0,1],[.063,.79],[.18,.37],[.338,.164],[.59,.076],[.8,.027],[1,0]]
 for(let [stop,a] of stops)r.addColorStop(stop,'rgba(255,255,255,'+a+')')
 ctx.fillStyle=r;ctx.fillRect(0,0,128,128)
 return new T.CanvasTexture(c)
}
function points(scene,b){
 const n=2400,pts=[],rng=random(817),colors=[]
 for(let i=0;i<n;i++){
   let m=rng()
   pts.push(rng()*16-8,rng()*6-3,rng()*16-8)
   colors.push(rng()*.48+.25,rng()*TAU,m*m)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('info',new T.Float32BufferAttribute(colors,3))
 const m=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  uniforms:{time:{value:0},power:{value:0},size:{value:1}},
  vertexShader:`
   uniform float time;
   uniform float power;
   uniform float size;
   attribute vec3 info;
   varying float weight;
   void main(){
     float t=time*.17;
     vec3 p=position+vec3(.26*sin(info.y+t*.37),-t*info.x*.25,.3*cos(info.y+t*.56));
     vec3 rep=vec3(16.,6.,16.);
     p=mod(p-cameraPosition+rep*.5,rep)-rep*.5+cameraPosition;
     vec4 d=viewMatrix*vec4(p,1.);
     vec4 clip=projectionMatrix*d;
     vec2 a=clip.xy/max(clip.w,.01);
     float light=power*max(0.,1.-dot(a,a)*2.8);
     weight=info.z*(.063+light*.4)*smoothstep(.2,.68,-d.z)*(1.-smoothstep(4.5,7.8,-d.z));
     gl_PointSize=size*clamp((2.5+info.z*4.8)/-d.z,1.,7.);
     gl_Position=clip;
   }`,
  fragmentShader:`
   varying float weight;
   void main(){
     vec2 p=gl_PointCoord-.5;
     float a=max(0.,1.-dot(p,p)*4.);
     gl_FragColor=vec4(.86,.89,.79,a*weight);
   }`
 })
 const fog=new T.Points(g,m);fog.frustumCulled=false;scene.add(fog)
 return fog
}
// Low-resolution single-scattering approximation. Read the opaque scene
// depth to fade the forward glow across walls and actor silhouettes.
const depth=`
 uniform sampler2D solid;
 uniform vec2 nearFar;
 uniform vec2 volumeSize;
 float viewDepth(vec2 uv){
   float d=texture2D(solid,uv).r;
   return (nearFar.x*nearFar.y)/(nearFar.y-d*(nearFar.y-nearFar.x));
 }
`
function shine(scene,b,tex,depthUniforms){
 const ps=[],uvs=[],lights=[],colors=[],ids=[]
 let i=0
 for(let h of b.halos){
    const c=new T.Color(h.tint)
    for(const [x,y] of [[0,0],[1,0],[1,1],[0,1]]){
       ps.push(h.x,h.y,h.z);uvs.push(x,y);colors.push(c.r,c.g,c.b)
       lights.push(h.scale,h.alpha,h.dir?.[0]||0,h.dir?.[1]||0)
    }
    ids.push(i,i+1,i+2,i,i+2,i+3)
    i+=4
 }
 const g=new T.BufferGeometry().setIndex(ids)
 g.setAttribute('position',new T.Float32BufferAttribute(ps,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
 g.setAttribute('lamp',new T.Float32BufferAttribute(lights,4))
 g.setAttribute('tint',new T.Float32BufferAttribute(colors,3))
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,
   uniforms:{...depthUniforms,stamp:{value:tex},gain:{value:1},clock:{value:0}},
   vertexShader:depth+`
    attribute vec4 lamp;
    attribute vec3 tint;
    varying vec4 vCol;
    varying vec2 st;
    varying vec2 lampDistance;
    uniform float gain;
    uniform float clock;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      float a=smoothstep(.25,1.2,-mv.z);
      vec2 d=cameraPosition.xz-position.xz;
      if(length(lamp.zw)>.1)a*=smoothstep(-.05,.39,dot(normalize(d),lamp.zw));
      a*=mix(gain,.86+.14*sin(clock*3.1+2.*position.z),max(.0,tint.r-tint.g));
      vec4 center=projectionMatrix*mv;
      vec2 uv0=.5+.5*center.xy/max(.01,center.w);
      float barrier=viewDepth(clamp(uv0,vec2(.001),vec2(.999)))+mv.z;
      float rim=min(min(uv0.x,1.-uv0.x),min(uv0.y,1.-uv0.y));
      float fade=smoothstep(-.16-.137*lamp.x,-.087,barrier);
      a*=mix(.83,fade,smoothstep(-.064,.04,rim));
      lampDistance=vec2(-mv.z,max(.16,lamp.x*.32));
      mv.xy+=(uv-.5)*lamp.x;
      st=uv;
      vCol=vec4(tint,a*lamp.y);
      gl_Position=projectionMatrix*mv;
    }`,
   fragmentShader:depth+`
     varying vec2 st;varying vec4 vCol;uniform sampler2D stamp;
     varying vec2 lampDistance;
     void main(){
       float d=viewDepth(gl_FragCoord.xy/volumeSize)-lampDistance.x;
       float light=smoothstep(-lampDistance.y,.024,d);
       gl_FragColor=vec4(vCol.rgb,light*vCol.a*texture2D(stamp,st).a);
     }
   `
 })
 const m=new T.Mesh(g,mat);m.frustumCulled=false;m.renderOrder=3;scene.add(m)
 return mat
}
// Faint bands from exterior windows and blinds. They fade out when viewed in profile.
function shafts(scene,b,depthUniforms){
 const pos=[],uv=[],idx=[],rng=random(213)
 for(const {x,y,z,w,nX,nZ} of b.rays){
    for(let j=0;j<5;j++){
      const dy=j*.22-.48,offset=rng()*.16,span=w*.63
      const k=pos.length/3
      for(const [sx,sy] of [[-1,0],[1,0],[1,1],[-1,1]]){
        const side=span*sx*(.74+sy*.53)+offset+.24*sy,deep=4.11*sy
        pos.push(x+deep*nX+nZ*side,y+dy-1.83*sy,z+deep*nZ-nX*side)
        uv.push(sx,sy)
      }
      idx.push(k,k+1,k+2,k,k+2,k+3)
    }
 }
 const g=new T.BufferGeometry().setIndex(idx)
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,side:T.DoubleSide,blending:T.AdditiveBlending,
  uniforms:{...depthUniforms,glow:{value:1}},
  vertexShader:`varying vec2 st;varying vec3 q;void main(){
    st=uv;q=(modelViewMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*vec4(q,1.);
  }`,
  fragmentShader:depth+`varying vec2 st;varying vec3 q;uniform float glow;
  void main(){
    vec3 n=normalize(cross(dFdx(q),dFdy(q)));
    float side=abs(dot(n,normalize(q)));
    float w=(1.-smoothstep(.21,1.,abs(st.x)))*(1.-smoothstep(.0,1.,st.y));
    float a=w*smoothstep(.0,.42,side)*smoothstep(.2,1.,-q.z);
    a*=smoothstep(.014,.56,viewDepth(gl_FragCoord.xy/volumeSize)+q.z);
    gl_FragColor=vec4(.54,.81,.94,.0142*glow*a);
  }`})
 m.forceSinglePass=true
 scene.add(new T.Mesh(g,m))
 return m
}
// A bounded cone of suspended dust, integrated only up to the scene
// depth. It falls away with radius instead of drawing an opaque wedge.
function projection(scene,u){
  const mat=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,transparent:true,
    uniforms:{...u,intensity:{value:0},clock:{value:0}},
    vertexShader:`varying vec3 rayEnd;
      void main(){
        rayEnd=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(rayEnd,1.);
      }`,
    fragmentShader:depth+`varying vec3 rayEnd;
    uniform float intensity;
    uniform float clock;
    void main(){
      vec3 q=rayEnd-cameraPosition;
      float D=viewDepth(gl_FragCoord.xy/volumeSize);
      float span=clamp(D/max(.02,-(viewMatrix*vec4(q,0.)).z),0.,1.);
      vec3 stepRay=q*span/19.;
      vec3 p=cameraPosition+stepRay*.5;
      float light=0.;
      for(int i=0;i<19;i++){
        float x=-27.52-p.x;
        float diameter=.06+max(x,0.)*.086;
        vec2 offset=vec2(p.y-1.288-.022*x,p.z*.712)/diameter;
        float field=exp(-dot(offset,offset)*2.83);
        float striation=.92+.073*sin(28.*offset.y+clock*.13)+.035*cos(19.*offset.x);
        light+=striation*field*smoothstep(-.03,.21,x)*(1.-smoothstep(13.23,14.21,x))/(1.+diameter*diameter);
        p+=stepRay;
      }
      vec3 scattering=vec3(.91,.908,.814)*light*length(stepRay)*intensity*.047;
      gl_FragColor=vec4(scattering,1.);
    }`
  })
  const cone=new T.Mesh(new T.BoxGeometry(14.49,3.13,4.4),mat)
  cone.position.set(-34.588,1.552,0)
  cone.visible=false;scene.add(cone)
  return cone
}
export class Air{
 constructor(scene,b,finish){
   this.air=new T.Scene()
   const u={nearFar:finish.u.nearFar,solid:finish.u.depth,volumeSize:{value:new T.Vector2()}}
   this.volume=projection(this.air,u);this.projector=b.night.lantern
   this.size=u.volumeSize.value
   this.tex=vignetteTex()
   this.dust=points(scene,b)
   this.lamps=shine(this.air,b,this.tex,u)
   this.shafts=shafts(this.air,b,u)
   this.soft=vignetteTex(true)
 }
 contact(parent,r){
   const mat=new T.MeshBasicMaterial({map:this.soft,color:0x000000,transparent:true,opacity:.79,depthWrite:false})
   const m=new T.Mesh(new T.PlaneGeometry(r,r*.87),mat)
   m.rotation.x=-Math.PI*.5
   m.position.y=.014;parent.add(m)
   return m
 }
 update(t,intensity,bias,lightning,height,low){
   const u=this.dust.material.uniforms
   u.time.value=t;u.power.value=intensity;u.size.value=height/880
   this.dust.visible=!low
   this.volume.visible=this.projector.visible
   if(this.volume.visible){const v=this.volume.material.uniforms;v.clock.value=t;v.intensity.value=this.projector.strength}
   this.lamps.uniforms.gain.value=bias
   this.lamps.uniforms.clock.value=t
   this.shafts.uniforms.glow.value=(1+lightning*3)*(low?.54:1)
 }
}
