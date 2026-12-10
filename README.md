# LunaTOC

LunaTOC 是适用于 Chrome 和 Edge 的开源浏览器扩展，为 ChatGPT 与 Gemini 的长对话提供提问目录和回答标题导航。目录随当前页面内容更新，方便快速找到问题、查看回答结构并跳转到目标位置。两种网站使用一致的目录界面和操作方式。

## 对话导航

- **提问目录**：自动整理当前会话中已显示的用户提问，点击即可跳转，滚动时高亮当前位置。
- **回答标题**：提取已加载回答中的一级至三级标题，可展开、收起并直接定位章节。
- **目录搜索**：按关键词查找当前会话中的提问。
- **ChatGPT 分支识别**：根据消息关系显示当前活动分支，适配长对话和虚拟滚动。

## ChatGPT 专属功能

- **目录别名**：为提问设置本地显示名称，不修改原始消息。
- **Tips 提示词库**：添加、编辑、搜索、排序、预览和复制提示词，支持 Markdown 导入与导出；在输入框中输入 `#` 或 `//` 可快速调用，也可从目录右键菜单保存提问。
- **账号与数据**：按 ChatGPT 账号隔离 Tips、别名和偏好；支持 JSON 本地备份与恢复。可主动开启 LunaTOC 云同步，在已绑定的 ChatGPT 账号之间同步 Tips、别名及主题与布局偏好。
- **阅读优化**：可分别开启或关闭 Markdown 粗体显示修复、分析区块隐藏及兼容性警告。

## 安装

1. 从 [最新正式版](https://github.com/PyRookie1/LunaTOC/releases/latest) 下载 ZIP 扩展安装包并解压。
2. 在 Chrome 打开 `chrome://extensions/`，或在 Edge 打开 `edge://extensions/`，启用“开发者模式”。
3. 点击“加载已解压的扩展程序”，选择解压后的扩展文件夹。
4. 打开或刷新 [ChatGPT](https://chatgpt.com/) 或 [Gemini](https://gemini.google.com/app)，即可使用目录。

## 支持范围

- 支持 Chrome 和 Edge，采用 Manifest V3。ChatGPT 页面包括 `chatgpt.com` 和 `chat.openai.com`；Gemini 目录适用于 `gemini.google.com/app`。
- Gemini 的提问目录、搜索及回答标题导航基于当前页面已渲染的内容；历史消息或标题需要在页面加载后才会出现在目录中。
- ChatGPT 的目录与阅读优化依赖其页面结构和会话接口。网站更新后，扩展可能需要相应适配。
- 云同步仅适用于主动开启并完成绑定的 ChatGPT 账号；Gemini 对话不参与 Tips、别名或云同步。详见 [云同步说明](docs/FIREBASE_SYNC.md)。

## 隐私

目录在浏览器中根据页面内容生成。扩展数据默认保存在本地，不包含行为遥测或广告追踪。只有主动启用云同步后，已绑定 ChatGPT 账号的指定数据才会上传至 LunaTOC 维护者管理的 Firebase 项目。详见 [隐私说明](PRIVACY.md)。

## 许可与来源

LunaTOC 独立维护。仓库中的部分实现来源于 [Leo7805/luna-toc](https://github.com/Leo7805/luna-toc)，依照 MIT 许可保留原有版权与许可通知。第三方组件许可见 [第三方许可](docs/VENDOR_LICENSE_SHADCN.md)。
