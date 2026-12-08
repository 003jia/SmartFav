# SmartFav 智能收藏夹隐私政策 / SmartFav Privacy Policy

适用于 Chrome 和 Microsoft Edge 上的 SmartFav 1.21.1。更新日期为 2026 年 12 月 8 日。

仍在使用商店版 1.14.3 的用户，请查阅[该版本的隐私政策 / Privacy policy for store version 1.14.3](https://github.com/003jia/SmartFav/blob/b9cefc812e087ba8368fa53d24f962be348d22e3/PRIVACY.md)。[English for version 1.21.1](#english)

SmartFav 帮助你把新收藏的网页存入合适的已有目录，并在工具栏或侧边栏查找收藏。识别已有书签、搜索和默认归档建议均在浏览器本地完成。这些功能无需注册账号或配置 AI。发布方不运营用于接收书签或使用记录的服务器。

## 书签、页面与本地设置

- 安装后，SmartFav 默认读取浏览器书签的标题、网址、节点标识、已有目录、层级和顺序，在本机建立索引。浏览器书签发生变化时，扩展可更新这份索引。扩展根据文件夹名称、书签标题、域名和你确认过的归档位置，在本地生成目录标签和后续建议。识别过程保留已有书签及文件夹的内容和顺序。
- 当你用浏览器星标收藏网页时，扩展会核对当前活动标签页的网址与书签是否匹配。工具栏也可以将当前网页保存到已有目录。归档助手可在本次新增书签的 30 分钟归档窗口内调整该书签的位置或响应你的撤销操作。普通 HTTP 和 HTTPS 网页的顶层会加载扩展内置的提示脚本，用于核对当前网址、页面可见性，并在来源页上短暂显示保存位置。这个提示脚本本身不会读取页面正文。兼容旧设置的分类流程也可能在本机显示系统通知。
- 当你使用提供当前页分析的界面时，扩展会读取该页标题、网址、网站图标地址、描述及关键词。若网页未提供描述，扩展可取页面可见文字的前 320 个字符作为摘要。如果当前页是网页邮箱或聊天窗口，标题、网址或摘要可能含有姓名、邮件、聊天等私人通讯内容。日常浏览器星标流程只需书签和当前标签页信息。
- 按你使用的功能，本机还会保存归档决定、规则和学习记录、书签备注与阅读状态、收藏集、扩展设置、可选背景图片，以及你输入的模型服务地址和 API 密钥。侧边栏和完整工作区使用同一份本地数据。

## 哪些操作会连接其他服务

**使用可选 AI 功能。** AI 增强默认关闭。当你开启 AI 并运行相应功能时，扩展从浏览器直接联系你为该功能选择的服务。可选服务包括本机模型、云端提供商及自定义兼容接口。云端及自定义远程 AI 接口使用 HTTPS，本机接口可使用回环地址的 HTTP。需要认证时，所选接口运营方会收到你为该服务填写的密钥。

- 为当前网页请求 AI 分类时，请求可包括页面标题、完整网址（可能含查询参数）、描述或正文摘要、关键词、文件夹标识与路径、分类规则、本地评分及权重。某些模型仅接收用于作出选择的候选目录。若页面中有私人通讯或其他敏感信息，相应标题、网址或摘要也可能随请求发送。你可以在该页只用本地推荐。
- 主动使用 AI 关键词建议或整理预览时，所选服务可收到相关目录名称或路径、关键词、书签数量，以及每个目录最多 12 条样本的标题、域名和网址路径。整理预览还可包含本地目录或书签标识。样本的网址路径不含查询参数和片段，但标题和路径本身可能含有个人信息。
- 主动测试连接时使用固定测试内容。查询模型列表或服务额度时，扩展使用所选服务的接口和所需认证信息，无需发送书签。查询 OpenRouter 时，可在界面看到该密钥的累计费用和剩余限额；查询 DeepSeek 时，可看到服务返回的账户余额和币种。这些是查询当时的结果，发布方不接收这些金额，也不处理付款。

**主动检测链接。** 你选择书签、预览并授权相应站点后，扩展会直接向这些网址发送请求。目标站点可收到资源路径、查询参数、IP 地址和正常网络请求信息。扩展先检查响应状态，必要时请求少量字节，不附带浏览器登录凭据、来源页信息或 AI 密钥，也不会自动跟随重定向。本机记录检测结果和时间，保留最近 10 个检测任务。仅识别收藏夹不会触发链接检测。

**打开网页或显示已有的网站图标。** 点击收藏会由浏览器打开原网站。部分收藏列表会使用书签中已保存的图标地址加载图片，提供图标的网站可以收到正常的图片请求。你选择的 AI 服务、网站和图标服务各自按其隐私政策处理收到的数据。

## 数据使用与共享

发布方不会出售用户数据，也不会将书签、网页信息、API 密钥或使用记录用于广告、跨站跟踪、信用评估或放贷决定。SmartFav 不接入发布方的使用分析系统。扩展使用这些数据来提供你选择的收藏、查找、归档推荐及相关功能；上述联网请求直接发送给相应服务或站点。

## 保留、导出与删除

- 书签索引、规则、设置和用户保存的内容主要位于当前浏览器配置的扩展本地存储中。你可以在扩展中更改设置、管理归档记忆、移除已保存的服务密钥，或在浏览器中撤销站点访问权限。清除本扩展的数据或卸载扩展可移除本机扩展保存的数据。浏览器原生书签由你在浏览器收藏夹中管理；卸载后仍会保留。
- 星标的待处理归档记录有 30 分钟有效期。扩展内“最近删除”记录的保留期为 7 天，由扩展在本地运行清理。AI 任务最多保留 50 条；可恢复的单次响应最多为 16 KiB，30 分钟有效，过期后在后续任务维护时移除。扩展按月汇总本机 AI 请求、失败次数和 token 用量等计数，更新统计时保留最近 12 个月。任务记录不保存原始请求提示词或 API 密钥。
- 你可主动将本地数据导出为 JSON 备份。备份可包含网址、标题、目录、规则、备注和部分归档记忆。默认排除 API 密钥；如果你明确选择包含凭据，导出文件会以未加密形式包含相应凭据。导出文件保存在你选择的位置，需要由你自行删除。
- 清除本机数据不会撤回已经发送给所选 AI 服务或目标网站的数据。此类数据的保留与删除遵循接收方的政策。

## 联系与更新

你可以通过 [SmartFav 项目的问题反馈页](https://github.com/003jia/SmartFav/issues) 联系发布方，提出隐私问题或数据请求。该页面公开可见，请勿在其中发布密钥、私人网址、邮件或聊天内容。数据处理方式发生重大变化时，发布方将更新此页面和上方日期。

## English

This policy applies to SmartFav 1.21.1 for Chrome and Microsoft Edge. Last updated December 8, 2026. If you use store version 1.14.3, see the [archived policy](https://github.com/003jia/SmartFav/blob/b9cefc812e087ba8368fa53d24f962be348d22e3/PRIVACY.md).

**Bookmarks and local processing.** SmartFav helps you save new bookmarks to existing folders and find saved pages in the toolbar or side panel. It reads bookmark titles, URLs, identifiers, folder names, hierarchy and order to build a local index. By default, the index reflects changes you make in the browser. Folder names, titles, hostnames and filing choices help suggest destinations on your device. Recognition preserves your existing bookmarks and folders. These features work without a SmartFav account or AI. The publisher does not operate a server that receives your bookmarks or usage records.

When you bookmark a page with the browser star, SmartFav checks the active tab to match the new bookmark. It can file, move or undo that new bookmark during a 30-minute filing window. A bundled script in top-level HTTP and HTTPS pages checks the URL and visibility and briefly shows the folder where the bookmark was saved. The receipt script does not read page text. Some legacy configurations may display a local system notification.

When you use the current-page analysis feature, SmartFav reads the title, URL, favicon address, page description and keywords. When a page lacks a description, the extension can use the first 320 characters of visible text as a summary. On a webmail or messaging page, the title, URL or summary may include names, emails or chat messages. Local data may also include rules, filing choices, notes, reading status, collections, interface preferences, an optional background image and the AI service settings and API keys you enter.

**Optional AI.** AI enhancement is off by default. When you enable and use an AI feature, SmartFav sends the request directly to your chosen local model, cloud provider or compatible endpoint. Remote AI endpoints use HTTPS. A loopback endpoint on your device may use HTTP. A provider that requires authentication receives the key you entered for it.

- Page classification may send the title, full URL including query parameters, summary or text excerpt, keywords, folder identifiers and paths, rules, local scores and weights. Some models use a shortlist of candidate folders. Content from a private email or chat may reach the selected provider if it appears in the title, URL or summary. You can use local suggestions instead on sensitive pages.
- Keyword suggestions and organization previews may send folder names or paths, keywords, bookmark counts and samples of up to 12 bookmark titles, hostnames and URL paths per folder. A preview may also include local folder or bookmark identifiers. Sample URL paths omit query strings and fragments. Titles and paths may still contain personal information.
- Connection tests use fixed test content. Model list and quota queries use the service and credentials you select without sending bookmarks. A quota query may display OpenRouter key spending and remaining allowance, or the DeepSeek account balance and currency. The publisher does not receive these amounts or process payments.

**Sites contacted directly.** If you select bookmarks, preview a link check and grant site access, SmartFav contacts those URLs directly. The site receives the requested path, query parameters, your IP address and normal network metadata. The check omits browser credentials and referrer information, sends no AI key and does not follow redirects. It checks the response status and may request a small byte range. The ten most recent check jobs are retained locally. Ordinary bookmark recognition does not start link checks. Opening a bookmark visits its website. Some bookmark lists can request a saved favicon from the server hosting that image. Providers and sites process the data they receive under their own privacy policies.

**Use and sharing.** The publisher does not sell user data, use it for advertising, cross-site tracking, creditworthiness or lending decisions, or operate an analytics service for the extension. Data is used for the bookmarking, search, filing and related features you choose.

**Retention and controls.** The index, settings and saved content are stored primarily in the extension's local storage for your browser profile. You can manage filing memories, edit preferences, remove saved API keys or revoke site access. Removing the extension or clearing its data removes its local storage. Native bookmarks remain in the browser. Recently deleted extension items expire after seven days and are cleared when local cleanup runs. The extension keeps up to 50 AI task records. A saved response can be up to 16 KiB and expires after 30 minutes; expired results are cleared during subsequent task maintenance. Aggregate AI usage counters cover the latest 12 months as counts are updated. Task records do not store raw prompts or API keys.

If you export a JSON backup, it may contain bookmark URLs, titles, folders, rules, notes and filing memories. Credentials are excluded by default. If you explicitly include them, the backup contains them in unencrypted form. Delete exported copies yourself when you no longer need them. Clearing local data does not remove data already sent to an AI provider or website; the recipient's policy governs retention and deletion there.

**Contact.** For privacy questions or requests, use the [SmartFav project issue tracker](https://github.com/003jia/SmartFav/issues). Issues are public. Please omit credentials, private URLs, emails and chat messages from your report. The publisher will update this page and the date above if data practices change materially.
