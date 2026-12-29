import fs from 'node:fs'
const parts=['回铃　·　The Last Bell　 /　第三方素材与开源许可','本作包含原创角色、模型、场景、程序化材质及动画。标题图、题字、底片、特写、照片、窗景由 OpenAI 图像生成工具制作。声音素材由 OpenAI Sound 生成并经过剪辑和混音。内容纯属虚构。','Poly Haven · CC0 1.0 Universal　https://polyhaven.com/license\n'+JSON.parse(fs.readFileSync('src/sources.json','utf8')).map(a=>a.name+' — '+a.authors+'\n'+a.src+'\n'+a.file).join('\n\n')]
for(const [name,file] of [
 ['Three.js','node_modules/three/LICENSE'],['ws','node_modules/ws/LICENSE'],['meshoptimizer','tools/LICENSE-meshoptimizer.md'],
 ['LXGW WenKai TC','public/fonts/OFL-LXGW.txt'],['Noto Serif SC','public/fonts/OFL-NotoSerifSC.txt']
])parts.push(name+'\n\n'+fs.readFileSync(file,'utf8'))
fs.writeFileSync('public/licenses.txt',parts.join('\n\n─────────────────────────────\n\n'))
