# TeleBrief 自查 — 2026-11-24

自查时间：2026-11-24 22:58–（CST）。内部提交目标 11 月 29 日 20:00 CST，官方截止 11 月 30 日 03:59 CST。
本文件只记录实测结果；未做的事写“未做”，不猜。

## 1. 模拟器（本机无头 VM）

状态：**已跑通。**（2026-11-24 23:16 CST 实测）

- 模拟器版本：`@evenrealities/evenhub-simulator` 0.7.3（已装在 `app/node_modules`，含 `sim-linux-x64` 原生二进制），CLI `@evenrealities/evenhub-cli` 0.1.12，SDK `@evenrealities/even_hub_sdk` ^0.0.10。
- 模拟器是 Tauri 桌面程序（WebKitGTK），无头跑需要虚拟显示：本机有 `Xvfb` / `xvfb-run`，可用 `xvfb-run -a` 起。
- 自动化接口（README v0.7.0+）：`--automation-port <端口>`，`GET /api/ping`、`GET /api/screenshot/glasses`（576×288 RGBA PNG）、`GET /api/screenshot/webview`、`GET /api/console`、`POST /api/input`（up/down/click/double_click）。截图与脚本化走这套接口，不用真眼镜。

### 首次启动失败 → 已解决

- 首次启动失败（实测 22:59）：`error while loading shared libraries: libwebkit2gtk-4.1.so.0: cannot open shared object file`。`ldd` 确认缺 3 个系统库：`libwebkit2gtk-4.1.so.0`、`libjavascriptcoregtk-4.1.so.0`、`libsoup-3.0.so.0`。
- 装库过程（本机是 root）：`apt-get update` 默认配置极慢（两个镜像 × 4 套件 × 翻译文件，首次跑了 25 分钟以上未完成，已杀掉）；`/var/lib/apt/lists/` 主目录当时近乎空的（只有 partial/ 里未完成的下载），所以直接 `apt-get install` 报 `Unable to locate package`。改用去翻译的精简更新（`Acquire::Languages=none`，3 分 41 秒拉完 1142 kB，约 5 KB/s，另有一条 `noble-security InRelease` 从 cogentco 取失败的警告，用旧索引顶替，无大碍）后，`apt-cache policy` 见到 `libwebkit2gtk-4.1-0` 候选版 2.52.6；`apt-get install -y libwebkit2gtk-4.1-0 libjavascriptcoregtk-4.1-0 libsoup-3.0-0` 56 秒装完，`ldd` 确认 3 个库齐全。

### 跑通记录（命令与结果）

```bash
# 1. 开发服务器（后台）
cd ~/workspace/goals/ai/even-telebrief/app
npm run dev -- --port 5173 --host 127.0.0.1   # vite 200，283 ms 就绪
# 2. 模拟器（虚拟显示 + 自动化端口 9898，后台）
xvfb-run -a -s "-screen 0 1280x800x24" node \
  node_modules/@evenrealities/evenhub-simulator/bin/index.js \
  http://localhost:5173 --automation-port 9898
# 3. 健康检查
curl http://127.0.0.1:9898/api/ping            # → pong
#    （仅两条无害警告：libEGL DRI3 error，软件渲染兜底）
```

- **S1 摘要屏（种子数据）渲染成功**，截图 `selfcheck-1124/s0-launch.png`：三条聊天（Anna / Studio Ops / Mum）+ `Channels - digests` + 提示 `Tap a chat to open it`，与 `docs/glasses-ui-flow.md` 一致。
- **`POST /api/input {"action":"click"}` → S2 会话屏渲染成功**，截图 `selfcheck-1124/s1-after-click.png`：Anna 的消息 + 提示 `Tap: drafts - Hold: dictate - Swipe dn: skip`。摘要→会话的跳转通了。
- **再点一次 → S3 草稿选择屏渲染成功**，截图 `selfcheck-1124/s2-draftpicker.png`：`(drafts loading...) / Dictate my own / Skip chat`——正好坐实 §3 缺口 2（草稿选择是占位符，点按无反应）。
- 控制台（`GET /api/console`）全程无错误、无未捕获异常，只有桥接日志。点按事件到达时 `sysEvent` 只有 `eventSource: 1`、没有 `eventType`——CLICK_EVENT=0 的官方陷阱已被 `events.ts` 正确处理（点按被识别为点按，不是乱触发）。
- 截图注意点：`/api/screenshot/glasses` 返回的 RGBA 里背景是透明（alpha 0）、字是纯绿不透明；直接看图会以为全屏纯绿，必须先把透明底合成到黑色上才能看清文字。本次截图已按此处理，`-onblack.png` 为合成后版本（2 倍放大）。
- 两个渲染小发现（记下来，11 月 25–27 日打磨时处理）：① S2 上标题和正文连在了一起（`AnnaCan we move…`，`\n` 没换行——`capDisplay` 或文本容器把换行吞了）；② 文本容器模式下 63 字符的摘要行会被折行（首行 `Anna - "Can we move…do.` 折出一个 `..` 残行），原生列表容器接好后应消失。

