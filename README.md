# 回铃 · The Last Bell

**[在线试玩](https://yoxi.aiyoxi.cn/huiling4/)**　·　1–4 人合作逃生　·　电脑与手机浏览器均可游玩

十年前，槐安疗养院停了电话。今晚，二楼又有人按响了床头铃。

你和同伴得从病历、胶片和来电中找出线索，打开门厅的铁闸。有人被抓走后，队友可以回去解开束带。第一声警铃响起时，她也会往那张椅子跑。

| 第一章 · 回铃 | 第二章 · 沉水 | 第三章 · 空场 | 第四章 · 零号线 |
| :---: | :---: | :---: | :---: |
| ![住院部的值夜护士](public/art/shift1.webp) | ![水疗楼的浴池](public/art/shift2.webp) | ![旧礼堂的座位](public/art/shift3.webp) | ![总机接线板](public/art/shift4.webp) |
| 住院部 | 东翼水疗楼 | 西翼旧礼堂 | 全院总机 |

## 开始游戏

- **单人游玩**　打开[网页版](https://yoxi.aiyoxi.cn/huiling4/)，选「单人游戏」→ 章节与难度 →「进入疗养院」。第一次玩可开启「引导模式」，画面会显示下一步和路线。
- **邀请朋友**　房主选「多人联机」，填写昵称、选章节，按需打开全队引导，再点「创建房间」。把六位房间码发给朋友。其他人打开同一网址，在「多人联机」输入房间码加入，点「准备就绪」。房主等全员准备后点「开始游戏」。
- **中途回来**　参加过本局并已开局的玩家，可以用原设备和原浏览器回到同一网址，点「继续游戏」从离开的位置接着玩。全部队员离开后，服务器会暂停对局并保留 30 分钟。房间状态保存在内存中，服务重启或对局结束后失效。

游戏含突然惊吓、闪光和追逐，可在设置中减弱刺激。建议使用支持 WebGL 2 的浏览器并开启硬件加速。

## 本地运行

需要 **Node.js 22.12.0 或更高版本**、npm 和 Git。也可以用 GitHub 的 **Code → Download ZIP** 下载并解压，然后在含有 `package.json` 的目录中从 `npm ci` 开始。

```sh
git clone https://github.com/2720864541/huiling.git
cd huiling
npm ci
npm run dev
```

打开 [http://127.0.0.1:5168/](http://127.0.0.1:5168/)。若端口已被占用，以终端打印的地址为准。开发服务器同时提供网页和联机服务，单机测试联机时可用两个独立浏览器配置文件分别创建和加入房间。

### 运行构建后的版本

```sh
npm test
npm run build
npm start
```

访问 [http://127.0.0.1:18473/](http://127.0.0.1:18473/)。Node.js 会提供 `dist/` 中的网页和资源、`/socket` 联机服务及 [`/health`](http://127.0.0.1:18473/health) 健康检查。修改前端代码后重新构建即可。按 `Ctrl+C` 停止服务。

### 同一局域网联机

先执行 `npm run build`。若已有本地服务，先按 `Ctrl+C` 停止，再选用所在系统的命令启动服务。

**macOS / Linux**

```sh
HOST=0.0.0.0 npm start
```

**Windows PowerShell**

```powershell
$env:HOST = "0.0.0.0"
npm start
```

同一网络中的玩家都访问运行服务的电脑的局域网地址，例如 `http://192.168.1.20:18473/`。把示例中的 IP 换成自己的地址。手机上的 `127.0.0.1` 指向手机自身。自建服务和公开试玩站的房间相互独立。

### 部署到自己的域名

建议用一个 Node 进程运行本项目，反向代理把网页和 WebSocket 都转到同一实例。只有静态文件时可以单人游玩，多人房间还需要运行 `server/index.js`。

| 环境变量 | 默认值 | 用途 |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | 服务监听地址 |
| `PORT` | `18473` | 网页和 WebSocket 共用端口 |
| `ORIGINS` | 空 | 默认校验页面和服务的主机及端口。如需指定来源，填入形如 `https://game.example.com` 的地址，多个来源用英文逗号分隔，末尾不加斜杠。 |
| `ONLY_SOCKET` | `0` | 设为 `1` 时，由其他服务器托管 `dist/`，本进程只提供联机和健康检查。 |
| `TRUST_PROXY` | `0` | 仅在可信代理覆盖 `X-Real-IP` 且外部无法绕过代理直连时设为 `1`。 |

若要部署在子目录，保留网址末尾的斜杠。以 `/game/` 为例，下面的片段放在已配置 HTTPS 的 Nginx `server` 块内，配合默认的 `npm start` 使用。

```nginx
location = /game {
    return 308 /game/;
}

location = /game/socket {
    proxy_pass http://127.0.0.1:18473/socket;
    proxy_http_version 1.1;
    proxy_set_header Host $http_host;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_read_timeout 90s;
}

location /game/ {
    proxy_pass http://127.0.0.1:18473/;
    proxy_set_header Host $http_host;
}
```

浏览器会按页面地址连接 `/game/socket`，代理转发至 Node 的 `/socket`。如果首页能打开却不能创建房间，请检查 WebSocket 请求是否返回 `101`，以及代理和 `ORIGINS` 是否匹配。

## 常用操作

| 操作 | 电脑 |
| --- | --- |
| 移动、观察 | WASD、鼠标或方向键 |
| 疾跑、蹲行 | Shift、C 或 Ctrl |
| 交互、拾取、挣脱 | E |
| 救援 | 对准被困同伴，按住 E，指针进入红区时松开，依次解开三道扣 |
| 随手关门 | 靠近已打开的门，按鼠标右键 |
| 开关手电 | F |
| 使用随身道具、投出弹珠 | R、Q |
| 标记或求救 | G |
| 地图、笔记、值班手册 | M、Tab 或 J、H |
| 全屏、暂停 | V 或 Alt+Enter、P 或 Esc |

手机建议横屏。默认左侧摇杆移动，右侧滑动观察，手掌按钮交互，点道具图标使用。设置中可切换左右手布局。

## 源码导航

| 位置 | 内容 |
| --- | --- |
| [src/game.js](src/game.js) · [src/room.js](src/room.js) | 对局模拟、追逐、救援、房间和重连 |
| [src/chapters.js](src/chapters.js) · [src/cases.js](src/cases.js) | 四章剧情、证据与谜题规则，含剧透 |
| [src/scene/](src/scene/) · [src/stage.js](src/stage.js) · [src/characters.js](src/characters.js) | 建筑、光照、场景渲染与角色 |
| [src/control.js](src/control.js) · [src/shell.js](src/shell.js) · [src/guide.js](src/guide.js) | 键鼠、触屏、界面与引导 |
| [src/link.js](src/link.js) · [server/](server/) | WebSocket 客户端与 Node.js 服务端 |
| [public/](public/) · [tools/](tools/) | 模型、材质、声音、字体和资源制作工具 |
| [tests/](tests/) | 游戏规则、四人联机、断线返回和道具测试 |

运行时资源已随源码提供，正常构建无需重新烘焙。第三方素材、字体和依赖的来源及许可见 [public/licenses.txt](public/licenses.txt)。角色资源制作流程见 [tools/characters/README.md](tools/characters/README.md)。
