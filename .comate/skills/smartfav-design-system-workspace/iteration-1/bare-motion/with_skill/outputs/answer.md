# 设置页分组折叠面板过渡优化

## 需求

> 设置页分组折叠面板展开收起有点生硬，给 `.settings-group-content` 加个 `0.3s` 的过渡，缓动用 `ease` 就行。改 popup.css。

## 先澄清三件事（均与 SmartFav 设计规范相关）

按 smartfav-design-system 的红线流程（"碰到红线，先指出冲突、给 token 化替代方案，再动手"），这一条需求触发了规范冲突，需先说明再落地。

### 1. 类名不存在：`.settings-group-content` 并非真实类名

在 `popup.css` 与 `popup.js` 中都没有 `.settings-group-content`。设置页折叠面板的真实结构是：

- `.settings-group` — 整个分组容器
- `.settings-group-header` — 可点击的标题行（含 chevron）
- `.settings-group-body` — **真正展开/收起的内容区**（即需求所指的"折叠面板内容"）

所以过渡要加在 `.settings-group-body` 上。位置：`popup.css` 第 3601 行起。

### 2. 该面板其实已有过渡，"生硬"是因为太快

`.settings-group-body` 当前已挂了过渡，但用的是 `--motion-base`（180ms）：

```css
/* 现状 */
transition:
  max-height var(--motion-base) var(--motion-ease),
  opacity var(--motion-fast) linear,
  padding-bottom var(--motion-base) var(--motion-ease);
```

面板高度上界是 `1000px`，180ms 内把 `max-height` 从 1000px 收到 0，肉眼会觉得"啪"一下就没了，这正是"生硬"的来源。解决方向是把节奏放慢一档，而不是新加一条过渡。

### 3. `0.3s` + `ease` 触发了设计规范的两条红线

SmartFav 设计规范第七节明确：

> 动效时间**只用** `--motion-fast` / `--motion-base` / `--motion-slow`，缓动只用 `--motion-ease`。不写裸 `0.2s` / `0.16s` / `ease`。

第十一节把"用裸动效时间代替 `--motion-*`"列为红线。

因此直接写 `0.3s ease` 会破坏全站统一的动效节奏。可用的动效 token 为：

| Token | 值 |
|---|---|
| `--motion-fast` | 120ms |
| `--motion-base` | 180ms |
| `--motion-slow` | 240ms |
| `--motion-ease` | `cubic-bezier(0.2,0.8,0.2,1)` |

需求要的 300ms 没有对应 token；最接近的是 `--motion-slow`（240ms）。按规范第二节"需要新语义时复用最接近的现有 token，而不是新增变量（新增变量要同步 9 套取值，成本很高）"，**不新增 300ms token，改用 `--motion-slow`**。缓动统一用 `var(--motion-ease)`。

## 实际改动

文件：`/Users/jiayancheng/Documents/SmartFav-main/smartFav智能收藏夹/styles/popup.css`（约第 3601 行）

```diff
 .settings-group-body {
   max-height: 1000px;
   opacity: 1;
   overflow: hidden;
   padding-bottom: 12px;
   transition:
-    max-height var(--motion-base) var(--motion-ease),
-    opacity var(--motion-fast) linear,
-    padding-bottom var(--motion-base) var(--motion-ease);
+    max-height var(--motion-slow) var(--motion-ease),
+    opacity var(--motion-fast) var(--motion-ease),
+    padding-bottom var(--motion-slow) var(--motion-ease);
 }
```

改动后的完整规则：

```css
.settings-group-body {
  max-height: 1000px;
  opacity: 1;
  overflow: hidden;
  padding-bottom: 12px;
  transition:
    max-height var(--motion-slow) var(--motion-ease),
    opacity var(--motion-fast) var(--motion-ease),
    padding-bottom var(--motion-slow) var(--motion-ease);
}
```

### 改了什么、为什么

1. **`max-height`：`--motion-base`(180ms) → `--motion-slow`(240ms)**
   收起/展开的主体节奏放慢一档，消除"啪一下"的生硬感。240ms 是 token 里最接近需求期望 300ms 的值。
2. **`padding-bottom`：`--motion-base`(180ms) → `--motion-slow`(240ms)**
   与 `max-height` 同步收放，避免内边距先于高度结束导致内容"跳一下"。
3. **`opacity`：缓动 `linear` → `var(--motion-ease)`**
   原来的 `linear` 是一处既有的裸缓动偏离（规范要求缓动只用 `--motion-ease`）。趁这次一起收敛，时长保持 `--motion-fast`(120ms)——透明度比高度更快淡出/淡入，符合"内容先隐再收"的视觉层次。

### 没有做的事（及原因）

- **没有新增 `--motion-slower: 300ms` 之类的 token**：规范明确要求复用现有 token，新增动效变量需同步 5 主题 × 明暗共 9 套取值，成本高且无必要。240ms 已能显著改善生硬感。
- **没有动 chevron / header 的过渡**：它们已合规使用 `--motion-fast` + `--motion-ease`，且与面板收放独立，无需联动。
- **没有改 `.settings-group.collapsed .settings-group-body` 的目标值**（`max-height:0; opacity:0; padding-bottom:0`）：过渡曲线由起点的 `transition` 决定，目标态保持不变即可。

## 规范自检

| 规范条目 | 是否满足 |
|---|---|
| 动效时间只用 `--motion-*` | 是（`--motion-slow` / `--motion-fast`） |
| 缓动只用 `--motion-ease` | 是（三段全部 `var(--motion-ease)`，顺带修掉了原来的 `linear`） |
| 不写裸动效时间 / 裸缓动 | 是 |
| glass 纯磨砂（无外阴影/发光/brightness） | 不涉及，本次只改 transition |
| 行同构 | 不涉及，未改行卡片尺寸 |
| 不新增原生 select 视觉 | 不涉及 |

## 一句话总结

需求里的 `.settings-group-content` 实为 `.settings-group-body`；`0.3s ease` 因触碰"只用 `--motion-*` + `--motion-ease`"红线，替换为最接近的 `--motion-slow`(240ms) + `var(--motion-ease)`，并把主体收放从 180ms 放慢到 240ms 以消除生硬感，同时顺手修正了 opacity 原有的裸 `linear` 缓动。
