# 🎄 圣诞树试衣间 · Christmas Try-On

把 17 套节日穿搭挂上圣诞树。挥手转树，捏住一张卡片再松开，就能在镜子里试穿。没有摄像头也可以用鼠标、触屏和方向键逛衣橱。

A gesture-controlled Christmas wardrobe built with Next.js, Canvas and MediaPipe. Browse without a camera, try a local overlay without an API key, or opt in to live AI rendering with your own TryItOn account.

![开源版实机画面，金色光带绕成圣诞树，树上挂着插画穿搭卡片](docs/tree.png)

## [直接玩网页版](https://lainshao.github.io/christmas-try-on/)

手机和电脑都能打开。滑动转树，点卡片或「抽一套穿搭」看插画和祝福。可在卡片页点「用相机试穿」，也可以先在树下点「开启手势选衣」。相机和识别模型按需启动，画面在浏览器内处理。返回树页会停止本次试穿和手势。拒绝相机权限也能继续抽签、换款。

**网页只提供本机二维贴图，无需登录或 API 密钥，不消耗 TryItOn 积分。** 初次使用相机时需要下载识别模型，建议使用较新的系统浏览器。想启用付费 AI 试穿，请按下面的步骤在本机运行源码，使用你自己的账户。

## 先在本机跑起来

