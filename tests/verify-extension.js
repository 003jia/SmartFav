const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const projectRoot = path.resolve(__dirname, '..');
const extensionRoot = path.join(projectRoot, 'smartFav智能收藏夹');
const manifest = JSON.parse(fs.readFileSync(path.join(extensionRoot, 'manifest.json'), 'utf8'));
const zhMessages = JSON.parse(
  fs.readFileSync(path.join(extensionRoot, '_locales/zh_CN/messages.json'), 'utf8')
);
const enMessages = JSON.parse(
  fs.readFileSync(path.join(extensionRoot, '_locales/en/messages.json'), 'utf8')
);
const popupHtml = fs.readFileSync(path.join(extensionRoot, 'popup.html'), 'utf8');
const optionsHtml = fs.readFileSync(path.join(extensionRoot, 'options.html'), 'utf8');
const popupJs = fs.readFileSync(path.join(extensionRoot, 'popup.js'), 'utf8');
const popupCss = fs.readFileSync(path.join(extensionRoot, 'styles/popup.css'), 'utf8');
const backgroundJs = fs.readFileSync(path.join(extensionRoot, 'background.js'), 'utf8');
const bookmarkEventsJs = fs.readFileSync(path.join(extensionRoot, 'bookmark-events.js'), 'utf8');
const aiClientJs = fs.readFileSync(path.join(extensionRoot, 'ai-client.js'), 'utf8');
const favoritesServiceJs = fs.readFileSync(
  path.join(extensionRoot, 'favorites-service.js'),
  'utf8'
);

const classifier = require(path.join(extensionRoot, 'classifier.js'));
const folderTree = require(path.join(extensionRoot, 'folder-tree.js'));
const folderNav = require(path.join(extensionRoot, 'folder-nav.js'));
const aiOrganization = require(path.join(extensionRoot, 'ai-organization.js'));
const i18n = require(path.join(extensionRoot, 'i18n.js'));
const browserBookmarks = require(path.join(extensionRoot, 'browser-bookmarks.js'));
const bookmarkBackup = require(path.join(extensionRoot, 'bookmark-backup.js'));
const aiClient = require(path.join(extensionRoot, 'ai-client.js'));
const aiKeywordSuggestions = require(path.join(extensionRoot, 'ai-keyword-suggestions.js'));
const orderUtils = require(path.join(extensionRoot, 'order-utils.js'));
const constants = require(path.join(extensionRoot, 'constants.js'));
const stateStore = require(path.join(extensionRoot, 'state-store.js'));
const bookmarkGuardModule = require(path.join(extensionRoot, 'bookmark-guard.js'));
const favoritesServiceModule = require(path.join(extensionRoot, 'favorites-service.js'));

const BACKGROUND_MESSAGE_TYPES = [
  'recoverManagedFavorites',
  'getFavorites',
  'deleteFavorite',
  'getRecentlyDeleted',
  'restoreDeletedFavorite',
  'permanentlyDeleteFavorite',
  'cleanupRecentlyDeleted',
  'reclassifyFavorites',
  'syncManagedOrder',
  'moveFavoriteToCategory',
  'updateSettings',
  'getFolderTree',
  'createFolder',
  'updateFolder',
  'moveFolder',
  'deleteFolder',
  'moveFavorite',
  'previewAIOrganization',
  'applyAIOrganization',
  'updateFavoriteOrder',
  'consumePendingBrowserActivity',
  'saveFavorite',
  'getBookmarkRestorePoints',
  'createBookmarkRestorePoint',
  'previewBookmarkRestore',
  'restoreBookmarkLayout',
  'exportBookmarkRestorePoints',
  'importBookmarkRestorePoints',
  'organizeBookmarks'
];

const FAVORITES_SERVICE_METHODS = [
  'cleanupRecentlyDeleted',
  'getRecentlyDeleted',
  'permanentlyDeleteFavorite',
  'restoreDeletedFavorite',
  'recoverManagedFavorites',
  'deleteFavorite',
  'saveFavoriteEntry',
  'updateSettings',
  'getFolderTree',
  'createFolder',
  'updateFolder',
  'moveFolder',
  'deleteFolder',
  'moveFavorite',
  'previewAIOrganization',
  'applyAIOrganization',
  'updateFavoriteOrder',
  'consumePendingBrowserActivity',
  'reclassifyFavorites',
  'getBookmarkRestorePointState',
  'createBookmarkRestorePoint',
  'previewBookmarkRestore',
  'restoreBookmarkLayout',
  'exportBookmarkRestorePoints',
  'importBookmarkRestorePoints',
  'syncManagedOrder',
  'moveFavoriteToCategory',
  'organizeBrowserBookmarks',
  'handleBookmarkCreated',
  'handleBookmarkMoved',
  'handleBookmarkTreeChanged',
  'handleBookmarkRemoved'
];
const exercisedBackgroundMessageTypes = new Set();

