# YC Studio TODO

一个玻璃质感的桌面待办应用：无边框圆角窗口、四状态任务管理、全套拖拽交互，以及一套"把标签写进标题"的极简任务标记方案。

## 下载安装

前往 [Releases 页面](https://github.com/ycallenchina/yc_studio_todo/releases) Assets里下载最新版本的安装包（文件名中的版本号随发布更新），**无需安装 Node.js 或任何开发环境**：

- **Windows**（Windows 10 / 11，安装器内置 WebView2 运行时检测）：
  ```
  YC.Studio.TODO_版本号_x64-setup.exe
  ```
  双击安装即可使用。

- **macOS**（Apple Silicon，M1 / M2 / M3 / M4）：
  ```
  YC.Studio.TODO_版本号_aarch64.dmg
  ```
  打开后将应用拖入"应用程序"文件夹即可。

> **macOS 用户注意**：安装包未做 Apple 开发者签名，首次打开会被 Gatekeeper 拦截，需要手动放行——右键点击应用选择"打开"，或在"系统设置 → 隐私与安全性"中点击"仍要打开"。

## 功能特性

- **四状态任务管理**：To-do / 进行中 / 已完成 / 已取消，任务在状态间自由流转
- **全套拖拽交互**：列表内排序、拖到页签换状态、拖到垃圾桶删除，拖拽过程中其他任务平滑让位
- **吸收动画**：勾选后钩子逐笔画出，任务以仿 macOS 收纳的动效"吸"进目标页签
- **拖拽新增**：把"Add new todo"按钮拖进列表任意位置，任务就"发"到那里，落地即可编辑
- **标签写在标题里**：`#一对井号#` 包住的文字就是标签，改标题等于增删改标签；颜色也是文本标记（`#内容#y#` 黄、`#g#` 绿、`#r#` 红、`#b#` 蓝、`#p#` 紫）
- **标签按钮**：可改名、可选五色、拖到任务上即打标签
- **双击编辑**：内容长了编辑框自动换行、自动变高
- **休眠模式**：窗口失焦时应用整体变暗、标题闪白动画停止，激活即恢复
- **数据自主**：一键导出 / 导入 JSON，数据保存在本地，不依赖任何服务器

## 技术栈与构建思路

- **前端**：Vite + Vue 3 + TypeScript + Pinia
- **界面**：全部自绘（不依赖 UI 组件库），玻璃质感样式基于 CSS 变量与 `backdrop-filter`
- **拖拽**：列表排序与跨目标放置基于 [SortableJS](https://sortablejs.github.io/Sortable/) 与浏览器原生拖拽
- **数据**：本地存储 + 统一存储接口，读写前后均有校验补全，坏数据自动修复；导出的 JSON 就是完整备份
- **桌面**：Tauri 2 封装，无边框透明窗口，窗口尺寸与框体自适应解耦

数据模型的设计原则是"约定优于配置"：任务的一切信息（标题、状态、标签）都保存在标题文本与少量字段里，不需要数据库，JSON 就是全部状态。

## 本地开发与构建

前提：安装 [Node.js](https://nodejs.org/) 20 或更高版本。

```bash
npm install        # 安装依赖
npm run dev        # 启动浏览器开发预览（热更新）
npm run build      # 类型检查并产出 dist 静态文件
```

自行打包桌面安装包，还需要 [Rust](https://rustup.rs/) 工具链与 Visual Studio C++ 生成工具：

```bash
npm run tauri build   # 产出 exe 与安装器
```

仓库自带的 GitHub Actions 工作流（`.github/workflows/build.yml`）会在每次推送到 main 后自动构建，无需本地安装 Rust。

## 开源协议

本项目采用 [PolyForm Noncommercial 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0) 协议发布：

- **个人使用、学习、修改、非商业分发：免费**，无需任何授权
- **任何商业用途**（销售、收费分发、集成到商业产品等）需联系作者获得书面授权

完整协议文本见 [LICENSE](./LICENSE)。
