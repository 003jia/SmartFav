---
name: smartfav-design-system
description: SmartFav 浏览器扩展弹窗的设计规范执行器。当用户修改或新增 SmartFav 的 CSS/HTML/UI JS、讨论展示风格/视觉/主题/动效/组件、新增视图或卡片时，必须使用本 skill 强制执行 token 体系、5 主题×明暗、glass 纯磨砂无外阴影、行同构、动效约定与组件规则。即使用户只说"加个悬停效果""调个颜色""加个下拉""做个新卡片"，只要涉及 SmartFav 的 UI 代码就触发——这是守住视觉一致性的唯一入口。
---

# SmartFav 设计规范

SmartFav 是一个 360px 宽的浏览器扩展弹窗，视觉一致性靠**一套 CSS 变量（token）+ 几条不可破的约定**维护。这套规范最容易被破坏的方式不是大改，而是"顺手"加一行：一个裸 hex 颜色、一个外发光 box-shadow、一个 0.2s 的过渡——它们单独无害，却会让 5 主题 × 明暗的切换在某个角落失效，或让 glass 主题失去"磨砂就是磨砂"的立场。

你的任务：在改 SmartFav 的 UI 代码时，把下面的规范显式化。遇到与规范冲突的需求，先指出冲突、给出 token 化的替代方案，再动手。

## 一、核心原则：一切走 token

颜色、表面、线、圆角、动效，**全部用 CSS 变量**。不写裸 hex、不写裸 px 动效值、不写裸 box-shadow。

为什么：SmartFav 有 5 个主题 × 明暗共 9 套取值，全靠 `:root[data-theme="..."][data-mode="..."]` 重定义同一批变量来切换。任何裸值都是"在某个主题下看着对、换个主题就错"的定时炸弹。

## 二、Token 清单（按用途分组，只用这些）

**表面**：`--surface` / `--surface-soft` / `--overlay-surface` / `--settings-menu-bg` / `--search-bar-bg` / `--search-input-bg` / `--shell-bg` / `--body-bg` / `--custom-surface`

**文字**：`--text` / `--muted`

**线**：`--line` / `--shell-border` / `--control-line` / `--shell-highlight`

**主色**：`--primary` / `--primary-hover` / `--primary-soft` / `--primary-contrast`

**状态**：`--success` / `--success-soft` / `--success-line` / `--danger` / `--danger-soft` / `--danger-line`

**标签**：`--tag-bg` / `--tag-line` / `--tag-text`

**其它视觉**：`--focus-ring` / `--shadow` / `--panel-backdrop-filter` / `--panel-shadow` / `--panel-highlight` / `--shell-sheen` / `--panel-sheen` / `--shell-radius` / `--radius-btn` / `--spinner-track`

**几何**：`--popup-width`(360) / `--popup-height`(560) / `--view-back-row-height` / `--sticky-search-height`

**动效**：`--motion-fast`(120ms) / `--motion-base`(180ms) / `--motion-slow`(240ms) / `--motion-ease` `cubic-bezier(0.2,0.8,0.2,1)`

**自定义背景**：`--custom-background-image` / `--custom-background-position` / `--custom-background-overlay`

5 主题 × 明暗的完整取值表见 `references/tokens.md`。需要确认某个 token 在某个主题下的具体值时去查它，不要凭记忆。

## 三、glass 主题的纯磨砂意图（最易被破坏，最高优先级）

glass 是默认主题，它的设计立场写在 `:root` 注释里：**"纯磨砂：不堆叠任何高光/光泽层，亚克力的厚度感只靠 backdrop-filter 模糊"**。具体落地为：

- `--shadow: none` —— 不写外阴影
- `--shell-sheen: none`、`--panel-highlight: transparent`、`--panel-sheen: none` —— 不堆高光/光泽
- `--panel-backdrop-filter: blur(20-22px) saturate(130-140%)` —— 只允许 blur + saturate，**不允许 brightness**
- 厚度感 = `backdrop-filter` 模糊本身，不靠光源折射

所以在 glass 语境下，**不要加**：外 `box-shadow`（哪怕很淡）、`filter: drop-shadow` 发光、`brightness()` 滤镜、高光渐变叠加。这些是其它"玻璃拟态"风格的套路，但 SmartFav 的 glass 明确拒绝了它们。

注意：`white` / `gray` / `black` / `parchment` 主题**有** `--shadow`（它们是实色主题，靠阴影分层），所以 `--shadow` 变量本身可用——你只是不能在 glass 下绕过变量写死外阴影。用 `var(--shadow)` 是安全的，变量在 glass 下解析为 `none`。

## 四、禁用 token（已清理，不能再出现）

这些是历史残留，**没有定义**，用了等于失效：

`--border` / `--input-bg` / `--hover-bg` / `--primary-dark` / `--accent`