### 进程现状（自查结束时仍在跑，方便后续接线直接用）

- Vite 开发服务器：`http://127.0.0.1:5173`（日志 `/tmp/telebrief-vite.log`）
- 模拟器：自动化口令 `http://127.0.0.1:9898`（日志 `/tmp/telebrief-sim.log`）
- 停掉方法：`pkill -f "vite.*5173"` 与 `pkill -f evenhub-simulator`（或重启 VM 即清）。

## 2. app.json 网络白名单格式 — 已确认（官方文档原文）

来源（2026-11-24 实读）：
- https://hub.evenrealities.com/docs/ship/packaging （Packaging & Deployment，2026-08-29 版）
- https://hub.evenrealities.com/docs/build/networking （Networking，2026-06-11 版）

确认的格式（不是猜的）：

- `permissions` 是**对象数组**，不是键值映射。每个对象：`name`（必填，取值为 `network` / `location` / `g2-microphone` / `phone-microphone` / `album` / `camera` 之一）、`desc`（必填，人话说明，1–300 字符）、`whitelist`（仅 `network` 有，字符串数组，可选，默认 `[]`）。
- `whitelist` 是一条一个完整 origin：`https://api.example.com` 这种形式；**裸域名和通配符不支持**。生产必须 HTTPS；`http://` 只对本地开发连 LAN 开发服务器有用。
- 两道独立的关：① Even 侧白名单（不在名单里的域名，请求根本发不出去）；② 浏览器 CORS（服务器必须回 `Access-Control-Allow-Origin`，白名单**不是** CORS 绕过）。第三方 API 若改不了 CORS，要走自己控制的代理服务器，再把代理域名写进白名单。
- 只声明实际用的权限；多余的会在审核时被标出来。`min_sdk_version` 必填；`min_app_version` 由 CLI 在打包时按 SDK 版本自动盖章，不用手填。

TeleBrief 需要声明的（按当前代码核对）：

| 权限 | 要不要 | 依据 |
|---|---|---|
| `network`，whitelist = 后端唯一 origin | 要 | 眼镜端唯一的外网目的地就是自家后端（`BACKEND_BASE`）。开发期是 `http://localhost:8787`；生产 origin 待后端部署后才有，届时填完整 `https://…`。Telegram / LLM / STT 都不由眼镜端直连，全部走后端，所以白名单只有这一条。 |
| `g2-microphone` | 要 | 口述用眼镜麦克风：`bridge.audioControl(true)`（`app/src/main.ts` 待接线处）。 |
| `phone-microphone` / `location` / `album` / `camera` | 不要 | 代码里没用到；声明了会被审核标出来。 |

- **本次未改 `app.json`**：生产 origin 尚未确定，现在往里写 `http://localhost:8787` 会变成“上线前必须删掉”的开发条目。等后端部署地址定了再一次性填 `network` + `g2-microphone`。
- 附带发现：模拟器是否强制执行白名单尚未验证（模拟器是开发工具，理论上不强制；11 月 25 日后端联调时实测：白名单为空时从模拟器里 `fetch` 后端，看通不通）。

## 3. S0–S10 对照脚手架 — 缺的实现清单

对照 `docs/glasses-ui-flow.md` 与 `app/src/main.ts`、`render.ts`、`events.ts`、`core/state-machine.ts`（状态机本身完整，13 个状态、17 个事件、转移表齐全；`server/server.ts` 的 7 个端点也都存在：`GET /digest`、`GET /thread/:chatId`、`POST /drafts`、`POST /send`、`POST /stt`、`GET /channels`、`POST /channels/save`）。

渲染与文案：`render.ts` 的 13 个状态文案齐全（S0 启动、S1 摘要、S2 会话、S3 草稿选择、S4 口述、S5 确认、S6 已发送、S7 频道列表、S8 频道简报、S9 空箱、S10 发送失败，外加 `sending`），字符预算（正文 ≤240、列表行 ≤64）与文案与流程文档一致。`draftPickerScreen()`、`channelListScreen()` 两个辅助函数已写好但**从未被调用**。

缺的（按流程顺序，只列清单，未改代码）：