准备 [Node.js](https://nodejs.org/) 24 或以上版本和 [pnpm](https://pnpm.io/installation) 11。推荐使用桌面版 Chrome，首次安装需要联网。

```sh
git clone https://github.com/lainshao/christmas-try-on.git
cd christmas-try-on
pnpm install --frozen-lockfile
pnpm setup:vision
pnpm dev
```

打开 [本机试衣间](http://127.0.0.1:3216/)。首页和 [/tree](http://127.0.0.1:3216/tree) 是同一个入口。**默认本地模式，无需注册、填密钥或充值。** 刚打开页面时不会请求摄像头权限。

只想看开场和转树，可以跳过 `pnpm setup:vision`。要试穿或用手势时，先运行这条命令再刷新页面。它会从 Google 下载约 14 MB 的模型，获取 MediaPipe 的许可文本，并从已安装的依赖中复制浏览器运行文件。重复运行会校验和复用已有文件。

## 怎么玩

| 想做什么 | 用手势 | 用鼠标、触屏或键盘 |
| --- | --- | --- |
| 旋转圣诞树 | 点“开启手势选衣”，张开手掌左右移动 | 左右拖动，或按 ← / → |
| 选一件衣服 | 食指对准卡片，捏合后松开 | 点卡片 |
| 换一套 | 在试衣镜前张开手掌，向左挥看下一套 | 点缩略图、左右滑动或按 ← / → |
| 重播开场 | 双手在胸前同时向两侧拨开 | 树亮起后按 R，空格跳过开场 |
| 停止拍摄 | 点“关闭手势” | 按 Esc，或切到其他标签页 |

本地试衣会用肩膀、手臂和髋部的位置把二维衣服叠到画面上。正对镜头，让双肩和腰部入镜。原衣可能露在外面，效果只能用来预览颜色和搭配。系统开启“减少动态效果”时会直接显示亮起的树。

## 摄像头、隐私和费用

- **看树时**，衣服插画从本机读取。点选卡片或开启手势才申请摄像头，无需麦克风。
- **本地试衣时**，手势、姿态和贴图在浏览器内处理。若进镜前开着手势，返回树页后会保留手势识别。按 Esc 可关闭摄像头。
- **云端试衣时**，启用云端模式后选衣会查询积分。等你点击开始，或在手势开启时比 OK 保持 1 秒，应用才会发送服装参考图、创建试穿会话并向 TryItOn 及其视频服务发送摄像头画面，画面包含周围环境。试穿期间也会准备相邻款式。请先确认画面里的人都同意，并留意[视频隐私说明](https://docs.tryiton.now/docs/guides/live-tryon-camera-privacy)和[积分计费规则](https://docs.tryiton.now/docs/concepts/live-tryon-billing)。
- **结束云端试衣时**，返回树页会关闭本次视频连接并释放摄像头。切到后台会退出试衣并切回本地模式。实际消费以服务商账单为准。

### 可选的云端配置

1. 在 [TryItOn 开发者页面](https://tryiton.now/app/developer)获取自己的 API 密钥。将 [.env.example](.env.example) 复制为 `.env.local`，在里面填写 `TRYITON_API_KEY`。已有配置时只补这一项。密钥仅放在服务端，不要加 `NEXT_PUBLIC_` 前缀、提交文件或贴进 Issue。
2. 重启服务，点“云端试穿”，阅读提示后点“启用云端模式”。配置了密钥也不会自动切到云端。
3. 选衣、入镜并确认开始。没有密钥或积分不足时，返回树页继续用本地模式。[官方实时试穿文档](https://docs.tryiton.now/docs/guides/live-tryon-quickstart)说明了服务端密钥和浏览器临时会话的分工。

**这个项目面向本机单人使用。** 启动命令只监听 `127.0.0.1`。不要把带密钥的服务通过端口映射或反向代理开放给其他人。多人部署前还需要身份验证、会话隔离、费用限额和请求频率限制。

## 构建独立的公开体验版

[网页入口](demo/entry.tsx)与[本机版](app/tree/page.tsx)共用[圣诞树](app/tree/Tree.tsx)。安装依赖后可单独构建以下两个目录。

- `pnpm build:demo` 输出到 `out/web/`，包含页面、插画和手势及姿态识别文件。将该目录作为静态网站根目录，用 HTTPS 访问。仓库的 [Pages 工作流](.github/workflows/pages.yml)只允许手动从 main 发布该目录，无需设置任何试穿服务密钥。
- `pnpm build:mini` 输出到 `out/mini/`，适合打包为「圣诞穿搭签」。保留触屏转树、抽签、换装卡和祝福，移除了相机、联网请求与 WebAssembly。发布到小红书前还需按[平台开发指南](https://miniapp-sandbox.xiaohongshu.com/minitool/guide)用当前上传页口令校验，在模拟器与真机预览并提交审核。

构建脚本只收录列出的静态资源，发现多余文件时会停止。每次仅发布对应目录内的文件，保留许可说明。不要上传项目根目录或 `.env.local`。

## 怎么换成自己的衣服

开源版用原创插画替代录制版里的品牌商品照。17 张主图中有 5 套组合装，各有两张独立的单件图。

- [lib/products.ts](lib/products.ts) 管理款式、卡片顺序和试穿描述。前三层共 17 个挂点，顺序对应 [lib/tree-rotation.ts](lib/tree-rotation.ts)。
- [public/products](public/products) 存放 900 × 1200 的 WebP。替换时保留文件名和尺寸，只使用有权使用的图片。组合装还要分别提供 `-base.webp` 和 `-extra.webp`。换图后重启服务以清空试穿缓存。
- [lib/local-fit.ts](lib/local-fit.ts) 定义轮廓和对齐位置。只换照片时，本地贴图仍会沿原轮廓裁切。想保留贴合效果，可以直接改[绘图脚本](scripts/draw-wardrobe.mjs)里的颜色或图案，再运行 `node scripts/draw-wardrobe.mjs`。**这条命令会重写示例图**，请先备份自己替换的图片。

## 检查和排错

```sh
pnpm test
pnpm typecheck
pnpm build
pnpm start
```

测试用模拟响应覆盖云端流程，不消耗积分。运行生产版前先停止占用同一端口的开发服务。

- **模型下载失败**。检查能否访问 Google Storage 和 GitHub Raw。也可以将另一台已完成配置的电脑上的 `public/hand/` 目录拷到本机，然后重新执行 `pnpm setup:vision`。可用 `VISION_ASSET_DIR` 指向离线副本。脚本会核对[版本与校验值](scripts/setup-vision.mjs)。
- **摄像头没画面**。检查系统与浏览器权限，确认从本机地址访问。试衣镜左上角可以切换摄像头。
- **端口已占用**。可用 `pnpm exec next dev --webpack --hostname 127.0.0.1 --port 3217`，再打开 [3217 端口](http://127.0.0.1:3217/)。
- **反馈问题**。请在 [Issues](https://github.com/lainshao/christmas-try-on/issues) 写明设备、浏览器、使用模式和复现步骤。请隐去密钥、会话信息与个人影像。

## 许可和致谢

本项目的代码和示例插画采用 [MIT 许可](LICENSE)。项目起步于 [Decart 电商试穿示例](https://github.com/DecartAI/tryon-examples/tree/main/examples/ecommerce)。依赖、另行下载的模型和第三方服务各自适用其许可或条款，详见[第三方说明](THIRD_PARTY_NOTICES.md)。
