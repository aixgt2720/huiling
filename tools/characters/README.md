# 《回铃》角色资产

游戏已带两张 2048 × 2048 的 WebP 图集和一份顶点遮蔽数据。平时运行和打包游戏都用不到本目录。三维造型、服装、毛发、面部、动画和蒙皮在 `src/characters.js` 中生成，不依赖外部人物模型或照片。

在项目根目录运行下列命令可重新制作资产。目录结构为 `tools/characters/`。脚本会替换相应的成品文件。

## 材质

开发时使用 Python 3.13、NumPy 2.6、SciPy 1.18 和 Pillow 13。Pillow 需要支持 WebP 编码。

```sh
python3 tools/characters/materials.py
```

`public/textures/char-fabric.webp` 是 sRGB 基色图。`public/textures/char-surface.webp` 为线性数据图，R、G、B 通道分别记录高度、粗糙度和金属度。两张图采用相同的 UV 布局。

## 顶点遮蔽

变更角色几何、顶点顺序或骨骼结构后，在安装好项目的 Node 依赖和支持 C++20 的编译器后运行。

```sh
node tools/characters/bake.mjs
```

脚本用默认的 `c++` 或环境变量 `CXX` 指定的编译器构建临时工具，在值夜人四个动作和四位队员各两个动作上采样。每个顶点默认采用 192 条射线。预览时可以运行 `node tools/characters/bake.mjs 24`。

`public/models/char-ao.bin` 的小端文件头保存 `CAO1` 和五个 uint32 顶点数，接着是值夜人和四个调查员的逐顶点 uint8 可见度。近景与远景共用同一组顶点属性。若数据缺失或顶点数不一致，角色继续显示并跳过对应的遮蔽处理。