1. **原生列表容器未接线（11 月 24 日计划项，未完成）。**全部界面目前只用一个文本容器（`containerID 1`）渲染，`render.ts` 返回的 `listItems` 在 `main.ts` 里被 `join('\n')` 拼成纯文本。SDK 里有现成的 `ListContainerProperty` / `ListItemContainerProperty`（`CreateStartUpPageContainer.listObject`），但没人调用。影响：列表不能滚动定位、不能点某一行——现在点按只能选中“下一条”，点摘要里第二、第三条聊天会打开错的聊天（`SELECT_CHAT` 不带下标，状态机也没有按下标选聊天的事件）。
2. **S3 草稿选择是空壳。**`render.ts` 只返回占位行 `(drafts loading...)`；`main.ts` 的 thread 点按里 `templateDrafts`、`thread` 都被 `void` 掉，既没调后端 `POST /drafts`，也没用本地模板生成。`draftPicker` 状态在 `onTap` 里**完全没有 case**：在这个界面点按什么都不发生（选草稿、点“Dictate my own”、点“Skip chat”全都不通）。
3. **S4 口述进不去、也录不了音。**长按手势未解码（`events.ts` 没有 long-press 类型；`main.ts` 底部有 TODO，计划 11 月 26 日做）；`bridge.audioControl(true)` 从未被调用，所以即使进了口述界面也不会开始录音（`pcmChunks` 永远是空的）。口述界面本身的渲染与“点按停止→调 `/stt`→进 S5”逻辑已写好，但入口与录音启动都缺。
4. **S1 点“Channels - digests”进不了 S7。**摘要点按无条件派发 `SELECT_CHAT`，`OPEN_CHANNELS` 事件在 `main.ts` 里没有任何触发点。S7 频道列表因此也到不了：`channelList` 状态没有 `onTap` case，频道列表数据（`GET /channels`）从未请求，`channelListScreen()` 未被调用。
5. **S8 频道简报没有数据来源。**渲染函数存在，但 `currentBrief` 在任何地方都未被设置（`SELECT_CHANNEL` 从未派发，`GET /channels` 从未调）。点按保存（`POST /channels/save`）已接线，但保存后没有任何反馈（流程文档要求“提示闪一下”确认保存成功）。
6. **S9 空箱没有出口。**状态机里 `inboxZero` 有 `OPEN_CHANNELS` 转移，但 `main.ts` 在 `inboxZero` 状态下没有任何手势处理（文档说“可从这里开 S7 频道”）。另外 S6 送完后点按派发 `OPEN`，队列耗尽时状态机会走到 `inboxZero`，这条通。
7. **S5 的“Back to drafts”点不到。**确认屏用列表渲染了两行（`Send: …` / `Back to drafts`），但点按处理是无条件发消息——在文本容器拼行模式下，第二行永远选不中；等原生列表接好后才有真选择。
8. **后端联调未做（按计划是 11 月 25 日的事，不是今天的缺口，但列在这里）：**应用启动用的是种子数据（`seedThreads`），`GET /digest` 从未调用；`POST /drafts`、`GET /thread/:chatId`、`GET /channels` 从未调用；`BACKEND_BASE` 仍是写死的 `http://localhost:8787`（`main.ts` 顶部 TODO：改为配对配置）。
9. **构建失败（挡 11 月 27 日打包）。**`npm run build`（`tsc --noEmit && vite build`）在 esbuild 报：`Top-level await is not available in the configured target environment`——`main.ts` 顶部用了顶层 `await waitForEvenAppBridge()`，而 Vite 默认构建目标不支持顶层 await。类型检查（`tsc --noEmit`）本身是过的，所以 11 月 23 日的“tsc 零错误”没发现这个问题。修复方向：加 `vite.config.ts` 设 `build.target: 'esnext'`（或把顶层 await 包进 async 初始化函数）。本次自查未改，待接线时修；修完须重跑 `npm run build` 与 `evenhub pack app.json dist` 验证 `.ehpk` 能出包。

已通的部分（不用再验）：S0 启动文案、S1 摘要渲染（种子数据）、S2 会话渲染与下滑跳过（`scrollBottom` → SKIP）、S5 点按发送（`POST /send`，成功/失败分支齐全）、S6 已发送（点按进下一条/空箱）、S10 发送失败（点按重试、上滑回草稿）、双击任意界面退出（`shutDownPageContainer(1)`，符合平台约定）。

## 4. 未做的事

- 未提交任何东西，未注册任何账号，未碰 token（机器人 token 不在本次自查范围内）。
- 未改任何项目代码；唯一动过的是系统层面的 apt 装库（模拟器运行依赖，见 §1）。
- 后端服务器（`server/server.ts`）本次未启动；`GET /digest` 等端点未联调。
- Vite 开发服务器（:5173）与模拟器（自动化口 :9898）自查结束时仍在跑，见 §1 末尾，供后续接线直接用。
