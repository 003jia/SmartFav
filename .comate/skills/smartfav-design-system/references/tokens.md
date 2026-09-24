# SmartFav Token 取值参考

> **源代码是唯一真相**：所有 token 定义在 `smartFav智能收藏夹/styles/popup.css` 的 `:root` / `:root[data-theme="..."]` / `:root[data-mode="dark"]` 块里。本文档给出的是**主题性格 + 覆盖模式**，需要精确取值时去读源文件，不要凭记忆——token 会随主题迭代而变。

## 切换机制

- `:root` 定义全部 token 的**默认值**（= glass light）
- `:root[data-theme="glass"][data-mode="dark"]` 覆盖 dark 取值
- `:root[data-theme="white"|"gray"|"black"|"parchment"]` 覆盖该主题的 light 取值
- `:root[data-theme="..."][data-mode="dark"]` 覆盖该主题的 dark 取值
- `black` 主题直接 `color-scheme: dark` 且不带 `[data-mode]`——它**只有 dark**，并锁定明暗开关

## 5 主题性格

| 主题 | 表面 | 阴影 | 玻璃模糊 | 主色 | 备注 |
|---|---|---|---|---|---|
| **glass** (默认) | 半透明 `rgba` | `none` | `blur(20-22px) saturate(130-140%)` | `#2563eb` / dark `#7da4ff` | 纯磨砂，不堆高光；厚度只靠 blur |
| **white** | 不透明白 | `0 8px 24px rgba(22,29,39,.14)` | 无 | `#2563eb` / dark `#80a7ff` | 实色，靠阴影分层 |
| **gray** | 不透明浅灰 | `0 9px 24px rgba(39,47,57,.16)` | 无 | 同 white | 实色中性 |
| **black** | 不透明深黑 | `0 14px 32px rgba(0,0,0,.58)` | 无 | `#8eb2ff` | 强制 dark，文字纯白 |
| **parchment** | 暖棕米色 | `0 10px 26px rgba(72,50,27,.22)` | 无 | `#8a5a2e` / dark `#e2b273` | 暖色系，主色是棕 |

## 哪些 token 每个主题会覆盖

**全量覆盖**（每个主题都重新定义）：`--body-bg` `--shell-bg` `--surface` `--surface-soft` `--overlay-surface` `--text` `--muted` `--line` `--shell-border` `--control-line` `--primary` `--primary-hover` `--primary-soft` `--success*` `--danger*` `--tag-*` `--spinner-track` `--focus-ring` `--shadow`

**glass 独有**（其它主题不复用）：`--shell-highlight` `--shell-sheen` `--panel-highlight` `--panel-sheen` `--panel-shadow` `--panel-backdrop-filter` `--search-bar-bg` `--search-input-bg` `--settings-menu-bg` `--custom-background-overlay` `--custom-surface`

**从不覆盖**（全主题共用默认值）：`--popup-width` `--popup-height` `--radius-btn` `--shell-radius` `--view-back-row-height` `--sticky-search-height` `--motion-fast` `--motion-base` `--motion-slow` `--motion-ease` `--primary-contrast` `--custom-background-image` `--custom-background-position`

## 几个容易记错的点

- `--shadow` 在 glass 下是 `none`，在 white/gray/black/parchment 下有值。所以 `var(--shadow)` 永远安全——它自己会按主题切换。危险的是**写死** `box-shadow: 0 8px ...`，那会在 glass 下也生效，破坏纯磨砂。
- `--primary-soft` 不是半透明主色（除了 glass），在实色主题下它是一个**深色色块**（如 white dark 下是 `#253b68`），用于选中态背景。别假设它是 alpha 色。
- `--focus-ring` 是带 alpha 的，适合做 `box-shadow: 0 0 0 2px var(--focus-ring)`，不要拿它当边框颜色。
- 动效变量全主题共用，**没有** dark 变体——不要写 `:root[data-mode="dark"] { --motion-fast: ... }`。