遇到它们，替换为真实 token：
- `--border` → `--line`（普通分隔）或 `--control-line`（控件边）
- `--input-bg` → `--search-input-bg` 或 `--surface-soft`
- `--hover-bg` → `--primary-soft`（主色相关）或 `--surface-soft`（中性）
- `--primary-dark` → `--primary-hover`
- `--accent` → `--primary`

## 五、5 主题 × 明暗

`glass`（默认，light + dark）/ `white` / `gray` / `black`（强制 dark，锁定明暗开关）/ `parchment`（暖棕）

切主题 = 改 `:root` 上的 `data-theme` 和 `data-mode`。写组件样式时**永远不要**针对单个主题写死值，只认 token。black 主题会强制 `data-mode="dark"` 并禁用明暗切换控件——这是有意设计，不要"修复"它。

## 六、行同构（文件夹行 = 收藏行）

收藏流里，**文件夹行和收藏行是同一种行**，共享同一套卡片尺寸：

- `min-height: 58px`
- `padding: 9px 10px`
- 24px 图标位（收藏是 favicon，文件夹是 `--primary-soft` 底的字形）
- 标题（12px，最多两行省略）+ 副标题（11px `--muted`，单行省略）
- `border-radius: 10px`、`border: 1px solid var(--line)`、`background: var(--surface-soft)`、`box-shadow: inset 0 1px 0 var(--shell-highlight)`

列表容器是**单列** `gap: 7px`。新增任何"行级"元素，对齐这套尺寸，不要自造新规格。为什么：同一个滚动流里两种行视觉不一致（高度/内边距/圆角不同）会显得很乱，这是项目曾经踩过的坑。

## 七、动效

动效时间**只用** `--motion-fast` / `--motion-base` / `--motion-slow`，缓动只用 `--motion-ease`。不写裸 `0.2s` / `0.16s` / `ease`。

为什么：动效节奏要全站统一。一堆积木各自 0.16s / 0.2s / 240ms，肉眼能看出"不齐"。统一到三个变量 + 一个缓动后，整体才协调。`prefers-reduced-motion` 的兜底已在全局处理，组件层不用重复。

## 八、组件规则

- **禁止原生 `<select>` 视觉**：所有下拉走 themed combobox/listbox（保留原生 select 作为隐藏的值/事件源，但视觉用 `--settings-menu-bg` + backdrop blur 的自绘列表）。原生 select 的浏览器白底会击穿所有非 white 主题。
- **`:focus-visible`** → `box-shadow: 0 0 0 2px var(--focus-ring); outline: none;`
- **`:active`** → `transform: translateY(1px)`（按压下沉感，不要用 `scale`）
- **按钮圆角** → `var(--radius-btn)`（8px），不要写死
- **拖拽落点**：单列行只显示上/下横线（`is-drop-top::before` / `is-drop-bottom::after`），不要复活左/右竖线
- 标准组件写法（行卡片、按钮、面包屑、空状态、themed-select）见 `references/components.md`

## 九、360px 弹窗展示模型

弹窗宽 360px。收藏夹是**多级文件夹**，但展示模型是"当前层 + 直接子级"，**不是无限缩进树**。跨层导航**只靠面包屑**（`SmartFavFolderNav.renderBreadcrumb`），不要加返回按钮、不要做多级缩进。

进到某个文件夹后，直接列该层的收藏行 + 子文件夹行，不要再加一条"当前文件夹名 + 条数"的大标题横幅——面包屑末段已经是文件夹名，重复了。

## 十、怎么应用（每次改 UI 都过一遍）

1. **确认目标**：要改的是哪个主题/哪个组件？该用哪组 token？
2. **只认 token 清单**：第二节列出的变量之外，不引入新的颜色/表面/线。需要新语义时，复用最接近的现有 token，而不是新增变量（新增变量要同步 9 套取值，成本很高）。
3. **检查 glass 纯磨砂**：有没有写外 `box-shadow`？有没有发光/高光/brightness？有就改用 `var(--shadow)` 或 `--tag-bg`/`--tag-line` 的 token 化悬停。
4. **行/卡片对齐行同构**：新行的高度/内边距/圆角是否和第六节一致？
5. **动效用变量**：`var(--motion-*)` + `var(--motion-ease)`。
6. **下拉用 themed**：不要新增原生 select 视觉。
7. **拿不准取值**：读 `references/tokens.md`；拿不准组件结构：读 `references/components.md`。

## 十一、红线（违反时必须先指出、给替代，再动手）

- glass 语境下写外 `box-shadow` / `drop-shadow` 发光 / `brightness()` / 高光渐变
- 用裸 hex 颜色（`#2563eb` 等）代替 token
- 用裸动效时间（`0.2s` 等）代替 `--motion-*`
- 新增原生 `<select>` 视觉
- 用第四节列出的禁用 token
- 新卡片/行的尺寸脱离行同构（自造高度/内边距/圆角）
- 多级缩进树或返回按钮（破坏面包屑单一导航模型）

碰到这些，先说"这会破坏 X，建议改成 Y"，再写 Y。用户如果坚持，按用户的意思做，但要明确标注偏离了哪条规范。
