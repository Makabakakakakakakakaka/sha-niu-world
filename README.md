# 傻妞的世界（sha-niu-world）

一个用 Three.js 做的 2.5D 陪伴小世界：和傻妞住在一起，布置卧室和客厅，
去院子里练招、游泳，在大树下的宝箱里孵化宠物（白泽 / 缸盆小鱼）。

本仓库是这个小世界在 Muse Space（TypeScript web artifact）中的源码快照：

- `client/` — React + three.js 前端：场景（`client/src/game/`）、HUD 与家具编辑器（`client/src/App.tsx`）
- `server/` — 服务端 actions 与世界状态逻辑（布局、数值、宠物、日记事件）
- `drizzle/` — 数据库迁移
- `space.json` / `package.json` / `bunfig.toml` / `tsconfig.base.json` — Space 配置

功能一览：摸头、喂饭、睡觉/叫醒、直接拖拽人物换位置、泳池变鲸鱼、院子练招、
宠物孵化与跟随/待命切换、24 件家具的布置编辑器（搜索、撤销、滚轮 15° 旋转、布局导出）、
ACES 色调映射 + UnrealBloom 辉光渲染、心情/饱食/精力/羁绊数值与家庭日记。

> 注意：本项目运行在 Muse Space 的 artifact 运行时上（`@hatch/space-sdk`），
> 不是一个可独立 `npm run dev` 的通用脚手架；克隆后主要用于阅读、备份与二次开发参考。

## 原项目与署名

本项目按开源项目 [poxiao-12138/dafeiyu-room](https://github.com/poxiao-12138/dafeiyu-room)
（作者：破晓手记）实装，角色与宠物模型直接取自原仓库，部分家具为 Polyfork 模型。
完整署名与许可文本见 [ATTRIBUTION.md](./ATTRIBUTION.md)：

- 原项目代码与作者有权授权的角色资源：MIT License（Copyright © 2026 破晓手记）
- Polyfork 家具网格：CC BY 4.0（逐项署名见 ATTRIBUTION.md）
- three.js：MIT License

## 关于二进制素材（重要）

本次上传通过 GitHub 连接器的文本快照通道完成，该通道只能推送 UTF-8 文本文件，
因此以下二进制素材**没有**包含在本次提交中（源码中的 import 路径保持原样）：

角色/宠物模型（原项目 GLB，本地瘦身版）：

- `client/src/assets/models/dafeiyu.glb`（约 2.3 MB）
- `client/src/assets/models/baize.glb`（约 1.5 MB）
- `client/src/assets/models/fish-bowl.glb`（约 1.5 MB）

Polyfork 家具模型（CC BY 4.0）：

- `client/src/assets/pf/{bed,armchair,roundtable,diningtable,floorlamp,plantbig,plantsmall,storagebox}.glb`（每个 39–78 KB）

图片素材（WebP）：

- `client/src/assets/{room,living,editor}.webp`（原项目截图，用于「关于原项目」面板）
- `client/src/assets/thumbs/{bed,armchair,roundtable,diningtable,floorlamp,plantbig,plantsmall,storagebox}.webp`（Polyfork 官方缩略图）

补齐方法（任选其一）：

1. 在本机克隆本仓库后，把上述文件从本地项目目录拷入对应路径，再用普通 git 推送
   （大文件建议配合 Git LFS）。
2. 通过 GitHub 网页端逐个上传到对应目录。
3. 角色/宠物原始模型可从原项目仓库获取：
   `resources/character/models/` 下的 `Dafeiyu.glb`、`baize.glb`、`fish-bowl.glb`
   （原文件较大：约 25 MB / 17 MB / 22 MB，本项目使用的是裁剪动画片段并把贴图
   降到 1024 WebP 后的瘦身版）；Polyfork 家具在原仓库 `resources/polyfork/` 下。

未上传内容还包括：用户存档数据库（`app.db`）、构建产物、审计截图与内部同步记录
——这些按设计不进入源码仓库，见 `.gitignore`。
