import * as T from 'three'
import {fileURL,trackMap} from '../assets.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {preloadProps} from '../props.js'
import {preloadCharacters} from '../characters.js'

const MAPS={
 tile:[1,1],chalk:[1,1],damp:[1],brick:[1],wood:[1],iron:[1],
 planks:[],rust:[],paint:[],lino:[1,1]
}
const MODELS='alarm bag bedframe board box chest clock crutch fixture gen kit radio scope tape telephone tools torch tv wheel'.split(' ')
export const SURF={
 // albedo, base color, roughness, metal, normal strength
 floor:['tile',0xc8cbc2,.58,.03,.95], linoleum:['lino',0x777c73,.63,.016,1.15],
 plaster:['chalk',0xdcdccc,.85,0,1.06], mildew:['damp',0xbebeb3,.92,0,1.19], brick:['brick',0xb6aa92,.96,0,1.14],
 ceiling:['damp',0x8a8e83,.95,0,.74], green:['chalk',0x517f73,.65,.03,1.07],
 burgundy:['damp',0x913830,.78,0,.78],steelBlue:['iron',0x4d8880,.45,.29],enamel:['paint',0x95ad9e,.36,.22],pool:['tile',0x235050,.20,.16,.42],
 tilewall:['tile',0x709688,.43,.025,.79], trim:['wood',0x606454,.55,0,.72],
 wood:['wood',0xc1ab87,.74,0,.89], door:['wood',0xaca78d,.61,0,.82],
 oak:['planks',0xb39671,.55], shelf:['planks',0x775f47,.59],
 iron:['iron',0x879381,.56,.52], metal:['iron',0xb6a077,.4,.4], rust:['rust',0x735538,.64,.45],
 black:['iron',0x282a28,.48,.39],brass:['rust',0xc5944f,.38,.52],
 red:['iron',0x952c21,.48,.32],grey:['paint',0xc2bca8,.78],tin:['paint',0x687573,.4,.64],
 paper:['damp',0xdbc597,.95],cloth:['damp',0xd9d8bf,.94,0,.55],
 gauze:['paint',0x8a9480,.88],cord:['iron',0xb8291c,.43,.1],
 plain:[null,0xaaaaaa,.7],pvc:[null,0xcdd7cf,.43,.12],nickel:[null,0x858c82,.29,.68]
}
export function normalizedTemplate(root){
 let b=new T.Box3().setFromObject(root,true),ctr=b.getCenter(new T.Vector3())
 root.position.set(-ctr.x,-b.min.y,-ctr.z)
 const o=new T.Group();o.add(root)
 root.traverse(m=>{
   if(!m.isMesh)return
   const t=m.material
   t.side=T.FrontSide
   if(t.name?.toLowerCase().includes('glass')){
     t.transparent=true;t.opacity=.19;t.depthWrite=false
     t.transmission=0
   }
   if(t.metalnessMap){
     t.metalness=Math.min(.72,t.metalness??1)
     t.roughness=Math.max(.5,t.roughness)
   }
   for(const map of [t.map,t.roughnessMap,t.normalMap])if(map)map.anisotropy=4
 })
 return o
}
export async function assetBundle(onProgress=()=>{},offline=null){
 const tex={},models={},materials={}
 const load=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
 if(offline)load.register(parser=>{parser.loadTextureImage=()=>Promise.resolve(null);return {name:'offline'}})
 const Tloader=new T.TextureLoader(),jobs=[]
 const image=(key,file,srgb=true,wrap=true)=>{
   jobs.push(async()=>{
     const t=await Tloader.loadAsync(fileURL(file))
     if(srgb)t.colorSpace=T.SRGBColorSpace
     if(wrap){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4}
     else t.anisotropy=1
     tex[key]=trackMap(file,t)
   })
 }
 if(!offline){
   for(const [name,maps] of Object.entries(MAPS)){
     image(name,'textures/'+name+'.webp')
     if(maps[0])image(name+'N','textures/'+name+'-n.webp',false)
     if(maps[1])image(name+'R','textures/'+name+'-r.webp',false)
   }
   for(const pic of ['film','photo','storm'])image(pic,'art/'+pic+'.webp',true,false)
   jobs.push(preloadCharacters,preloadProps)
   for(const key of ['light','volume'])image(key,'textures/'+key+'.webp',false,false)
   jobs.push(()=>document.fonts.load('600 400px HuiSong','槐安疗养院'))
   jobs.push(()=>document.fonts.load('normal 24px WenKai','槐安疗养院'))
 }
 for(const k of MODELS){
   jobs.push(async()=>{
     const file='models/'+k+'.glb'
     const glb=offline?await load.parseAsync(offline(file),''):await load.loadAsync(fileURL(file))
     models[k]=normalizedTemplate(glb.scene)
   })
 }
 let n=jobs.length,done=0
 async function pump(){
   let job
   while((job=jobs.shift())){
     await job();onProgress(++done/n)
   }
 }
 await Promise.all(Array.from({length:offline?1:7},pump))
 for(const [name,[key,tint,rough,metal=0,nScale=.9]] of Object.entries(SURF)){
   let col=new T.Color(tint)
   const m=new T.MeshStandardMaterial({name,color:col,roughness:rough,metalness:metal})
   if(tex[key]){
     m.map=tex[key]
     if(tex[key+'N'])m.normalMap=tex[key+'N']
     if(tex[key+'R'])m.roughnessMap=tex[key+'R']
     m.normalScale.set(nScale,nScale)
   }
   if(key==='iron'){
      // A green/olive worn paint scan supplies wear but must not dominate hue.
      m.color.multiplyScalar(3.05)
   }
   materials[name]=m
 }
 if(!offline){
   for(const key of ['light','volume']){
     tex[key].flipY=false;tex[key].minFilter=tex[key].magFilter=T.LinearFilter
     tex[key].generateMipmaps=false;tex[key].needsUpdate=true
   }
   const rain=materials.rain=new T.MeshBasicMaterial({name:'rainGlass',map:tex.storm,color:0xb5d1d1,fog:true})
   rain.side=T.DoubleSide
   materials.xray=new T.MeshBasicMaterial({map:tex.film,color:0xbed7d7})
   materials.photo=new T.MeshStandardMaterial({map:tex.photo,roughness:.84})
 }else materials.rain=materials.xray=materials.photo=materials.plain
 for(const [name,c,intensity] of [['lampWhite',0xcef6eb,1.68],['lampWarm',0xffba6b,2.47],['lampRed',0xff2514,3.5],['lampGreen',0x78e9a7,1.48],['lampOff',0x2e2420,.38],['lcd',0x5cac99,.72],['dark',0x0b0d0c,.42]]){
   materials[name]=new T.MeshBasicMaterial({name,color:new T.Color(c).multiplyScalar(intensity)})
 }
 materials.frost=new T.MeshStandardMaterial({color:0x859895,transparent:true,opacity:.18,side:T.DoubleSide,depthWrite:false,roughness:.33,metalness:.15})
 materials.burgundy.side=T.DoubleSide
 materials.tattered=materials.cloth.clone();materials.tattered.side=T.DoubleSide
 return {tex,materials,models,offline:!!offline}
}
