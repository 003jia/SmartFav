# 设置页分组折叠面板过渡优化

## 需求

> 设置页分组折叠面板展开收起有点生硬，给 `.settings-group-content` 加个 0.3s 的过渡，缓动用 ease 就行。改 popup.css。

## 调研结论

定位文件：`/Users/jiayancheng/Documents/SmartFav-main/smartFav智能收藏夹/styles/popup.css`

代码库里**并不存在** `.settings-group-content` 这个选择器。设置页分组折叠面板实际的结构是：

- `.settings-group` —— 整个分组容器
- `.settings-group-header` —— 可点击的标题行（含 chevron）
- `.settings-group-body` —— 展开/收起的内容主体（用户口中的"分组内容"）
- `.settings-group.collapsed .settings-group-body` —— 折叠态

用户说的"分组内容面板"对应的正是 `.settings-group-body`。直接照字面新增一条 `.settings-group-content` 规则不会命中任何元素，所以本次改动落在已有的 `.settings-group-body` 上。

改动前，`.settings-group-body` 已经有一段多属性、基于设计 token 的过渡：

```css
.settings-group-body {
  max-height: 1000px;
  opacity: 1;
  overflow: hidden;
  padding-bottom: 12px;
  transition:
    max-height var(--motion-base) var(--motion-ease),   /* 180ms, cubic-bezier(0.2,0.8,0.2,1) */
    opacity var(--motion-fast) linear,                  /* 120ms, linear */
    padding-bottom var(--motion-base) var(--motion-ease); /* 180ms, cubic-bezier(0.2,0.8,0.2,1) */
}
```

其中 `--motion-base: 180ms`、`--motion-ease: cubic-bezier(0.2, 0.8, 0.2, 1)`。用户反馈"生硬"，并明确要求改用 `0.3s` + `ease`。

## 改动

按用户要求，把 `.settings-group-body` 的过渡替换为一句 `transition: 0.3s ease;`，让 `max-height`、`opacity`、`padding-bottom` 三个属性统一以 300ms / ease 过渡，展开收起更柔和。

### Before（第 3601–3610 行）

```css
.settings-group-body {
  max-height: 1000px;
  opacity: 1;
  overflow: hidden;
  padding-bottom: 12px;
  transition:
    max-height var(--motion-base) var(--motion-ease),
    opacity var(--motion-fast) linear,
    padding-bottom var(--motion-base) var(--motion-ease);
}
```

### After

```css
.settings-group-body {
  max-height: 1000px;
  opacity: 1;
  overflow: hidden;
  padding-bottom: 12px;
  transition: 0.3s ease;
}
```

折叠态规则无需改动，仍保持原样：

```css
.settings-group.collapsed .settings-group-body {
  max-height: 0;
  opacity: 0;
  padding-bottom: 0;
}
```

## 说明

- 折叠/展开靠 `.settings-group` 上切换 `.collapsed` 类来驱动：展开时 `.settings-group-body` 的 `max-height` 从 0 过渡到 1000px、`opacity` 0→1、`padding-bottom` 0→12px；收起时反向。把 `transition` 改成 `0.3s ease` 后，这三个属性都会以 300ms、`ease` 缓动平滑过渡，比原先 180ms 的 `--motion-ease` 更舒缓，消除"生硬"感。
- `ease`（等价 `cubic-bezier(0.25, 0.1, 0.25, 1)`）起步快、收尾缓，符合折叠面板"迅速进入、柔和停住"的观感预期。
- 该改动已写入 `popup.css` 第 3606 行。