function verifyManifestAndLocales() {
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.version, '1.15.2');
  assert.ok(
    Array.from(popupHtml.matchAll(/\?v=([^"]+)/g), (match) => match[1])
      .every((version) => version === manifest.version)
  );
  assert.match(optionsHtml, new RegExp(`options\\.js\\?v=${manifest.version}`));
  assert.equal(manifest.default_locale, 'zh_CN');
  assert.equal(manifest.name, '__MSG_extensionName__');
  assert.equal(manifest.description, '__MSG_extensionDescription__');
  assert.ok(manifest.permissions.includes('bookmarks'));
  assert.ok(manifest.permissions.includes('alarms'));
  assert.ok(manifest.permissions.includes('notifications'));
  assert.deepEqual(manifest.optional_host_permissions, [
    'https://*/*',
    'http://localhost/*',
    'http://127.0.0.1/*'
  ]);
  ['16', '32', '48', '128'].forEach((size) => {
    assert.equal(manifest.icons[size], `icons/icon${size}.png`);
    assert.equal(manifest.action.default_icon[size], `icons/icon${size}.png`);
    assert.ok(fs.existsSync(path.join(extensionRoot, `icons/icon${size}.png`)), `missing icons/icon${size}.png`);
  });
  assert.match(popupHtml, /class="brand-logo" src="icons\/icon32\.png"/);
  assert.equal(manifest.action.default_popup, 'popup.html');
  assert.equal(manifest.action.default_title, '__MSG_actionTitle__');
  assert.equal(manifest.web_accessible_resources, undefined);
  assert.doesNotMatch(backgroundJs, /chrome\.action\.onClicked\.addListener/);
  assert.doesNotMatch(backgroundJs, /openLibraryFallback|resizeStandalone|floating-panel/);
  assert.doesNotMatch(popupJs, /isEmbedded|isStandaloneLibrary|postFloatingHostMessage/);
  assert.match(popupJs, /previewThemeStyle === 'black' && nextThemeStyle !== 'black'/);
  assert.match(popupJs, /elements\.compactDarkMode\.checked = false/);
  assert.ok(zhMessages.extensionName.message.includes('智能收藏夹'));
  assert.equal(enMessages.extensionName.message, 'SmartFav - Bookmark Organizer');
  assert.match(popupHtml, /id="languageBtn"/);
  assert.match(popupHtml, /id="modeBtn"/);
  assert.doesNotMatch(popupHtml, /id="embeddedCloseBtn"/);
  assert.match(popupHtml, /id="compactThemeStyle"/);
  [
    'compactThemeStyle',
    'compactProvider',
    'compactClassificationMode',
    'compactBookmarkWriteMode'
  ].forEach((selectId) => {
    assert.match(
      popupHtml,
      new RegExp(`id="${selectId}"[^>]*class="settings-native-select"`)
    );
    assert.match(
      popupHtml,
      new RegExp(`id="${selectId}Button"[^>]*role="combobox"`)
    );
    assert.match(
      popupHtml,
      new RegExp(`id="${selectId}Menu"[^>]*role="listbox"`)
    );
  });
  assert.match(popupHtml, /id="categorySelectButton"[\s\S]*?role="combobox"/);
  assert.match(popupHtml, /id="categorySelectMenu"[^>]*role="listbox"/);
  assert.match(popupHtml, /id="compactNewCategory"/);
  assert.match(popupHtml, /id="categoryCreateStatus"[^>]*role="status"/);
  assert.match(popupHtml, /id="compactAddCategoryBtn"/);
  assert.match(popupHtml, /id="categoryRulesList"/);
  assert.match(popupHtml, /id="categoryKeywordAiAnalyzeBtn"/);
  assert.match(popupHtml, /id="aiKeywordAssistantHint"/);
  assert.match(popupHtml, /id="keywordSeparatorHint"[^>]*data-i18n="keywordSeparatorHint"/);
  assert.match(popupHtml, /id="favoritesNavBtn"/);
  assert.match(popupHtml, /id="categoryFoldersNavBtn"/);
  assert.match(popupHtml, /id="favoritesView"/);
  assert.match(popupHtml, /id="favoritesReorderStatus"[^>]*aria-live="polite"/);
  assert.match(popupHtml, /id="classificationLearningPrompt"/);
  assert.match(popupHtml, /id="classificationLearningRememberBtn"/);
  assert.match(popupHtml, /id="classificationLearningDismissBtn"/);
  assert.match(popupHtml, /id="confidenceBadge"/);
  assert.match(popupHtml, /id="pageLearningOption"/);
  assert.match(popupHtml, /id="pageLearningCheckbox"/);
  assert.match(popupHtml, /id="pageLearningUndoBtn"/);
  assert.doesNotMatch(popupHtml, /id="categorySummary"[^>]*data-i18n=/);
  assert.match(popupHtml, /id="categoriesView"/);
  assert.match(popupHtml, /id="trashView"/);
  assert.match(popupHtml, /id="favoritesBackBtn"/);
  assert.match(popupHtml, /id="categoriesBackBtn"/);
  assert.match(popupHtml, /id="trashBackBtn"/);
  assert.match(popupHtml, /id="trashNavBtn"/);
  assert.match(popupHtml, /id="categorySaveBtn"/);
  assert.match(popupHtml, /id="favoritesSearchInput"/);
  assert.match(popupHtml, /id="categoriesSearchInput"/);
  assert.match(popupHtml, /class="settings-group collapsed"[\s\S]*?class="settings-group-body" aria-hidden="true" inert/);
  assert.match(popupHtml, /id="compactPopupWidth"/);
  assert.match(popupHtml, /id="compactPopupHeight"/);
  assert.match(popupHtml, /id="compactBackgroundImage"/);
  assert.match(popupHtml, /id="backgroundImagePreview"[^>]*tabindex="-1"/s);
  assert.match(popupHtml, /id="backgroundPositionValue"/);
  assert.match(popupHtml, /id="resetBackgroundPositionBtn"/);
  assert.match(popupHtml, /id="clearBackgroundImageBtn"/);
  assert.match(popupHtml, /id="compactClassificationMode"/);
  assert.match(popupHtml, /id="compactKeywordWeight"/);
  assert.match(popupHtml, /id="compactAiAutoClassify"/);
  assert.match(popupHtml, /id="compactAiCreateCategories"/);
  assert.match(popupHtml, /value="openai_compatible"/);
  assert.match(popupHtml, /value="anthropic_compatible"/);
  assert.match(popupHtml, /id="compactApiEndpoint"/);
  assert.match(popupHtml, /id="compactApiEndpointField"/);
  const mainViewHtml = popupHtml.match(/<main id="mainView">([\s\S]*?)<\/main>/)?.[1] || '';
  assert.doesNotMatch(mainViewHtml, /id="recentSection"|id="foldersList"|id="categoryRulesList"/);
  assert.doesNotMatch(popupHtml, /id="libraryPanel"|id="libraryToggleBtn"/);
  assert.doesNotMatch(popupHtml, /id="compactKeywordRules"/);
  ['glass', 'white', 'gray', 'black', 'parchment'].forEach((themeStyle) => {
    assert.match(popupHtml, new RegExp(`option value="${themeStyle}"`));
  });
  assert.match(popupHtml, /id="compactBookmarkWriteMode"/);
  assert.match(popupHtml, /id="compactBookmarkOrganizeEnabled"/);
  assert.match(popupHtml, /id="compactBookmarkAutoCapture"/);
  assert.match(popupHtml, /id="compactOrganizeBtn"/);
  assert.match(popupHtml, /id="bookmarkBackupCreateBtn"/);
  assert.match(popupHtml, /id="bookmarkBackupPreviewBtn"/);
  assert.match(popupHtml, /id="bookmarkBackupRestoreBtn"/);
  assert.match(popupHtml, /id="bookmarkBackupExportBtn"/);
  assert.match(popupHtml, /id="bookmarkBackupImportInput"/);
  assert.doesNotMatch(popupHtml, /id="compactSaveBtn"/);
  assert.doesNotMatch(popupJs, /compactSaveBtn/);
  assert.match(popupJs, /async function persistSettingsPatch\(/);
  assert.match(popupJs, /function setSettingsGroupCollapsed\(/);
  assert.match(popupJs, /function renderCategorySelectControl\(/);
  assert.match(popupJs, /function setCategorySelectOpen\(/);
  assert.match(popupJs, /categorySelect\.dispatchEvent\(new Event\('change'/);
  assert.doesNotMatch(popupJs, /t\('folderStats'/);
  assert.match(popupJs, /t\('folderItemCount'/);
  assert.equal(i18n.MESSAGES.zh_CN.folderItemCount, '{{count}} 条');
  assert.equal(i18n.MESSAGES.en.folderItemCount, '{{count}} saved');
  assert.match(popupJs, /body\.toggleAttribute\('inert', collapsed\)/);
  assert.match(popupJs, /item\.dataset\.searchText \|\| item\.textContent/);
  assert.match(popupJs, /data-search-text=/);
  assert.match(popupJs, /settingsAutoSaved/);
  assert.match(popupJs, /const MAX_BACKGROUND_IMAGE_BYTES = 800 \* 1024/);
  assert.match(popupJs, /file\.size > MAX_BACKGROUND_IMAGE_BYTES/);
  assert.match(popupJs, /customBackgroundPositionX:\s*50/);
  assert.match(popupJs, /customBackgroundPositionY:\s*50/);
  assert.match(popupJs, /function normalizeBackgroundPosition\(/);
  assert.match(popupJs, /function handleBackgroundPositionPointerDown\(/);
  assert.match(popupJs, /backgroundImagePreview\.tabIndex = hasImage \? 0 : -1/);
  assert.match(popupJs, /async function persistBackgroundPosition\(/);
  assert.match(popupJs, /backgroundImagePreview\.addEventListener\('pointermove'/);
  assert.match(popupJs, /backgroundImagePreview\.addEventListener\('keydown'/);
  assert.match(i18n.MESSAGES.zh_CN.customBackgroundHint, /拖动/);
  assert.match(i18n.MESSAGES.en.customBackgroundHint, /Drag/);
  assert.match(i18n.MESSAGES.zh_CN.backgroundPositionSaved, /自动保存/);
  assert.match(i18n.MESSAGES.en.backgroundPositionAriaLabel, /arrow keys/);
  assert.match(popupJs, /bookmarkRestoreLegacyOnlyBadge/);
  assert.match(popupJs, /hasRestorableBookmarkPoint/);
  assert.match(
    popupHtml,
    /id="compactBookmarkFields"[\s\S]*?<\/div>\s*<label class="compact-toggle" for="compactBookmarkOrganizeEnabled"/
  );
  assert.match(popupHtml, /class="compact-toggle" for="compactBookmarkAutoCapture"/);
  assert.match(popupHtml, /class="bookmark-actions"/);
  assert.match(backgroundJs, /bookmark-events\.js/);
  assert.match(bookmarkEventsJs, /chrome\.bookmarks\.onCreated/);
  assert.match(bookmarkEventsJs, /chrome\.bookmarks\.onRemoved/);
  assert.match(bookmarkEventsJs, /chrome\.bookmarks\.onMoved/);
  assert.match(bookmarkEventsJs, /chrome\.bookmarks\.onChanged/);
  assert.match(bookmarkEventsJs, /chrome\.bookmarks\.onChildrenReordered/);
  assert.match(favoritesServiceJs, /chrome\.notifications\.create/);
  assert.match(favoritesServiceJs, /pendingBrowserActivity/);
  assert.match(backgroundJs, /organizeBookmarks/);
  assert.match(backgroundJs, /importScripts\([^)]*bookmark-backup\.js/);
  assert.match(backgroundJs, /importScripts\([^)]*order-utils\.js/);
  assert.match(backgroundJs, /importScripts\([^)]*favorites-service\.js/);
  assert.match(favoritesServiceJs, /ensureBookmarkRestorePointUnlocked/);
  assert.match(backgroundJs, /const MESSAGE_ROUTES = Object\.freeze\(\{/);
  assert.match(backgroundJs, /function routeMessage\(route, message, sendResponse\)/);
  assert.doesNotMatch(backgroundJs, /if \(message\.type ===/);
  BACKGROUND_MESSAGE_TYPES.forEach((type) => {
    assert.match(backgroundJs, new RegExp(`\\n  ${type}: \\{`));
  });
  assert.match(backgroundJs, /recoverManagedFavorites/);
  assert.match(favoritesServiceJs, /collectManagedStructure/);
  assert.match(popupJs, /type:\s*'recoverManagedFavorites'/);
  assert.match(favoritesServiceJs, /SmartFavBookmarks\.removeFavorite/);
  assert.match(favoritesServiceJs, /async function reclassifyFavorites\(\)/);
  assert.match(favoritesServiceJs, /SmartFavBookmarks\.syncManagedFolders/);
  assert.match(favoritesServiceJs, /SmartFavBookmarks\.syncManagedOrder/);
  assert.match(
    favoritesServiceJs,
    /本文件是单一事务边界|单一事务边界/
  );
  assert.ok(
    backgroundJs.split('\n').length - 1 <= 280,
    'background.js should remain a thin lifecycle and transport layer'
  );
  assert.deepEqual(
    Array.from(
      backgroundJs.matchAll(/^function ([A-Za-z0-9_]+)\(/gm),
      (match) => match[1]
    ),
    [
      'scheduleTrashCleanup',
      'createDefaultSettings',
      'readFavoritesFallback',
      'routeMessage'
    ]
  );
  assert.equal(constants.TRASH_RETENTION_MS, 7 * 24 * 60 * 60 * 1000);
  assert.match(backgroundJs, /importScripts\([^)]*constants\.js/);
  assert.match(
    backgroundJs,
    /importScripts\(\s*'constants\.js',\s*'folder-tree\.js',\s*'state-store\.js',\s*'bookmark-guard\.js'/
  );
  assert.match(backgroundJs, /\} = SmartFavStateStore;/);
  assert.match(
    backgroundJs,
    /const bookmarkGuard = SmartFavBookmarkGuard\.createBookmarkGuard\(\{ chrome \}\)/
  );
  assert.doesNotMatch(backgroundJs, /function withBookmarkLayoutLock\(/);
  assert.doesNotMatch(backgroundJs, /let bookmarkLayoutQueue =/);
  assert.match(popupHtml, /<script src="constants\.js/);
  assert.match(
    manifest.content_security_policy.extension_pages,
    /script-src 'self'/
  );
  assert.match(backgroundJs, /chrome\.alarms\.onAlarm\.addListener/);
  assert.match(popupJs, /type:\s*'deleteFavorite',\s*favoriteId/);
  assert.match(popupJs, /type:\s*'reclassifyFavorites'/);
  assert.match(popupJs, /sendRuntimeMessage\('syncManagedOrder', \{ order \}\)/);
  assert.match(popupJs, /orderSyncedToBrowser/);
  assert.equal(typeof browserBookmarks.syncManagedOrder, 'function');
  assert.equal(typeof browserBookmarks.moveManagedFavorite, 'function');
  assert.equal(typeof browserBookmarks.getManagedBookmarkInfo, 'function');
  assert.match(popupJs, /async function showView\(view\)/);
  assert.match(popupJs, /activeView === 'favorites'/);
  assert.match(popupJs, /activeView === 'categories'/);
  assert.match(popupJs, /activeView === 'trash'/);
  assert.match(popupJs, /async function applyAIResponse\(response\)/);
  assert.match(popupJs, /currentSettings\.aiCreateCategories/);
  assert.match(popupJs, /classificationMode/);
  assert.match(popupJs, /customBackgroundImage/);
  assert.match(popupJs, /chrome\.permissions\.request\(\{ origins: \[validation\.originPattern\] \}/);
  assert.match(popupJs, /SmartFavAI\.validateEndpoint/);
  assert.match(popupJs, /async function renderRecentlyDeleted\(\)/);
  assert.match(popupJs, /async function showPendingBrowserActivity\(\)/);
  assert.match(
    popupJs,
    /<textarea[\s\S]{0,260}class="category-keywords-input"[\s\S]{0,260}aria-describedby="keywordSeparatorHint"/
  );
  assert.match(
    popupJs,
    /categoryRulesList\.addEventListener\('focusout',[\s\S]{0,180}updateCategoryKeywordsFromInput\(event\.target, \{ format: true \}\)/
  );
  assert.match(popupJs, /chrome\.storage\.onChanged\.addListener/);
  assert.match(backgroundJs, /bookmarkOrganizeEnabled/);
  assert.match(backgroundJs, /bookmarkAutoCaptureEnabled/);
  assert.doesNotMatch(
    backgroundJs,
    /!settings\.browserBookmarksEnabled\s*\|\|\s*!settings\.bookmarkAutoCaptureEnabled/
  );
  assert.doesNotMatch(
    backgroundJs,
    /organizeBrowserBookmarks\(\)[\s\S]{0,180}!settings\.browserBookmarksEnabled/
  );
  assert.match(popupJs, /const saved = await persistBookmarkSettings/);
  assert.match(popupJs, /if \(saved && enabled\) await runOrganizeBookmarks\(\)/);
  assert.match(popupJs, /class="favorite-delete-button"/);
  assert.match(popupJs, /class="favorite-move-select"/);
  assert.match(popupJs, /sendRuntimeMessage\('moveFavorite'/);
  assert.match(popupJs, /function initDynamicThemedSelectControls\(container\)/);
  assert.match(popupHtml, /id="folderPickerView"[\s\S]{0,120}aria-labelledby="folderPickerTitle"/);
  assert.match(popupHtml, /id="folderPickerSearchInput"/);
  assert.match(popupHtml, /id="folderPickerBreadcrumb"/);
  assert.match(popupHtml, /id="folderPickerList"[\s\S]{0,80}role="list"/);
  assert.match(popupJs, /function openFolderDestinationPicker\(controlOrSelect\)/);
  assert.match(popupJs, /function renderFolderDestinationPicker\(\)/);
  assert.match(popupJs, /function closeFolderDestinationPicker\(/);
  assert.match(popupJs, /button\.addEventListener\('click', \(\) => openFolderDestinationPicker\(control\)\)/);
  assert.match(popupJs, /setPrimaryViewVisibility\(activeView\)/);
  assert.match(popupCss, /\.folder-picker-view\s*\{/);
  assert.match(popupCss, /\.folder-picker-list\s*\{/);
  assert.match(popupCss, /\.folder-picker-row\.is-selected \.folder-picker-check/);
  assert.match(popupJs, /select\.favorite-move-select/);
  assert.match(popupJs, /select\.category-parent-select/);
  assert.match(popupJs, /select\.category-delete-target/);
  assert.match(
    popupJs,
    /<option value="" disabled>\$\{escapeHtml\(t\('chooseFolder'\)\)\}<\/option>/
  );
  assert.match(popupJs, /function selectDynamicThemedSelectValue\(/);
  assert.match(popupJs, /parts\.select\.dispatchEvent\(new Event\('change', \{ bubbles: true \}\)\)/);
  assert.match(popupJs, /menu\.setAttribute\('aria-labelledby', button\.id\)/);
  assert.match(popupJs, /syncDynamicThemedSelect\(event\.target\)/);
  assert.match(popupJs, /function buildFolderDomainLearningProposal\(/);
  assert.match(popupJs, /function createFolderLearningResult\(/);
  assert.match(popupJs, /elements\.pageLearningCheckbox\.checked = !isFallback/);
  assert.match(popupJs, /suggestedFolderId: recommendedCategory/);
  assert.match(popupJs, /manuallyCategorized: selectedFolderId !== recommendedCategory/);
  assert.match(popupJs, /schedulePopupClose\(learningResult \? 6500 : 1300\)/);
  assert.match(popupJs, /async function updateStoredSettings\(settingsPatch\)/);
  assert.match(popupJs, /sendRuntimeMessage\('updateSettings', \{ patch: settingsPatch \}\)/);
  assert.match(backgroundJs, /\n  updateSettings: \{/);
  assert.match(
    popupJs,
    /class="favorite-row favorite-row-card\$\{inFolder \? ' favorite-row-in-folder' : ''\}"/
  );
  assert.match(popupJs, /draggable="true"[\s\S]{0,160}data-favorite-id=/);
  assert.match(popupJs, /data-favorite-url=/);
  assert.match(popupJs, /SmartFavOrder\.reorderValues/);
  assert.match(popupJs, /async function saveFavoriteOrder\(folderId, nextIds/);
  assert.match(popupJs, /async function updateStoredFavoriteOrder\(folderId, orderedFavoriteIds\)/);
  assert.match(backgroundJs, /\n  updateFavoriteOrder: \{/);
  assert.match(popupJs, /aria-keyshortcuts="Alt\+ArrowUp Alt\+ArrowDown"/);
  assert.match(
    popupHtml,
    /<script src="order-utils\.js\?v=[^"]+"><\/script>\s*<script src="popup\.js/
  );
  assert.match(
    popupHtml,
    /<script src="ai-client\.js\?v=[^"]+"><\/script>\s*<script src="ai-keyword-suggestions\.js/
  );
  assert.match(popupJs, /async function analyzeCategoryKeywordsWithAI\(\)/);
  assert.match(popupJs, /SmartFavAIKeywordSuggestions\.buildCategoryProfiles/);
  assert.match(popupJs, /SmartFavAIKeywordSuggestions\.mergeIntoCategoryDraft/);
  assert.match(popupJs, /const metadata = showCategory \? `\$\{category\} · \$\{hostname\}` : hostname/);
  // 文件夹行已与收藏行同构：folder-glyph + folder-info(标题 + folder-meta 副标题/条数)。
  // 旧的 category-header / category-count 横幅已移除，进文件夹后直接列收藏。
  assert.match(popupJs, /class="folder-glyph"/);
  assert.match(popupJs, /class="folder-glyph"[\s\S]{0,160}<svg/);
  assert.match(popupJs, /class="folder-info"/);
  assert.match(popupJs, /class="folder-meta"/);
  assert.match(popupJs, /class="favorite-list-rows"/);
  assert.equal((popupHtml.match(/class="home-navigation-icon"/g) || []).length, 2);
  assert.equal((popupHtml.match(/class="empty-state-icon"/g) || []).length, 5);
  assert.doesNotMatch(popupHtml, /📭|🔍|🗂️|🗑️/);
  assert.match(popupJs, /const categoryToKeep = activeView === 'favorites' \? activeFavoriteCategory : null/);
  assert.match(
    popupJs,
    /if \(categoryToKeep\) \{[\s\S]{0,360}showFavoritesByCategory\(categoryToKeep, favorites, result\.favoriteOrder\)/
  );
  assert.match(popupJs, /async function deleteFavorite\(identifier\)/);
  assert.match(popupJs, /showingAllFavorites = !showingAllFavorites/);
  assert.match(popupJs, /t\(showingAllFavorites \? 'showLess' : 'viewAll'\)/);
  assert.match(
    popupJs,
    /compactBookmarkOrganizeEnabled\.addEventListener\('change', handleBookmarkOrganizeChange\)/
  );
  assert.match(
    popupJs,
    /compactBookmarkAutoCapture\.addEventListener\('change', handleBookmarkAutoCaptureChange\)/
  );
  assert.match(
    favoritesServiceJs,
    /if \(shouldOrganize\) \{/
  );
  assert.match(favoritesServiceJs, /SmartFavBookmarks\.writeFavorite\(/);
  // 只开「整理」不开「自动采集」时仍按分类归位浏览器书签，但不得删除同网址的其他副本
  // （本地没有记录，删除既不可追溯也无法恢复）。
  assert.match(favoritesServiceJs, /if \(settings\.bookmarkWriteMode !== 'add' && shouldCapture\)/);
  assert.match(popupJs, /chrome\.tabs\.update\(activeTab\.id, \{ url \}/);
  // P3 合并后返回按钮已移除（面包屑覆盖导航），改为验证统一面包屑原语已接入。
  assert.match(popupJs, /SmartFavFolderNav\.renderBreadcrumb/);
  assert.match(
    i18n.MESSAGES.zh_CN.browserFolderNote,
    /不删除内容/
  );
  assert.match(
    i18n.MESSAGES.en.browserFolderNote,
    /never deletes/
  );
  assert.match(i18n.MESSAGES.zh_CN.browserBookmarksHint, /收藏或删除/);
  assert.match(i18n.MESSAGES.en.browserBookmarksHint, /saving or deleting/);
  assert.match(popupCss, /--popup-width:\s*360px/);
  assert.match(popupCss, /--popup-height:\s*560px/);
  assert.match(popupCss, /html,\s*body\s*\{[^}]*width:\s*var\(--popup-width\);[^}]*height:\s*var\(--popup-height\);/s);
  assert.match(popupCss, /html,\s*body\s*\{[^}]*border-radius:\s*var\(--shell-radius\);[^}]*overflow:\s*hidden;/s);
  assert.match(popupCss, /body\s*\{[^}]*padding:\s*0;[^}]*contain:\s*paint;/s);
  assert.match(popupCss, /--shell-radius:\s*0/);
  assert.match(popupCss, /\.app-shell\s*\{[^}]*border:\s*0;[^}]*border-radius:\s*0;[^}]*box-shadow:\s*none;/s);
  assert.match(popupCss, /\.panel-view,\s*\.settings-view\s*\{[^}]*overflow-y:\s*auto;/s);
  assert.match(popupCss, /\.content-back-button\s*\{/);
  assert.match(popupCss, /\.view-back-row\s*\{[^}]*position:\s*sticky;[^}]*top:\s*0;/s);
  assert.match(popupCss, /\.search-bar\s*\{[^}]*top:\s*var\(--view-back-row-height\);/s);
  assert.match(popupCss, /\.search-bar\s*\{[^}]*background:\s*var\(--search-bar-bg\);/s);
  assert.match(popupCss, /\.search-bar input\s*\{[^}]*background:\s*var\(--search-input-bg\);/s);
  assert.match(popupCss, /\.category-create-status:empty\s*\{[^}]*display:\s*none;/s);
  assert.match(popupCss, /\.category-select-menu\s*\{[^}]*top:\s*calc\(100% \+ 5px\);/s);
  assert.match(popupCss, /\.themed-native-select\s*\{[^}]*display:\s*none !important;/s);
  assert.match(popupCss, /\.themed-select-menu\s*\{[^}]*background:\s*var\(--settings-menu-bg\);/s);
  assert.match(popupCss, /\.themed-select-option\[aria-selected="true"\]\s*\{/);
  assert.match(popupCss, /\.themed-select-control-favorite \.themed-select-menu\s*\{[^}]*width:\s*184px;/s);
  assert.match(
    popupCss,
    /\.category-rule-item \.themed-select-control-compact\.is-open \.themed-select-menu[\s\S]{0,260}position:\s*relative;[\s\S]{0,260}width:\s*100%;/
  );
  assert.match(popupJs, /const opensInsideCategoryCard = parts\.control\.classList\.contains\(/);
  assert.match(popupCss, /\.favorite-row-card\.has-open-themed-select\s*\{[^}]*overflow:\s*visible;/s);
  assert.match(popupCss, /\.settings-native-select\s*\{[^}]*display:\s*none;/s);
  assert.match(popupCss, /\.settings-select-menu\s*\{[^}]*background:\s*var\(--settings-menu-bg\);/s);
  assert.match(popupCss, /\.settings-select-option\[aria-selected="true"\]\s*\{/);
  assert.match(popupCss, /\.settings-group\.has-open-settings-select/);
  assert.match(popupCss, /\.save-card\.has-open-select\s*\{[^}]*z-index:\s*40;/s);
  assert.match(popupCss, /\.settings-group-header\s*\{[^}]*padding:\s*10px 14px;/s);
  assert.match(popupCss, /\.background-image-field\s*\{/);
  assert.match(popupCss, /--custom-background-position:\s*50% 50%/);
  assert.match(popupCss, /background-position:\s*center, var\(--custom-background-position\)/);
  assert.match(popupCss, /\.background-image-preview\s*\{[^}]*touch-action:\s*none;/s);
  assert.match(popupCss, /:root\[data-theme="glass"\] \.background-upload-button/);
  assert.match(popupCss, /\.trash-row\s*\{/);
  assert.match(popupCss, /\.favorite-row-in-folder\s*\{/);
  assert.match(popupCss, /\.favorite-row-card\s*\{/);
  assert.match(popupCss, /\.favorite-row-card \.recent-title\s*\{[^}]*-webkit-line-clamp:\s*2;/s);
  assert.match(popupCss, /\.favorite-row-card \.favorite-delete-button\s*\{[^}]*min-width:\s*48px;/s);
  assert.match(popupCss, /\.learning-prompt\s*\{/);
  assert.match(popupCss, /\.confidence-badge\.confidence-high\s*\{/);
  assert.match(popupCss, /\.page-learning-option\s*\{/);
  assert.match(popupCss, /\.notice-action\s*\{/);
  assert.match(popupCss, /\.reorder-grip\s*\{/);
  assert.match(popupCss, /\.folder-item\.is-drop-before,/);
  assert.match(popupCss, /\.folder-item\.is-drop-top::before,/);
  assert.match(popupCss, /\.folder-item\.is-drop-bottom::after\s*\{/);
  // 文件夹行已单列化：左右竖线落点标记不再存在，只保留上/下横线
  assert.doesNotMatch(popupCss, /\.folder-item\.is-drop-left/);
  assert.doesNotMatch(popupCss, /\.folder-item\.is-drop-right/);
  assert.doesNotMatch(popupCss, /content:\s*attr\(data-drop-position\)/);
  assert.doesNotMatch(popupJs, /dataset\.dropPosition/);
  assert.match(popupJs, /function getGridDropDirection\(event, target\)/);
  assert.match(popupJs, /function getGridDropPlacement\(direction\)/);
  assert.match(popupJs, /const SETTINGS_SELECT_IDS = \[/);
  assert.match(popupJs, /function initSettingsSelectControls\(\)/);
  assert.match(popupJs, /function showCategoryCreateStatus\(/);
  assert.match(popupJs, /showCategoryCreateStatus\(t\('categoryCreated', \{ name \}\), 'success'\)/);
  assert.doesNotMatch(popupJs, /newRuleInput\.focus/);
  assert.match(popupJs, /function setSettingsSelectOpen\(/);
  assert.match(popupJs, /select\.dispatchEvent\(new Event\('change', \{ bubbles: true \}\)\)/);
  assert.match(popupJs, /target\.classList\.add\(`is-drop-\$\{direction\}`\)/);
  assert.match(popupJs, /t\('folderDropPreview'/);
  assert.doesNotMatch(popupJs, /applyFolderDropPreviewFixture/);
  assert.doesNotMatch(popupJs, /params\.get\('dropPreview'\)/);
  assert.match(i18n.MESSAGES.zh_CN.folderDropPreview, /预计.*第.*位/);
  assert.match(i18n.MESSAGES.en.folderDropPreview, /position/);
  assert.match(popupCss, /\.favorite-row-in-folder\.is-drop-before\s*\{/);
  assert.match(popupCss, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(popupCss, /\.folder-item\.motion-settled/);
  assert.match(popupCss, /input::\-webkit-search-cancel-button\s*\{[^}]*appearance:\s*none/s);
  assert.match(
    popupCss,
    /\.appearance-toggle input\[type="checkbox"\],[\s\S]{0,320}\.page-learning-option input\[type="checkbox"\]\s*\{[^}]*flex:\s*0 0 18px;[^}]*width:\s*18px;[^}]*height:\s*18px;[^}]*appearance:\s*none;/s
  );
  assert.match(
    popupCss,
    /input\[type="checkbox"\]:focus-visible[\s\S]{0,260}box-shadow:\s*inset 0 0 0 2px var\(--focus-ring\);/
  );
  assert.match(popupCss, /\.folder-meta\s*\{/);
  assert.doesNotMatch(popupCss, /\.category-count\s*\{/);
  assert.doesNotMatch(popupCss, /\.category-header\s*\{/);
  assert.match(popupCss, /data-custom-background="true"/);
  assert.match(popupCss, /\.home-navigation-item\s*\{[^}]*min-height:\s*54px;/s);
  assert.match(popupCss, /\.home-navigation-icon svg\s*\{/);
  assert.match(popupCss, /\.empty-state-icon svg\s*\{/);
  assert.match(popupCss, /--shadow:\s*none/);
  // 纯磨砂亚克力只保留 blur + saturate，不再叠加 brightness、高光或光场素材。
  assert.match(popupCss, /--panel-backdrop-filter:\s*blur\(\d+px\)\s+saturate\(\d+%\)/);
  assert.doesNotMatch(popupCss, /--panel-backdrop-filter:[^;]*brightness\(/);
  assert.match(popupCss, /backdrop-filter:\s*var\(--panel-backdrop-filter\)/);
  assert.match(popupCss, /--panel-highlight:\s*transparent/);
  assert.match(popupCss, /--panel-sheen:\s*none/);
  assert.match(popupCss, /--shell-sheen:\s*none/);
  assert.match(
    popupCss,
    /\.button-primary:hover:not\(:disabled\)\s*\{[^}]*box-shadow:\s*inset 0 0 0 999px rgba\(0,\s*0,\s*0,\s*0\.12\);/s
  );
  assert.doesNotMatch(
    popupCss,
    /\.button-primary:hover[^{]*\{[^}]*background:/s
  );
  assert.doesNotMatch(popupCss, /body::before/);
  assert.doesNotMatch(popupCss, /body::after/);
  // 玻璃主题会用 .app-shell::before 铺一层光泽；该伪元素必须限定在玻璃主题下，
  // 不允许出现无条件的全局遮罩层。
  assert.doesNotMatch(popupCss, /(?<!\[data-theme="glass"\] )\.app-shell::before/);
  assert.match(popupCss, /\[data-theme="glass"\] \.app-shell::before/);
  assert.doesNotMatch(popupCss, /@media\s*\(max-width:\s*346px\)[\s\S]*body\s*\{\s*width:\s*100vw/);

  const htmlKeys = [...popupHtml.matchAll(/data-i18n(?:-[\w-]+)?="([^"]+)"/g)]
    .map((match) => match[1]);
  const jsKeys = [...popupJs.matchAll(/\bt\('([^']+)'/g)]
    .map((match) => match[1]);
  [...new Set([...htmlKeys, ...jsKeys])].forEach((key) => {
    assert.ok(i18n.MESSAGES.zh_CN[key], `Missing zh_CN UI message: ${key}`);
    assert.ok(i18n.MESSAGES.en[key], `Missing en UI message: ${key}`);
  });
}

function verifyManualOrdering() {
  assert.deepEqual(
    orderUtils.reorderValues(['视频', '编程', '工具', '学习'], '学习', '编程', 'before'),
    ['视频', '学习', '编程', '工具']
  );
  assert.deepEqual(
    orderUtils.reorderValues(['视频', '编程', '工具', '学习'], '视频', '工具', 'after'),
    ['编程', '工具', '视频', '学习']
  );
  assert.deepEqual(
    orderUtils.moveValue(['视频', '编程', '工具'], '编程', 1),
    ['视频', '工具', '编程']
  );
  assert.deepEqual(
    orderUtils.moveValue(['视频', '编程', '工具'], '视频', -1),
    ['视频', '编程', '工具']
  );

  const favorites = [
    { title: 'Alpha', url: 'https://alpha.example.com', category: '编程' },
    { title: 'Design', url: 'https://design.example.com', category: '工具' },
    { title: 'Beta', url: 'https://beta.example.com', category: '编程' },
    { title: 'Gamma', url: 'https://gamma.example.com', category: '编程' }
  ];
  const reorderedUrls = orderUtils.reorderFavoriteUrls(
    favorites,
    '编程',
    [],
    'https://alpha.example.com',
    'https://gamma.example.com',
    'after'
  );
  assert.deepEqual(reorderedUrls, [
    'https://beta.example.com',
    'https://gamma.example.com',
    'https://alpha.example.com'
  ]);
  assert.deepEqual(
    orderUtils.applyFavoriteOrder(favorites, '编程', reorderedUrls)
      .map((favorite) => favorite.title),
    ['Beta', 'Gamma', 'Alpha']
  );

  const favoritesWithNewItem = [
    { title: 'Newest', url: 'https://new.example.com', category: '编程' },
    ...favorites
  ];
  assert.deepEqual(
    orderUtils.applyFavoriteOrder(favoritesWithNewItem, '编程', reorderedUrls)
      .map((favorite) => favorite.title),
    ['Newest', 'Beta', 'Gamma', 'Alpha']
  );
  assert.deepEqual(
    orderUtils.moveFavoriteUrl(
      favorites,
      '编程',
      reorderedUrls,
      'https://gamma.example.com',
      -1
    ),
    [
      'https://gamma.example.com',
      'https://beta.example.com',
      'https://alpha.example.com'
    ]
  );

  const crossCategory = orderUtils.moveFavoriteAcrossCategories(
    favorites,
    {
      编程: [
        'https://beta.example.com',
        'https://gamma.example.com',
        'https://alpha.example.com'
      ],
      工具: ['https://design.example.com']
    },
    'https://beta.example.com',
    '工具'
  );
  assert.equal(crossCategory.status, 'ok');
  assert.equal(crossCategory.previousCategory, '编程');
  assert.equal(crossCategory.favorite.category, '工具');
  assert.deepEqual(crossCategory.favoriteOrder.编程, [
    'https://gamma.example.com',
    'https://alpha.example.com'
  ]);
  assert.deepEqual(crossCategory.favoriteOrder.工具, [
    'https://design.example.com',
    'https://beta.example.com'
  ]);
  assert.deepEqual(
    orderUtils.applyFavoriteOrder(
      crossCategory.favorites,
      '工具',
      crossCategory.favoriteOrder.工具
    ).map((favorite) => favorite.url),
    [
      'https://design.example.com',
      'https://beta.example.com'
    ]
  );
}

function verifyBilingualClassification() {
  const zhDefaults = classifier.getDefaults('zh_CN');
  const enDefaults = classifier.getDefaults('en');
  const zhResult = classifier.classify(
    { title: 'JavaScript 编程教程', url: 'https://github.com/example', description: '' },
    { language: 'zh_CN', ...zhDefaults }
  );
  const enResult = classifier.classify(
    { title: 'JavaScript programming tutorial', url: 'https://github.com/example', description: '' },
    { language: 'en', categories: enDefaults.categories, keywordRules: enDefaults.keywordRules }
  );
  assert.equal(zhResult.category, '编程');
  assert.equal(enResult.category, 'Programming');
  assert.match(zhResult.summary, /匹配到/);
  assert.match(enResult.summary, /Matched/);
  assert.equal(i18n.translate('zh_CN', 'settings'), '设置');
  assert.equal(i18n.translate('en', 'settings'), 'Settings');
  assert.deepEqual(
    classifier.splitKeywords('设计， UI; Figma；\n"UX research", 设计'),
    ['设计', 'UI', 'Figma', 'UX research']
  );
  assert.deepEqual(
    classifier.splitKeywords('design AI machine-learning'),
    ['design', 'AI', 'machine-learning']
  );
  const quotedKeywords = ['design', 'machine learning', 'AI'];
  const formattedKeywords = classifier.formatKeywords(quotedKeywords);
  assert.equal(formattedKeywords, 'design, "machine learning", AI');
  assert.deepEqual(classifier.splitKeywords(formattedKeywords), quotedKeywords);
  const serializedRules = classifier.rulesToText(
    ['Research'],
    { Research: ['machine learning', 'AI'] },
    'en'
  );
  assert.equal(serializedRules, 'Research="machine learning", ai');
  assert.deepEqual(
    classifier.textToRules(serializedRules, ['Research'], 'en'),
    { Research: ['machine learning', 'ai'] }
  );
  assert.match(i18n.MESSAGES.zh_CN.keywordSeparatorHint, /空格/);
  assert.match(i18n.MESSAGES.en.keywordSeparatorHint, /spaces/);
  assert.equal(
    i18n.translate('en', 'saveToCategory', { category: 'Tools' }),
    'Save to “Tools”'
  );
  const customResult = classifier.classify(
    { title: 'Figma interface design', url: 'https://figma.com/file/example', description: '' },
    {
      language: 'en',
      categories: ['Design', 'Other'],
      keywordRules: { Design: ['figma', 'interface'], Other: [] }
    }
  );
  assert.equal(customResult.category, 'Design');
  assert.deepEqual(customResult.tags, ['figma', 'interface']);
  assert.equal(customResult.confidence, 'high');

  const customFolderResult = classifier.classify(
    {
      title: 'GitHub · Build and ship software',
      url: 'https://github.com/',
      description: ''
    },
    {
      language: 'zh_CN',
      categories: [...zhDefaults.categories, '构建'],
      keywordRules: {
        ...zhDefaults.keywordRules,
        构建: ['build']
      }
    }
  );
  assert.equal(customFolderResult.category, '构建');
  assert.deepEqual(customFolderResult.tags, ['build']);

  const weightedKeywordResult = classifier.classify(
    {
      title: 'Weekly notes',
      url: 'https://example.com/notes',
      description: '',
      keywords: ['browser automation', 'playwright']
    },
    {
      language: 'en',
      categories: ['Automation', 'Other'],
      keywordRules: {
        Automation: ['browser automation', 'playwright'],
        Other: []
      },
      classificationMode: 'weighted',
      classificationWeights: {
        title: 1,
        keywords: 10,
        url: 1,
        description: 1
      }
    }
  );
  assert.equal(weightedKeywordResult.category, 'Automation');
  assert.equal(weightedKeywordResult.method, 'weighted');
  assert.equal(weightedKeywordResult.weights.keywords, 10);
  assert.ok(weightedKeywordResult.scoreRatios.Automation > 99);

  const vectorResult = classifier.classify(
    {
      title: 'Vector database guide',
      url: 'https://example.com/guide',
      description: 'Semantic retrieval for an AI knowledge base',
      keywords: ['embeddings', 'semantic search']
    },
    {
      language: 'en',
      categories: ['AI Research', 'Cooking', 'Other'],
      keywordRules: {
        'AI Research': ['vector database', 'embedding', 'semantic retrieval'],
        Cooking: ['recipe', 'kitchen'],
        Other: []
      },
      classificationMode: 'vector'
    }
  );
  assert.equal(vectorResult.category, 'AI Research');
  assert.equal(vectorResult.method, 'vector');
  assert.ok(vectorResult.score > 4);
  assert.ok(vectorResult.scoreRatios['AI Research'] > vectorResult.scoreRatios.Cooking);

  assert.equal(
    classifier.normalizeDomain('https://www.docs.example.com/guide'),
    'docs.example.com'
  );
  assert.equal(classifier.parseDomainRule('domain:docs.example.com'), 'docs.example.com');
  assert.equal(classifier.buildKeywordIndex({
    Research: ['domain:docs.example.com', 'research']
  }).has('domain:docs.example.com'), false);

  const learningSettings = {
    language: 'en',
    categories: ['Programming', 'Research', 'Other'],
    keywordRules: {
      Programming: ['code', 'domain:docs.example.com'],
      Research: ['research'],
      Other: []
    }
  };
  const learningProposal = classifier.createDomainLearningProposal(
    {
      title: 'Example documentation',
      url: 'https://docs.example.com/guide'
    },
    'Research',
    learningSettings
  );
  assert.equal(learningProposal.keyword, 'domain:docs.example.com');
  assert.deepEqual(learningProposal.previousCategories, ['Programming']);
  const learned = classifier.applyDomainLearning(learningSettings, learningProposal);
  assert.ok(learned.settings.keywordRules.Research.includes('domain:docs.example.com'));
  assert.ok(!learned.settings.keywordRules.Programming.includes('domain:docs.example.com'));
  assert.ok(learningSettings.keywordRules.Programming.includes('domain:docs.example.com'));
  const revertedLearning = classifier.revertDomainLearning(learned.settings, learned);
  assert.deepEqual(
    revertedLearning.keywordRules,
    classifier.mergeRules(
      learningSettings.categories,
      learningSettings.keywordRules,
      learningSettings.language
    )
  );
  assert.throws(
    () => classifier.revertDomainLearning(learned.settings, {}),
    /Invalid domain learning rollback/
  );

  const domainResult = classifier.classify(
    {
      title: 'An unrelated title',
      url: 'https://api.docs.example.com/reference',
      description: ''
    },
    learned.settings
  );
  assert.equal(domainResult.category, 'Research');
  assert.equal(domainResult.matchType, 'domain');
  assert.equal(domainResult.confidence, 'high');
  assert.deepEqual(domainResult.tags, ['docs.example.com']);
  assert.match(domainResult.summary, /remembered domain rule/);
  const vectorDomainResult = classifier.classify(
    {
      title: 'Code and programming reference',
      url: 'https://api.docs.example.com/reference',
      description: 'javascript python developer'
    },
    {
      ...learned.settings,
      classificationMode: 'vector'
    }
  );
  assert.equal(vectorDomainResult.category, 'Research');
  assert.equal(vectorDomainResult.matchType, 'domain');
  assert.equal(vectorDomainResult.confidence, 'high');
  assert.equal(
    classifier.createDomainLearningProposal(
      { url: 'https://docs.example.com/another' },
      'Research',
      learned.settings
    ),
    null
  );
  assert.equal(
    classifier.createDomainLearningProposal(
      { url: 'chrome://extensions' },
      'Research',
      learned.settings
    ),
    null
  );

  const fallbackResult = classifier.classify(
    {
      title: 'Unrelated page',
      url: 'https://unknown.example/',
      description: ''
    },
    {
      language: 'en',
      categories: ['Research', 'Other'],
      keywordRules: { Research: ['quantum'], Other: [] }
    }
  );
  assert.equal(fallbackResult.category, 'Other');
  assert.equal(fallbackResult.confidence, 'low');
  assert.equal(i18n.translate('zh_CN', 'confidenceHigh'), '把握高');
  assert.equal(i18n.translate('en', 'rememberClassification'), 'Remember');
  assert.equal(i18n.translate('zh_CN', 'undoRemember'), '撤销记住');
  assert.equal(i18n.translate('en', 'rememberManualCategory'), 'Remember this website category too');
}

async function verifyAIProtocols() {
  assert.equal(aiClient.getProvider('openai_compatible').protocol, 'openai');
  assert.equal(aiClient.getProvider('anthropic_compatible').protocol, 'anthropic');
  assert.equal(aiClient.getProvider('openai_compatible').customEndpoint, true);
  assert.equal(aiClient.getProvider('anthropic_compatible').customEndpoint, true);

  await assert.rejects(
    aiClient.call('Return JSON', {
      language: 'en',
      apiProvider: 'openai_compatible',
      apiEndpoint: 'https://gateway.example.com/v1/chat/completions',
      apiKey: '',
      model: 'custom-openai-model'
    }),
    /Enter an API Key in settings first/
  );

  assert.deepEqual(
    aiClient.validateEndpoint('https://gateway.example.com/v1/chat/completions'),
    {
      valid: true,
      endpoint: 'https://gateway.example.com/v1/chat/completions',
      originPattern: 'https://gateway.example.com/*'
    }
  );
  assert.equal(aiClient.validateEndpoint('http://localhost:4000/v1/messages').valid, true);
  assert.equal(aiClient.validateEndpoint('http://127.0.0.1:4000/v1/messages').valid, true);
  assert.equal(aiClient.validateEndpoint('http://gateway.example.com/v1/messages').code, 'insecure');
  assert.equal(aiClient.validateEndpoint('https://key:secret@gateway.example.com/v1/messages').code, 'invalid');

  const originalFetch = global.fetch;
  const requests = [];
  try {
    global.fetch = async (endpoint, options) => {
      requests.push({ endpoint, options });
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{
            message: {
              content: [{ type: 'text', text: '{"status":"openai-ok"}' }]
            }
          }]
        })
      };
    };
    const openAIResult = await aiClient.call('Return JSON', {
      language: 'en',
      apiProvider: 'openai_compatible',
      apiEndpoint: 'https://gateway.example.com/v1/chat/completions',
      apiKey: 'openai-secret',
      model: 'custom-openai-model'
    });
    assert.equal(openAIResult, '{"status":"openai-ok"}');
    assert.equal(requests[0].endpoint, 'https://gateway.example.com/v1/chat/completions');
    assert.equal(requests[0].options.headers.Authorization, 'Bearer openai-secret');
    const openAIBody = JSON.parse(requests[0].options.body);
    assert.equal(openAIBody.model, 'custom-openai-model');
    assert.deepEqual(openAIBody.messages, [{ role: 'user', content: 'Return JSON' }]);
    assert.equal(openAIBody.response_format, undefined);

    global.fetch = async (endpoint, options) => {
      requests.push({ endpoint, options });
      return {
        ok: true,
        status: 200,
        json: async () => ({
          content: [
            { type: 'text', text: '{"status":' },
            { type: 'text', text: '"anthropic-ok"}' }
          ]
        })
      };
    };
    const anthropicResult = await aiClient.call('Return JSON', {
      language: 'en',
      apiProvider: 'anthropic_compatible',
      apiEndpoint: 'https://api.anthropic.com/v1/messages',
      apiKey: 'anthropic-secret',
      model: 'claude-test'
    });
    assert.equal(anthropicResult, '{"status":\n"anthropic-ok"}');
    const anthropicRequest = requests[1];
    assert.equal(anthropicRequest.endpoint, 'https://api.anthropic.com/v1/messages');
    assert.equal(anthropicRequest.options.headers['x-api-key'], 'anthropic-secret');
    assert.equal(anthropicRequest.options.headers['anthropic-version'], '2023-06-01');
    assert.equal(
      anthropicRequest.options.headers['anthropic-dangerous-direct-browser-access'],
      'true'
    );
    const anthropicBody = JSON.parse(anthropicRequest.options.body);
    assert.equal(anthropicBody.model, 'claude-test');
    assert.equal(anthropicBody.max_tokens, 1024);
    assert.deepEqual(anthropicBody.messages, [{ role: 'user', content: 'Return JSON' }]);
  } finally {
    global.fetch = originalFetch;
  }

  let observedTimeoutMs = null;
  const timeoutContext = vm.createContext({
    AbortController,
    URL,
    setTimeout(callback, timeoutMs) {
      observedTimeoutMs = timeoutMs;
      queueMicrotask(callback);
      return 1;
    },
    clearTimeout() {},
    fetch(_endpoint, options) {
      return new Promise((_resolve, reject) => {
        options.signal.addEventListener('abort', () => {
          const error = new Error('aborted');
          error.name = 'AbortError';
          reject(error);
        }, { once: true });
      });
    }
  });
  vm.runInContext(aiClientJs, timeoutContext, { filename: 'ai-client.js' });
  await assert.rejects(
    timeoutContext.SmartFavAI.call('Return JSON', {
      language: 'en',
      apiProvider: 'openai_compatible',
      apiEndpoint: 'https://gateway.example.com/v1/chat/completions',
      apiKey: 'timeout-test-key',
      model: 'timeout-test-model'
    }),
    /AI request timed out after 30s/
  );
  assert.equal(observedTimeoutMs, 30000);
}

function verifyAIKeywordSuggestions() {
  const profiles = aiKeywordSuggestions.buildCategoryProfiles(
    [
      {
        name: 'Programming',
        keywords: ['code', 'domain:docs.example.com']
      },
      {
        name: 'Other',
        keywords: []
      }
    ],
    [
      {
        title: 'Codex repository',
        url: 'https://github.com/openai/codex?token=secret#readme',
        category: 'Programming',
        createdAt: 3
      },
      {
        title: 'Developer documentation',
        url: 'https://docs.example.com/guide?account=private',
        category: 'Programming',
        createdAt: 2
      },
      {
        title: 'Older repository page',
        url: 'https://github.com/openai/codex/issues?page=2',
        category: 'Programming',
        createdAt: 1
      },
      {
        title: 'Protected browser page',
        url: 'chrome://extensions',
        category: 'Other',
        createdAt: 4
      }
    ],
    { sampleLimit: 2 }
  );
  assert.equal(profiles.length, 1);
  assert.equal(profiles[0].category, 'Programming');
  assert.deepEqual(profiles[0].existingKeywords, ['code']);
  assert.equal(profiles[0].totalFavorites, 3);
  assert.deepEqual(
    profiles[0].samples.map((sample) => sample.domain),
    ['github.com', 'docs.example.com']
  );
  const serializedProfiles = JSON.stringify(profiles);
  assert.doesNotMatch(serializedProfiles, /token|secret|account|private|#readme/);
  assert.match(serializedProfiles, /\/openai\/codex/);
  assert.equal(aiKeywordSuggestions.createBatches(Array(11).fill({}), 5).length, 3);

  const parsed = aiKeywordSuggestions.parseKeywordSuggestions(
    '```json\n{"categories":[{"category":"Programming","keywords":["agent coding","code","domain:evil.example","https://evil.example","AI, TypeScript"]},{"category":"Unknown","keywords":["ignore"]}]}\n```',
    ['Programming', 'Other']
  );
  assert.deepEqual(parsed, [{
    category: 'Programming',
    keywords: ['agent coding', 'code', 'AI', 'TypeScript']
  }]);

  const merged = aiKeywordSuggestions.mergeIntoCategoryDraft(
    [
      {
        name: 'Programming',
        keywords: ['code', 'domain:docs.example.com']
      },
      {
        name: 'Other',
        keywords: []
      }
    ],
    parsed
  );
  assert.equal(merged.addedCount, 3);
  assert.equal(merged.updatedCategories, 1);
  assert.deepEqual(merged.addedByCategory, { Programming: 3 });
  assert.deepEqual(merged.draft[0].keywords, [
    'code',
    'domain:docs.example.com',
    'agent coding',
    'AI',
    'TypeScript'
  ]);
  assert.deepEqual(
    aiKeywordSuggestions.parseKeywordSuggestions(
      '{"categories":{"Other":["reference material"]}}',
      ['Programming', 'Other']
    ),
    [{ category: 'Other', keywords: ['reference material'] }]
  );
  assert.throws(
    () => aiKeywordSuggestions.parseKeywordSuggestions('not-json', ['Programming']),
    /does not contain JSON/
  );
  assert.match(i18n.MESSAGES.zh_CN.aiKeywordAssistantHint, /查询参数/);
  assert.match(i18n.MESSAGES.en.aiKeywordAssistantHint, /query-free/);
}

function createMockBookmarks() {
  let nextId = 1;
  const nodes = new Map([[
    'other',
    {
      id: 'other',
      parentId: '0',
      index: 0,
      title: 'Other favorites',
      folderType: 'other'
    }
  ]]);

  function getChildren(parentId) {
    return [...nodes.values()]
      .filter((node) => node.parentId === String(parentId))
      .sort((left, right) => Number(left.index || 0) - Number(right.index || 0));
  }

  function normalizeSiblingIndexes(parentId) {
    getChildren(parentId).forEach((node, index) => {
      node.index = index;
    });
  }

  function cloneTree(id) {
    const node = nodes.get(String(id));
    if (!node) return null;
    const clone = { ...node };
    if (!node.url) {
      clone.children = getChildren(node.id)
        .map((child) => cloneTree(child.id));
    }
    return clone;
  }

  return {
    nodes,
    search(query, callback) {
      callback([...nodes.values()].filter((node) => node.title === query.title));
    },
    create(data, callback) {
      const parentId = data.parentId ? String(data.parentId) : 'other';
      const siblings = getChildren(parentId);
      const insertionIndex = Number.isFinite(Number(data.index))
        ? Math.min(Math.max(0, Number(data.index)), siblings.length)
        : siblings.length;
      const node = {
        id: String(nextId++),
        parentId,
        index: insertionIndex,
        title: data.title,
        dateAdded: Date.now(),
        ...(data.url ? { url: data.url } : {})
      };
      nodes.set(node.id, node);
      siblings.splice(insertionIndex, 0, node);
      siblings.forEach((sibling, index) => {
        sibling.index = index;
      });
      callback({ ...node });
    },
    getChildren(parentId, callback) {
      callback(getChildren(parentId).map((node) => ({ ...node })));
    },
    getSubTree(id, callback) {
      callback([cloneTree(id)]);
    },
    update(id, changes, callback) {
      const node = nodes.get(String(id));
      Object.assign(node, changes);
      callback({ ...node });
    },
    move(id, destination, callback) {
      const node = nodes.get(String(id));
      const previousParentId = node.parentId;
      const previousSiblings = getChildren(previousParentId)
        .filter((sibling) => sibling.id !== node.id);
      previousSiblings.forEach((sibling, index) => {
        sibling.index = index;
      });
      node.parentId = String(destination.parentId);
      const targetSiblings = getChildren(node.parentId)
        .filter((sibling) => sibling.id !== node.id);
      const insertionIndex = Number.isFinite(Number(destination.index))
        ? Math.min(Math.max(0, Number(destination.index)), targetSiblings.length)
        : targetSiblings.length;
      targetSiblings.splice(insertionIndex, 0, node);
      targetSiblings.forEach((sibling, index) => {
        sibling.index = index;
      });
      callback({ ...node });
    },
    remove(id, callback) {
      const normalizedId = String(id);
      const node = nodes.get(normalizedId);
      nodes.delete(normalizedId);
      if (node) normalizeSiblingIndexes(node.parentId);
      callback();
    },
    get(id, callback) {
      const node = nodes.get(String(id));
      callback(node ? [{ ...node }] : []);
    },
    getTree(callback) {
      const topLevel = [...nodes.values()]
        .filter((node) => !nodes.has(node.parentId))
        .map((node) => cloneTree(node.id));
      callback([{ id: '0', title: '', children: topLevel }]);
    }
  };
}

// 新布局下受管边界 = 本地绑定（folders[].browserFolderId）∪ 旧 SmartFav 根。
// 直接调用 browserBookmarks API 时，必须像 service 一样把 createdFolders 回填到
// 本地 folders 状态，后续调用才能识别受管目录。
function createFoldersBindingState(initialFolders = []) {
  return { folders: initialFolders.map((folder) => ({ ...folder })) };
}

function applyTestFolderBindings(state, createdFolders = []) {
  (createdFolders || [])
    .filter((binding) => binding && binding.folderId && binding.browserFolderId)
    .forEach((binding) => {
      const local = state.folders.find((folder) => folder.id === binding.folderId);
      if (local) local.browserFolderId = String(binding.browserFolderId);
    });
}

async function writeFavoriteBound(favorite, settings, api, state) {
  const result = await browserBookmarks.writeFavorite(favorite, settings, api, {
    folders: state.folders
  });
  applyTestFolderBindings(state, result.createdFolders);
  return result;
}

async function verifyBookmarkModes() {
  const api = createMockBookmarks();
  const state = createFoldersBindingState([
    { id: 'folder-tools', name: 'Tools', parentId: null, order: 0 },
    { id: 'folder-learning', name: 'Learning', parentId: null, order: 1 }
  ]);
  const first = {
    title: 'Example page',
    url: 'https://example.com',
    category: 'Tools',
    folderId: 'folder-tools'
  };
  const created = await writeFavoriteBound(first, {
    browserBookmarksEnabled: true,
    bookmarkWriteMode: 'overwrite'
  }, api, state);
  assert.equal(created.status, 'created');
  // 新布局：分类目录直接挂在书签栏顶层，不再创建 SmartFav 总收藏夹。
  assert.equal(
    [...api.nodes.values()].filter((node) => !node.url && node.title === 'SmartFav').length,
    0
  );
  const toolsFolder = [...api.nodes.values()]
    .find((node) => !node.url && node.title === 'Tools');
  assert.ok(toolsFolder);
  assert.equal(toolsFolder.parentId, 'other');
  assert.equal(api.nodes.get(created.id).parentId, toolsFolder.id);

  const updated = await writeFavoriteBound({
    ...first,
    title: 'Updated page',
    category: 'Learning',
    folderId: 'folder-learning'
  }, {
    browserBookmarksEnabled: true,
    bookmarkWriteMode: 'overwrite'
  }, api, state);
  assert.equal(updated.status, 'updated');
  const urlMatchesAfterUpdate = [...api.nodes.values()]
    .filter((node) => node.url === first.url);
  assert.equal(urlMatchesAfterUpdate.length, 1);
  assert.equal(urlMatchesAfterUpdate[0].title, 'Updated page');

  const added = await writeFavoriteBound(first, {
    browserBookmarksEnabled: true,
    bookmarkWriteMode: 'add'
  }, api, state);
  assert.equal(added.status, 'created');
  const urlMatchesAfterAdd = [...api.nodes.values()]
    .filter((node) => node.url === first.url);
  assert.equal(urlMatchesAfterAdd.length, 2);

  const deduplicated = await writeFavoriteBound({
    ...first,
    title: 'Deduplicated page',
    category: 'Tools',
    folderId: 'folder-tools'
  }, {
    browserBookmarksEnabled: true,
    bookmarkWriteMode: 'overwrite'
  }, api, state);
  assert.equal(deduplicated.status, 'updated');
  assert.equal(deduplicated.removedDuplicates, 1);
  const urlMatchesAfterDeduplicate = [...api.nodes.values()]
    .filter((node) => node.url === first.url);
  assert.equal(urlMatchesAfterDeduplicate.length, 1);
  assert.equal(urlMatchesAfterDeduplicate[0].title, 'Deduplicated page');

  // 覆盖模式也只管理受管目录，不改写外部同网址星标。
  const externalApi = createMockBookmarks();
  const externalState = createFoldersBindingState([
    { id: 'folder-learning', name: 'Learning', parentId: null, order: 0 }
  ]);
  const external = await new Promise((resolve) => externalApi.create(
    { title: 'Browser star', url: 'https://external.example.com' },
    resolve
  ));
  const externalUpdated = await writeFavoriteBound(
    {
      title: 'SmartFav title',
      url: 'https://external.example.com',
      category: 'Learning',
      folderId: 'folder-learning'
    },
    { browserBookmarksEnabled: true, bookmarkWriteMode: 'overwrite' },
    externalApi,
    externalState
  );
  assert.equal(externalUpdated.status, 'created');
  assert.notEqual(externalUpdated.id, external.id);
  const externalMatches = [...externalApi.nodes.values()]
    .filter((node) => node.url === 'https://external.example.com');
  assert.equal(externalMatches.length, 2);
  assert.equal(externalApi.nodes.get(external.parentId).title, 'Other favorites');
  const managedExternalMatch = externalMatches.find((node) => node.id !== external.id);
  assert.equal(managedExternalMatch.title, 'SmartFav title');
  assert.equal(externalApi.nodes.get(managedExternalMatch.parentId).title, 'Learning');

  const disabled = await writeFavoriteBound(
    first,
    { browserBookmarksEnabled: false, bookmarkWriteMode: 'overwrite' },
    api,
    state
  );
  assert.equal(disabled.status, 'disabled');

  // 同步删除只移除受管目录中的同网址书签，不误删外部同网址收藏。
  const removalApi = createMockBookmarks();
  const removalState = createFoldersBindingState([
    { id: 'folder-tools', name: 'Tools', parentId: null, order: 0 },
    { id: 'folder-learning', name: 'Learning', parentId: null, order: 1 }
  ]);
  const removalSettings = {
    browserBookmarksEnabled: true,
    bookmarkWriteMode: 'add'
  };
  await writeFavoriteBound(
    { title: 'Managed one', url: 'https://remove.example.com', category: 'Tools', folderId: 'folder-tools' },
    removalSettings,
    removalApi,
    removalState
  );
  await writeFavoriteBound(
    { title: 'Managed two', url: 'https://remove.example.com', category: 'Learning', folderId: 'folder-learning' },
    removalSettings,
    removalApi,
    removalState
  );
  const externalCopy = await new Promise((resolve) => removalApi.create(
    { title: 'External copy', url: 'https://remove.example.com' },
    resolve
  ));
  const removed = await browserBookmarks.removeFavorite(
    'https://remove.example.com',
    removalSettings,
    removalApi,
    { folders: removalState.folders }
  );
  assert.equal(removed.status, 'removed');
  assert.equal(removed.removed, 2);
  const remainingCopies = [...removalApi.nodes.values()]
    .filter((node) => node.url === 'https://remove.example.com');
  assert.equal(remainingCopies.length, 1);
  assert.equal(remainingCopies[0].id, externalCopy.id);

  const disabledRemoval = await browserBookmarks.removeFavorite(
    externalCopy.url,
    { browserBookmarksEnabled: false },
    removalApi,
    { folders: removalState.folders }
  );
  assert.equal(disabledRemoval.status, 'disabled');
  assert.equal(disabledRemoval.removed, 0);
  assert.ok(removalApi.nodes.has(externalCopy.id));

  // 规则重分后只移动受管书签，外部同网址收藏保持原位。
  const managedSyncApi = createMockBookmarks();
  const managedSyncState = createFoldersBindingState([
    { id: 'folder-other', name: 'Other', parentId: null, order: 0 },
    { id: 'folder-research', name: 'Research', parentId: null, order: 1 }
  ]);
  const managedSyncSettings = {
    browserBookmarksEnabled: true,
    bookmarkWriteMode: 'add'
  };
  const paperWritten = await writeFavoriteBound(
    { title: 'Research paper', url: 'https://paper.example.com', category: 'Other', folderId: 'folder-other' },
    managedSyncSettings,
    managedSyncApi,
    managedSyncState
  );
  assert.equal(paperWritten.status, 'created');
  const externalPaper = await new Promise((resolve) => managedSyncApi.create(
    { title: 'External paper', url: 'https://paper.example.com' },
    resolve
  ));
  const managedSyncResult = await browserBookmarks.syncManagedCategories(
    [{ title: 'Research paper', url: 'https://paper.example.com', category: 'Research' }],
    managedSyncSettings,
    managedSyncApi,
    { folders: managedSyncState.folders }
  );
  assert.equal(managedSyncResult.status, 'ok');
  assert.equal(managedSyncResult.moved, 1);
  const managedPaper = [...managedSyncApi.nodes.values()]
    .find((node) => node.url === 'https://paper.example.com' && node.id !== externalPaper.id);
  const originalManagedParentId = managedPaper.parentId;
  assert.equal(managedSyncApi.nodes.get(originalManagedParentId).title, 'Research');
  assert.equal(managedSyncApi.nodes.get(originalManagedParentId).parentId, 'other');
  assert.equal(managedSyncApi.nodes.get(externalPaper.id).parentId, 'other');
  // 新建目录必须绑定后才是受管：先按 service 的方式回填 Research 绑定。
  applyTestFolderBindings(managedSyncState, [
    { folderId: 'folder-research', browserFolderId: originalManagedParentId }
  ]);

  const managedInfo = await browserBookmarks.getManagedBookmarkInfo(
    managedSyncApi,
    managedPaper.id,
    managedSyncState.folders
  );
  assert.equal(managedInfo.status, 'ok');
  assert.equal(managedInfo.category, 'Research');
  const crossCategoryMove = await browserBookmarks.moveManagedFavorite(
    managedPaper.url,
    'Learning',
    managedSyncSettings,
    managedSyncApi,
    { folders: managedSyncState.folders }
  );
  assert.equal(crossCategoryMove.status, 'ok');
  assert.equal(crossCategoryMove.moved, 1);
  assert.equal(managedSyncApi.nodes.get(originalManagedParentId).title, 'Research');
  const movedManagedPaper = managedSyncApi.nodes.get(managedPaper.id);
  assert.equal(managedSyncApi.nodes.get(movedManagedPaper.parentId).title, 'Learning');
  assert.equal(managedSyncApi.nodes.get(externalPaper.id).parentId, 'other');
}

async function verifyManagedOrderSync() {
  const api = createMockBookmarks();
  const settings = {
    browserBookmarksEnabled: true,
    bookmarkWriteMode: 'add'
  };
  const state = createFoldersBindingState([
    { id: 'folder-tools', name: 'Tools', parentId: null, order: 1 },
    { id: 'folder-video', name: 'Video', parentId: null, order: 2 },
    { id: 'folder-learning', name: 'Learning', parentId: null, order: 3 }
  ]);
  const favorites = [
    { title: 'Tool A', url: 'https://tools.example.com/a', category: 'Tools', folderId: 'folder-tools' },
    { title: 'Tool B', url: 'https://tools.example.com/b', category: 'Tools', folderId: 'folder-tools' },
    { title: 'Tool C', url: 'https://tools.example.com/c', category: 'Tools', folderId: 'folder-tools' },
    { title: 'Video A', url: 'https://video.example.com/a', category: 'Video', folderId: 'folder-video' },
    { title: 'Learning A', url: 'https://learning.example.com/a', category: 'Learning', folderId: 'folder-learning' }
  ];
  for (const favorite of favorites) {
    await writeFavoriteBound(favorite, settings, api, state);
  }

  // 新布局：分类目录在书签栏顶层，不存在 SmartFav 总收藏夹。
  assert.equal(
    [...api.nodes.values()].filter((node) => !node.url && node.title === browserBookmarks.ROOT_FOLDER_TITLE).length,
    0
  );
  const root = [...api.nodes.values()].find((node) => node.id === 'other');
  assert.ok(root);
  // 用户自建目录与普通书签夹在受管分类之间，排序不得挤动它们。
  const legacyFolder = await new Promise((resolve) => api.create(
    { parentId: 'other', title: 'Legacy' },
    resolve
  ));
  const looseRootBookmark = await new Promise((resolve) => api.create(
    {
      parentId: 'other',
      title: 'Loose root bookmark',
      url: 'https://loose-root.example.com'
    },
    resolve
  ));

  const categoryResult = await browserBookmarks.syncManagedOrder(
    { categories: ['Learning', 'Tools', 'Video', 'Missing category'] },
    settings,
    api,
    { folders: state.folders }
  );
  assert.equal(categoryResult.status, 'ok');
  assert.equal(categoryResult.matched, 3);
  assert.equal(categoryResult.missing, 1);
  const rootChildren = await new Promise((resolve) => api.getChildren(root.id, resolve));
  // 受管分类之间保持期望相对顺序；非受管节点的相对顺序与槽位归属不变。
  assert.deepEqual(
    rootChildren.filter(
      (node) => ['Learning', 'Tools', 'Video'].includes(node.title)
    ).map((node) => node.title),
    ['Learning', 'Tools', 'Video']
  );
  const nonManagedTitles = rootChildren
    .filter((node) => !['Learning', 'Tools', 'Video'].includes(node.title))
    .map((node) => node.id);
  assert.deepEqual(nonManagedTitles, [legacyFolder.id, looseRootBookmark.id]);
  assert.equal(api.nodes.get(looseRootBookmark.id).parentId, 'other');

  const toolsFolder = rootChildren.find((node) => node.title === 'Tools');
  const duplicateB = await new Promise((resolve) => api.create(
    {
      parentId: toolsFolder.id,
      title: 'Tool B duplicate',
      url: 'https://tools.example.com/b'
    },
    resolve
  ));
  const unknownBookmark = await new Promise((resolve) => api.create(
    {
      parentId: toolsFolder.id,
      title: 'Unknown tool',
      url: 'https://tools.example.com/unknown'
    },
    resolve
  ));
  const unknownFolder = await new Promise((resolve) => api.create(
    { parentId: toolsFolder.id, title: 'Nested folder' },
    resolve
  ));
  const favoriteResult = await browserBookmarks.syncManagedOrder(
    {
      category: 'Tools',
      orderedUrls: [
        'https://tools.example.com/c',
        'https://tools.example.com/b',
        'https://tools.example.com/a',
        'https://tools.example.com/not-written'
      ]
    },
    settings,
    api,
    { folders: state.folders }
  );
  assert.equal(favoriteResult.status, 'ok');
  assert.equal(favoriteResult.matched, 3);
  assert.equal(favoriteResult.missing, 1);
  const toolChildren = await new Promise((resolve) => api.getChildren(toolsFolder.id, resolve));
  assert.deepEqual(
    toolChildren.slice(0, 4).map((node) => node.url),
    [
      'https://tools.example.com/c',
      'https://tools.example.com/b',
      'https://tools.example.com/b',
      'https://tools.example.com/a'
    ]
  );
  assert.equal(toolChildren[2].id, duplicateB.id);
  assert.deepEqual(
    toolChildren.slice(4).map((node) => node.id),
    [unknownBookmark.id, unknownFolder.id]
  );
  assert.equal(api.nodes.get(looseRootBookmark.id).parentId, 'other');

  const orderBeforeDisabledSync = toolChildren.map((node) => node.id);
  const disabledResult = await browserBookmarks.syncManagedOrder(
    {
      category: 'Tools',
      orderedUrls: [
        'https://tools.example.com/a',
        'https://tools.example.com/c'
      ]
    },
    { browserBookmarksEnabled: false },
    api,
    { folders: state.folders }
  );
  assert.equal(disabledResult.status, 'disabled');
  const orderAfterDisabledSync = await new Promise(
    (resolve) => api.getChildren(toolsFolder.id, (nodes) => resolve(nodes.map((node) => node.id)))
  );
  assert.deepEqual(orderAfterDisabledSync, orderBeforeDisabledSync);

  const emptyApi = createMockBookmarks();
  const missingResult = await browserBookmarks.syncManagedOrder(
    { categories: ['Tools', 'Learning'] },
    settings,
    emptyApi,
    { folders: [] }
  );
  assert.equal(missingResult.status, 'missing');
  assert.equal(missingResult.missing, 2);
  assert.equal(
    [...emptyApi.nodes.values()]
      .filter((node) => !node.url && node.title === browserBookmarks.ROOT_FOLDER_TITLE)
      .length,
    0
  );
}

async function verifyOrganizeBookmarks() {
  const api = createMockBookmarks();
  await new Promise((resolve) => api.create(
    { title: 'Online course tutorial', url: 'https://course.example.com' },
    resolve
  ));
  await new Promise((resolve) => api.create(
    { title: 'Daily news headline', url: 'https://news.example.com' },
    resolve
  ));
  const enDefaults = classifier.getDefaults('en');
  const settings = {
    language: 'en',
    categories: enDefaults.categories,
    keywordRules: enDefaults.keywordRules,
    browserBookmarksEnabled: true,
    bookmarkOrganizeEnabled: false
  };
  // 本地 folders 状态：分类建议映射到本地 folderId，organize 后回填浏览器绑定。
  const state = createFoldersBindingState([
    { id: 'folder-learning', name: 'Learning', parentId: null, order: 0 },
    { id: 'folder-news', name: 'News', parentId: null, order: 1 },
    { id: 'folder-programming', name: 'Programming', parentId: null, order: 2 }
  ]);
  const foldersByCategory = new Map(state.folders.map((folder) => [folder.name, folder]));
  const classifyWithFolders = (tabInfo, currentSettings) => {
    const suggestion = classifier.classify(tabInfo, currentSettings);
    const local = foldersByCategory.get(suggestion.category);
    return { ...suggestion, folderId: local ? local.id : '' };
  };
  const organizeContext = { folders: state.folders };

  // 不允许整理：只分类，不写回浏览器收藏夹，也不创建任何目录
  const localOnly = await browserBookmarks.organizeBookmarks(
    settings,
    api,
    classifyWithFolders,
    organizeContext
  );
  assert.equal(localOnly.status, 'ok');
  assert.equal(localOnly.favorites.length, 2);
  assert.equal(localOnly.moved, 0);
  assert.equal(
    [...api.nodes.values()].filter((node) => !node.url).length,
    1,
    'organize-disabled must not create folders'
  );

  // 允许整理：书签被移入 书签栏/分类 文件夹，不创建 SmartFav 总收藏夹
  const written = await browserBookmarks.organizeBookmarks(
    { ...settings, bookmarkOrganizeEnabled: true },
    api,
    classifyWithFolders,
    organizeContext
  );
  assert.equal(written.status, 'ok');
  assert.equal(written.moved, 2);
  assert.equal(
    [...api.nodes.values()].filter((node) => !node.url && node.title === 'SmartFav').length,
    0
  );
  applyTestFolderBindings(state, written.createdFolders);
  assert.ok(written.createdManagedFolderIds.length >= 2);
  const bookmarksBarChildren = await new Promise((resolve) => api.getChildren('other', resolve));
  const learningFolder = bookmarksBarChildren.find((node) => node.title === 'Learning');
  const newsFolder = bookmarksBarChildren.find((node) => node.title === 'News');
  assert.ok(learningFolder && newsFolder);
  assert.equal(learningFolder.parentId, 'other');
  const tutorialNode = [...api.nodes.values()].find((node) => node.url === 'https://course.example.com');
  assert.equal(api.nodes.get(tutorialNode.parentId).title, 'Learning');
  const newsNode = [...api.nodes.values()].find((node) => node.url === 'https://news.example.com');
  assert.equal(api.nodes.get(newsNode.parentId).title, 'News');

  // 受管书签不会被重复整理
  const secondPass = await browserBookmarks.organizeBookmarks(
    { ...settings, bookmarkOrganizeEnabled: true },
    api,
    classifyWithFolders,
    organizeContext
  );
  assert.equal(secondPass.favorites.length, 0);

  // 已整理到受管分类下的记录仍可被恢复，并保留原分类。
  const managed = await browserBookmarks.collectManagedBookmarks(api, 'Other', state.folders);
  assert.equal(managed.length, 2);
  assert.equal(
    managed.find((node) => node.url === 'https://course.example.com').category,
    'Learning'
  );
  assert.equal(
    managed.find((node) => node.url === 'https://news.example.com').category,
    'News'
  );

  // isInsideSmartFavFolder：受管判定 = 本地绑定 ∪ 旧 SmartFav 根
  assert.equal(await browserBookmarks.isInsideSmartFavFolder(api, tutorialNode, state.folders), true);
  const outsideNode = { id: 'x', parentId: 'other', url: 'https://outside.example.com' };
  assert.equal(await browserBookmarks.isInsideSmartFavFolder(api, outsideNode, state.folders), false);

  // placeBookmarkInCategory：把新捕获的书签移动到对应分类（未绑定分类则新建，不收编同名）
  const created = await new Promise((resolve) => api.create(
    { title: 'GitHub repo', url: 'https://github.com/example' },
    resolve
  ));
  const placed = await browserBookmarks.placeBookmarkInCategory(
    api,
    created.id,
    'Programming',
    state.folders
  );
  assert.equal(placed.status, 'moved');
  const movedNode = api.nodes.get(created.id);
  assert.equal(api.nodes.get(movedNode.parentId).title, 'Programming');
  assert.equal(api.nodes.get(movedNode.parentId).parentId, 'other');
}

// 方案测试矩阵关键安全边界：
// 1. 书签栏已有用户同名目录时不收编：内容、标题、位置不变，扩展另建同名目录。
// 2. 伪造/陈旧 browserFolderId 指向用户目录时，写操作守卫 fail closed。
// 3. 还原清理只删除还原点记录为本次新建的空目录。
async function verifyNoRootCreationAndNameCollisions() {
  // --- 同名不收编 ---
  const api = createMockBookmarks();
  const userFolder = await createBookmark(api, {
    parentId: 'other',
    title: 'Learning'
  });
  const userBookmark = await createBookmark(api, {
    parentId: userFolder.id,
    title: 'User personal link',
    url: 'https://personal.example.com'
  });
  const state = createFoldersBindingState([
    { id: 'folder-learning', name: 'Learning', parentId: null, order: 0 }
  ]);
  const written = await writeFavoriteBound(
    {
      title: 'Course page',
      url: 'https://course.example.com',
      category: 'Learning',
      folderId: 'folder-learning'
    },
    { browserBookmarksEnabled: true, bookmarkWriteMode: 'add' },
    api,
    state
  );
  assert.equal(written.status, 'created');
  // 用户目录原样保留：标题不变、内容未被移动、仍然不持有扩展书签。
  assert.equal(api.nodes.get(userFolder.id).title, 'Learning');
  assert.equal(api.nodes.get(userBookmark.id).parentId, userFolder.id);
  assert.notEqual(written.id, userBookmark.id);
  // 扩展另建了一个同名目录并绑定，书签落在其中。
  const managedFolderNode = api.nodes.get(written.id) === undefined
    ? null
    : api.nodes.get(api.nodes.get(written.id).parentId);
  assert.equal(managedFolderNode.title, 'Learning');
  assert.equal(managedFolderNode.parentId, 'other');
  assert.notEqual(managedFolderNode.id, userFolder.id);
  // 全程没有创建 SmartFav 总收藏夹。
  assert.equal(
    [...api.nodes.values()].filter((node) => !node.url && node.title === 'SmartFav').length,
    0
  );

  // 未绑定/陈旧绑定不得让 destructive API 触碰用户目录：
  // 伪造绑定指向"位于用户目录内部"的文件夹时，父子关系校验失败 → fail closed。
  const userOuter = await createBookmark(api, {
    parentId: 'other',
    title: 'Personal'
  });
  const userNested = await createBookmark(api, {
    parentId: userOuter.id,
    title: 'Learning'
  });
  const forgedFolders = [{ id: 'folder-forged', name: 'Learning', parentId: null, browserFolderId: userNested.id }];
  const managedNode = await browserBookmarks.findManagedFolderById(
    api,
    userNested.id,
    forgedFolders
  );
  // 用户的 Learning 在用户 Personal 目录下，不在任何受管子树内 → 不受管。
  assert.equal(managedNode, null);
  const forgedSync = await browserBookmarks.syncFolderNode(
    { id: 'folder-forged', name: 'Renamed by extension', parentId: null, browserFolderId: userNested.id, order: 0 },
    forgedFolders,
    { browserBookmarksEnabled: true },
    api
  );
  // 绑定校验失败 → 不改用户目录，而是按路径另建受管目录（服务层随后拿新绑定）。
  assert.equal(forgedSync.status, 'ok');
  assert.notEqual(forgedSync.browserFolderId, userNested.id);
  assert.equal(api.nodes.get(userNested.id).title, 'Learning');
  assert.equal(api.nodes.get(userBookmark.id).parentId, userFolder.id);
  const forgedRemove = await browserBookmarks.removeFolderNode(
    { id: 'folder-forged', browserFolderId: userNested.id },
    forgedFolders,
    { browserBookmarksEnabled: true },
    api
  );
  assert.equal(forgedRemove.status, 'missing');
  assert.ok(api.nodes.has(userNested.id));

  // --- 还原清理只处理 createdManagedFolderIds 中为空的目录 ---
  const restoreApi = createMockBookmarks();
  const restoreState = createFoldersBindingState([
    { id: 'folder-learning', name: 'Learning', parentId: null, order: 0 }
  ]);
  const seededPoint = await bookmarkBackup.createRestorePoint(restoreApi, 'manual', []);
  const extFolder = await createBookmark(restoreApi, { parentId: 'other', title: 'News' });
  const extNotEmpty = await createBookmark(restoreApi, { parentId: 'other', title: 'Tools' });
  await createBookmark(restoreApi, {
    parentId: extNotEmpty.id,
    title: 'Still inside',
    url: 'https://keep.example.com'
  });
  const enrichedPoint = bookmarkBackup.withCreatedManagedFolderIds(seededPoint, [
    extFolder.id,
    extNotEmpty.id
  ]);
  const restoreResult = await bookmarkBackup.restorePoint(restoreApi, enrichedPoint);
  assert.equal(restoreResult.status, 'ok');
  assert.equal(restoreResult.removedEmptyFolders, 1, 'only the empty created folder is removed');
  assert.equal(api_nodes_has(restoreApi, extFolder.id), false);
  assert.equal(api_nodes_has(restoreApi, extNotEmpty.id), true, 'non-empty created folder is kept');
  assert.equal(api_nodes_has(restoreApi, 'other'), true);
}

function api_nodes_has(api, id) {
  return api.nodes.has(String(id));
}

async function verifyBookmarkRestorePoints() {
  const settings = {
    ...classifier.getDefaults('en'),
    language: 'en',
    bookmarkOrganizeEnabled: true
  };
  const api = createMockBookmarks();
  const workFolder = await createBookmark(api, {
    parentId: 'other',
    title: 'Work'
  });
  const original = await createBookmark(api, {
    parentId: workFolder.id,
    title: 'GitHub engineering',
    url: 'https://github.com/example/restore'
  });
  const point = await bookmarkBackup.createRestorePoint(api, 'organize');
  assert.equal(point.bookmarkCount, 1);
  assert.equal(point.folderCount, 2);
  assert.deepEqual(
    point.bookmarks[0].parentPath.map((folder) => folder.title),
    ['Other favorites', 'Work']
  );

  // 已整理到 SmartFav 目录的旧书签仍会被读取，但不能伪造整理前路径。
  const managedOnlyApi = createMockBookmarks();
  const smartFavFolder = await createBookmark(managedOnlyApi, {
    parentId: 'other',
    title: 'SmartFav'
  });
  const learningFolder = await createBookmark(managedOnlyApi, {
    parentId: smartFavFolder.id,
    title: 'Learning'
  });
  await createBookmark(managedOnlyApi, {
    parentId: learningFolder.id,
    title: 'Existing managed bookmark one',
    url: 'https://managed.example.com/one'
  });
  await createBookmark(managedOnlyApi, {
    parentId: learningFolder.id,
    title: 'Existing managed bookmark two',
    url: 'https://managed.example.com/two'
  });
  const managedOnlyPoint = await bookmarkBackup.createRestorePoint(managedOnlyApi, 'manual');
  assert.equal(managedOnlyPoint.bookmarkCount, 0);
  assert.equal(managedOnlyPoint.folderCount, 0);
  assert.equal(managedOnlyPoint.legacyManagedCount, 2);
  assert.equal(managedOnlyPoint.bookmarks.length, 0);

  const organized = await browserBookmarks.organizeBookmarks(
    settings,
    api,
    classifier.classify
  );
  assert.equal(organized.moved, 1);
  assert.notEqual(api.nodes.get(original.id).parentId, workFolder.id);

  const preview = await bookmarkBackup.previewRestorePoint(api, point);
  assert.equal(preview.status, 'ok');
  assert.equal(preview.movable, 1);
  assert.equal(preview.missingBookmarks, 0);

  const restored = await bookmarkBackup.restorePoint(api, point);
  assert.equal(restored.status, 'ok');
  assert.equal(restored.restored, 1);
  assert.equal(api.nodes.get(original.id).parentId, workFolder.id);
  assert.equal(
    [...api.nodes.values()].filter((node) => !node.url && node.title === 'SmartFav').length,
    0
  );

  // 恢复操作可安全重试，不会复制书签或重复创建文件夹。
  const repeatedRestore = await bookmarkBackup.restorePoint(api, point);
  assert.equal(repeatedRestore.status, 'ok');
  assert.equal(repeatedRestore.restored, 0);
  assert.equal(repeatedRestore.alreadyRestored, 1);
  assert.equal(
    [...api.nodes.values()].filter((node) => node.url === original.url).length,
    1
  );

  // 书签仍在原文件夹但顺序被改变时，也要恢复原 index。
  const orderApi = createMockBookmarks();
  const orderFolder = await createBookmark(orderApi, {
    parentId: 'other',
    title: 'Ordered'
  });
  const firstOrdered = await createBookmark(orderApi, {
    parentId: orderFolder.id,
    title: 'First',
    url: 'https://example.com/first'
  });
  const secondOrdered = await createBookmark(orderApi, {
    parentId: orderFolder.id,
    title: 'Second',
    url: 'https://example.com/second'
  });
  const orderPoint = await bookmarkBackup.createRestorePoint(orderApi, 'manual');
  await new Promise((resolve) => orderApi.move(
    firstOrdered.id,
    { parentId: orderFolder.id, index: 1 },
    resolve
  ));
  assert.equal(orderApi.nodes.get(firstOrdered.id).index, 1);
  const orderRestore = await bookmarkBackup.restorePoint(orderApi, orderPoint);
  assert.equal(orderRestore.status, 'ok');
  assert.equal(orderApi.nodes.get(firstOrdered.id).index, 0);
  assert.equal(orderApi.nodes.get(secondOrdered.id).index, 1);

  // 原文件夹被用户删掉时，按记录路径重建文件夹后再移动现有书签。
  await browserBookmarks.organizeBookmarks(settings, api, classifier.classify);
  await new Promise((resolve) => api.remove(workFolder.id, resolve));
  const recreatedRestore = await bookmarkBackup.restorePoint(api, point);
  assert.equal(recreatedRestore.status, 'ok');
  assert.equal(recreatedRestore.createdFolders, 1);
  const recreatedWork = [...api.nodes.values()]
    .find((node) => !node.url && node.title === 'Work');
  assert.ok(recreatedWork);
  assert.equal(api.nodes.get(original.id).parentId, recreatedWork.id);

  // 用户已删除的书签不重新创建，恢复只处理仍存在的 ID。
  const deletedApi = createMockBookmarks();
  const deletedFolder = await createBookmark(deletedApi, {
    parentId: 'other',
    title: 'Archive'
  });
  const deletedBookmark = await createBookmark(deletedApi, {
    parentId: deletedFolder.id,
    title: 'Deleted intentionally',
    url: 'https://example.com/deleted-intentionally'
  });
  const deletedPoint = await bookmarkBackup.createRestorePoint(deletedApi, 'manual');
  await new Promise((resolve) => deletedApi.remove(deletedBookmark.id, resolve));
  const missingRestore = await bookmarkBackup.restorePoint(deletedApi, deletedPoint);
  assert.equal(missingRestore.status, 'ok');
  assert.equal(missingRestore.missingBookmarks, 1);
  assert.equal(
    [...deletedApi.nodes.values()]
      .filter((node) => node.url === deletedBookmark.url).length,
    0
  );

  const exportPayload = bookmarkBackup.createExportPayload([point, deletedPoint], 1234);
  assert.equal(exportPayload.format, 'smartfav-bookmark-restore');
  assert.equal(exportPayload.exportedAt, 1234);
  const importedPoints = bookmarkBackup.parseImportPayload(
    JSON.parse(JSON.stringify(exportPayload))
  );
  assert.equal(importedPoints.length, 2);
  assert.throws(
    () => bookmarkBackup.parseImportPayload({ format: 'unknown', restorePoints: [] }),
    /Invalid SmartFav restore file/
  );

  // 即使导入了更晚的已恢复记录，未恢复的活动还原点也不能被三份上限裁掉。
  const activeOld = { ...point, id: 'active-old', createdAt: 1 };
  const trimmed = bookmarkBackup.trimRestorePoints([
    activeOld,
    { ...point, id: 'restored-2', createdAt: 2, restoredAt: 20 },
    { ...point, id: 'restored-3', createdAt: 3, restoredAt: 30 },
    { ...point, id: 'restored-4', createdAt: 4, restoredAt: 40 }
  ]);
  assert.equal(trimmed.length, 3);
  assert.ok(trimmed.some((item) => item.id === activeOld.id));
}

function createBackgroundHarness(
  initialSettings,
  initialFavorites = [],
  initialRecentlyDeleted = [],
  initialRestorePoints = [],
  initialFavoriteOrder = {},
  options = {}
) {
  const bookmarks = createMockBookmarks();
  const state = {
    folderSchemaVersion: Number.isFinite(Number(options.folderSchemaVersion))
      ? Number(options.folderSchemaVersion)
      : 2,
    folderMigrationBackup: options.folderMigrationBackup || null,
    folders: Array.isArray(options.folders) ? options.folders.map((folder) => ({ ...folder })) : [],
    settings: { ...initialSettings },
    favorites: [...initialFavorites],
    favoriteOrder: { ...initialFavoriteOrder },
    recentlyDeleted: [...initialRecentlyDeleted],
    bookmarkRestorePoints: [...initialRestorePoints],
    aiOrganizationPreviews: [],
    pendingBrowserActivity: null
  };
  const listeners = {};
  const sessionState = {};
  const alarmSchedules = [];
  const notifications = [];
  const errors = [];
  const bookmarkApi = {
    ...bookmarks,
    onCreated: {
      addListener(listener) {
        listeners.onCreated = listener;
      }
    },
    onRemoved: {
      addListener(listener) {
        listeners.onRemoved = listener;
      }
    },
    onMoved: {
      addListener(listener) {
        listeners.onMoved = listener;
      }
    },
    onChanged: {
      addListener(listener) {
        listeners.onChanged = listener;
      }
    },
    onChildrenReordered: {
      addListener(listener) {
        listeners.onChildrenReordered = listener;
      }
    },
    move(id, destination, callback) {
      if (options.bookmarkMoveError) {
        chromeMock.runtime.lastError = { message: options.bookmarkMoveError };
        callback(undefined);
        chromeMock.runtime.lastError = null;
        return;
      }
      const normalizedId = String(id);
      const before = bookmarks.nodes.get(normalizedId);
      const oldParentId = before && before.parentId;
      const oldIndex = before && before.index;
      bookmarks.move(normalizedId, destination, (movedNode) => {
        if (movedNode && listeners.onMoved) {
          listeners.onMoved(normalizedId, {
            parentId: movedNode.parentId,
            index: movedNode.index,
            oldParentId,
            oldIndex
          });
        }
        callback(movedNode);
      });
    },
    remove(id, callback) {
      const normalizedId = String(id);
      const removedNode = bookmarks.nodes.get(normalizedId);
      bookmarks.remove(normalizedId, () => {
        if (removedNode && listeners.onRemoved) {
          listeners.onRemoved(normalizedId, {
            parentId: removedNode.parentId,
            index: 0,
            node: { ...removedNode }
          });
        }
        callback();
      });
    }
  };
  const chromeMock = {
    bookmarks: bookmarkApi,
    i18n: {
      getUILanguage() {
        return 'en-US';
      }
    },
    runtime: {
      lastError: null,
      getURL(pathname) {
        return `chrome-extension://smartfav/${pathname}`;
      },
      onInstalled: {
        addListener(listener) {
          listeners.onInstalled = listener;
        }
      },
      onStartup: {
        addListener(listener) {
          listeners.onStartup = listener;
        }
      },
      onMessage: {
        addListener(listener) {
          listeners.onMessage = listener;
        }
      }
    },
    alarms: {
      create(name, options) {
        alarmSchedules.push({ name, options });
      },
      onAlarm: {
        addListener(listener) {
          listeners.onAlarm = listener;
        }
      }
    },
    notifications: {
      create(id, options, callback) {
        notifications.push({ id, options });
        callback(id);
      }
    },
    storage: {
      local: {
        get(keys, callback) {
          const requested = Array.isArray(keys) ? keys : Object.keys(keys || {});
          const snapshot = Object.fromEntries(requested.map((key) => [key, state[key]]));
          const respond = () => {
            if (options.storageReadError) {
              chromeMock.runtime.lastError = { message: options.storageReadError };
              callback(undefined);
              chromeMock.runtime.lastError = null;
              return;
            }
            callback(snapshot);
          };
          if (options.storageDelay) {
            setImmediate(respond);
          } else {
            respond();
          }
        },
        set(values, callback) {
          const respond = () => {
            // storageWriteError 用于模拟配额超限：回调照常触发，但置位 lastError。
            if (options.storageWriteError) {
              chromeMock.runtime.lastError = { message: options.storageWriteError };
              if (callback) callback();
              chromeMock.runtime.lastError = null;
              return;
            }
            Object.assign(state, values);
            if (callback) callback();
          };
          if (options.storageDelay) {
            setImmediate(respond);
          } else {
            respond();
          }
        }
      },
      // session 区：内部书签操作标记的权威存储，worker 回收后仍然有效。
      session: {
        get(keys, callback) {
          const requested = Array.isArray(keys) ? keys : Object.keys(keys || {});
          callback(Object.fromEntries(requested.map((key) => [key, sessionState[key]])));
        },
        set(values, callback) {
          Object.assign(sessionState, values);
          if (callback) callback();
        }
      }
    }
  };
  let context;
  const contextGlobals = {
    chrome: chromeMock,
    importScripts(...scriptNames) {
      scriptNames.forEach((scriptName) => {
        const scriptPath = path.join(extensionRoot, scriptName);
        const scriptSource = fs.readFileSync(scriptPath, 'utf8');
        vm.runInContext(scriptSource, context, { filename: scriptName });
      });

      const guardModule = context.SmartFavBookmarkGuard;
      context.SmartFavBookmarkGuard = {
        createBookmarkGuard({ chrome: guardChrome }) {
          const guard = guardModule.createBookmarkGuard({
            chrome: guardChrome,
            internalRemoveTtlMs: context.SmartFavConstants.INTERNAL_REMOVE_TTL_MS,
            logger: {
              error(...args) {
                errors.push(args);
              }
            }
          });
          if (!options.disableLayoutLock) return guard;
          return Object.freeze({
            ...guard,
            withBookmarkLayoutLock(task) {
              return Promise.resolve().then(task);
            }
          });
        }
      };

      const serviceModule = context.SmartFavFavoritesService;
      context.SmartFavFavoritesService = {
        createFavoritesService(optionsForService) {
          return serviceModule.createFavoritesService({
            ...optionsForService,
            logger: {
              log(...args) {
                if (process.env.SMARTFAV_DEBUG) console.log(...args);
              },
              error(...args) {
                errors.push(args);
              }
            }
          });
        }
      };
    },
    console: {
      log() {},
      error(...args) {
        errors.push(args);
      }
    }
  };
  context = vm.createContext(contextGlobals);
  vm.runInContext(backgroundJs, context, { filename: 'background.js' });
  return {
    bookmarks,
    state,
    sessionState,
    listeners,
    alarmSchedules,
    notifications,
    errors,
    context
  };
}

function createStateStoreChrome(initial = {}, options = {}) {
  const data = { ...initial };
  const chromeApi = {
    runtime: {
      lastError: null
    },
    storage: {
      local: {
        get(keys, callback) {
          if (options.readError) {
            chromeApi.runtime.lastError = { message: options.readError };
            callback(undefined);
            chromeApi.runtime.lastError = null;
            return;
          }
          callback(Object.fromEntries(
            keys.map((key) => [key, data[key]])
          ));
        },
        set(values, callback) {
          if (options.writeError) {
            chromeApi.runtime.lastError = { message: options.writeError };
            callback();
            chromeApi.runtime.lastError = null;
            return;
          }
          Object.assign(data, values);
          callback();
        }
      }
    }
  };
  return { chromeApi, data };
}

async function verifyStateStore() {
  assert.deepEqual(Array.from(stateStore.STATE_KEYS), [
    'folderSchemaVersion',
    'folderMigrationBackup',
    'folders',
    'settings',
    'favorites',
    'favoriteOrder',
    'recentlyDeleted',
    'bookmarkRestorePoints',
    'aiOrganizationPreviews',
    'pendingBrowserActivity'
  ]);

  const validFavorite = { url: 'https://state-store.example.com/' };
  const success = createStateStoreChrome({
    settings: { language: 'en' },
    favorites: [validFavorite],
    favoriteOrder: { Tools: [validFavorite.url] },
    recentlyDeleted: null,
    bookmarkRestorePoints: 'invalid',
    pendingBrowserActivity: { id: 'activity-1' }
  });
  const stored = await stateStore.getStoredState(success.chromeApi);
  assert.equal(stored.settings.language, 'en');
  assert.deepEqual(stored.favorites, [validFavorite]);
  assert.deepEqual(stored.favoriteOrder, { Tools: [validFavorite.url] });
  assert.deepEqual(stored.recentlyDeleted, []);
  assert.deepEqual(stored.bookmarkRestorePoints, []);
  assert.equal(stored.folderMigrationBackup, null);
  assert.equal(stored.pendingBrowserActivity.id, 'activity-1');

  await stateStore.setStoredFavorites([validFavorite], success.chromeApi);
  await stateStore.setStoredState(
    { recentlyDeleted: [{ trashId: 'trash-1' }] },
    success.chromeApi
  );
  assert.deepEqual(success.data.favorites, [validFavorite]);
  assert.equal(success.data.recentlyDeleted[0].trashId, 'trash-1');

  const readFailure = createStateStoreChrome({}, { readError: 'read failed' });
  await assert.rejects(
    stateStore.getStoredState(readFailure.chromeApi),
    /read failed/
  );
  const writeFailure = createStateStoreChrome({}, { writeError: 'write failed' });
  await assert.rejects(
    stateStore.setStoredStateChecked({ favorites: [] }, writeFailure.chromeApi),
    /write failed/
  );
  await assert.rejects(
    stateStore.getStoredState({ runtime: {} }),
    /chrome\.storage\.local is unavailable/
  );
}

function createBookmarkGuardChrome() {
  const sessionState = {};
  const calls = [];
  const chromeApi = {
    runtime: {
      lastError: null
    },
    storage: {
      session: {
        get(keys, callback) {
          callback(Object.fromEntries(
            keys.map((key) => [key, sessionState[key]])
          ));
        },
        set(values, callback) {
          Object.assign(sessionState, values);
          if (callback) callback();
        }
      }
    },
    bookmarks: {
      remove(id, callback) {
        calls.push({ type: 'remove', id: String(id) });
        callback();
      },
      move(id, destination, callback) {
        calls.push({ type: 'move', id: String(id), destination });
        callback({ id: String(id), ...destination });
      },
      search(query, callback) {
        calls.push({ type: 'search', query });
        callback([]);
      }
    }
  };
  return { chromeApi, sessionState, calls };
}

async function verifyBookmarkGuard() {
  const mock = createBookmarkGuardChrome();
  const errors = [];
  const guard = bookmarkGuardModule.createBookmarkGuard({
    chrome: mock.chromeApi,
    internalRemoveTtlMs: 30 * 1000,
    logger: {
      error(...args) {
        errors.push(args);
      }
    }
  });

  const sequence = [];
  let releaseFirst;
  const firstGate = new Promise((resolve) => {
    releaseFirst = resolve;
  });
  const first = guard.withBookmarkLayoutLock(async () => {
    sequence.push('first-start');
    await firstGate;
    sequence.push('first-end');
  });
  const second = guard.withBookmarkLayoutLock(async () => {
    sequence.push('second-start');
    sequence.push('second-end');
  });
  await Promise.resolve();
  assert.deepEqual(sequence, ['first-start']);

  // 第二个 guard 是另一 worker 实例的模型，锁状态不能互相污染。
  const independentGuard = bookmarkGuardModule.createBookmarkGuard({
    chrome: mock.chromeApi,
    internalRemoveTtlMs: 30 * 1000
  });
  const independentResult = await independentGuard.withBookmarkLayoutLock(
    async () => 'independent'
  );
  assert.equal(independentResult, 'independent');
  assert.deepEqual(sequence, ['first-start']);

  releaseFirst();
  await Promise.all([first, second]);
  assert.deepEqual(sequence, [
    'first-start',
    'first-end',
    'second-start',
    'second-end'
  ]);

  await assert.rejects(
    guard.withBookmarkLayoutLock(async () => {
      throw new Error('layout failure');
    }),
    /layout failure/
  );
  assert.equal(
    await guard.withBookmarkLayoutLock(async () => 'queue recovered'),
    'queue recovered'
  );

  const eventSequence = [];
  guard.enqueueBookmarkEvent('first event', async () => {
    eventSequence.push('first');
  });
  guard.enqueueBookmarkEvent('failed event', async () => {
    throw new Error('event failure');
  });
  await guard.enqueueBookmarkEvent('last event', async () => {
    eventSequence.push('last');
  });
  assert.deepEqual(eventSequence, ['first', 'last']);
  assert.equal(errors.length, 1);
  assert.match(String(errors[0][0]), /failed event/);

  const tracked = guard.getTrackedBookmarksApi();
  await new Promise((resolve) => tracked.remove('remove-1', resolve));
  const restartedAfterRemove = bookmarkGuardModule.createBookmarkGuard({
    chrome: mock.chromeApi,
    internalRemoveTtlMs: 30 * 1000
  });
  assert.equal(
    await restartedAfterRemove.consumeInternalBookmarkRemoval('remove-1'),
    true
  );
  assert.equal(
    await restartedAfterRemove.consumeInternalBookmarkRemoval('remove-1'),
    false
  );

  await new Promise((resolve) => {
    tracked.move('move-1', { parentId: 'folder-2' }, resolve);
  });
  const restartedAfterMove = bookmarkGuardModule.createBookmarkGuard({
    chrome: mock.chromeApi,
    internalRemoveTtlMs: 30 * 1000
  });
  assert.equal(
    await restartedAfterMove.consumeInternalBookmarkMove('move-1'),
    true
  );
  assert.equal(
    await restartedAfterMove.consumeInternalBookmarkMove('move-1'),
    false
  );
  assert.deepEqual(
    mock.calls.map((call) => call.type),
    ['remove', 'move']
  );
}

async function createBookmark(api, data) {
  return new Promise((resolve) => api.create(data, resolve));
}

async function fireBookmarkCreated(harness, node) {
  harness.listeners.onCreated(node.id, node);
  await flushBackgroundEvents();
}

async function flushBackgroundEvents() {
  for (let index = 0; index < 6; index += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
}

async function fireBookmarkRemoved(harness, id) {
  const normalizedId = String(id);
  const subtree = await new Promise((resolve) => {
    harness.bookmarks.getSubTree(normalizedId, resolve);
  });
  const removedNode = subtree && subtree[0];
  assert.ok(removedNode, `missing bookmark node ${normalizedId}`);
  (function removeSubtree(node) {
    (node.children || []).forEach(removeSubtree);
    harness.bookmarks.nodes.delete(String(node.id));
  })(removedNode);
  harness.listeners.onRemoved(normalizedId, {
    parentId: removedNode.parentId,
    index: 0,
    node: removedNode
  });
  await flushBackgroundEvents();
}

async function fireBookmarkMoved(harness, id, parentId, index) {
  const normalizedId = String(id);
  const before = harness.bookmarks.nodes.get(normalizedId);
  assert.ok(before, `missing bookmark node ${normalizedId}`);
  const oldParentId = before.parentId;
  const oldIndex = before.index;
  const movedNode = await new Promise((resolve) => {
    harness.bookmarks.move(normalizedId, { parentId, index }, resolve);
  });
  harness.listeners.onMoved(normalizedId, {
    parentId: movedNode.parentId,
    index: movedNode.index,
    oldParentId,
    oldIndex
  });
  await flushBackgroundEvents();
}

async function sendBackgroundMessage(harness, message) {
  exercisedBackgroundMessageTypes.add(message.type);
  return new Promise((resolve) => {
    const keepsChannelOpen = harness.listeners.onMessage(message, {}, resolve);
    assert.equal(keepsChannelOpen, true);
  });
}

async function verifyFavoritesServiceDependencyInjection() {
  const injectedChrome = {
    runtime: { lastError: null },
    bookmarks: {}
  };
  let chromeUsedForRead = null;
  const injectedStateStore = {
    getStoredState(chromeApi) {
      chromeUsedForRead = chromeApi;
      return Promise.resolve({
        settings: {},
        favorites: [],
        favoriteOrder: {},
        recentlyDeleted: [],
        bookmarkRestorePoints: [],
        aiOrganizationPreviews: [],
        pendingBrowserActivity: null
      });
    },
    setStoredStateChecked() {
      return Promise.resolve();
    },
    setStoredFavorites() {
      return Promise.resolve();
    },
    setStoredState() {
      return Promise.resolve();
    }
  };
  const service = favoritesServiceModule.createFavoritesService({
    chrome: injectedChrome,
    stateStore: injectedStateStore,
    bookmarkGuard: {
      getTrackedBookmarksApi() {
        return injectedChrome.bookmarks;
      },
      withBookmarkLayoutLock(task) {
        return Promise.resolve().then(task);
      },
      consumeInternalBookmarkRemoval() {
        return Promise.resolve(false);
      },
      consumeInternalBookmarkMove() {
        return Promise.resolve(false);
      }
    },
    classifier,
    bookmarks: browserBookmarks,
    backup: bookmarkBackup,
    order: orderUtils,
    i18n,
    constants,
    folderTree,
    aiOrganization,
    logger: { log() {}, error() {} }
  });
  const result = await service.getRecentlyDeleted();
  assert.equal(result.status, 'ok');
  assert.equal(chromeUsedForRead, injectedChrome);
}

async function verifyBackgroundMessageRoutes() {
  const enDefaults = classifier.getDefaults('en');
  const harness = createBackgroundHarness({
    language: 'en',
    categories: enDefaults.categories,
    keywordRules: enDefaults.keywordRules
  });
  const routeTypes = Array.from(
    vm.runInContext('Object.keys(MESSAGE_ROUTES)', harness.context)
  );
  assert.deepEqual(
    routeTypes.slice().sort(),
    BACKGROUND_MESSAGE_TYPES.slice().sort()
  );
  const serviceMethods = Array.from(
    vm.runInContext('Object.keys(favoritesService)', harness.context)
  );
  assert.deepEqual(
    serviceMethods.slice().sort(),
    FAVORITES_SERVICE_METHODS.slice().sort()
  );

  let unknownResponseCalled = false;
  const unknownResult = harness.listeners.onMessage(
    { type: 'unknownMessage' },
    {},
    () => {
      unknownResponseCalled = true;
    }
  );
  assert.equal(unknownResult, false);
  assert.equal(unknownResponseCalled, false);

  // getFavorites 保留历史裸数组协议；即使恢复与降级读取都失败，
  // 也必须返回 []，不能混入带 status 的错误对象。
  const readFailureHarness = createBackgroundHarness(
    {
      language: 'en',
      categories: enDefaults.categories,
      keywordRules: enDefaults.keywordRules
    },
    [],
    [],
    [],
    {},
    { storageReadError: 'storage unavailable' }
  );
  const favorites = await sendBackgroundMessage(
    readFailureHarness,
    { type: 'getFavorites' }
  );
  assert.deepEqual(Array.from(favorites), []);

  const recentlyDeleted = await sendBackgroundMessage(
    harness,
    { type: 'getRecentlyDeleted' }
  );
  assert.equal(recentlyDeleted.status, 'ok');
  const restorePoint = await sendBackgroundMessage(
    harness,
    { type: 'createBookmarkRestorePoint' }
  );
  assert.equal(restorePoint.status, 'ok');

  const initialTree = await sendBackgroundMessage(harness, { type: 'getFolderTree' });
  assert.equal(initialTree.status, 'ok');
  const rootFolder = initialTree.folders[0];
  const targetFolder = initialTree.folders[1];
  const created = await sendBackgroundMessage(harness, {
    type: 'createFolder',
    folder: { parentId: rootFolder.id, name: 'Route child', keywords: ['route'] }
  });
  assert.equal(created.status, 'ok');
  const updated = await sendBackgroundMessage(harness, {
    type: 'updateFolder',
    folderId: created.folder.id,
    patch: { name: 'Route child renamed', keywords: ['route', 'domain:route.example'] }
  });
  assert.equal(updated.status, 'ok');
  const movedFolder = await sendBackgroundMessage(harness, {
    type: 'moveFolder',
    folderId: created.folder.id,
    targetParentId: targetFolder.id,
    index: 0
  });
  assert.equal(movedFolder.status, 'ok');
  const saved = await sendBackgroundMessage(harness, {
    type: 'saveFavorite',
    favorite: {
      title: 'Route favorite',
      url: 'https://route.example/item',
      folderId: created.folder.id,
      category: 'Route child renamed'
    }
  });
  assert.equal(saved.status, 'ok');
  const movedFavorite = await sendBackgroundMessage(harness, {
    type: 'moveFavorite',
    favoriteId: saved.favorite.id,
    targetFolderId: rootFolder.id,
    index: 0
  });
  assert.equal(movedFavorite.status, 'ok', JSON.stringify(movedFavorite));
  const foldersBeforePreview = JSON.stringify(harness.state.folders);
  const favoritesBeforePreview = JSON.stringify(harness.state.favorites);
  const preview = await sendBackgroundMessage(harness, {
    type: 'previewAIOrganization',
    operations: [{
      id: 'route-ai-keywords',
      type: 'add_keywords',
      folderId: rootFolder.id,
      keywords: ['route-ai']
    }]
  });
  assert.equal(preview.status, 'ok');
  assert.equal(JSON.stringify(harness.state.folders), foldersBeforePreview);
  assert.equal(JSON.stringify(harness.state.favorites), favoritesBeforePreview);
  const applied = await sendBackgroundMessage(harness, {
    type: 'applyAIOrganization',
    proposalId: preview.proposalId,
    operationIds: ['route-ai-keywords']
  });
  assert.equal(applied.status, 'ok');
  const deleted = await sendBackgroundMessage(harness, {
    type: 'deleteFolder',
    folderId: created.folder.id,
    targetFolderId: rootFolder.id
  });
  assert.equal(deleted.status, 'ok');
}

function verifyFolderTreeAndAIOrganization() {
  const legacy = {
    folderSchemaVersion: 0,
    settings: {
      language: 'en',
      categories: ['Work', 'Other'],
      keywordRules: { Work: ['project'], Other: [] }
    },
    favorites: [
      { title: 'One', url: 'https://same.example/', category: 'Work' },
      { title: 'Two', url: 'https://same.example/', category: 'Other' }
    ],
    favoriteOrder: { Work: ['https://same.example/'] }
  };
  const migrated = folderTree.migrateState(legacy, {
    language: 'en',
    categories: ['Work', 'Other'],
    keywordRules: { Work: ['project'], Other: [] }
  });
  assert.equal(migrated.folderSchemaVersion, 2);
  assert.equal(migrated.folders.length, 2);
  assert.equal(migrated.favorites.length, 2);
  assert.notEqual(migrated.favorites[0].id, migrated.favorites[1].id);
  const repeated = folderTree.migrateState({ ...legacy, ...migrated }, legacy.settings);
  assert.equal(repeated.changed, false);
  assert.deepEqual(repeated.folders, migrated.folders);
  assert.deepEqual(repeated.favorites, migrated.favorites);

  let folders = migrated.folders;
  const work = folders.find((folder) => folder.name === 'Work');
  const other = folders.find((folder) => folder.name === 'Other');
  const level2 = folderTree.createFolder(folders, {
    parentId: work.id,
    name: 'Clients',
    keywords: ['client']
  });
  assert.equal(level2.status, 'ok');
  folders = level2.folders;
  const level3 = folderTree.createFolder(folders, {
    parentId: level2.folder.id,
    name: 'A Company',
    keywords: ['domain:a.example.com']
  });
  assert.equal(level3.status, 'ok');
  folders = level3.folders;
  const level4 = folderTree.createFolder(folders, {
    parentId: level3.folder.id,
    name: 'Research',
    keywords: ['benchmark']
  });
  assert.equal(level4.status, 'ok');
  folders = level4.folders;
  assert.equal(folderTree.getPath(folders, level4.folder.id).length, 4);
  assert.equal(folderTree.getPathLabel(folders, level4.folder.id), 'Work › Clients › A Company › Research');

  const sameElsewhere = folderTree.createFolder(folders, {
    parentId: other.id,
    name: 'Clients'
  });
  assert.equal(sameElsewhere.status, 'ok');
  const sameSibling = folderTree.createFolder(sameElsewhere.folders, {
    parentId: other.id,
    name: 'clients'
  });
  assert.equal(sameSibling.status, 'conflict');
  const cycle = folderTree.moveFolder(folders, work.id, level4.folder.id);
  assert.equal(cycle.status, 'conflict');

  const folderSuggestion = classifier.classifyFolders({
    title: 'A Company benchmark report',
    url: 'https://reports.example.com/benchmark',
    description: 'client research'
  }, { language: 'en', classificationMode: 'weighted' }, folders);
  assert.equal(folderSuggestion.folderId, level4.folder.id);

  const deleted = folderTree.deleteFolder(
    folders,
    [{ id: 'fav-direct', folderId: level2.folder.id, url: 'https://direct.example/' }],
    { [level2.folder.id]: ['fav-direct'] },
    level2.folder.id,
    other.id
  );
  assert.equal(deleted.status, 'ok');
  assert.equal(deleted.favorites[0].folderId, other.id);
  assert.equal(folderTree.getFolder(deleted.folders, level3.folder.id).parentId, other.id);

  const empty = folderTree.createFolder(deleted.folders, {
    parentId: other.id,
    name: 'Temporary empty folder'
  });
  assert.equal(empty.status, 'ok');
  const deletedEmpty = folderTree.deleteFolder(
    empty.folders,
    deleted.favorites,
    deleted.favoriteOrder,
    empty.folder.id
  );
  assert.equal(deletedEmpty.status, 'ok');
  assert.equal(folderTree.getFolder(deletedEmpty.folders, empty.folder.id), null);
  const missingMigrationTarget = folderTree.deleteFolder(
    folders,
    [{ id: 'fav-direct', folderId: level2.folder.id, url: 'https://direct.example/' }],
    { [level2.folder.id]: ['fav-direct'] },
    level2.folder.id
  );
  assert.equal(missingMigrationTarget.status, 'invalid');

  // 深度上限：从 4 层继续往下建到 MAX_DEPTH，第 MAX_DEPTH+1 层必须被拒绝。
  let deepFolders = folders;
  let deepParentId = level4.folder.id;
  for (let depth = 5; depth <= folderTree.MAX_DEPTH; depth += 1) {
    const created = folderTree.createFolder(deepFolders, {
      parentId: deepParentId,
      name: `Level ${depth}`
    });
    assert.equal(created.status, 'ok', `depth ${depth} must be allowed`);
    deepFolders = created.folders;
    deepParentId = created.folder.id;
  }
  const tooDeep = folderTree.createFolder(deepFolders, {
    parentId: deepParentId,
    name: 'Too deep'
  });
  assert.equal(tooDeep.status, 'conflict');
  // 移动时要按「子树高度 + 目标深度」判断，而不是只看目标自身深度。
  const movedTooDeep = folderTree.moveFolder(deepFolders, work.id, deepParentId);
  assert.equal(movedTooDeep.status, 'conflict');

  // 零宽字符不能用来绕过同级同名校验。
  const zeroWidthSibling = folderTree.createFolder(folders, {
    parentId: work.id,
    name: 'Cl\u200bients'
  });
  assert.equal(zeroWidthSibling.status, 'conflict');

  // 环检测只应打断真正处在环上的节点，不能牵连无关的兄弟节点。
  const damaged = folderTree.normalizeFolders([
    { id: 'loop-a', parentId: 'loop-b', name: 'A' },
    { id: 'loop-b', parentId: 'loop-a', name: 'B' },
    { id: 'innocent', parentId: 'safe-root', name: 'Innocent' },
    { id: 'safe-root', parentId: null, name: 'Safe root' }
  ]);
  assert.equal(damaged.find((folder) => folder.id === 'innocent').parentId, 'safe-root');
  const brokenLoopLinks = damaged
    .filter((folder) => ['loop-a', 'loop-b'].includes(folder.id) && folder.parentId === null);
  assert.equal(brokenLoopLinks.length >= 1, true, 'cycle must be broken somewhere');

  // 删除文件夹后，整棵被迁移子树的 category 快照都要刷新，而不只是直接子节点。
  const subtreeFavorites = [
    { id: 'fav-l3', folderId: level3.folder.id, url: 'https://l3.example/', category: 'stale' },
    { id: 'fav-l4', folderId: level4.folder.id, url: 'https://l4.example/', category: 'stale' }
  ];
  const subtreeDeleted = folderTree.deleteFolder(
    folders,
    subtreeFavorites,
    { [level3.folder.id]: ['fav-l3'], [level4.folder.id]: ['fav-l4'] },
    level2.folder.id,
    other.id
  );
  assert.equal(subtreeDeleted.status, 'ok');
  subtreeDeleted.favorites.forEach((favorite) => {
    assert.notEqual(favorite.category, 'stale');
    assert.equal(
      favorite.category,
      folderTree.getPathLabel(subtreeDeleted.folders, favorite.folderId)
    );
  });

  // URL 协议白名单：只有 http(s) 可以进入收藏与导航路径。
  assert.equal(constants.isSafeNavigableUrl('https://ok.example/'), true);
  assert.equal(constants.isSafeNavigableUrl('javascript:alert(1)'), false);
  assert.equal(constants.isSafeNavigableUrl('data:text/html,<b>x</b>'), false);
  assert.equal(constants.isSafeNavigableUrl(' java\tscript:alert(1)'), false);
  assert.equal(constants.isSafeNavigableUrl('chrome://settings'), false);

  const profiles = aiOrganization.buildProfiles(
    folders,
    [{ id: 'fav-ai', folderId: level4.folder.id, title: 'AI item', url: 'https://a.example.com/p?q=private' }],
    folderTree
  );
  const sample = profiles.find((profile) => profile.folderId === level4.folder.id).favorites[0];
  assert.equal(sample.path, '/p');
  assert.equal(Object.prototype.hasOwnProperty.call(sample, 'url'), false);
  const validated = aiOrganization.validateOperations([
    { id: 'bad-delete', type: 'delete_folder', folderId: work.id },
    { id: 'bad-id', type: 'move_favorite', favoriteId: 'missing', targetFolderId: work.id },
    { id: 'safe-name', type: 'create_folder', parentId: work.id, temporaryId: 'new-safe', name: '<script>/Client', keywords: ['x'] }
  ], folders, [{ id: 'fav-ai', folderId: level4.folder.id }], folderTree);
  assert.equal(validated.operations.length, 1);
  assert.doesNotMatch(validated.operations[0].name, /[<>/]/);
  assert.equal(validated.rejected.length, 2);
  assert.throws(() => aiOrganization.parseOperations('not-json'), /does not contain JSON/);
}

async function verifySubfolderSafetyRegressions() {
  const enDefaults = classifier.getDefaults('en');
  const baseSettings = {
    language: 'en',
    categories: enDefaults.categories,
    keywordRules: enDefaults.keywordRules,
    browserBookmarksEnabled: false,
    bookmarkWriteMode: 'overwrite',
    bookmarkOrganizeEnabled: false,
    bookmarkAutoCaptureEnabled: false
  };

  // saveFavorite 必须同步维护 favoriteOrder，否则子文件夹里的手工排序会丢。
  const orderHarness = createBackgroundHarness({ ...baseSettings });
  const orderTree = await sendBackgroundMessage(orderHarness, { type: 'getFolderTree' });
  const orderChild = await sendBackgroundMessage(orderHarness, {
    type: 'createFolder',
    folder: { parentId: orderTree.folders[0].id, name: 'Order child' }
  });
  assert.equal(orderChild.status, 'ok');
  const firstSaved = await sendBackgroundMessage(orderHarness, {
    type: 'saveFavorite',
    favorite: { title: 'First', url: 'https://order-1.example/', folderId: orderChild.folder.id }
  });
  const secondSaved = await sendBackgroundMessage(orderHarness, {
    type: 'saveFavorite',
    favorite: { title: 'Second', url: 'https://order-2.example/', folderId: orderChild.folder.id }
  });
  assert.equal(firstSaved.status, 'ok');
  assert.equal(secondSaved.status, 'ok');
  // state 来自 vm 沙箱，数组原型与本 realm 不同，deepEqual 会因 reference 不同而失败，
  // 所以这里比较序列化结果。
  const childOrder = orderHarness.state.favoriteOrder[orderChild.folder.id] || [];
  assert.equal(
    JSON.stringify([...childOrder]),
    JSON.stringify([secondSaved.favorite.id, firstSaved.favorite.id])
  );

  // 删除文件夹时浏览器侧同步失败：本地必须已经写入且收藏不能丢，只降级为 partial。
  const failingHarness = createBackgroundHarness(
    { ...baseSettings, browserBookmarksEnabled: true },
    [],
    [],
    [],
    {},
    { bookmarkMoveError: 'Simulated bookmark move failure' }
  );
  const failingTree = await sendBackgroundMessage(failingHarness, { type: 'getFolderTree' });
  const doomed = await sendBackgroundMessage(failingHarness, {
    type: 'createFolder',
    folder: { parentId: failingTree.folders[0].id, name: 'Doomed folder' }
  });
  assert.equal(doomed.status, 'ok');
  const keptFavorite = await sendBackgroundMessage(failingHarness, {
    type: 'saveFavorite',
    favorite: { title: 'Kept', url: 'https://kept.example/', folderId: doomed.folder.id }
  });
  assert.equal(keptFavorite.status, 'ok');
  const removal = await sendBackgroundMessage(failingHarness, {
    type: 'deleteFolder',
    folderId: doomed.folder.id,
    targetFolderId: failingTree.folders[1].id
  });
  assert.equal(removal.status, 'ok', JSON.stringify(removal));
  assert.equal(removal.browserStatus, 'partial');
  // 本地事务已提交：文件夹消失，但收藏被迁移而不是被删掉。
  assert.equal(
    failingHarness.state.folders.some((folder) => folder.id === doomed.folder.id),
    false
  );
  const survivor = failingHarness.state.favorites
    .find((favorite) => favorite.id === keptFavorite.favorite.id);
  assert.ok(survivor, 'favorite must survive a failed browser sync');
  assert.equal(survivor.folderId, failingTree.folders[1].id);
}

async function verifyMigrationSafetySnapshot() {
  const enDefaults = classifier.getDefaults('en');
  const harness = createBackgroundHarness(
    {
      language: 'en',
      categories: enDefaults.categories,
      keywordRules: enDefaults.keywordRules,
      browserBookmarksEnabled: false,
      bookmarkWriteMode: 'overwrite',
      bookmarkOrganizeEnabled: false,
      bookmarkAutoCaptureEnabled: false
    },
    [{
      title: 'Legacy favorite',
      url: 'https://legacy-migration.example.com/',
      category: 'Tools'
    }],
    [],
    [],
    { Tools: ['https://legacy-migration.example.com/'] },
    { folderSchemaVersion: 1 }
  );
  await createBookmark(harness.bookmarks, {
    title: 'External before migration',
    url: 'https://external-before-migration.example.com/'
  });

  const migrated = await sendBackgroundMessage(harness, { type: 'getFolderTree' });
  assert.equal(migrated.status, 'ok');
  assert.equal(harness.state.folderSchemaVersion, 2);
  assert.equal(harness.state.folderMigrationBackup.fromFolderSchemaVersion, 1);
  assert.equal(harness.state.folderMigrationBackup.state.favorites.length, 1);
  assert.equal(harness.state.folderMigrationBackup.state.favorites[0].id, undefined);
  assert.equal(harness.state.folderMigrationBackup.browserRestoreStatus, 'ok');
  assert.ok(harness.state.folderMigrationBackup.browserRestorePointId);
  const migrationPoint = harness.state.bookmarkRestorePoints.find((point) => (
    point.id === harness.state.folderMigrationBackup.browserRestorePointId
  ));
  assert.equal(migrationPoint.reason, 'schema-v2-migration');
  assert.equal(migrationPoint.bookmarks.length, 1);

  const backupCreatedAt = harness.state.folderMigrationBackup.createdAt;
  const restorePointCount = harness.state.bookmarkRestorePoints.length;
  await sendBackgroundMessage(harness, { type: 'getFolderTree' });
  assert.equal(harness.state.folderMigrationBackup.createdAt, backupCreatedAt);
  assert.equal(harness.state.bookmarkRestorePoints.length, restorePointCount);
}

async function verifySaveFavoriteConsistency() {
  const enDefaults = classifier.getDefaults('en');
  const baseSettings = {
    language: 'en',
    categories: enDefaults.categories,
    keywordRules: enDefaults.keywordRules,
    browserBookmarksEnabled: false,
    bookmarkWriteMode: 'overwrite',
    bookmarkOrganizeEnabled: false,
    bookmarkAutoCaptureEnabled: false
  };

  // 并发保存两条收藏：布局锁必须把两次读-改-写串行化，后写不能覆盖先写。
  const lockHarness = createBackgroundHarness({ ...baseSettings });
  const [firstResponse, secondResponse] = await Promise.all([
    sendBackgroundMessage(lockHarness, {
      type: 'saveFavorite',
      favorite: {
        title: 'Concurrent one',
        url: 'https://concurrent.example.com/one',
        category: 'Tools',
        createdAt: 1
      }
    }),
    sendBackgroundMessage(lockHarness, {
      type: 'saveFavorite',
      favorite: {
        title: 'Concurrent two',
        url: 'https://concurrent.example.com/two',
        category: 'Tools',
        createdAt: 2
      }
    })
  ]);
  assert.equal(firstResponse.status, 'ok');
  assert.equal(secondResponse.status, 'ok');
  assert.equal(lockHarness.state.favorites.length, 2);
  assert.deepEqual(
    [...lockHarness.state.favorites].map((item) => item.url).sort(),
    ['https://concurrent.example.com/one', 'https://concurrent.example.com/two']
  );

  // 同一网址重复保存只保留一条，且是最新的那条。
  const dedupeHarness = createBackgroundHarness({ ...baseSettings });
  await sendBackgroundMessage(dedupeHarness, {
    type: 'saveFavorite',
    favorite: { title: 'Old title', url: 'https://dedupe.example.com/', category: 'Tools' }
  });
  await sendBackgroundMessage(dedupeHarness, {
    type: 'saveFavorite',
    favorite: { title: 'New title', url: 'https://dedupe.example.com/', category: 'Learning' }
  });
  assert.equal(dedupeHarness.state.favorites.length, 1);
  assert.equal(dedupeHarness.state.favorites[0].title, 'New title');
  assert.equal(dedupeHarness.state.favorites[0].category, 'Learning');

  // 域名学习提案随保存一起落盘，settings 与 favorites 在同一次写入中提交。
  const learningHarness = createBackgroundHarness({ ...baseSettings });
  const learningResponse = await sendBackgroundMessage(learningHarness, {
    type: 'saveFavorite',
    favorite: { title: 'Learned', url: 'https://learned.example.com/a', category: 'Learning' },
    settingsPatch: { ...baseSettings, bookmarkWriteMode: 'add' }
  });
  assert.equal(learningResponse.status, 'ok');
  assert.equal(learningHarness.state.settings.bookmarkWriteMode, 'add');
  assert.equal(learningHarness.state.favorites.length, 1);

  // 开启同步时，书签写入必须经过后台的受管 API，并把结果回传给 popup。
  const syncHarness = createBackgroundHarness({
    ...baseSettings,
    browserBookmarksEnabled: true
  });
  const syncResponse = await sendBackgroundMessage(syncHarness, {
    type: 'saveFavorite',
    favorite: { title: 'Synced', url: 'https://synced.example.com/a', category: 'Tools' }
  });
  assert.equal(syncResponse.status, 'ok');
  assert.notEqual(syncResponse.bookmark.status, 'disabled');
  const syncedNodes = [...syncHarness.bookmarks.nodes.values()]
    .filter((node) => node.url === 'https://synced.example.com/a');
  assert.equal(syncedNodes.length, 1);

  // 关闭同步时不触碰浏览器收藏夹。
  const disabledHarness = createBackgroundHarness({ ...baseSettings });
  const disabledResponse = await sendBackgroundMessage(disabledHarness, {
    type: 'saveFavorite',
    favorite: { title: 'Local only', url: 'https://local-only.example.com/', category: 'Tools' }
  });
  assert.equal(disabledResponse.bookmark.status, 'disabled');
  assert.equal(
    [...disabledHarness.bookmarks.nodes.values()]
      .filter((node) => node.url === 'https://local-only.example.com/').length,
    0
  );

  // 缺少 url 的收藏请求必须被拒绝，而不是写入一条脏数据。
  const invalidHarness = createBackgroundHarness({ ...baseSettings });
  const invalidResponse = await sendBackgroundMessage(invalidHarness, {
    type: 'saveFavorite',
    favorite: { title: 'No url' }
  });
  assert.equal(invalidResponse.status, 'error');
  assert.equal(invalidHarness.state.favorites.length, 0);
}

async function verifyCrossEntryConsistency() {
  const enDefaults = classifier.getDefaults('en');
  const baseSettings = {
    language: 'en',
    themeStyle: 'glass',
    colorMode: 'light',
    popupWidth: 360,
    categories: enDefaults.categories,
    keywordRules: enDefaults.keywordRules,
    browserBookmarksEnabled: false,
    bookmarkWriteMode: 'overwrite',
    bookmarkOrganizeEnabled: false,
    bookmarkAutoCaptureEnabled: false
  };

  // Popup 保存与浏览器星标自动采集必须共享同一状态锁。storage 延迟让两条路径
  // 真正重叠；若 onCreated 只走独立 eventQueue，最终只会剩下一条收藏。
  const captureHarness = createBackgroundHarness(
    { ...baseSettings, bookmarkAutoCaptureEnabled: true },
    [],
    [],
    [],
    {},
    { storageDelay: true }
  );
  const browserCreated = await createBookmark(captureHarness.bookmarks, {
    title: 'Browser-created bookmark',
    url: 'https://cross-entry.example.com/browser'
  });
  const popupSave = sendBackgroundMessage(captureHarness, {
    type: 'saveFavorite',
    favorite: {
      title: 'Popup favorite',
      url: 'https://cross-entry.example.com/popup',
      category: 'Tools',
      createdAt: 1
    }
  });
  captureHarness.listeners.onCreated(browserCreated.id, browserCreated);
  const popupSaveResult = await popupSave;
  await flushBackgroundEvents();
  assert.equal(popupSaveResult.status, 'ok');
  assert.deepEqual(
    Array.from(captureHarness.state.favorites, (item) => item.url).sort(),
    [
      'https://cross-entry.example.com/browser',
      'https://cross-entry.example.com/popup'
    ]
  );

  // 用户删除旧收藏与保存新收藏同时发生时，新收藏不能被旧快照覆盖，
  // 被删条目也必须完整进入最近删除。
  const deleteUrl = 'https://cross-entry.example.com/delete';
  const deleteHarness = createBackgroundHarness(
    baseSettings,
    [{ title: 'Delete me', url: deleteUrl, category: 'Tools', createdAt: 1 }],
    [],
    [],
    {},
    { storageDelay: true }
  );
  const [concurrentSave, concurrentDelete] = await Promise.all([
    sendBackgroundMessage(deleteHarness, {
      type: 'saveFavorite',
      favorite: {
        title: 'Keep me',
        url: 'https://cross-entry.example.com/keep',
        category: 'Learning',
        createdAt: 2
      }
    }),
    sendBackgroundMessage(deleteHarness, { type: 'deleteFavorite', url: deleteUrl })
  ]);
  assert.equal(concurrentSave.status, 'ok');
  assert.equal(concurrentDelete.status, 'ok');
  assert.deepEqual(
    Array.from(deleteHarness.state.favorites, (item) => item.url),
    ['https://cross-entry.example.com/keep']
  );
  assert.equal(deleteHarness.state.recentlyDeleted.length, 1);
  assert.equal(deleteHarness.state.recentlyDeleted[0].url, deleteUrl);

  // 变异哨兵：在同一份生产源码中临时移除布局锁，完全相同的并发场景
  // 必须破坏最终不变量，证明上述用例确实能够捕获“旧快照覆盖新状态”。
  const unlockedKeepUrl = 'https://cross-entry.example.com/unlocked-keep';
  const unlockedHarness = createBackgroundHarness(
    baseSettings,
    [{ title: 'Delete me', url: deleteUrl, category: 'Tools', createdAt: 1 }],
    [],
    [],
    {},
    { storageDelay: true, disableLayoutLock: true }
  );
  await Promise.all([
    sendBackgroundMessage(unlockedHarness, {
      type: 'saveFavorite',
      favorite: {
        title: 'Unlocked keep',
        url: unlockedKeepUrl,
        category: 'Learning',
        createdAt: 2
      }
    }),
    sendBackgroundMessage(unlockedHarness, {
      type: 'deleteFavorite',
      url: deleteUrl
    })
  ]);
  const unlockedFavoriteUrls = unlockedHarness.state.favorites.map((item) => item.url);
  const unlockedInvariantHolds = (
    unlockedFavoriteUrls.length === 1
    && unlockedFavoriteUrls[0] === unlockedKeepUrl
    && unlockedHarness.state.recentlyDeleted.length === 1
    && unlockedHarness.state.recentlyDeleted[0].url === deleteUrl
  );
  assert.equal(unlockedInvariantHolds, false);

  // 浏览器侧删除回流与 popup 保存同时发生，也必须保留新收藏并把旧收藏入回收站。
  const browserDeleteUrl = 'https://cross-entry.example.com/browser-delete';
  const browserDeleteHarness = createBackgroundHarness(
    { ...baseSettings, browserBookmarksEnabled: true },
    [{
      title: 'Browser delete',
      url: browserDeleteUrl,
      category: 'Tools',
      createdAt: 1
    }],
    [],
    [],
    {},
    { storageDelay: true }
  );
  const browserDeleteNode = await createBookmark(browserDeleteHarness.bookmarks, {
    title: 'Browser delete',
    url: browserDeleteUrl
  });
  const browserConcurrentSave = sendBackgroundMessage(browserDeleteHarness, {
    type: 'saveFavorite',
    favorite: {
      title: 'Survives browser deletion',
      url: 'https://cross-entry.example.com/survives',
      category: 'Learning',
      createdAt: 2
    }
  });
  const browserDeletion = fireBookmarkRemoved(
    browserDeleteHarness,
    browserDeleteNode.id
  );
  await Promise.all([browserConcurrentSave, browserDeletion]);
  await flushBackgroundEvents();
  assert.deepEqual(
    Array.from(browserDeleteHarness.state.favorites, (item) => item.url),
    ['https://cross-entry.example.com/survives']
  );
  assert.equal(browserDeleteHarness.state.recentlyDeleted.length, 1);
  assert.equal(browserDeleteHarness.state.recentlyDeleted[0].url, browserDeleteUrl);

  // 重新分类全部收藏与浏览器侧跨分类移动并发时，两个入口必须基于最新状态串行提交。
  // A 由规则重新分类到 Programming，B 由浏览器移动到 Tools；任一路径使用旧快照
  // 覆盖另一条路径，都会让其中一个结果退回 Other。
  const reclassifyUrl = 'https://cross-entry.example.com/javascript-guide';
  const movedUrl = 'https://cross-entry.example.com/useful-extension';
  const reclassifyMoveHarness = createBackgroundHarness(
    {
      ...baseSettings,
      browserBookmarksEnabled: true,
      bookmarkAutoCaptureEnabled: true
    },
    [
      {
        title: 'JavaScript coding guide',
        url: reclassifyUrl,
        category: 'Other',
        createdAt: 1
      },
      {
        title: 'Useful extension tool',
        url: movedUrl,
        category: 'Other',
        createdAt: 2
      }
    ],
    [],
    [],
    {},
    { storageDelay: true }
  );
  const managedMoveResult = await sendBackgroundMessage(reclassifyMoveHarness, {
    type: 'saveFavorite',
    favorite: {
      title: 'Useful extension tool',
      url: movedUrl,
      category: 'Other'
    }
  });
  assert.equal(managedMoveResult.status, 'ok');
  const movedFavoriteLocal = reclassifyMoveHarness.state.favorites
    ? reclassifyMoveHarness.state.favorites.find((favorite) => favorite.url === movedUrl)
    : null;
  assert.ok(movedFavoriteLocal && movedFavoriteLocal.browserBookmarkId);
  // 用一条 Tools 收藏建立受管 Tools 目录（绑定落盘），随后立即删除该收藏，
  // 只留下受管目录用于接收浏览器侧移动的书签。
  const toolsSeed = await sendBackgroundMessage(reclassifyMoveHarness, {
    type: 'saveFavorite',
    favorite: {
      title: 'Tools seed',
      url: 'https://cross-entry.example.com/tools-seed',
      category: 'Tools'
    }
  });
  assert.equal(toolsSeed.status, 'ok');
  const toolsFolderLocal = reclassifyMoveHarness.state.folders.find(
    (folder) => folder.name === 'Tools'
  );
  assert.ok(toolsFolderLocal.browserFolderId);
  const toolsSeedRemoval = await sendBackgroundMessage(reclassifyMoveHarness, {
    type: 'deleteFavorite',
    url: 'https://cross-entry.example.com/tools-seed'
  });
  assert.equal(toolsSeedRemoval.status, 'ok');
  const toolsFolder = reclassifyMoveHarness.bookmarks.nodes.get(
    String(toolsFolderLocal.browserFolderId)
  );
  assert.ok(toolsFolder);
  const reclassifyPromise = sendBackgroundMessage(reclassifyMoveHarness, {
    type: 'reclassifyFavorites'
  });
  const movePromise = fireBookmarkMoved(
    reclassifyMoveHarness,
    movedFavoriteLocal.browserBookmarkId,
    toolsFolder.id
  );
  const [reclassifyResult] = await Promise.all([reclassifyPromise, movePromise]);
  await flushBackgroundEvents();
  assert.equal(reclassifyResult.status, 'ok');
  assert.equal(reclassifyMoveHarness.state.favorites.length, 2);
  assert.equal(
    new Set(reclassifyMoveHarness.state.favorites.map((item) => item.url)).size,
    2
  );
  const reclassifiedByUrl = new Map(
    reclassifyMoveHarness.state.favorites.map((item) => [item.url, item])
  );
  assert.equal(reclassifiedByUrl.get(reclassifyUrl).category, 'Programming');
  assert.equal(reclassifiedByUrl.get(movedUrl).category, 'Tools');

  // 同一条回收站记录的到期清理与手工恢复必须互斥：先进入队列的操作获胜，
  // 后进入的操作只能返回 0，不能出现“既恢复到收藏又报告已清理”。
  const expiredTrashItem = {
    title: 'Expired concurrent item',
    url: 'https://cross-entry.example.com/expired',
    category: 'Other',
    trashId: 'cross-entry-expired',
    deletedAt: Date.now() - (8 * 24 * 60 * 60 * 1000),
    expiresAt: Date.now() - 1000
  };
  const cleanupFirstHarness = createBackgroundHarness(
    baseSettings,
    [],
    [expiredTrashItem],
    [],
    {},
    { storageDelay: true }
  );
  const [cleanupFirst, restoreAfterCleanup] = await Promise.all([
    sendBackgroundMessage(cleanupFirstHarness, {
      type: 'cleanupRecentlyDeleted'
    }),
    sendBackgroundMessage(cleanupFirstHarness, {
      type: 'restoreDeletedFavorite',
      trashId: expiredTrashItem.trashId
    })
  ]);
  assert.equal(cleanupFirst.removed, 1);
  assert.equal(restoreAfterCleanup.restored, 0);
  assert.equal(cleanupFirstHarness.state.favorites.length, 0);
  assert.equal(cleanupFirstHarness.state.recentlyDeleted.length, 0);

  const restoreFirstHarness = createBackgroundHarness(
    baseSettings,
    [],
    [expiredTrashItem],
    [],
    {},
    { storageDelay: true }
  );
  const [restoreFirst, cleanupAfterRestore] = await Promise.all([
    sendBackgroundMessage(restoreFirstHarness, {
      type: 'restoreDeletedFavorite',
      trashId: expiredTrashItem.trashId
    }),
    sendBackgroundMessage(restoreFirstHarness, {
      type: 'cleanupRecentlyDeleted'
    })
  ]);
  assert.equal(restoreFirst.restored, 1);
  assert.equal(cleanupAfterRestore.removed, 0);
  assert.equal(restoreFirstHarness.state.favorites.length, 1);
  assert.equal(restoreFirstHarness.state.recentlyDeleted.length, 0);

  // 两个设置补丁只能合并各自字段，不能用旧的整份 settings 互相覆盖。
  const settingsHarness = createBackgroundHarness(
    baseSettings,
    [],
    [],
    [],
    {},
    { storageDelay: true }
  );
  const [modeUpdate, widthUpdate] = await Promise.all([
    sendBackgroundMessage(settingsHarness, {
      type: 'updateSettings',
      patch: { colorMode: 'dark' }
    }),
    sendBackgroundMessage(settingsHarness, {
      type: 'updateSettings',
      patch: { popupWidth: 420 }
    })
  ]);
  assert.equal(modeUpdate.status, 'ok');
  assert.equal(widthUpdate.status, 'ok');
  assert.equal(settingsHarness.state.settings.colorMode, 'dark');
  assert.equal(settingsHarness.state.settings.popupWidth, 420);

  // 不同分类的排序更新必须基于最新 favoriteOrder 合并。
  const orderHarness = createBackgroundHarness(
    baseSettings,
    [],
    [],
    [],
    {},
    { storageDelay: true }
  );
  const orderTree = await sendBackgroundMessage(orderHarness, { type: 'getFolderTree' });
  const orderToolsId = orderTree.folders.find((folder) => folder.name === 'Tools').id;
  const orderLearningId = orderTree.folders.find((folder) => folder.name === 'Learning').id;
  orderHarness.state.favorites = [
    { id: 'fav-tool', folderId: orderToolsId, title: 'Tool', url: 'https://order.example.com/tool', category: 'Tools' },
    { id: 'fav-learn', folderId: orderLearningId, title: 'Learn', url: 'https://order.example.com/learn', category: 'Learning' }
  ];
  await Promise.all([
    sendBackgroundMessage(orderHarness, {
      type: 'updateFavoriteOrder',
      folderId: orderToolsId,
      orderedFavoriteIds: ['fav-tool']
    }),
    sendBackgroundMessage(orderHarness, {
      type: 'updateFavoriteOrder',
      folderId: orderLearningId,
      orderedFavoriteIds: ['fav-learn']
    })
  ]);
  assert.deepEqual(Array.from(orderHarness.state.favoriteOrder[orderToolsId]), ['fav-tool']);
  assert.deepEqual(Array.from(orderHarness.state.favoriteOrder[orderLearningId]), ['fav-learn']);

  // 旧弹窗只能消费自己展示的活动，不能清掉随后到达的新活动。
  const activityHarness = createBackgroundHarness(baseSettings);
  activityHarness.state.pendingBrowserActivity = {
    id: 'activity-new',
    type: 'classified',
    createdAt: Date.now()
  };
  const staleConsume = await sendBackgroundMessage(activityHarness, {
    type: 'consumePendingBrowserActivity',
    activityId: 'activity-old'
  });
  assert.equal(staleConsume.status, 'ok');
  assert.equal(staleConsume.consumed, false);
  assert.equal(activityHarness.state.pendingBrowserActivity.id, 'activity-new');
  const matchingConsume = await sendBackgroundMessage(activityHarness, {
    type: 'consumePendingBrowserActivity',
    activityId: 'activity-new'
  });
  assert.equal(matchingConsume.consumed, true);
  assert.equal(activityHarness.state.pendingBrowserActivity, null);
}

async function verifyStorageWriteFailures() {
  const enDefaults = classifier.getDefaults('en');
  const baseSettings = {
    language: 'en',
    categories: enDefaults.categories,
    keywordRules: enDefaults.keywordRules,
    browserBookmarksEnabled: false,
    bookmarkWriteMode: 'overwrite',
    bookmarkOrganizeEnabled: false,
    bookmarkAutoCaptureEnabled: false
  };

  // 配额超限：set 回调照常触发但 lastError 被置位，写入必须报错而不是静默成功。
  const failingHarness = createBackgroundHarness(
    { ...baseSettings },
    [],
    [],
    [],
    {},
    { storageWriteError: 'QUOTA_BYTES quota exceeded' }
  );
  const saveResponse = await sendBackgroundMessage(failingHarness, {
    type: 'saveFavorite',
    favorite: { title: 'Quota', url: 'https://quota.example.com/', category: 'Tools' }
  });
  assert.equal(saveResponse.status, 'error');
  assert.match(saveResponse.message, /quota/i);
  assert.equal(failingHarness.state.favorites.length, 0);

  // 删除路径同样不能把失败当成功。
  const deleteHarness = createBackgroundHarness(
    { ...baseSettings },
    [{ title: 'Doomed', url: 'https://doomed.example.com/', category: 'Tools' }],
    [],
    [],
    {},
    { storageWriteError: 'QUOTA_BYTES quota exceeded' }
  );
  const deleteResponse = await sendBackgroundMessage(deleteHarness, {
    type: 'deleteFavorite',
    url: 'https://doomed.example.com/'
  });
  assert.equal(deleteResponse.status, 'error');
  assert.equal(deleteHarness.state.favorites.length, 1);
  assert.equal(deleteHarness.state.recentlyDeleted.length, 0);

  // 读取失败同样必须显式报错，不能把空对象误当成真实的空收藏状态再覆盖数据。
  const readFailHarness = createBackgroundHarness(
    { ...baseSettings },
    [{ title: 'Preserve me', url: 'https://read-fail.example.com/', category: 'Tools' }],
    [],
    [],
    {},
    { storageReadError: 'Storage backend unavailable' }
  );
  const readFailResponse = await sendBackgroundMessage(readFailHarness, {
    type: 'saveFavorite',
    favorite: {
      title: 'Must not overwrite',
      url: 'https://read-fail.example.com/new',
      category: 'Learning'
    }
  });
  assert.equal(readFailResponse.status, 'error');
  assert.match(readFailResponse.message, /unavailable/i);
  assert.deepEqual(
    Array.from(readFailHarness.state.favorites, (item) => item.url),
    ['https://read-fail.example.com/']
  );
}

async function verifyInternalMarkPersistence() {
  const enDefaults = classifier.getDefaults('en');
  const harness = createBackgroundHarness({
    language: 'en',
    categories: enDefaults.categories,
    keywordRules: enDefaults.keywordRules,
    browserBookmarksEnabled: true,
    bookmarkWriteMode: 'overwrite',
    bookmarkOrganizeEnabled: false,
    bookmarkAutoCaptureEnabled: true
  });

  // SmartFav 自己发起的删除会把内部标记写入 storage.session，
  // 这样 worker 被回收重启后仍能识别出"这是我自己的操作"。
  await sendBackgroundMessage(harness, {
    type: 'saveFavorite',
    favorite: { title: 'Marked', url: 'https://marked.example.com/a', category: 'Tools' }
  });
  await sendBackgroundMessage(harness, {
    type: 'deleteFavorite',
    url: 'https://marked.example.com/a'
  });
  assert.ok(
    Object.prototype.hasOwnProperty.call(harness.sessionState, 'internalBookmarkRemovals'),
    'internal removal marks should be persisted into storage.session'
  );
}

async function verifyMultilevelBrowserSync() {
  const enDefaults = classifier.getDefaults('en');
  const harnessOptions = {};
  const harness = createBackgroundHarness({
    language: 'en',
    categories: enDefaults.categories,
    keywordRules: enDefaults.keywordRules,
    browserBookmarksEnabled: true,
    bookmarkWriteMode: 'add',
    bookmarkOrganizeEnabled: false,
    bookmarkAutoCaptureEnabled: true
  }, [], [], [], {}, harnessOptions);
  const initial = await sendBackgroundMessage(harness, { type: 'getFolderTree' });
  const work = initial.folders.find((folder) => folder.name === 'Programming');
  const other = initial.folders.find((folder) => folder.name === 'Other');
  let parentId = work.id;
  const createdFolders = [];
  for (const name of ['Clients', 'A Company', 'Research']) {
    const response = await sendBackgroundMessage(harness, {
      type: 'createFolder',
      folder: { parentId, name, keywords: [name.toLowerCase()] }
    });
    assert.equal(response.status, 'ok');
    createdFolders.push(response.folder);
    parentId = response.folder.id;
  }
  assert.equal(folderTree.getPath(harness.state.folders, parentId).length, 4);
  assert.ok(createdFolders.every((folder) => (
    harness.state.folders.find((item) => item.id === folder.id).browserFolderId
  )));

  const duplicateUrl = 'https://duplicate.example.com/item';
  const first = await sendBackgroundMessage(harness, {
    type: 'saveFavorite',
    favorite: { title: 'Deep copy', url: duplicateUrl, folderId: parentId }
  });
  const second = await sendBackgroundMessage(harness, {
    type: 'saveFavorite',
    favorite: { title: 'Root copy', url: duplicateUrl, folderId: other.id }
  });
  assert.equal(first.status, 'ok');
  assert.equal(second.status, 'ok');
  assert.equal(harness.state.favorites.filter((favorite) => favorite.url === duplicateUrl).length, 2);
  assert.equal(
    [...harness.bookmarks.nodes.values()].filter((node) => node.url === duplicateUrl).length,
    2
  );

  const firstLocal = harness.state.favorites.find((favorite) => favorite.id === first.favorite.id);
  const otherFolder = harness.state.folders.find((folder) => folder.id === other.id);
  await fireBookmarkMoved(
    harness,
    firstLocal.browserBookmarkId,
    otherFolder.browserFolderId,
    0
  );
  assert.equal(
    harness.state.favorites.find((favorite) => favorite.id === firstLocal.id).folderId,
    other.id
  );

  const aCompany = harness.state.folders.find((folder) => folder.name === 'A Company');
  harness.bookmarks.update(aCompany.browserFolderId, { title: 'A Company Renamed' }, () => {});
  harness.listeners.onChanged(aCompany.browserFolderId, { title: 'A Company Renamed' });
  await flushBackgroundEvents();
  assert.equal(
    harness.state.folders.find((folder) => folder.id === aCompany.id).name,
    'A Company Renamed'
  );

  const research = harness.state.folders.find((folder) => folder.name === 'Research');
  await fireBookmarkMoved(
    harness,
    research.browserFolderId,
    otherFolder.browserFolderId,
    0
  );
  assert.equal(
    harness.state.folders.find((folder) => folder.id === research.id).parentId,
    other.id
  );

  // Simulate a browser-side move while the extension worker is stopped, then reconcile on startup.
  const movedOffline = harness.state.favorites.find((favorite) => favorite.id === second.favorite.id);
  const deepBrowserFolder = harness.state.folders.find((folder) => folder.id === research.id);
  await new Promise((resolve) => {
    harness.bookmarks.move(
      movedOffline.browserBookmarkId,
      { parentId: deepBrowserFolder.browserFolderId, index: 0 },
      resolve
    );
  });
  harness.listeners.onStartup();
  await flushBackgroundEvents();
  assert.equal(
    harness.state.favorites.find((favorite) => favorite.id === movedOffline.id).folderId,
    research.id
  );

  // 新布局：删除某个受管顶层目录（书签栏分类）只解绑并清除对应本地子树，
  // 其他目录的绑定与数据保留，随后可由 rebuild 重建受管结构。
  const programmingLocal = harness.state.folders.find((folder) => folder.name === 'Programming');
  const descendantIds = new Set(folderTree.getDescendantIds(
    harness.state.folders,
    programmingLocal.id
  ));
  await fireBookmarkRemoved(harness, programmingLocal.browserFolderId);
  assert.ok(
    !harness.state.folders.some((folder) => folder.id === programmingLocal.id || descendantIds.has(folder.id)),
    'removed subtree folders should be dropped locally'
  );
  assert.ok(
    harness.state.folders.some((folder) => folder.id === other.id && folder.browserFolderId),
    'other folders keep their bindings'
  );
  assert.ok(
    harness.state.favorites.every((favorite) => favorite.browserBookmarkId),
    'favorites outside the removed subtree keep their bookmarks'
  );

  const disabled = await sendBackgroundMessage(harness, {
    type: 'updateSettings',
    patch: { browserBookmarksEnabled: false }
  });
  assert.equal(disabled.status, 'ok');
  const rebuilt = await sendBackgroundMessage(harness, {
    type: 'updateSettings',
    patch: { browserBookmarksEnabled: true }
  });
  assert.equal(rebuilt.status, 'ok');
  assert.ok(harness.state.folders.every((folder) => folder.browserFolderId));
  assert.ok(harness.state.favorites.every((favorite) => favorite.browserBookmarkId));

  const failureFavorite = harness.state.favorites[0];
  const failureTarget = harness.state.folders.find((folder) => folder.id !== failureFavorite.folderId);
  const failurePreview = await sendBackgroundMessage(harness, {
    type: 'previewAIOrganization',
    operations: [{
      id: 'fail-mid-batch',
      type: 'move_favorite',
      favoriteId: failureFavorite.id,
      targetFolderId: failureTarget.id,
      reason: 'test compensation'
    }]
  });
  assert.equal(failurePreview.status, 'ok');
  harnessOptions.bookmarkMoveError = 'simulated move failure';
  const failedApply = await sendBackgroundMessage(harness, {
    type: 'applyAIOrganization',
    proposalId: failurePreview.proposalId,
    operationIds: ['fail-mid-batch']
  });
  harnessOptions.bookmarkMoveError = '';
  assert.equal(failedApply.status, 'partial');
  assert.equal(failedApply.recoveryAvailable, true);
  assert.ok(failedApply.restorePoint);
  assert.equal(
    harness.state.favorites.find((favorite) => favorite.id === failureFavorite.id).folderId,
    failureFavorite.folderId
  );
}

async function verifyBackgroundBookmarkFlows() {
  const enDefaults = classifier.getDefaults('en');
  const baseSettings = {
    language: 'en',
    categories: enDefaults.categories,
    keywordRules: enDefaults.keywordRules,
    browserBookmarksEnabled: false,
    bookmarkWriteMode: 'overwrite',
    bookmarkOrganizeEnabled: false,
    bookmarkAutoCaptureEnabled: false
  };

  // Popup 的排序消息必须经过后台布局锁并真正写回浏览器收藏夹。
  const orderHarness = createBackgroundHarness({
    ...baseSettings,
    browserBookmarksEnabled: true,
    bookmarkWriteMode: 'add'
  });
  const managedOrderFavorites = [
    { title: 'Tool one', url: 'https://background-order.example.com/one', category: 'Tools' },
    { title: 'Tool two', url: 'https://background-order.example.com/two', category: 'Tools' },
    { title: 'Learning one', url: 'https://background-order.example.com/learn', category: 'Learning' }
  ];
  for (const favorite of managedOrderFavorites) {
    const saved = await sendBackgroundMessage(orderHarness, {
      type: 'saveFavorite',
      favorite
    });
    assert.equal(saved.status, 'ok');
  }
  const categoryOrderResult = await sendBackgroundMessage(orderHarness, {
    type: 'syncManagedOrder',
    order: { categories: ['Learning', 'Tools'] }
  });
  assert.equal(categoryOrderResult.status, 'ok');
  // 新布局：受管分类直接位于书签栏顶层，不存在 SmartFav 总收藏夹。
  const managedOrderFolders = await new Promise(
    (resolve) => orderHarness.bookmarks.getChildren('other', resolve)
  );
  assert.deepEqual(
    managedOrderFolders.map((node) => node.title),
    ['Learning', 'Tools']
  );
  const favoriteOrderResult = await sendBackgroundMessage(orderHarness, {
    type: 'syncManagedOrder',
    order: {
      category: 'Tools',
      orderedUrls: [
        'https://background-order.example.com/two',
        'https://background-order.example.com/one'
      ]
    }
  });
  assert.equal(favoriteOrderResult.status, 'ok');
  const managedToolsFolder = managedOrderFolders.find((node) => node.title === 'Tools');
  const managedToolBookmarks = await new Promise(
    (resolve) => orderHarness.bookmarks.getChildren(managedToolsFolder.id, resolve)
  );
  assert.deepEqual(
    managedToolBookmarks.map((node) => node.url),
    [
      'https://background-order.example.com/two',
      'https://background-order.example.com/one'
    ]
  );

  // SmartFav 内跨分类移动必须同时更新本地分类、两侧顺序和浏览器受管书签。
  const smartFavMoveUrl = 'https://cross-category.example.com/task';
  const smartFavMoveHarness = createBackgroundHarness(
    {
      ...baseSettings,
      browserBookmarksEnabled: true,
      bookmarkWriteMode: 'add'
    },
    [
      {
        title: 'Cross-category task',
        url: smartFavMoveUrl,
        category: 'Tools',
        createdAt: 1
      },
      {
        title: 'Learning reference',
        url: 'https://cross-category.example.com/reference',
        category: 'Learning',
        createdAt: 2
      }
    ],
    [],
    [],
    {
      Tools: [smartFavMoveUrl],
      Learning: ['https://cross-category.example.com/reference']
    }
  );
  const smartFavSaved = await sendBackgroundMessage(smartFavMoveHarness, {
    type: 'saveFavorite',
    favorite: smartFavMoveHarness.state.favorites[0]
  });
  assert.equal(smartFavSaved.status, 'ok');
  const smartFavMoveResult = await sendBackgroundMessage(smartFavMoveHarness, {
    type: 'moveFavoriteToCategory',
    url: smartFavMoveUrl,
    targetCategory: 'Learning'
  });
  assert.equal(smartFavMoveResult.status, 'ok');
  assert.equal(smartFavMoveResult.browserStatus, 'ok');
  assert.equal(smartFavMoveHarness.state.favorites[0].category, 'Learning');
  assert.equal(smartFavMoveHarness.state.favoriteOrder.Tools, undefined);
  assert.deepEqual(Array.from(smartFavMoveHarness.state.favoriteOrder.Learning), [
    'https://cross-category.example.com/reference',
    smartFavMoveUrl
  ]);
  const smartFavMovedBrowserNode = [...smartFavMoveHarness.bookmarks.nodes.values()]
    .find((node) => node.url === smartFavMoveUrl);
  assert.equal(
    smartFavMoveHarness.bookmarks.nodes.get(smartFavMovedBrowserNode.parentId).title,
    'Learning'
  );
  await flushBackgroundEvents();
  assert.equal(smartFavMoveHarness.state.pendingBrowserActivity, null);

  // 用户在浏览器 SmartFav 分类间移动书签时，本地分类和顺序必须实时跟随。
  const browserMoveUrl = 'https://browser-cross-category.example.com';
  const browserMoveHarness = createBackgroundHarness(
    {
      ...baseSettings,
      browserBookmarksEnabled: true,
      bookmarkWriteMode: 'add'
    },
    [{
      title: 'Browser moved task',
      url: browserMoveUrl,
      category: 'Tools',
      createdAt: 1
    }],
    [],
    [],
    { Tools: [browserMoveUrl] }
  );
  const browserMoveSaved = await sendBackgroundMessage(browserMoveHarness, {
    type: 'saveFavorite',
    favorite: browserMoveHarness.state.favorites[0]
  });
  assert.equal(browserMoveSaved.status, 'ok');
  // 用一个 Learning 收藏建立受管 Learning 目录（书签栏顶层、本地绑定），
  // 再模拟用户在浏览器侧把 Tools 书签移动进去。
  const learningSeed = await sendBackgroundMessage(browserMoveHarness, {
    type: 'saveFavorite',
    favorite: {
      title: 'Learning seed',
      url: 'https://browser-cross-category.example.com/seed',
      category: 'Learning'
    }
  });
  assert.equal(learningSeed.status, 'ok');
  const movedLearningFolder = browserMoveHarness.state.folders.find(
    (folder) => folder.name === 'Learning'
  );
  assert.ok(movedLearningFolder.browserFolderId);
  const browserMovedNode = [...browserMoveHarness.bookmarks.nodes.values()]
    .find((node) => node.url === browserMoveUrl);
  await fireBookmarkMoved(
    browserMoveHarness,
    browserMovedNode.id,
    movedLearningFolder.browserFolderId,
    0
  );
  assert.equal(browserMoveHarness.state.favorites.find(
    (favorite) => favorite.url === browserMoveUrl
  ).category, 'Learning');
  const movedToolsFolder = browserMoveHarness.state.folders.find((folder) => folder.name === 'Tools');
  assert.deepEqual(Array.from(browserMoveHarness.state.favoriteOrder[movedToolsFolder.id]), []);
  const movedFavorite = browserMoveHarness.state.favorites.find(
    (favorite) => favorite.url === browserMoveUrl
  );
  const seededFavorite = browserMoveHarness.state.favorites.find(
    (favorite) => favorite.url === 'https://browser-cross-category.example.com/seed'
  );
  // 书签被移到 Learning 目录的 index 0，浏览器侧顺序写回本地 order。
  assert.deepEqual(
    Array.from(browserMoveHarness.state.favoriteOrder[movedLearningFolder.id]),
    [movedFavorite.id, seededFavorite.id]
  );
  assert.equal(browserMoveHarness.state.pendingBrowserActivity.type, 'moved');
  assert.equal(browserMoveHarness.state.pendingBrowserActivity.previousCategory, 'Tools');
  assert.equal(browserMoveHarness.state.pendingBrowserActivity.category, 'Learning');

  // 重新加载扩展且本地 storage 为空时，应从旧 SmartFav/分类 目录恢复，
  // 保留旧分类并把自定义分类补回设置，不能移动或重复导入浏览器收藏。
  const recoveryHarness = createBackgroundHarness(baseSettings);
  const legacyRoot = await createBookmark(recoveryHarness.bookmarks, {
    title: 'SmartFav'
  });
  const legacyLearning = await createBookmark(recoveryHarness.bookmarks, {
    parentId: legacyRoot.id,
    title: 'Learning'
  });
  const legacyCustom = await createBookmark(recoveryHarness.bookmarks, {
    parentId: legacyRoot.id,
    title: 'Research'
  });
  const legacyCourse = await createBookmark(recoveryHarness.bookmarks, {
    parentId: legacyLearning.id,
    title: 'Existing course',
    url: 'https://legacy.example.com/course'
  });
  const legacyPaper = await createBookmark(recoveryHarness.bookmarks, {
    parentId: legacyCustom.id,
    title: 'Existing paper',
    url: 'https://legacy.example.com/paper'
  });
  const recoveryResult = await sendBackgroundMessage(
    recoveryHarness,
    { type: 'recoverManagedFavorites' }
  );
  assert.equal(recoveryResult.status, 'ok');
  assert.equal(recoveryResult.total, 2);
  assert.equal(recoveryResult.recovered, 2);
  assert.equal(recoveryResult.foldersRecovered, 1);
  assert.equal(recoveryHarness.state.favorites.length, 2);
  assert.equal(
    recoveryHarness.state.favorites.find(
      (favorite) => favorite.url === legacyCourse.url
    ).category,
    'Learning'
  );
  assert.equal(
    recoveryHarness.state.favorites.find(
      (favorite) => favorite.url === legacyPaper.url
    ).category,
    'Research'
  );
  assert.ok(recoveryHarness.state.folders.some((folder) => folder.name === 'Research'));
  assert.equal(recoveryHarness.bookmarks.nodes.get(legacyCourse.id).parentId, legacyLearning.id);
  assert.equal(recoveryHarness.bookmarks.nodes.get(legacyPaper.id).parentId, legacyCustom.id);
  const repeatedRecovery = await sendBackgroundMessage(
    recoveryHarness,
    { type: 'recoverManagedFavorites' }
  );
  assert.equal(repeatedRecovery.recovered, 0);
  assert.equal(recoveryHarness.state.favorites.length, 2);

  // 新增分类和规则后，已有 SmartFav 收藏会重新读取已存信息并更新分类；
  // 开启浏览器同步时，受管浏览器书签也移动到新分类。
  const reclassifyUrl = 'https://papers.example.com/research';
  const reclassifyHarness = createBackgroundHarness(
    {
      ...baseSettings,
      browserBookmarksEnabled: true,
      categories: ['Research', 'Other'],
      keywordRules: {
        Research: ['research', 'paper'],
        Other: []
      }
    },
    [{
      title: 'AI research paper',
      url: reclassifyUrl,
      description: 'A new research paper',
      category: 'Other',
      tags: [],
      summary: 'No clear keyword match.',
      classificationSource: 'local',
      createdAt: 1
    }]
  );
  const reclassifySaved = await sendBackgroundMessage(reclassifyHarness, {
    type: 'saveFavorite',
    favorite: {
      title: 'AI research paper',
      url: reclassifyUrl,
      category: 'Other'
    }
  });
  assert.equal(reclassifySaved.status, 'ok');
  const reclassifyResult = await sendBackgroundMessage(
    reclassifyHarness,
    { type: 'reclassifyFavorites' }
  );
  assert.equal(reclassifyResult.status, 'ok');
  assert.equal(reclassifyResult.total, 1);
  assert.equal(reclassifyResult.updated, 1);
  assert.equal(reclassifyResult.browserMoved, 1);
  assert.equal(reclassifyHarness.state.favorites[0].category, 'Research');
  assert.ok(reclassifyHarness.state.favorites[0].tags.includes('research'));
  const reclassifiedBrowserNode = [...reclassifyHarness.bookmarks.nodes.values()]
    .find((node) => node.url === reclassifyUrl);
  assert.equal(
    reclassifyHarness.bookmarks.nodes.get(reclassifiedBrowserNode.parentId).title,
    'Research'
  );

  // 开启同步时，插件删除先移除 SmartFav 受管浏览器收藏，再删除本地记录；
  // 外部文件夹中的同网址收藏继续保留。
  const syncedDeleteUrl = 'https://delete-sync.example.com';
  const syncedDeleteHarness = createBackgroundHarness(
    { ...baseSettings, browserBookmarksEnabled: true },
    [{
      title: 'Delete with sync',
      url: syncedDeleteUrl,
      category: 'Tools',
      createdAt: 1
    }]
  );
  const syncedDeleteSaved = await sendBackgroundMessage(syncedDeleteHarness, {
    type: 'saveFavorite',
    favorite: {
      title: 'Delete with sync',
      url: syncedDeleteUrl,
      category: 'Tools'
    }
  });
  assert.equal(syncedDeleteSaved.status, 'ok');
  const externalDeleteCopy = await createBookmark(syncedDeleteHarness.bookmarks, {
    title: 'Keep external copy',
    url: syncedDeleteUrl
  });
  const syncedDeleteResult = await sendBackgroundMessage(
    syncedDeleteHarness,
    { type: 'deleteFavorite', url: syncedDeleteUrl }
  );
  assert.equal(syncedDeleteResult.status, 'ok');
  assert.equal(syncedDeleteResult.removed, 1);
  assert.equal(syncedDeleteResult.browserRemoved, 1);
  assert.equal(syncedDeleteResult.trashed, 1);
  assert.equal(syncedDeleteHarness.state.favorites.length, 0);
  assert.equal(syncedDeleteHarness.state.recentlyDeleted.length, 1);
  assert.equal(
    syncedDeleteHarness.state.recentlyDeleted[0].expiresAt
      - syncedDeleteHarness.state.recentlyDeleted[0].deletedAt,
    7 * 24 * 60 * 60 * 1000
  );
  const syncedDeleteMatches = [...syncedDeleteHarness.bookmarks.nodes.values()]
    .filter((node) => node.url === syncedDeleteUrl);
  assert.equal(syncedDeleteMatches.length, 1);
  assert.equal(syncedDeleteMatches[0].id, externalDeleteCopy.id);

  // 关闭同步时只删除 SmartFav 本地记录，浏览器收藏保持不变。
  const localDeleteUrl = 'https://delete-local.example.com';
  const localDeleteHarness = createBackgroundHarness(
    baseSettings,
    [{
      title: 'Delete locally',
      url: localDeleteUrl,
      category: 'Other',
      createdAt: 1
    }]
  );
  const localBrowserCopy = await createBookmark(localDeleteHarness.bookmarks, {
    title: 'Keep browser copy',
    url: localDeleteUrl
  });
  const localDeleteResult = await sendBackgroundMessage(
    localDeleteHarness,
    { type: 'deleteFavorite', url: localDeleteUrl }
  );
  assert.equal(localDeleteResult.status, 'ok');
  assert.equal(localDeleteResult.browserRemoved, 0);
  assert.equal(localDeleteResult.trashed, 1);
  assert.equal(localDeleteHarness.state.favorites.length, 0);
  assert.equal(localDeleteHarness.state.recentlyDeleted.length, 1);
  assert.ok(localDeleteHarness.bookmarks.nodes.has(localBrowserCopy.id));

  const trashedItem = localDeleteHarness.state.recentlyDeleted[0];
  const restoreResult = await sendBackgroundMessage(
    localDeleteHarness,
    { type: 'restoreDeletedFavorite', trashId: trashedItem.trashId }
  );
  assert.equal(restoreResult.status, 'ok');
  assert.equal(restoreResult.restored, 1);
  assert.equal(localDeleteHarness.state.favorites.length, 1);
  assert.equal(localDeleteHarness.state.favorites[0].url, localDeleteUrl);
  assert.equal(localDeleteHarness.state.recentlyDeleted.length, 0);

  await sendBackgroundMessage(
    localDeleteHarness,
    { type: 'deleteFavorite', url: localDeleteUrl }
  );
  const permanentlyDeletedItem = localDeleteHarness.state.recentlyDeleted[0];
  const permanentDeleteResult = await sendBackgroundMessage(
    localDeleteHarness,
    {
      type: 'permanentlyDeleteFavorite',
      trashId: permanentlyDeletedItem.trashId
    }
  );
  assert.equal(permanentDeleteResult.status, 'ok');
  assert.equal(permanentDeleteResult.removed, 1);
  assert.equal(localDeleteHarness.state.favorites.length, 0);
  assert.equal(localDeleteHarness.state.recentlyDeleted.length, 0);

  const expiredHarness = createBackgroundHarness(
    baseSettings,
    [],
    [{
      title: 'Expired bookmark',
      url: 'https://expired.example.com',
      category: 'Other',
      trashId: 'expired-1',
      deletedAt: Date.now() - (8 * 24 * 60 * 60 * 1000),
      expiresAt: Date.now() - 1000
    }]
  );
  const cleanupResult = await sendBackgroundMessage(
    expiredHarness,
    { type: 'cleanupRecentlyDeleted' }
  );
  assert.equal(cleanupResult.status, 'ok');
  assert.equal(cleanupResult.removed, 1);
  assert.equal(expiredHarness.state.recentlyDeleted.length, 0);
  assert.equal(expiredHarness.alarmSchedules[0].name, 'smartfav-trash-cleanup');
  assert.equal(expiredHarness.alarmSchedules[0].options.periodInMinutes, 60);
  assert.equal(typeof expiredHarness.listeners.onAlarm, 'function');
  assert.equal(typeof expiredHarness.listeners.onStartup, 'function');

  // 浏览器同步失败时不能先删本地记录，否则会产生不可恢复的不一致。
  const failedDeleteHarness = createBackgroundHarness(
    { ...baseSettings, browserBookmarksEnabled: true },
    [{
      title: 'Keep on failure',
      url: 'https://delete-failure.example.com',
      category: 'Other',
      createdAt: 1
    }]
  );
  failedDeleteHarness.context.chrome.bookmarks = null;
  const failedDeleteResult = await sendBackgroundMessage(
    failedDeleteHarness,
    { type: 'deleteFavorite', url: 'https://delete-failure.example.com' }
  );
  assert.equal(failedDeleteResult.status, 'error');
  assert.equal(failedDeleteHarness.state.favorites.length, 1);

  // 即使关闭普通写入，"立即整理"仍会读取浏览器收藏并仅导入 SmartFav。
  const localHarness = createBackgroundHarness(baseSettings, [{
    title: 'Old title',
    url: 'https://developer.example.com/tutorial',
    category: 'Other',
    tags: [],
    summary: 'Old classification',
    classificationSource: 'local',
    createdAt: 1
  }]);
  await createBookmark(localHarness.bookmarks, {
    title: 'JavaScript tutorial',
    url: 'https://developer.example.com/tutorial'
  });
  await createBookmark(localHarness.bookmarks, {
    title: 'JavaScript tutorial duplicate',
    url: 'https://developer.example.com/tutorial'
  });
  await createBookmark(localHarness.bookmarks, {
    title: 'Daily news',
    url: 'https://news.example.com/story'
  });
  const localResult = await sendBackgroundMessage(localHarness, { type: 'organizeBookmarks' });
  assert.equal(localResult.status, 'ok');
  assert.equal(localResult.total, 3);
  assert.equal(localResult.imported, 1);
  assert.equal(localResult.updated, 1);
  assert.equal(localResult.moved, 0);
  assert.equal(localResult.wroteBack, false);
  assert.equal(localHarness.state.favorites.length, 2);
  assert.equal(
    localHarness.state.favorites.find(
      (favorite) => favorite.url === 'https://developer.example.com/tutorial'
    ).category,
    'Programming'
  );
  assert.equal(
    [...localHarness.bookmarks.nodes.values()]
      .filter((node) => !node.url && node.title === 'SmartFav').length,
    0
  );

  // 允许整理后，同一批外部收藏会移动到浏览器 SmartFav 分类文件夹。
  localHarness.state.settings = {
    ...localHarness.state.settings,
    bookmarkOrganizeEnabled: true
  };
  const writeBackResult = await sendBackgroundMessage(
    localHarness,
    { type: 'organizeBookmarks' }
  );
  assert.equal(writeBackResult.status, 'ok');
  assert.equal(writeBackResult.imported, 0);
  assert.equal(writeBackResult.updated, 0);
  assert.equal(writeBackResult.moved, 3);
  assert.equal(writeBackResult.wroteBack, true);
  assert.ok(writeBackResult.restorePoint);
  assert.equal(localHarness.state.bookmarkRestorePoints.length, 1);
  assert.equal(localHarness.state.bookmarkRestorePoints[0].bookmarkCount, 3);
  const organizedNode = [...localHarness.bookmarks.nodes.values()]
    .find((node) => node.url === 'https://developer.example.com/tutorial');
  assert.equal(localHarness.bookmarks.nodes.get(organizedNode.parentId).title, 'Programming');
  const restorePointState = await sendBackgroundMessage(
    localHarness,
    { type: 'getBookmarkRestorePoints' }
  );
  assert.equal(restorePointState.status, 'ok');
  assert.equal(restorePointState.activePoint.id, writeBackResult.restorePoint.id);
  const restorePreview = await sendBackgroundMessage(
    localHarness,
    {
      type: 'previewBookmarkRestore',
      pointId: writeBackResult.restorePoint.id
    }
  );
  assert.equal(restorePreview.status, 'ok');
  assert.equal(restorePreview.movable, 3);
  const bookmarkLayoutRestoreResult = await sendBackgroundMessage(
    localHarness,
    {
      type: 'restoreBookmarkLayout',
      pointId: writeBackResult.restorePoint.id
    }
  );
  assert.equal(bookmarkLayoutRestoreResult.status, 'ok');
  assert.equal(bookmarkLayoutRestoreResult.restored, 3);
  assert.equal(localHarness.bookmarks.nodes.get(organizedNode.id).parentId, 'other');
  assert.ok(localHarness.state.bookmarkRestorePoints[0].restoredAt);

  const exportedRestorePoints = await sendBackgroundMessage(
    localHarness,
    { type: 'exportBookmarkRestorePoints' }
  );
  assert.equal(exportedRestorePoints.status, 'ok');
  assert.equal(exportedRestorePoints.payload.format, 'smartfav-bookmark-restore');
  const importHarness = createBackgroundHarness(baseSettings);
  const importedRestorePoints = await sendBackgroundMessage(
    importHarness,
    {
      type: 'importBookmarkRestorePoints',
      payload: exportedRestorePoints.payload
    }
  );
  assert.equal(importedRestorePoints.status, 'ok');
  assert.equal(importedRestorePoints.imported, 1);
  assert.equal(importHarness.state.bookmarkRestorePoints.length, 1);

  // 快照持久化失败时必须中止整理，不能先移动浏览器书签。
  const failedBackupHarness = createBackgroundHarness({
    ...baseSettings,
    bookmarkOrganizeEnabled: true
  });
  const protectedBookmark = await createBookmark(failedBackupHarness.bookmarks, {
    title: 'Protected tutorial',
    url: 'https://developer.example.com/protected'
  });
  const originalStorageSet = failedBackupHarness.context.chrome.storage.local.set;
  failedBackupHarness.context.chrome.storage.local.set = (values, callback) => {
    if (Object.prototype.hasOwnProperty.call(values, 'bookmarkRestorePoints')) {
      failedBackupHarness.context.chrome.runtime.lastError = {
        message: 'Simulated storage failure'
      };
      callback();
      failedBackupHarness.context.chrome.runtime.lastError = null;
      return;
    }
    originalStorageSet(values, callback);
  };
  const failedBackupResult = await sendBackgroundMessage(
    failedBackupHarness,
    { type: 'organizeBookmarks' }
  );
  assert.equal(failedBackupResult.status, 'error');
  assert.match(failedBackupResult.message, /Simulated storage failure/);
  assert.equal(
    failedBackupHarness.bookmarks.nodes.get(protectedBookmark.id).parentId,
    'other'
  );
  assert.equal(
    [...failedBackupHarness.bookmarks.nodes.values()]
      .filter((node) => !node.url && node.title === 'SmartFav').length,
    0
  );

  // 自动获取与整理开关独立：关闭整理时只进入 SmartFav，不移动原收藏。
  const captureHarness = createBackgroundHarness({
    ...baseSettings,
    browserBookmarksEnabled: false,
    bookmarkAutoCaptureEnabled: true,
    bookmarkOrganizeEnabled: false
  });
  const starred = await createBookmark(captureHarness.bookmarks, {
    title: 'Daily news headline',
    url: 'https://news.example.com/story'
  });
  await fireBookmarkCreated(captureHarness, starred);
  assert.equal(captureHarness.state.favorites.length, 1);
  assert.equal(captureHarness.state.favorites[0].category, 'News');
  assert.equal(captureHarness.bookmarks.nodes.get(starred.id).parentId, 'other');
  assert.equal(captureHarness.state.pendingBrowserActivity.type, 'classified');
  assert.equal(captureHarness.state.pendingBrowserActivity.category, 'News');
  assert.equal(captureHarness.notifications.length, 1);
  assert.equal(
    captureHarness.notifications[0].options.title,
    'SmartFav classified a bookmark'
  );
  assert.match(captureHarness.notifications[0].options.message, /News/);

  // 自动获取 + 允许整理：加入 SmartFav 后，同时移动浏览器原收藏到匹配分类。
  const captureAndMoveHarness = createBackgroundHarness({
    ...baseSettings,
    browserBookmarksEnabled: false,
    bookmarkAutoCaptureEnabled: true,
    bookmarkOrganizeEnabled: true
  });
  const starredRepo = await createBookmark(captureAndMoveHarness.bookmarks, {
    title: 'GitHub coding project',
    url: 'https://github.com/example/project'
  });
  await fireBookmarkCreated(captureAndMoveHarness, starredRepo);
  assert.equal(captureAndMoveHarness.state.favorites.length, 1);
  assert.equal(captureAndMoveHarness.state.favorites[0].category, 'Programming');
  assert.equal(captureAndMoveHarness.state.bookmarkRestorePoints.length, 1);
  assert.ok(
    captureAndMoveHarness.state.bookmarkRestorePoints[0].bookmarks
      .some((bookmark) => bookmark.id === starredRepo.id)
  );
  const movedStarredRepo = captureAndMoveHarness.bookmarks.nodes.get(starredRepo.id);
  assert.equal(
    captureAndMoveHarness.bookmarks.nodes.get(movedStarredRepo.parentId).title,
    'Programming'
  );

  // SmartFav 写入和浏览器星标两条路径产生同网址时，覆盖模式最终只保留一条。
  const overwriteCaptureHarness = createBackgroundHarness({
    ...baseSettings,
    browserBookmarksEnabled: true,
    bookmarkWriteMode: 'overwrite',
    bookmarkAutoCaptureEnabled: true,
    bookmarkOrganizeEnabled: true
  });
  const overwriteSaved = await sendBackgroundMessage(overwriteCaptureHarness, {
    type: 'saveFavorite',
    favorite: {
      title: 'Existing SmartFav page',
      url: 'https://duplicate.example.com',
      category: 'Tools'
    }
  });
  assert.equal(overwriteSaved.status, 'ok');
  const duplicateStar = await createBookmark(overwriteCaptureHarness.bookmarks, {
    title: 'Duplicate browser star',
    url: 'https://duplicate.example.com'
  });
  await fireBookmarkCreated(overwriteCaptureHarness, duplicateStar);
  const duplicateMatches = [...overwriteCaptureHarness.bookmarks.nodes.values()]
    .filter((node) => node.url === 'https://duplicate.example.com');
  assert.equal(duplicateMatches.length, 1);
  assert.equal(overwriteCaptureHarness.state.favorites.length, 1);
  assert.equal(overwriteCaptureHarness.state.recentlyDeleted.length, 0);

  // 只开启整理时不写入 SmartFav，但新增星标仍会自动进入匹配浏览器分类。
  const organizeOnlyHarness = createBackgroundHarness({
    ...baseSettings,
    browserBookmarksEnabled: false,
    bookmarkAutoCaptureEnabled: false,
    bookmarkOrganizeEnabled: true
  });
  const organizeOnly = await createBookmark(organizeOnlyHarness.bookmarks, {
    title: 'JavaScript coding guide',
    url: 'https://organize-only.example.com'
  });
  await fireBookmarkCreated(organizeOnlyHarness, organizeOnly);
  assert.equal(organizeOnlyHarness.state.favorites.length, 0);
  const organizedOnlyNode = organizeOnlyHarness.bookmarks.nodes.get(organizeOnly.id);
  assert.equal(
    organizeOnlyHarness.bookmarks.nodes.get(organizedOnlyNode.parentId).title,
    'Programming'
  );

  // 自动获取和整理均关闭时，新增浏览器星标保持原位且不写入 SmartFav。
  const disabledHarness = createBackgroundHarness(baseSettings);
  const ignored = await createBookmark(disabledHarness.bookmarks, {
    title: 'Ignored page',
    url: 'https://ignored.example.com'
  });
  await fireBookmarkCreated(disabledHarness, ignored);
  assert.equal(disabledHarness.state.favorites.length, 0);
  assert.equal(disabledHarness.bookmarks.nodes.get(ignored.id).parentId, 'other');
  assert.equal(disabledHarness.notifications.length, 0);

  // SmartFav 自身目录内的新记录不会循环捕获。
  const selfHarness = createBackgroundHarness({
    ...baseSettings,
    browserBookmarksEnabled: true,
    bookmarkAutoCaptureEnabled: true,
    bookmarkOrganizeEnabled: true
  });
  // 新布局：先用 saveFavorite 建立受管 Tools 目录（书签栏顶层、本地绑定）。
  const selfSeed = await sendBackgroundMessage(selfHarness, {
    type: 'saveFavorite',
    favorite: {
      title: 'Seed Tools folder',
      url: 'https://self-seed.example.com',
      category: 'Tools'
    }
  });
  assert.equal(selfSeed.status, 'ok');
  const selfTools = selfHarness.state.folders.find((folder) => folder.name === 'Tools');
  assert.ok(selfTools.browserFolderId);
  const selfCreated = await createBookmark(selfHarness.bookmarks, {
    parentId: selfTools.browserFolderId,
    title: 'SmartFav managed page',
    url: 'https://managed.example.com'
  });
  await fireBookmarkCreated(selfHarness, selfHarness.bookmarks.nodes.get(selfCreated.id));
  assert.equal(selfHarness.state.favorites.length, 1);
  assert.equal(selfHarness.state.favorites[0].url, 'https://self-seed.example.com');

  assert.equal(typeof captureHarness.listeners.onCreated, 'function');
  assert.equal(typeof captureHarness.listeners.onRemoved, 'function');
  assert.equal(captureHarness.errors.length, 0);

  // 浏览器删除只在双向同步或自动获取开启时影响 SmartFav。
  // URL 级收藏有多个浏览器副本时，删掉其中一份不能误删 SmartFav。
  const externalDeleteUrl = 'https://browser-delete.example.com/story';
  const browserDeleteHarness = createBackgroundHarness(
    {
      ...baseSettings,
      bookmarkAutoCaptureEnabled: true
    },
    [{
      title: 'Browser delete story',
      url: externalDeleteUrl,
      category: 'News',
      createdAt: 1
    }]
  );
  const firstBrowserCopy = await createBookmark(browserDeleteHarness.bookmarks, {
    title: 'Browser delete story',
    url: externalDeleteUrl
  });
  const secondBrowserCopy = await createBookmark(browserDeleteHarness.bookmarks, {
    title: 'Browser delete story duplicate',
    url: externalDeleteUrl
  });
  await fireBookmarkRemoved(browserDeleteHarness, firstBrowserCopy.id);
  assert.equal(browserDeleteHarness.state.favorites.length, 1);
  assert.equal(browserDeleteHarness.state.recentlyDeleted.length, 0);

  await fireBookmarkRemoved(browserDeleteHarness, secondBrowserCopy.id);
  assert.equal(browserDeleteHarness.state.favorites.length, 0);
  assert.equal(browserDeleteHarness.state.recentlyDeleted.length, 1);
  assert.equal(browserDeleteHarness.state.recentlyDeleted[0].url, externalDeleteUrl);
  assert.equal(
    browserDeleteHarness.state.recentlyDeleted[0].expiresAt
      - browserDeleteHarness.state.recentlyDeleted[0].deletedAt,
    7 * 24 * 60 * 60 * 1000
  );
  assert.equal(browserDeleteHarness.state.pendingBrowserActivity.type, 'trashed');

  // 同步与自动获取都关闭时，浏览器侧删除不改变 SmartFav 本地收藏。
  const ignoredDeleteUrl = 'https://browser-delete-disabled.example.com';
  const ignoredDeleteHarness = createBackgroundHarness(
    baseSettings,
    [{
      title: 'Local-only favorite',
      url: ignoredDeleteUrl,
      category: 'Other',
      createdAt: 1
    }]
  );
  const ignoredBrowserDelete = await createBookmark(ignoredDeleteHarness.bookmarks, {
    title: 'Local-only favorite',
    url: ignoredDeleteUrl
  });
  await fireBookmarkRemoved(ignoredDeleteHarness, ignoredBrowserDelete.id);
  assert.equal(ignoredDeleteHarness.state.favorites.length, 1);
  assert.equal(ignoredDeleteHarness.state.recentlyDeleted.length, 0);

  // 删除浏览器文件夹只触发一个 onRemoved；仍需递归同步其中每个网址。
  const folderDeleteHarness = createBackgroundHarness(
    {
      ...baseSettings,
      browserBookmarksEnabled: true
    },
    [
      {
        title: 'Folder item one',
        url: 'https://folder-delete.example.com/one',
        category: 'Tools',
        createdAt: 1
      },
      {
        title: 'Folder item two',
        url: 'https://folder-delete.example.com/two',
        category: 'Learning',
        createdAt: 2
      }
    ]
  );
  const removedFolder = await createBookmark(folderDeleteHarness.bookmarks, {
    title: 'Delete this folder'
  });
  await createBookmark(folderDeleteHarness.bookmarks, {
    parentId: removedFolder.id,
    title: 'Folder item one',
    url: 'https://folder-delete.example.com/one'
  });
  const nestedFolder = await createBookmark(folderDeleteHarness.bookmarks, {
    parentId: removedFolder.id,
    title: 'Nested'
  });
  await createBookmark(folderDeleteHarness.bookmarks, {
    parentId: nestedFolder.id,
    title: 'Folder item two',
    url: 'https://folder-delete.example.com/two'
  });
  await fireBookmarkRemoved(folderDeleteHarness, removedFolder.id);
  assert.equal(folderDeleteHarness.state.favorites.length, 0);
  assert.equal(folderDeleteHarness.state.recentlyDeleted.length, 2);
  assert.equal(folderDeleteHarness.state.pendingBrowserActivity.count, 2);

  // SmartFav 自己同步删除浏览器书签时，onRemoved 必须被来源标记吞掉，
  // 不能再生成一条“浏览器删除”提示或重复写最近删除。
  const internalDeleteUrl = 'https://internal-delete.example.com';
  const internalDeleteHarness = createBackgroundHarness(
    {
      ...baseSettings,
      browserBookmarksEnabled: true
    },
    [{
      title: 'Internal delete',
      url: internalDeleteUrl,
      category: 'Tools',
      createdAt: 1
    }]
  );
  await browserBookmarks.writeFavorite(
    {
      title: 'Internal delete',
      url: internalDeleteUrl,
      category: 'Tools'
    },
    internalDeleteHarness.state.settings,
    internalDeleteHarness.bookmarks
  );
  const internalDeleteResult = await sendBackgroundMessage(
    internalDeleteHarness,
    { type: 'deleteFavorite', url: internalDeleteUrl }
  );
  await flushBackgroundEvents();
  assert.equal(internalDeleteResult.status, 'ok');
  assert.equal(internalDeleteHarness.state.recentlyDeleted.length, 1);
  assert.equal(internalDeleteHarness.state.pendingBrowserActivity, null);
  assert.equal(internalDeleteHarness.errors.length, 0);
}

// folder-nav.js 纯函数测试：面包屑渲染 + 跨层搜索解析。
// 这是 popup 侧唯一能进 vm harness 的单测，所以覆盖要实。
function verifyFolderNav() {
  assert.equal(folderNav.escapeHtml('<a&"b\'c>'), '&lt;a&amp;&quot;b&#39;c&gt;', 'escapeHtml covers all five entities');

  const folders = folderTree.normalizeFolders([
    { id: 'work', parentId: null, name: '工作' },
    { id: 'clients', parentId: 'work', name: '客户' },
    { id: 'acme', parentId: 'clients', name: 'ACME <Co>' },
    { id: 'personal', parentId: null, name: '个人' }
  ]);

  // renderBreadcrumb：根层级只有根按钮
  const rootNav = folderNav.renderBreadcrumb(folders, null, { rootLabel: '收藏分类', dataAttr: 'data-folder-id' });
  assert.ok(rootNav.includes('data-folder-id=""'), 'root breadcrumb button has empty data-folder-id');
  assert.ok(!rootNav.includes('›'), 'root breadcrumb has no path separators');
  assert.ok(rootNav.includes('收藏分类'), 'root breadcrumb carries rootLabel');

  // renderBreadcrumb：多级路径，每段都是按钮，含自定义 dataAttr
  const deepNav = folderNav.renderBreadcrumb(folders, 'acme', { rootLabel: '收藏分类', dataAttr: 'data-folder-id' });
  assert.ok(deepNav.includes('data-folder-id="work"'), 'breadcrumb includes work segment');
  assert.ok(deepNav.includes('data-folder-id="clients"'), 'breadcrumb includes clients segment');
  assert.ok(deepNav.includes('data-folder-id="acme"'), 'breadcrumb includes acme segment');
  // sanitizeFolderName 会剥离 <>，所以这里只能验清洗后的名字；
  // escapeHtml 本身的覆盖在开头那条单测里。
  assert.ok(deepNav.includes('ACME Co'), 'breadcrumb carries sanitized folder name');

  // renderBreadcrumb：picker 用 data-folder-picker-parent
  const pickerNav = folderNav.renderBreadcrumb(folders, 'clients', { rootLabel: 'All', dataAttr: 'data-folder-picker-parent' });
  assert.ok(pickerNav.includes('data-folder-picker-parent="work"'), 'picker breadcrumb uses its own dataAttr');

  // resolveVisibleFolders：无 query 返回 parentId 的直接子级
  const rootChildren = folderNav.resolveVisibleFolders(folders, { parentId: null });
  assert.equal(rootChildren.length, 2, 'root has two direct children');
  assert.deepEqual(
    rootChildren.map((r) => r.folder.id).sort(),
    ['personal', 'work'],
    'root children are work and personal'
  );
  assert.ok(rootChildren.every((r) => r.pathLabel === r.folder.name), 'no-query pathLabel is just the name');

  const workChildren = folderNav.resolveVisibleFolders(folders, { parentId: 'work' });
  assert.deepEqual(workChildren.map((r) => r.folder.id), ['clients'], 'work has one child: clients');

  // resolveVisibleFolders：有 query 跨层扁平搜索，附带完整路径标签
  const acmeSearch = folderNav.resolveVisibleFolders(folders, { query: 'acme' });
  assert.equal(acmeSearch.length, 1, 'search finds ACME across levels');
  assert.equal(acmeSearch[0].folder.id, 'acme');
  assert.ok(acmeSearch[0].pathLabel.includes('工作'), 'search result pathLabel includes ancestor 工作');
  assert.ok(acmeSearch[0].pathLabel.includes('客户'), 'search result pathLabel includes parent 客户');

  // 搜索命中多个、跨不同层级（acme co 含 c；其余是中文名不匹配）
  const coSearch = folderNav.resolveVisibleFolders(folders, { query: 'c' });
  assert.equal(coSearch.length, 1, 'query c matches acme co only');
  assert.ok(coSearch.every((r) => r.folder.name.toLowerCase().includes('c')), 'all results match query');

  // 无命中
  assert.equal(folderNav.resolveVisibleFolders(folders, { query: 'zzz' }).length, 0, 'no match returns empty');

  // query 仅空白 → 当作无 query（走 childrenOf）
  const blankQuery = folderNav.resolveVisibleFolders(folders, { parentId: 'work', query: '   ' });
  assert.deepEqual(blankQuery.map((r) => r.folder.id), ['clients'], 'blank query falls back to direct children');

  console.log('  folder-nav primitives ok');
}

async function main() {
  verifyManifestAndLocales();
  verifyManualOrdering();
  verifyBilingualClassification();
  verifyFolderTreeAndAIOrganization();
  await verifyMigrationSafetySnapshot();
  await verifyAIProtocols();
  verifyAIKeywordSuggestions();
  await verifyBookmarkModes();
  await verifyManagedOrderSync();
  await verifyOrganizeBookmarks();
  await verifyNoRootCreationAndNameCollisions();
  await verifyBookmarkRestorePoints();
  await verifyStateStore();
  await verifyBookmarkGuard();
  await verifyFavoritesServiceDependencyInjection();
  await verifyBackgroundMessageRoutes();
  await verifyMultilevelBrowserSync();
  await verifyBackgroundBookmarkFlows();
  await verifySaveFavoriteConsistency();
  await verifyCrossEntryConsistency();
  await verifyStorageWriteFailures();
  await verifyInternalMarkPersistence();
  await verifySubfolderSafetyRegressions();
  verifyFolderNav();
  assert.deepEqual(
    [...exercisedBackgroundMessageTypes].sort(),
    BACKGROUND_MESSAGE_TYPES.slice().sort(),
    'every background message route must be executed by the regression suite'
  );
  console.log('SmartFav extension verification passed.');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
