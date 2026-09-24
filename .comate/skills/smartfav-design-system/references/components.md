# SmartFav 标准组件写法

> 这些是从 `popup.css` / `popup.js` 里提取的**当前真实写法**。新增同类组件时对齐它们，不要自造规格。代码片段只保留关键声明，省略号表示次要属性。

## 1. 行卡片（文件夹行 / 收藏行共用）

文件夹行和收藏行是同一种行，共享尺寸。区别只在图标和内容。

```css
/* 容器：单列、7px 间距 */
.folders-list,
.favorite-list-rows {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 7px;
}

/* 行卡片本体 */
.folder-item,
.favorite-row-card {
  display: flex;            /* 或 grid，但尺寸一致 */
  min-width: 0;
  min-height: 58px;
  align-items: center;
  gap: 9px;
  padding: 9px 10px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--surface-soft);
  box-shadow: inset 0 1px 0 var(--shell-highlight);
  transition:
    border-color var(--motion-fast) var(--motion-ease),
    background var(--motion-fast) var(--motion-ease),
    box-shadow var(--motion-fast) var(--motion-ease),
    transform var(--motion-fast) var(--motion-ease);
}

/* 悬停：token 化，不加外阴影 */
.folder-item:hover,
.favorite-row-card:hover {
  border-color: var(--tag-line);
  background: var(--tag-bg);
}

/* 图标位：24px 见方 */
.folder-glyph,
.favorite-row-card .favicon {
  flex: 0 0 auto;
  width: 24px;
  height: 24px;
  border-radius: 6px;
}

/* 标题：两行省略 */
.folder-name,
.favorite-row-card .recent-title {
  display: -webkit-box;
  overflow: hidden;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: normal;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

/* 副标题：单行省略，muted */
.folder-meta,
.favorite-row-card .recent-category {
  overflow: hidden;
  font-size: 11px;
  color: var(--muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}
```

文件夹行的图标用 `--primary-soft` 底 + `--primary` 字形；收藏行用真实 favicon。

## 2. 按钮

```css
.button-primary {
  min-height: 36px;
  padding: 0 14px;
  border: 0;
  border-radius: var(--radius-btn);    /* 8px，不要写死 */
  background: var(--primary);
  color: var(--primary-contrast);
  font-size: 12px;
  font-weight: 600;
  transition:
    background var(--motion-fast) var(--motion-ease),
    transform var(--motion-fast) var(--motion-ease);
}

.button-primary:hover {
  background: var(--primary-hover);
}

.button-primary:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px var(--focus-ring);
}

.button-primary:active {
  transform: translateY(1px);          /* 按压下沉，不用 scale */
}
```

## 3. 面包屑（唯一跨层导航）

用 `SmartFavFolderNav.renderBreadcrumb(folders, folderId, { rootLabel, dataAttr })`。它产出：

```html
<nav class="folder-breadcrumb" aria-label="...">
  <button data-folder-id="">收藏分类</button>
  <span aria-hidden="true">›</span>
  <button data-folder-id="...">工作</button>
  <!-- ... -->
</nav>
```

```css
.folder-breadcrumb {
  display: flex;
  grid-column: 1 / -1;        /* 在 grid 容器里占满宽 */
  align-items: center;
  gap: 4px;
  min-width: 0;
  padding: 2px 0 7px;
}
.folder-breadcrumb button {
  /* 共用 button 基础，hover/focus 走 token */
}
```

**不要**再加返回按钮、不要做多级缩进。进文件夹后也不再加"文件夹名+条数"横幅——面包屑末段已是文件夹名。

## 4. 空状态

```css
.empty-state {
  padding: 18px 12px;
  color: var(--muted);
  font-size: 12px;
  text-align: center;
}
```

```html
<div class="empty-state">${escapeHtml(t('emptyFavorites'))}</div>
```

根层级留白交给 `#favoritesEmptyState`；子层级内联一行 `.empty-state`。

## 5. 下拉选择（禁止原生 select 视觉）

原生 `<select>` 保留为**隐藏的值/事件源**，视觉用 themed combobox/listbox：

```css
/* 触发器：走控件 token */
.themed-select-control {
  min-height: 38px;
  padding: 0 10px;
  border: 1px solid var(--control-line);
  border-radius: var(--radius-btn);
  background: var(--surface-soft);
  color: var(--text);
}

/* 弹出列表：磨砂面，不要白底 */
.themed-select-menu {
  background: var(--settings-menu-bg);
  -webkit-backdrop-filter: var(--panel-backdrop-filter);
  backdrop-filter: var(--panel-backdrop-filter);
  border: 1px solid var(--control-line);
  border-radius: var(--radius-btn);
}

/* 选中项 */
.themed-select-option[aria-selected="true"] {
  background: var(--primary-soft);
  color: var(--primary);
}
```

入口是 `initDynamicThemedSelectControls(container)` / `initSettingsSelectControls()`。新增选择控件时复用这套控制器，不要新写一套。

## 6. 拖拽落点（单列行）

只有上/下横线，没有左/右竖线：

```css
.folder-item.is-drop-top::before,
.folder-item.is-drop-bottom::after {
  position: absolute;
  z-index: 5;
  right: 5px;
  left: 5px;
  height: 3px;
  border-radius: 999px;
  background: var(--primary);
  box-shadow: 0 0 0 2px var(--focus-ring);
  content: '';
  pointer-events: none;
}
.folder-item.is-drop-top::before { top: -6px; }
.folder-item.is-drop-bottom::after { bottom: -6px; }
```

JS 侧落点判断用上下半区（`getGridDropDirection` 已是 vertical-only），不要复活四边最近边。

## 7. 列表进场 / 落位动效

```css
@keyframes listItemEnter {
  from { opacity: 0; transform: translateY(4px); }
  to   { opacity: 1; transform: translateY(0); }
}
.favorite-row-card,
.folder-item {
  animation: listItemEnter var(--motion-fast) var(--motion-ease);
}
```

不要给单个组件写自己的 `0.2s` 进场——用统一的 `listItemEnter` + `--motion-fast`。
