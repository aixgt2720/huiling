import * as T from 'three'
import {uniform as u} from './light.js'

const vert=`
varying vec2 st;
void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const lightPass=`
uniform sampler2D original;
varying vec2 st;
uniform vec2 pixel;
vec3 highlight(vec2 uv){
  vec3 c=texture2D(original,uv).rgb;
  float w=max(max(c.r,c.g),c.b);
  return min(c,vec3(5.5))*smoothstep(.31,1.81,w);
}
void main(){
  vec2 d=pixel*1.2;
  gl_FragColor=vec4(.25*(highlight(st-d)+highlight(st+d)+highlight(st+vec2(-d.x,d.y))+highlight(st+vec2(d.x,-d.y))),1.);
}
`
const blurPass=`
uniform sampler2D src;
varying vec2 st;
uniform vec2 stepVec;
void main(){
   vec3 a=texture2D(src,st).rgb*.227027;
   a+=(texture2D(src,st+stepVec*1.384615).rgb+texture2D(src,st-stepVec*1.384615).rgb)*.316216;
   a+=(texture2D(src,st+stepVec*3.230769).rgb+texture2D(src,st-stepVec*3.230769).rgb)*.070270;
   gl_FragColor=vec4(a,1.);
}
`

const finish=`
varying vec2 st;
uniform sampler2D original;
uniform sampler2D depth;
uniform sampler2D halo;
uniform sampler2D scatter;
uniform vec2 pixel;
uniform vec2 film;
uniform float clock;
uniform float exposure;
uniform float adrenaline;
uniform float danger;
uniform float hide;
uniform float black;
uniform float low;
uniform vec2 nearFar;
float linearDepth(vec2 uv) {
  float d=texture2D(depth,uv).r;
  return (nearFar.x*nearFar.y)/(nearFar.y-d*(nearFar.y-nearFar.x));
}
vec3 viewSpace(vec2 uv){
  return vec3((uv-.5)*film,-1.)*linearDepth(uv);
}
float occlusion(vec2 uv, float noise) {
   vec3 pos=viewSpace(uv);
   vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
   float radius=clamp(.063/(-pos.z),.003,.055);
   float ao=0.;
   vec2 d=vec2(cos(noise*6.2831),sin(noise*6.2831));
   for(int i=0;i<8;i++) {
     d=mat2(-.73737,.67549,-.67549,-.73737)*d;
     vec3 delta=viewSpace(uv+(d*radius*(.17+float(i)*.115))/film)-pos;
     float len=length(delta)+.00001;
     float v=max(dot(n,delta)/len-.096,0.);
     ao+=v*(1.-smoothstep(.0,.26,len));
   }
   return clamp(1.-.21*ao,.55,1.);
}
float rand(vec2 p){
 return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));
}
float grey(vec3 c){return dot(c,vec3(.2627,.678,.0593));}
vec3 tidy(vec2 uv){
  vec3 m=texture2D(original,uv).rgb;
  vec2 d=pixel*.66;
  vec3 a=texture2D(original,uv-d).rgb,b=texture2D(original,uv+vec2(-d.x,d.y)).rgb;
  vec3 c=texture2D(original,uv+d).rgb,e=texture2D(original,uv+vec2(d.x,-d.y)).rgb;
  float f=grey(m);
  vec4 y=vec4(grey(a),grey(b),grey(c),grey(e));
  float hi=max(max(y.x,y.y),max(y.z,y.w));
  float lo=min(min(y.x,y.y),min(y.z,y.w));
  float edge=smoothstep(.008+hi*.10,.032+hi*.51,hi-lo);
  vec3 adjacent=(a+b+c+e)*.25;
  vec2 dir=vec2(y.x+y.w-y.y-y.z,y.z+y.w-y.x-y.y);
  dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+.02),vec2(-3.),vec2(3.));
  vec3 center=.5*(texture2D(original,uv+dir*pixel*.42).rgb+texture2D(original,uv-dir*pixel*.42).rgb);
  vec3 fixedC=mix(center,adjacent,.205);
  return max(mix(m*1.135-adjacent*.135,fixedC,edge*.76),vec3(0.));
}
vec3 curve(vec3 c) {
 // Luminance-preserving film shoulder with a small blue toe
 c*=1.87;
 vec3 q=(c*(2.26*c+.105))/(c*(2.28*c+.71)+.171);
 return mix(q,c/(c+.69),.277);
}
void main(){
 vec2 uv=st;
 vec2 diff=st-.5;
 float r=dot(diff,diff);
 uv+=diff*r*(.018+adrenaline*.04);
 float n=rand(gl_FragCoord.xy);
 vec3 c=low>.5?texture2D(original,uv).rgb:tidy(uv);
 float ao=low>.5?1.:occlusion(uv,n);
 ao=mix(ao,1.,smoothstep(.26,1.13,grey(c)));
 c*=ao;
 vec2 off=diff*(.002+r*.004+adrenaline*.015);
 c.rb=mix(c.rb,vec2(texture2D(original,uv-off).r,texture2D(original,uv+off).b)*ao,.17+adrenaline*.47);
 c+=texture2D(halo,uv).rgb*.226+texture2D(scatter,uv).rgb;
 c*=max(.25,1.-r*(1.43+danger*.78));
 c+=vec3(.236,.017,.008)*danger*r*r*2.;
 c=curve(c*exposure);
 float l=grey(c);
 c=mix(vec3(l),c,.86);
 c=pow(max(c,vec3(.0)),vec3(1.053,1.044,1.036));
 c+=vec3(.0013,.0024,.0026)*(1.-l);
 c*=1.-hide*.68;
 c=clamp(c,0.,1.);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 gl_FragColor.rgb+=vec3((rand(gl_FragCoord.xy+fract(clock)*164.1)-.5)*.019);
 gl_FragColor.rgb*=1.-black;
}
`
function filter(fragment,uniforms){
 return new T.ShaderMaterial({vertexShader:vert,fragmentShader:fragment,uniforms,depthTest:false,depthWrite:false,transparent:false})
}
export class Finish{
 constructor(r,cam){
   this.r=r
   const type=r.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
   const src=this.src=new T.WebGLRenderTarget(1,1,{type,depthBuffer:true})
   src.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
   const dest=()=>new T.WebGLRenderTarget(1,1,{type,depthBuffer:false})
   this.a=dest();this.b=dest();this.scatter=dest()
   const orig=u(src.texture),pixel=u(new T.Vector2(1,1))
   this.u={original:orig,pixel,halo:u(this.a.texture),scatter:u(this.scatter.texture),depth:u(src.depthTexture),
     clock:u(0),exposure:u(1),adrenaline:u(0),danger:u(0),hide:u(0),low:u(0),black:u(0),
     film:u(new T.Vector2()),nearFar:u(new T.Vector2(cam.near,cam.far))}
   this.lamp=filter(lightPass,{original:orig,pixel})
   this.blur=filter(blurPass,{src:u(this.a.texture),stepVec:u(new T.Vector2())})
   this.view=filter(finish,this.u)
   const tri=new T.BufferGeometry()
   tri.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
   tri.setAttribute('uv',new T.Float32BufferAttribute([0,0,2,0,0,2],2))
   this.mesh=new T.Mesh(tri,this.view);this.mesh.frustumCulled=false
   this.cam=new T.OrthographicCamera(-1,1,1,-1,0,1)
 }
 resize(w,h){
   this.src.setSize(w,h)
   this.u.pixel.value.set(1/w,1/h)
   this.a.setSize(Math.ceil(w/4),Math.ceil(h/4));this.b.setSize(this.a.width,this.a.height)
   this.scatter.setSize(Math.ceil(w*.375),Math.ceil(h*.375))
 }
 pass(mat,target){
   this.mesh.material=mat
   this.r.setRenderTarget(target);this.r.render(this.mesh,this.cam)
 }
 output(cam,air){
   air.size.set(this.scatter.width,this.scatter.height)
   this.r.setRenderTarget(this.scatter)
   this.r.render(air.air,cam)
   const tan=Math.tan(cam.fov*Math.PI/360)
   this.u.film.value.set(tan*2*cam.aspect,tan*2)
   this.pass(this.lamp,this.a)
   let b=this.blur.uniforms
   b.stepVec.value.set(1.43/this.a.width,0)
   b.src.value=this.a.texture;this.pass(this.blur,this.b)
   b.stepVec.value.set(0,1.43/this.a.height)
   b.src.value=this.b.texture;this.pass(this.blur,this.a)
   this.pass(this.view,null)
 }
}
