(function attachBrowserBookmarks(globalScope) {
  // ROOT_FOLDER_TITLE 只用于识别历史遗留的 SmartFav 总目录（只读兼容），
  // 任何写入路径都不再按这个标题创建总收藏夹。
  const ROOT_FOLDER_TITLE = 'SmartFav';

  // 协议白名单来自 constants.js。Node 测试里 browser-bookmarks 可能先于 constants
  // 被 require，因此这里做惰性取值并保留一个等价兜底实现（同样不依赖 URL 构造器）。
  const FALLBACK_SCHEME_PATTERN = /^([a-z][a-z0-9+.-]*):/i;

  function isSafeNavigableUrl(value) {
    const shared = globalScope.SmartFavConstants;
    if (shared && typeof shared.isSafeNavigableUrl === 'function') {
      return shared.isSafeNavigableUrl(value);
    }
    const raw = String(value || '').replace(/[\u0000-\u0020\u007f]/g, '');
    const matched = FALLBACK_SCHEME_PATTERN.exec(raw);
    return Boolean(matched) && ['http:', 'https:'].includes(`${matched[1].toLowerCase()}:`);
  }

  function callApi(api, method, ...args) {
    return new Promise((resolve, reject) => {
      if (!api || typeof api[method] !== 'function') {
        reject(new Error(`bookmarks.${method} is unavailable`));
        return;
      }
      api[method](...args, (result) => {
        const runtimeError = typeof chrome !== 'undefined'
          && chrome.runtime
          && chrome.runtime.lastError;
        if (runtimeError) {
          reject(new Error(runtimeError.message));
          return;
        }
        resolve(result);
      });
    });
  }

  // ---- 旧 SmartFav 总目录：只读识别，兼容历史数据，不再创建 ----

  async function findRoot(api) {
    const matches = await callApi(api, 'search', { title: ROOT_FOLDER_TITLE });
    return (matches || []).find((item) => !item.url && item.title === ROOT_FOLDER_TITLE) || null;
  }

  async function findRoots(api) {
    const matches = await callApi(api, 'search', { title: ROOT_FOLDER_TITLE });
    return (matches || []).filter(
      (item) => !item.url && item.title === ROOT_FOLDER_TITLE
    );
  }

  // ---- 写入锚点：书签栏根节点。只解析、绝不创建替代根目录 ----

  // 动态解析书签栏：优先取虚拟根节点 0 的第一个子节点；固定 id '1' 仅作兼容兜底。
  // 解析失败时返回 null，调用方必须停止写入（fail closed），不得创建任何替代根目录。
  async function resolveBookmarksBarRoot(api) {
    const tree = await callApi(api, 'getTree');
    const rootNode = tree && tree[0];
    if (rootNode && Array.isArray(rootNode.children) && rootNode.children.length) {
      return rootNode.children[0];
    }
    try {
      const nodes = await callApi(api, 'get', '1');
      const node = nodes && nodes[0];
      if (node && !node.url) return node;
    } catch (_error) {
      // 兜底解析失败时按"无法定位书签栏"处理。
    }
    return null;
  }

  async function findFolderById(api, folderId) {
    const id = String(folderId || '').trim();
    if (!id) return null;
    try {
      const matches = await callApi(api, 'get', id);
      const node = matches && matches[0];
      return node && !node.url ? node : null;
    } catch (_error) {
      return null;
    }
  }

  // ---- 受管边界：本地有效绑定的浏览器目录 ∪ 历史 SmartFav 根目录 ----

  function getBoundFolderIds(folders) {
    const list = Array.isArray(folders) ? folders : [];
    return new Set(
      list
        .filter((folder) => folder && folder.browserFolderId)
        .map((folder) => String(folder.browserFolderId))
    );
  }

  async function isValidBoundFolderNode(api, node, folders, legacyRootIds, bookmarksBarId) {
    if (!node || node.url || !node.parentId) return false;
    const list = Array.isArray(folders) ? folders : [];
    const byBrowserId = new Map(
      list
        .filter((folder) => folder && folder.browserFolderId)
        .map((folder) => [String(folder.browserFolderId), folder])
    );
    let currentNode = node;
    let currentFolder = byBrowserId.get(String(node.id));
    if (!currentFolder) return false;
    const visited = new Set();
    while (currentNode && currentFolder && !visited.has(String(currentNode.id))) {
      visited.add(String(currentNode.id));
      if (legacyRootIds && legacyRootIds.has(String(currentNode.id))) return true;
      const localParent = currentFolder.parentId
        ? list.find((folder) => String(folder.id) === String(currentFolder.parentId))
        : null;
      if (!localParent) {
        if (bookmarksBarId && String(currentNode.parentId) === String(bookmarksBarId)) return true;
        let parents;
        try {
          parents = await callApi(api, 'get', String(currentNode.parentId));
        } catch (_) {
          return false;
        }
        const parent = parents && parents[0];
        return Boolean(parent && legacyRootIds && legacyRootIds.has(String(parent.id)));
      }
      if (!localParent.browserFolderId
        || String(currentNode.parentId) !== String(localParent.browserFolderId)) {
        return false;
      }
      currentFolder = localParent;
      currentNode = await findFolderById(api, localParent.browserFolderId);
    }
    return false;
  }

  // 受管 id 集合 = folders[].browserFolderId ∪ 旧 SmartFav 根 id ∪ extraIds。
  async function collectManagedIds(api, folders, extraIds) {
    const ids = new Set();
    let legacyRootIds = new Set();
    try {
      legacyRootIds = new Set((await findRoots(api)).map((root) => String(root.id)));
      legacyRootIds.forEach((id) => ids.add(id));
    } catch (_error) {
      // 旧目录识别失败不应阻塞，下面仍会尝试验证本地绑定。
    }
    if (!(folders instanceof Set)) {
      let bookmarksBarId = '';
      try {
        const root = await resolveBookmarksBarRoot(api);
        bookmarksBarId = root && root.id ? String(root.id) : '';
      } catch (_) {
        bookmarksBarId = '';
      }
      for (const id of getBoundFolderIds(folders)) {
        const node = await findFolderById(api, id);
        if (await isValidBoundFolderNode(api, node, folders, legacyRootIds, bookmarksBarId)) {
          ids.add(String(id));
        }
      }
    } else {
      folders.forEach((id) => ids.add(String(id)));
    }
    if (extraIds instanceof Set) {
      extraIds.forEach((id) => ids.add(String(id)));
    } else if (Array.isArray(extraIds)) {
      extraIds.forEach((id) => ids.add(String(id)));
    }
    return ids;
  }

  // 判断某个书签/目录节点是否位于受管范围内（受管目录子树或旧 SmartFav 根子树）。
  // folders：本地文件夹列表（取 browserFolderId）；extraIds：本事务内刚创建的目录 id。
  async function isInsideManagedFolder(api, node, folders, extraIds) {
    const rootIds = await collectManagedIds(api, folders, extraIds);
    if (!rootIds.size || !node) return false;
    if (rootIds.has(String(node.id))) return true;
    let parentId = node.parentId;
    const visited = new Set([String(node.id || '')]);
    while (parentId && !visited.has(String(parentId))) {
      if (rootIds.has(String(parentId))) return true;
      visited.add(String(parentId));
      let parents;
      try {
        parents = await callApi(api, 'get', String(parentId));
      } catch (_) {
        return false;
      }
      const parent = parents && parents[0];
      if (!parent) return false;
      parentId = parent.parentId;
    }
    return false;
  }

  // 兼容别名：旧调用点使用的历史名称。
  async function isInsideSmartFavFolder(api, node, folders, extraIds) {
    return isInsideManagedFolder(api, node, folders, extraIds);
  }

  // 受管范围断言版本：只返回确实位于受管范围内的文件夹节点。
  // folder.browserFolderId 来自本地 storage，是不可信输入——状态损坏、导入了旧备份、
  // 或该 id 被浏览器复用给了用户自己的文件夹时，直接拿它去 update/move/remove
  // 会改动甚至删除用户的非托管目录。改名/移动/删除三类写操作必须走这里。
  // 返回 null 时调用方应清空本地绑定，让下一次同步按路径重建。
  async function findManagedFolderById(api, folderId, folders) {
    const node = await findFolderById(api, folderId);
    if (!node) return null;
    // 没有 parentId 的是浏览器根节点（书签栏/其他收藏夹），任何情况下都不能改。
    if (!node.parentId) return null;
    return await isInsideManagedFolder(api, node, folders) ? node : null;
  }

  function getLocalFolderPath(folders, folderId) {
    const list = Array.isArray(folders) ? folders : [];
    const byId = new Map(list.map((folder) => [String(folder.id), folder]));
    const path = [];
    const visited = new Set();
    let current = byId.get(String(folderId || ''));
    while (current && !visited.has(String(current.id))) {
      path.unshift(current);
      visited.add(String(current.id));
      current = current.parentId ? byId.get(String(current.parentId)) : null;
    }
    return path;
  }

  // 按本地路径逐级解析/创建浏览器目录。同名策略（安全不变量）：
  // 1. 只复用「本地已绑定且父子关系校验通过」的目录；
  // 2. 其次复用「本事务刚创建并已登记」的目录；
  // 3. 绝不按标题收编未绑定目录——即使用户在书签栏已有同名文件夹，也新建另一个
  //    同名目录（Chromium 允许同级重名），用户原目录的内容、标题、位置不变。
  // options.createdRegistry：Map<本地folderId, browserFolderId>，跨调用共享事务内创建记录。
  // 新目录一律追加到父目录末尾，不使用绝对 index，避免挤动非受管节点的槽位。
  async function findOrCreateFolderPath(api, rootId, path, options = {}) {
    let parentId = rootId;
    let current = null;
    const created = [];
    const registry = options.createdRegistry instanceof Map
      ? options.createdRegistry
      : new Map();
    for (const segment of (Array.isArray(path) ? path : [])) {
      const name = String(segment && (segment.name || segment.title) || '').trim();
      if (!name) continue;
      const localKey = String(segment.id || '');
      const bound = segment.browserFolderId
        ? await findFolderById(api, segment.browserFolderId)
        : null;
      const legacyRootIds = new Set((await findRoots(api)).map((root) => String(root.id)));
      const root = options.bookmarksBarRoot || { id: rootId };
      const boundIsValid = bound && await isValidBoundFolderNode(
        api,
        bound,
        options.folders,
        legacyRootIds,
        root.id
      );
      if (boundIsValid && String(bound.parentId || '') === String(parentId)) {
        current = bound;
      } else {
        current = null;
        const registeredId = registry.get(localKey);
        if (registeredId) {
          const registered = await findFolderById(api, registeredId);
          if (registered && String(registered.parentId || '') === String(parentId)) {
            current = registered;
          }
        }
        if (!current && options.create !== false) {
          current = await callApi(api, 'create', { parentId, title: name });
          if (localKey) registry.set(localKey, current.id);
          created.push({ folderId: segment.id || '', browserFolderId: current.id });
        }
      }
      if (!current) return { status: 'missing', folder: null, created };
      parentId = current.id;
    }
    return { status: current ? 'ok' : 'missing', folder: current, created };
  }

  // 在书签栏按分类名解析/创建目录。managedChildIds：允许按标题复用的受管子目录
  // id 集合（来自本地绑定），未绑定同名目录不会被收编。
  async function findOrCreateCategory(api, rootId, category, managedChildIds, folders = []) {
    const managed = managedChildIds instanceof Set ? managedChildIds : new Set();
    const children = await callApi(api, 'getChildren', rootId);
    const existing = (children || []).find((item) => (
      !item.url && item.title === category && managed.has(String(item.id))
    ));
    if (existing && !(await isInsideManagedFolder(api, existing, folders))) return callApi(api, 'create', { parentId: rootId, title: category });
    if (existing) return existing;
    return callApi(api, 'create', { parentId: rootId, title: category });
  }

  async function resolveFavoriteFolder(api, favorite, folders, options = {}) {
    const root = options.root || await resolveBookmarksBarRoot(api);
    if (!root) return { status: 'missing', folder: null, created: [] };
    const path = getLocalFolderPath(folders, favorite && favorite.folderId);
    if (path.length) return findOrCreateFolderPath(api, root.id, path, {
      ...options,
      folders,
      bookmarksBarRoot: root
    });
    const category = String(favorite && favorite.category || 'Other').trim() || 'Other';
    const registry = options.createdRegistry instanceof Map
      ? options.createdRegistry
      : new Map();
    const categoryKey = `category:${category}`;
    const registeredId = registry.get(categoryKey);
    if (registeredId) {
      const registered = await findFolderById(api, registeredId);
      if (registered && String(registered.parentId || '') === String(root.id)) {
        return { status: 'ok', folder: registered, created: [] };
      }
    }
    const boundChildIds = getBoundFolderIds(folders);
    const folder = await findOrCreateCategory(api, root.id, category, boundChildIds, folders);
    registry.set(categoryKey, folder.id);
    const created = boundChildIds.has(String(folder.id)) ? [] : [{
      folderId: '',
      browserFolderId: folder.id
    }];
    return { status: 'ok', folder, created };
  }

  function flattenBookmarks(nodes, result = []) {
    (nodes || []).forEach((node) => {
      if (node.url) result.push(node);
      if (node.children) flattenBookmarks(node.children, result);
    });
    return result;
  }

  async function findUrlMatches(api, url) {
    const tree = await callApi(api, 'getTree');
    return flattenBookmarks(tree).filter((item) => item.url === url);
  }

  async function writeFavorite(favorite, settings = {}, api, context = {}) {
    if (!settings.browserBookmarksEnabled) return { status: 'disabled' };
    if (!api) return { status: 'unavailable' };

    const root = await resolveBookmarksBarRoot(api);
    if (!root) return { status: 'missing' };
    const registry = new Map();
    const resolved = await resolveFavoriteFolder(api, favorite, context.folders, {
      root,
      createdRegistry: registry
    });
    if (!resolved.folder) return { status: 'missing' };
    const categoryFolder = resolved.folder;
    // 受管范围 = 绑定目录 ∪ 旧根 ∪ 本事务刚创建的目录。
    const extraIds = new Set(
      resolved.created
        .map((item) => item.browserFolderId)
        .filter(Boolean)
        .map(String)
    );
    if (resolved.created.length && typeof context.beforeMove === 'function') {
      try {
        await context.beforeMove({
          createdFolders: resolved.created,
          createdManagedFolderIds: [...extraIds]
        });
      } catch (error) {
        await removeEmptyCreatedFolders(api, [...extraIds]);
        return {
          status: 'error',
          createdFolders: resolved.created,
          createdManagedFolderIds: [...extraIds],
          message: error && error.message ? error.message : String(error)
        };
      }
    }
    const writeMode = settings.bookmarkWriteMode === 'add' ? 'add' : 'overwrite';

    if (writeMode === 'overwrite') {
      const matches = await findUrlMatches(api, favorite.url);
      const managedMatches = [];
      for (const match of matches) {
        if (await isInsideManagedFolder(api, match, context.folders, extraIds)) {
          managedMatches.push(match);
        }
      }
      const existing = managedMatches[0];
      if (existing) {
        await callApi(api, 'update', existing.id, {
          title: favorite.title || favorite.url,
          url: favorite.url
        });
        if (existing.parentId !== categoryFolder.id) {
          await callApi(api, 'move', existing.id, { parentId: categoryFolder.id });
        }
        const duplicates = managedMatches.filter((item) => item.id !== existing.id);
        for (const duplicate of duplicates) {
          await callApi(api, 'remove', duplicate.id);
        }
        return {
          status: 'updated',
          id: existing.id,
          removedDuplicates: duplicates.length,
          createdFolders: resolved.created
        };
      }
    }

    const created = await callApi(api, 'create', {
      parentId: categoryFolder.id,
      title: favorite.title || favorite.url,
      url: favorite.url
    });
    return { status: 'created', id: created.id, createdFolders: resolved.created };
  }

  // 开启浏览器收藏同步后，只删除受管目录内的同网址记录。
  // 用户在其他浏览器文件夹中手工保存的同网址收藏不属于 SmartFav，不应误删。
  async function removeFavorite(url, settings = {}, api, context = {}) {
    if (!settings.browserBookmarksEnabled) return { status: 'disabled', removed: 0 };
    if (!api) return { status: 'unavailable', removed: 0 };

    const normalizedUrl = String(url || '').trim();
    if (!normalizedUrl) return { status: 'invalid', removed: 0 };
    const matches = (await collectManagedBookmarks(api, 'Other', context.folders))
      .filter((item) => item.url === normalizedUrl);
    for (const match of matches) {
      await callApi(api, 'remove', match.id);
    }
    return { status: 'removed', removed: matches.length };
  }

  async function removeFavoriteRecord(favorite, settings = {}, api, context = {}) {
    if (!settings.browserBookmarksEnabled) return { status: 'disabled', removed: 0 };
    if (!api || !favorite) return { status: 'unavailable', removed: 0 };
    if (favorite.browserBookmarkId) {
      try {
        const nodes = await callApi(api, 'get', favorite.browserBookmarkId);
        const node = nodes && nodes[0];
        if (
          node
          && node.url === favorite.url
          && await isInsideManagedFolder(api, node, context.folders)
        ) {
          await callApi(api, 'remove', node.id);
          return { status: 'removed', removed: 1 };
        }
      } catch (_error) {
        // 书签 ID 可能在浏览器导入或恢复后变化，继续按 URL 回退。
      }
    }
    if (settings.bookmarkWriteMode === 'add') {
      const match = (await collectManagedBookmarks(api, 'Other', context.folders))
        .find((item) => item.url === favorite.url);
      if (!match) return { status: 'missing', removed: 0 };
      await callApi(api, 'remove', match.id);
      return { status: 'removed', removed: 1 };
    }
    return removeFavorite(favorite.url, settings, api, context);
  }

  async function deduplicateManagedUrl(api, url, keepId, context = {}) {
    if (!api) return { status: 'unavailable', removed: 0 };
    const matches = (await collectManagedBookmarks(api, 'Other', context.folders))
      .filter((node) => (
        node.url === String(url || '') && String(node.id) !== String(keepId || '')
      ));
    for (const match of matches) await callApi(api, 'remove', match.id);
    return { status: 'ok', removed: matches.length };
  }

  // 分类规则更新后，仅移动受管目录中的已有收藏。
  // 不创建缺失收藏，也不触碰用户在其他浏览器文件夹中的同网址记录。
  async function syncManagedCategories(favorites, settings = {}, api, context = {}) {
    if (!settings.browserBookmarksEnabled) return { status: 'disabled', moved: 0 };
    if (!api) return { status: 'unavailable', moved: 0 };

    const managed = await collectManagedBookmarks(api, 'Other', context.folders);
    if (!managed.length) return { status: 'ok', moved: 0 };
    const desiredByUrl = new Map(
      (favorites || [])
        .filter((favorite) => favorite && favorite.url)
        .map((favorite) => [favorite.url, favorite])
    );
    const root = await resolveBookmarksBarRoot(api);
    if (!root) return { status: 'missing', moved: 0 };
    const categoryFolders = new Map();
    let moved = 0;

    for (const node of managed) {
      const favorite = desiredByUrl.get(node.url);
      if (!favorite) continue;
      const category = String(favorite.category || 'Other').trim() || 'Other';
      if (!categoryFolders.has(category)) {
        categoryFolders.set(
          category,
          await findOrCreateCategory(
            api,
            root.id,
            category,
            getBoundFolderIds(context.folders),
            context.folders
          )
        );
      }
      const targetFolder = categoryFolders.get(category);
      if (node.parentId === targetFolder.id) continue;
      await callApi(api, 'move', node.id, { parentId: targetFolder.id });
      moved += 1;
    }
    return { status: 'ok', moved };
  }

  // 将 SmartFav 本地收藏跨分类移动时，只移动浏览器受管目录内的同网址记录。
  // 同网址存在多个受管副本时全部移动；外部普通收藏不受影响。
  async function moveManagedFavorite(url, targetCategory, settings = {}, api, context = {}) {
    if (!settings.browserBookmarksEnabled) {
      return { status: 'disabled', moved: 0, matched: 0, missing: 0 };
    }
    if (!api) {
      return { status: 'unavailable', moved: 0, matched: 0, missing: 0 };
    }

    const normalizedUrl = String(url || '').trim();
    const category = String(targetCategory || '').trim();
    if (!normalizedUrl || !category) {
      return { status: 'invalid', moved: 0, matched: 0, missing: 0 };
    }

    const matches = (await collectManagedBookmarks(api, 'Other', context.folders))
      .filter((node) => node.url === normalizedUrl);
    if (!matches.length) {
      return { status: 'missing', moved: 0, matched: 0, missing: 1 };
    }

    const root = await resolveBookmarksBarRoot(api);
    if (!root) return { status: 'missing', moved: 0, matched: matches.length, missing: 0 };
    const targetLocal = (context.folders || []).find((folder) => (
      folder && (
        folder.name === category
        || getLocalFolderPath(context.folders, folder.id)
          .map((item) => item.name).join(' › ') === category
      )
    ));
    const targetResolved = targetLocal
      ? await resolveFavoriteFolder(
          api,
          { category, folderId: targetLocal.id },
          context.folders,
          { root, createdRegistry: new Map() }
        )
      : {
          status: 'ok',
          folder: await findOrCreateCategory(
            api,
            root.id,
            category,
            getBoundFolderIds(context.folders),
            context.folders
          ),
          created: []
        };
    const targetFolder = targetResolved.folder;
    if (!targetFolder) return { status: 'missing', moved: 0, matched: matches.length, missing: 0 };
    const createdFolders = (targetResolved.created && targetResolved.created.length)
      ? targetResolved.created
      : (!getBoundFolderIds(context.folders).has(String(targetFolder.id)) && !targetLocal
        ? [{ folderId: '', browserFolderId: targetFolder.id }]
        : []);
    const createdManagedFolderIds = createdFolders
      .map((binding) => binding.browserFolderId)
      .filter(Boolean)
      .map(String);
    if (createdFolders.length && typeof context.beforeMove === 'function') {
      try {
        await context.beforeMove({ createdFolders, createdManagedFolderIds });
      } catch (error) {
        await removeEmptyCreatedFolders(api, createdManagedFolderIds);
        return {
          status: 'error',
          moved: 0,
          matched: matches.length,
          missing: 0,
          message: error && error.message ? error.message : String(error)
        };
      }
    }
    let moved = 0;
    for (const node of matches) {
      if (node.parentId === targetFolder.id) continue;
      await callApi(api, 'move', node.id, { parentId: targetFolder.id });
      moved += 1;
    }
    return {
      status: 'ok',
      moved,
      matched: matches.length,
      missing: 0,
      category,
      createdFolders
    };
  }

  function normalizeOrderedValues(values) {
    const seen = new Set();
    return (Array.isArray(values) ? values : [])
      .map((value) => String(value || '').trim())
      .filter((value) => {
        if (!value || seen.has(value)) return false;
        seen.add(value);
        return true;
      });
  }

  // ---- 受管槽位排序 ----
  // 只在受管节点占用的槽位之间重排相对顺序：读取父目录全部 children，
  // 按本地期望顺序把受管节点填回这些槽位。非受管节点（用户自建目录、普通书签）
  // 的相对顺序和槽位归属保持不变，不会被挤到末尾。
  async function reorderManagedSlots(api, parentId, orderedNodes) {
    const targetIds = new Set(orderedNodes.map((node) => String(node.id)));
    if (!targetIds.size) return 0;
    let moved = 0;
    for (let guard = 0; guard < targetIds.size + 1; guard += 1) {
      const children = await callApi(api, 'getChildren', parentId);
      const managedCurrent = (children || [])
        .filter((node) => targetIds.has(String(node.id)))
        .map((node) => String(node.id));
      const desired = orderedNodes.map((node) => String(node.id));
      if (managedCurrent.join('\u0000') === desired.join('\u0000')) break;
      const slotIndex = managedCurrent.findIndex((id, position) => id !== desired[position]);
      if (slotIndex < 0) break;
      const nodeId = desired[slotIndex];
      const liveIndex = (children || []).findIndex((node) => String(node.id) === nodeId);
      const slotLiveIndex = (children || [])
        .findIndex((node) => String(node.id) === managedCurrent[slotIndex]);
      if (liveIndex < 0 || slotLiveIndex < 0) break;
      if (liveIndex === slotLiveIndex) continue;
      await callApi(api, 'move', nodeId, { parentId, index: slotLiveIndex });
      moved += 1;
    }
    return moved;
  }

  // 根级分类排序：书签栏内只重排「本地绑定」的根级文件夹；若存在旧 SmartFav 根，
  // 继续按标题在旧根内重排（兼容历史布局）。两种场景都不触碰非受管节点。
  async function reorderManagedCategories(categories, settings = {}, api, context = {}) {
    if (!settings.browserBookmarksEnabled) {
      return { status: 'disabled', moved: 0, matched: 0, missing: 0 };
    }
    if (!api) {
      return { status: 'unavailable', moved: 0, matched: 0, missing: 0 };
    }

    const orderedCategories = normalizeOrderedValues(categories);
    if (!orderedCategories.length) {
      return { status: 'ok', moved: 0, matched: 0, missing: 0 };
    }
    const folders = Array.isArray(context.folders) ? context.folders : [];
    let moved = 0;
    let matched = 0;

    // 新布局：书签栏 + 绑定根级文件夹
    const root = await resolveBookmarksBarRoot(api);
    if (root) {
      const children = await callApi(api, 'getChildren', root.id);
      const nodeById = new Map((children || []).map((node) => [String(node.id), node]));
      const boundRoots = folders
        .filter((folder) => !folder.parentId && folder.browserFolderId)
        .sort((left, right) => (Number(left.order) || 0) - (Number(right.order) || 0));
      const byName = new Map();
      boundRoots.forEach((folder) => {
        if (!byName.has(folder.name)) byName.set(folder.name, folder.browserFolderId);
      });
      const orderedNodes = orderedCategories
        .map((category) => byName.get(category))
        .filter(Boolean)
        .map((browserId) => nodeById.get(String(browserId)))
        .filter(Boolean);
      moved += await reorderManagedSlots(api, root.id, orderedNodes);
      matched += orderedNodes.length;
    }

    // 旧布局兼容：SmartFav 根目录内的同名分类文件夹
    const legacyRoot = await findRoot(api);
    if (legacyRoot) {
      const children = await callApi(api, 'getChildren', legacyRoot.id);
      const firstFolderByTitle = new Map();
      (children || []).forEach((node) => {
        if (!node.url && !firstFolderByTitle.has(node.title)) {
          firstFolderByTitle.set(node.title, node);
        }
      });
      const orderedNodes = orderedCategories
        .map((category) => firstFolderByTitle.get(category))
        .filter(Boolean);
      moved += await reorderManagedSlots(api, legacyRoot.id, orderedNodes);
      matched += orderedNodes.length;
    }

    const missing = Math.max(0, orderedCategories.length - matched);
    return { status: matched ? 'ok' : 'missing', moved, matched, missing };
  }

  // 手动调整分类内书签顺序后，只重排该分类文件夹中已经存在的同网址书签。
  // 同网址有多个副本时保留全部副本及其相对顺序；未匹配书签和子文件夹的相对顺序不变。
  async function reorderManagedFavorites(category, orderedUrls, settings = {}, api, context = {}) {
    if (!settings.browserBookmarksEnabled) {
      return { status: 'disabled', moved: 0, matched: 0, missing: 0 };
    }
    if (!api) {
      return { status: 'unavailable', moved: 0, matched: 0, missing: 0 };
    }

    const normalizedCategory = String(category || '').trim();
    const urls = normalizeOrderedValues(orderedUrls);
    if (!normalizedCategory || !urls.length) {
      return { status: 'ok', moved: 0, matched: 0, missing: urls.length };
    }

    const folders = Array.isArray(context.folders) ? context.folders : [];
    let categoryFolder = null;

    // 新布局：书签栏下按本地绑定命中的根级分类文件夹
    const root = await resolveBookmarksBarRoot(api);
    if (root) {
      const boundRoots = folders.filter(
        (folder) => !folder.parentId && folder.browserFolderId && folder.name === normalizedCategory
      );
      if (boundRoots.length) {
        const children = await callApi(api, 'getChildren', root.id);
        const nodeById = new Map((children || []).map((node) => [String(node.id), node]));
        categoryFolder = nodeById.get(String(boundRoots[0].browserFolderId)) || null;
      }
    }

    // 旧布局兼容：SmartFav 根目录下的同名分类文件夹
    if (!categoryFolder) {
      const legacyRoot = await findRoot(api);
      if (legacyRoot) {
        const rootChildren = await callApi(api, 'getChildren', legacyRoot.id);
        categoryFolder = (rootChildren || [])
          .find((node) => !node.url && node.title === normalizedCategory) || null;
      }
    }

    if (!categoryFolder) {
      return { status: 'missing', moved: 0, matched: 0, missing: urls.length };
    }

    const children = await callApi(api, 'getChildren', categoryFolder.id);
    const requestedUrls = new Set(urls);
    const nodesByUrl = new Map();
    (children || []).forEach((node) => {
      if (!node.url || !requestedUrls.has(node.url)) return;
      const matches = nodesByUrl.get(node.url) || [];
      matches.push(node);
      nodesByUrl.set(node.url, matches);
    });
    const orderedNodes = urls.flatMap((url) => nodesByUrl.get(url) || []);
    const moved = await reorderManagedSlots(api, categoryFolder.id, orderedNodes);
    const matched = urls.filter((url) => nodesByUrl.has(url)).length;
    return {
      status: 'ok',
      moved,
      matched,
      missing: urls.length - matched
    };
  }

  async function reorderManagedFavoriteRecords(
    folderId,
    orderedFavoriteIds,
    favorites,
    folders,
    settings = {},
    api
  ) {
    if (!settings.browserBookmarksEnabled) {
      return { status: 'disabled', moved: 0, matched: 0, missing: 0 };
    }
    if (!api) return { status: 'unavailable', moved: 0, matched: 0, missing: 0 };
    const folder = (folders || []).find((item) => item.id === folderId);
    if (!folder) return { status: 'invalid', moved: 0, matched: 0, missing: 0 };
    const root = await resolveBookmarksBarRoot(api);
    if (!root) {
      return { status: 'missing', moved: 0, matched: 0, missing: orderedFavoriteIds.length };
    }
    const resolved = await findOrCreateFolderPath(
      api,
      root.id,
      getLocalFolderPath(folders, folderId),
      { folders, bookmarksBarRoot: root }
    );
    if (!resolved.folder) {
      return { status: 'missing', moved: 0, matched: 0, missing: orderedFavoriteIds.length };
    }
    const children = await callApi(api, 'getChildren', resolved.folder.id);
    const favoriteById = new Map((favorites || []).map((favorite) => [favorite.id, favorite]));
    const usedNodeIds = new Set();
    const orderedNodes = [];
    (orderedFavoriteIds || []).forEach((favoriteId) => {
      const favorite = favoriteById.get(favoriteId);
      if (!favorite) return;
      let node = favorite.browserBookmarkId
        ? (children || []).find((item) => item.id === favorite.browserBookmarkId)
        : null;
      if (!node) {
        node = (children || []).find((item) => (
          item.url === favorite.url && !usedNodeIds.has(item.id)
        ));
      }
      if (!node) return;
      usedNodeIds.add(node.id);
      orderedNodes.push(node);
    });
    const moved = await reorderManagedSlots(api, resolved.folder.id, orderedNodes);
    return {
      status: 'ok',
      moved,
      matched: orderedNodes.length,
      missing: Math.max(0, orderedFavoriteIds.length - orderedNodes.length)
    };
  }

  async function syncManagedOrder(order = {}, settings = {}, api, context = {}) {
    if (!settings.browserBookmarksEnabled) {
      return {
        status: 'disabled',
        moved: 0,
        matched: 0,
        missing: 0,
        categoryFoldersMoved: 0,
        favoritesMoved: 0
      };
    }
    if (!api) {
      return {
        status: 'unavailable',
        moved: 0,
        matched: 0,
        missing: 0,
        categoryFoldersMoved: 0,
        favoritesMoved: 0
      };
    }

    const categoryResult = Array.isArray(order.categories)
      ? await reorderManagedCategories(order.categories, settings, api, context)
      : null;
    const favoriteResult = order.category && Array.isArray(order.orderedUrls)
      ? await reorderManagedFavorites(order.category, order.orderedUrls, settings, api, context)
      : null;
    const results = [categoryResult, favoriteResult].filter(Boolean);
    if (!results.length) {
      return {
        status: 'invalid',
        moved: 0,
        matched: 0,
        missing: 0,
        categoryFoldersMoved: 0,
        favoritesMoved: 0
      };
    }
    const status = results.some((result) => result.status === 'unavailable')
      ? 'unavailable'
      : results.every((result) => result.status === 'missing')
        ? 'missing'
        : results.some((result) => result.status === 'disabled')
          ? 'disabled'
          : 'ok';
    const categoryFoldersMoved = categoryResult ? categoryResult.moved : 0;
    const favoritesMoved = favoriteResult ? favoriteResult.moved : 0;
    return {
      status,
      moved: categoryFoldersMoved + favoritesMoved,
      matched: results.reduce((total, result) => total + result.matched, 0),
      missing: results.reduce((total, result) => total + result.missing, 0),
      categoryFoldersMoved,
      favoritesMoved
    };
  }

  // 收集浏览器收藏夹中所有不在受管范围（绑定目录子树 ∪ 旧 SmartFav 根子树）内的书签。
  async function collectExternalBookmarks(api, folders = []) {
    const tree = await callApi(api, 'getTree');
    const managedIds = await collectManagedIds(api, folders);
    const result = [];
    (function walk(nodes, insideManaged) {
      (nodes || []).forEach((node) => {
        const inManaged = insideManaged || managedIds.has(String(node.id));
        if (node.url && !inManaged) result.push(node);
        if (node.children) walk(node.children, inManaged);
      });
    })(tree, false);
    return result;
  }

  // 读取受管目录的完整树（旧 SmartFav 根 ∪ 顶层绑定目录的子树）；
  // 使用迭代遍历与 visited 防止异常树导致死循环，跨根重复节点按 id 去重。
  async function collectManagedStructure(api, fallbackCategory = 'Other', folders = []) {
    const legacyRoots = await findRoots(api);
    const seen = new Set(legacyRoots.map((root) => String(root.id)));
    const rootNodes = [...legacyRoots];

    // 顶层绑定目录：过滤掉祖先也在绑定集合内的嵌套目录，避免重复遍历。
    const boundNodes = new Map();
    const bookmarksBarRoot = await resolveBookmarksBarRoot(api);
    for (const browserId of getBoundFolderIds(folders)) {
      if (seen.has(browserId)) continue;
      const node = await findFolderById(api, browserId);
      if (
        node
        && await isValidBoundFolderNode(
          api,
          node,
          folders,
          new Set(legacyRoots.map((root) => String(root.id))),
          bookmarksBarRoot && bookmarksBarRoot.id
        )
      ) {
        boundNodes.set(String(node.id), node);
      }
    }
    const isBoundNode = (id) => boundNodes.has(String(id));
    for (const [nodeId, node] of boundNodes) {
      let parentId = node.parentId;
      const visited = new Set();
      let covered = false;
      while (parentId && !visited.has(String(parentId))) {
        visited.add(String(parentId));
        if (seen.has(String(parentId)) || isBoundNode(parentId)) {
          covered = true;
          break;
        }
        const parent = boundNodes.get(String(parentId));
        if (!parent) break;
        parentId = parent.parentId;
      }
      if (covered || seen.has(nodeId)) continue;
      seen.add(nodeId);
      rootNodes.push(node);
    }

    const walked = new Set();
    const outFolders = [];
    const outBookmarks = [];
    for (const rootNode of rootNodes) {
      if (walked.has(String(rootNode.id))) continue;
      walked.add(String(rootNode.id));
      const subtree = await callApi(api, 'getSubTree', rootNode.id);
      const rootNode_ = subtree && subtree[0];
      if (!rootNode_) continue;
      // 旧 SmartFav 根只是容器，不计入路径；新布局的顶层绑定目录本身就是分类，
      // 它的直接子节点必须带上该目录作为路径首段。
      const isLegacyRoot = legacyRoots.some(
        (root) => String(root.id) === String(rootNode_.id)
      );
      const rootSegment = isLegacyRoot ? null : {
        browserFolderId: rootNode_.id,
        parentBrowserFolderId: '',
        name: String(rootNode_.title || fallbackCategory).trim() || fallbackCategory,
        order: 0
      };
      const rootPath = rootSegment ? [rootSegment] : [];
      // 顶层绑定目录本身也要进入目录清单（path 含自身名称），
      // 否则服务层建立 browserFolderId → 本地目录映射时缺根，子目录会被挂成根级。
      if (rootSegment) outFolders.push({ ...rootSegment, path: [rootSegment.name] });
      const queue = (rootNode_.children || []).map((node, index) => ({
        node,
        parentBrowserFolderId: rootNode_.id,
        path: rootPath.map((segment) => ({ ...segment })),
        index
      }));
      const visited = new Set();
      while (queue.length) {
        const current = queue.shift();
        const node = current.node;
        const key = String(node && node.id || '');
        if (!node || !key || visited.has(key)) continue;
        visited.add(key);
        if (node.url) {
          const path = current.path;
          outBookmarks.push({
            ...node,
            browserBookmarkId: node.id,
            browserFolderId: path.length ? path[path.length - 1].browserFolderId : '',
            folderPath: path.map((segment) => segment.name),
            category: path.length
              ? path.map((segment) => segment.name).join(' › ')
              : fallbackCategory
          });
          continue;
        }
        const segment = {
          browserFolderId: node.id,
          parentBrowserFolderId: current.parentBrowserFolderId,
          name: String(node.title || fallbackCategory).trim() || fallbackCategory,
          order: Number.isFinite(Number(node.index)) ? Number(node.index) : current.index
        };
        const path = [...current.path, segment];
        outFolders.push({ ...segment, path: path.map((item) => item.name) });
        (node.children || []).forEach((child, index) => {
          queue.push({
            node: child,
            parentBrowserFolderId: node.id,
            path,
            index
          });
        });
      }
    }
    return { roots: rootNodes, folders: outFolders, bookmarks: outBookmarks };
  }

  // 恢复已经整理进受管目录的书签，并保留最深层完整路径。
  async function collectManagedBookmarks(api, fallbackCategory = 'Other', folders = []) {
    const structure = await collectManagedStructure(api, fallbackCategory, folders);
    return structure.bookmarks;
  }

  // 读取一个浏览器书签当前所在的受管最深层目录及完整路径。
  async function getManagedBookmarkInfo(api, bookmarkId, folders = []) {
    if (!api) return { status: 'unavailable', node: null, category: '' };
    const nodes = await callApi(api, 'get', bookmarkId);
    const node = nodes && nodes[0];
    if (!node || !node.url) {
      return { status: 'unsupported', node: node || null, category: '' };
    }

    const managedIds = await collectManagedIds(api, folders);
    if (!managedIds.size) return { status: 'outside', node, category: '' };
    // 旧 SmartFav 总根目录不计入分类路径；新布局的顶层分类目录（绑定目录）名字就是分类。
    const legacyRootIds = new Set(
      (await findRoots(api)).map((root) => String(root.id))
    );

    let current = node;
    const folderPath = [];
    const visited = new Set([String(node.id)]);
    while (current && current.parentId && !visited.has(String(current.parentId))) {
      const parents = await callApi(api, 'get', current.parentId);
      const parent = parents && parents[0];
      if (!parent) break;
      if (managedIds.has(String(parent.id))) {
        if (!legacyRootIds.has(String(parent.id)) && !parent.url) {
          folderPath.unshift(String(parent.title || '').trim());
        }
        const category = folderPath.join(' › ');
        return category
          ? {
              status: 'ok',
              node,
              category,
              folderPath: [...folderPath],
              browserFolderId: current.url ? '' : current.id
            }
          : { status: 'root', node, category: '' };
      }
      if (!parent.url) folderPath.unshift(String(parent.title || '').trim());
      visited.add(String(parent.id));
      current = parent;
    }
    return { status: 'outside', node, category: '' };
  }

  // 将浏览器中已存在的书签移动到 书签栏/分类 文件夹
  async function placeBookmarkInCategory(api, bookmarkId, category, folders = [], options = {}) {
    if (!api) return { status: 'unavailable' };
    const root = await resolveBookmarksBarRoot(api);
    if (!root) return { status: 'missing' };
    const normalized = String(category || 'Other').trim() || 'Other';
    const folder = await findOrCreateCategory(
      api,
      root.id,
      normalized,
      getBoundFolderIds(folders),
      folders
    );
    const boundIds = getBoundFolderIds(folders);
    const createdFolders = boundIds.has(String(folder.id))
      ? []
      : [{ folderId: '', browserFolderId: folder.id }];
    const createdManagedFolderIds = createdFolders.map((item) => String(item.browserFolderId));
    if (createdFolders.length && typeof options.beforeMove === 'function') {
      try {
        await options.beforeMove({ createdFolders, createdManagedFolderIds });
      } catch (error) {
        await removeEmptyCreatedFolders(api, createdManagedFolderIds);
        return {
          status: 'error',
          id: bookmarkId,
          createdFolders,
          createdManagedFolderIds,
          message: error && error.message ? error.message : String(error)
        };
      }
    }
    await callApi(api, 'move', bookmarkId, { parentId: folder.id });
    return {
      status: 'moved',
      id: bookmarkId,
      createdFolders
    };
  }

  async function placeBookmarkInFolder(api, bookmarkId, folderId, folders = [], options = {}) {
    if (!api) return { status: 'unavailable' };
    const root = await resolveBookmarksBarRoot(api);
    if (!root) return { status: 'missing' };
    const path = getLocalFolderPath(folders, folderId);
    if (!path.length) return { status: 'invalid' };
    const resolved = await findOrCreateFolderPath(
      api,
      root.id,
      path,
      { folders, bookmarksBarRoot: root }
    );
    if (!resolved.folder) return { status: 'missing' };
    const createdIds = (resolved.created || [])
      .map((binding) => binding.browserFolderId)
      .filter(Boolean)
      .map(String);
  if (createdIds.length && typeof options.beforeMove === 'function') {
      try {
        await options.beforeMove({
          createdFolders: resolved.created || [],
          createdManagedFolderIds: createdIds
        });
      } catch (error) {
        await removeEmptyCreatedFolders(api, createdIds);
        return {
          status: 'error',
          id: bookmarkId,
          createdFolders: resolved.created || [],
          createdManagedFolderIds: createdIds,
          message: error && error.message ? error.message : String(error)
        };
      }
    }
    await callApi(api, 'move', bookmarkId, { parentId: resolved.folder.id });
    return {
      status: 'moved',
      id: bookmarkId,
      browserFolderId: resolved.folder.id,
      createdFolders: resolved.created
    };
  }

  async function moveManagedFavoriteToFolder(favorite, folders = [], settings = {}, api, options = {}) {
    if (!settings.browserBookmarksEnabled) {
      return { status: 'disabled', moved: 0, matched: 0, missing: 0 };
    }
    if (!api) return { status: 'unavailable', moved: 0, matched: 0, missing: 0 };
    const root = await resolveBookmarksBarRoot(api);
    if (!root) return { status: 'missing', moved: 0, matched: 0, missing: 1 };
    const registry = new Map();
    const resolved = await resolveFavoriteFolder(api, favorite, folders, {
      root,
      createdRegistry: registry
    });
    if (!resolved.folder) return { status: 'missing', moved: 0, matched: 0, missing: 1 };
    const createdFolders = resolved.created || [];
    const createdManagedFolderIds = createdFolders
      .map((binding) => binding.browserFolderId)
      .filter(Boolean)
      .map(String);
  if (createdFolders.length && typeof options.beforeMove === 'function') {
      try {
        await options.beforeMove({ createdFolders, createdManagedFolderIds });
      } catch (error) {
        await removeEmptyCreatedFolders(api, createdManagedFolderIds);
        return {
          status: 'error',
          moved: 0,
          matched: 0,
          missing: 0,
          message: error && error.message ? error.message : String(error)
        };
      }
    }
    let matches = [];
    if (favorite.browserBookmarkId) {
      try {
        const nodes = await callApi(api, 'get', favorite.browserBookmarkId);
        matches = (nodes || []).filter((node) => node && node.url === favorite.url);
      } catch (_error) {
        matches = [];
      }
    }
    if (!matches.length) {
      matches = (await collectManagedBookmarks(api, 'Other', folders))
        .filter((node) => node.url === favorite.url);
      if (settings.bookmarkWriteMode === 'add') matches = matches.slice(0, 1);
    }
    if (!matches.length) return { status: 'missing', moved: 0, matched: 0, missing: 1 };
    let moved = 0;
    for (const node of matches) {
      if (String(node.parentId) === String(resolved.folder.id)) continue;
      await callApi(api, 'move', node.id, { parentId: resolved.folder.id });
      moved += 1;
    }
    return {
      status: 'ok',
      moved,
      matched: matches.length,
      missing: 0,
      browserFolderId: resolved.folder.id,
      createdFolders
    };
  }

  async function syncManagedFolders(favorites, folders, settings = {}, api, options = {}) {
    if (!settings.browserBookmarksEnabled) return { status: 'disabled', moved: 0 };
    if (!api) return { status: 'unavailable', moved: 0 };
    let moved = 0;
    let missing = 0;
    for (const favorite of (Array.isArray(favorites) ? favorites : [])) {
      const result = await moveManagedFavoriteToFolder(
        favorite,
        folders,
        settings,
        api,
        options
      );
      moved += result.moved || 0;
      if (result.status === 'missing') missing += 1;
    }
    return { status: missing && !moved ? 'missing' : 'ok', moved, missing };
  }

  // 根级目录移动/同步后，按本地 order 重排书签栏内的受管文件夹。
  // 只在受管节点槽位之间排序，非受管节点的相对顺序不变。
  async function reorderRootManagedFolders(api, root, folders) {
    const boundRoots = (Array.isArray(folders) ? folders : [])
      .filter((folder) => !folder.parentId && folder.browserFolderId)
      .sort((left, right) => (Number(left.order) || 0) - (Number(right.order) || 0));
    if (!boundRoots.length) return 0;
    const children = await callApi(api, 'getChildren', root.id);
    const nodeById = new Map((children || []).map((node) => [String(node.id), node]));
    const orderedNodes = boundRoots
      .map((folder) => nodeById.get(String(folder.browserFolderId)))
      .filter(Boolean);
    return reorderManagedSlots(api, root.id, orderedNodes);
  }

  function isRootLevelFolder(folders, folder) {
    return !folder.parentId
      || !(folders || []).some((item) => item.id === folder.parentId);
  }

  async function prepareCreatedFolders(api, createdFolders, options = {}) {
    if (!createdFolders.length || typeof options.beforeMove !== 'function') return;
    const createdManagedFolderIds = createdFolders
      .map((item) => String(item && item.browserFolderId || ''))
      .filter(Boolean);
    try {
      await options.beforeMove({ createdFolders, createdManagedFolderIds });
    } catch (error) {
      await removeEmptyCreatedFolders(api, createdManagedFolderIds);
      throw error;
    }
  }

  async function syncFolderNode(folder, folders, settings = {}, api, options = {}) {
    if (!settings.browserBookmarksEnabled) return { status: 'disabled' };
    if (!api || !folder) return { status: 'unavailable' };
    const root = await resolveBookmarksBarRoot(api);
    if (!root) return { status: 'missing' };
    // 改名 / 移动前必须确认这个节点真的在受管范围内。
    const existing = await findManagedFolderById(api, folder.browserFolderId, folders);
    if (existing) {
      const parentPath = folder.parentId ? getLocalFolderPath(folders, folder.parentId) : [];
      const parentResult = parentPath.length
        ? await findOrCreateFolderPath(
            api,
            root.id,
            parentPath,
            { folders, bookmarksBarRoot: root }
          )
        : { status: 'ok', folder: root, created: [] };
      if (!parentResult.folder) return { status: 'missing' };
      await prepareCreatedFolders(api, parentResult.created, options);
      if (existing.title !== folder.name) {
        await callApi(api, 'update', existing.id, { title: folder.name });
      }
      const isRootLevel = parentResult.folder.id === root.id;
      if (String(existing.parentId || '') !== String(parentResult.folder.id)) {
        // 根级不写绝对 index，移动后统一走受管槽位排序。
        await callApi(api, 'move', existing.id, { parentId: parentResult.folder.id });
        if (isRootLevel) {
          await reorderRootManagedFolders(api, root, folders);
        }
      } else if (isRootLevel) {
        await reorderRootManagedFolders(api, root, folders);
      } else if (Number(existing.index) !== Math.max(0, Number(folder.order) || 0)) {
        await callApi(api, 'move', existing.id, {
          parentId: parentResult.folder.id,
          index: Math.max(0, Number(folder.order) || 0)
        });
      }
      return {
        status: 'ok',
        browserFolderId: existing.id,
        createdFolders: parentResult.created || []
      };
    }
    const path = getLocalFolderPath(folders, folder.id);
    const resolved = await findOrCreateFolderPath(
      api,
      root.id,
      path,
      { folders, bookmarksBarRoot: root }
    );
    if (!resolved.folder) return { status: 'missing' };
    await prepareCreatedFolders(api, resolved.created, options);
    if (resolved.folder.title !== folder.name) {
      await callApi(api, 'update', resolved.folder.id, { title: folder.name });
    }
    if (isRootLevelFolder(folders, folder)) {
      await reorderRootManagedFolders(api, root, folders);
    }
    return {
      status: 'ok',
      browserFolderId: resolved.folder.id,
      createdFolders: resolved.created
    };
  }

  async function moveFolderNode(folder, folders, settings = {}, api, options = {}) {
    if (!settings.browserBookmarksEnabled) return { status: 'disabled' };
    if (!api || !folder) return { status: 'unavailable' };
    const node = await findManagedFolderById(api, folder.browserFolderId, folders);
    const root = await resolveBookmarksBarRoot(api);
    if (!root) return { status: 'missing' };
    const parentPath = folder.parentId ? getLocalFolderPath(folders, folder.parentId) : [];
    const parentResult = parentPath.length
      ? await findOrCreateFolderPath(
          api,
          root.id,
          parentPath,
          { folders, bookmarksBarRoot: root }
        )
      : { status: 'ok', folder: root, created: [] };
    if (!parentResult.folder) return { status: 'missing' };
    await prepareCreatedFolders(api, parentResult.created, options);
    const target = node || (await syncFolderNode(folder, folders, settings, api, options)).browserFolderId;
    const targetNode = typeof target === 'string'
      ? await findManagedFolderById(api, target, folders)
      : target;
    if (!targetNode) return { status: 'missing' };
    const isRootLevel = parentResult.folder.id === root.id;
    if (
      String(targetNode.parentId || '') !== String(parentResult.folder.id)
      || (!isRootLevel && Number(targetNode.index) !== Math.max(0, Number(folder.order) || 0))
    ) {
      await callApi(api, 'move', targetNode.id, isRootLevel
        ? { parentId: parentResult.folder.id }
        : {
            parentId: parentResult.folder.id,
            index: Math.max(0, Number(folder.order) || 0)
          });
    }
    if (isRootLevel) {
      await reorderRootManagedFolders(api, root, folders);
    }
    return { status: 'ok', browserFolderId: targetNode.id };
  }

  async function removeFolderNode(folder, folders, settings = {}, api) {
    // 兼容旧签名 removeFolderNode(folder, settings, api)
    if (
      (api === undefined && settings && typeof settings.getChildren === 'function')
      || typeof folders === 'string'
      || folders === undefined
      || folders === null
    ) {
      api = settings;
      settings = folders;
      folders = [];
    }
    if (!settings.browserBookmarksEnabled) return { status: 'disabled' };
    if (!api || !folder || !folder.browserFolderId) return { status: 'missing' };
    // 删除是不可撤销的，这里的受管范围校验尤其关键。
    const node = await findManagedFolderById(api, folder.browserFolderId, folders);
    if (!node) return { status: 'missing' };
    const children = await callApi(api, 'getChildren', node.id);
    if (children && children.length) return { status: 'conflict' };
    await callApi(api, 'remove', node.id);
    return { status: 'ok' };
  }

  async function removeEmptyCreatedFolders(api, folderIds) {
    const ids = [...new Set((Array.isArray(folderIds) ? folderIds : []).map(String).filter(Boolean))];
    let removed = 0;
    // 创建路径时父目录先于子目录，倒序可以尽量回收整条空路径。
    for (const id of ids.reverse()) {
      try {
        const children = await callApi(api, 'getChildren', id);
        if ((children || []).length) continue;
        await callApi(api, 'remove', id);
        removed += 1;
      } catch (_) {
        // 目录可能已被浏览器或补偿逻辑移除。
      }
    }
    return removed;
  }

  // 整理浏览器收藏夹：读取全部外部书签并分类；
  // 仅当 settings.bookmarkOrganizeEnabled 为 true 时才把书签移动进 书签栏/分类 文件夹。
  // 事务顺序：先解析/创建全部目标目录并收集绑定，再统一移动书签。
  // 返回 createdFolders（本地 folderId ↔ browserFolderId 绑定）与
  // createdManagedFolderIds（本次新建的浏览器目录 id，供还原点精确清理）。
  async function organizeBookmarks(settings = {}, api, classify, context = {}) {
    if (!api || typeof classify !== 'function') {
      return { status: 'unavailable', favorites: [], moved: 0 };
    }
    const folders = Array.isArray(context.folders) ? context.folders : [];
    const nodes = await collectExternalBookmarks(api, folders);
    const favorites = nodes
      // 书签栏里可能存在 bookmarklet（javascript:...）等非网页条目。
      // 它们不该被当成普通收藏导入，否则会出现在收藏列表里且可被点击执行。
      .filter((node) => isSafeNavigableUrl(node.url))
      .map((node) => {
      const suggestion = classify(
        { title: node.title || node.url, url: node.url, description: '' },
        settings
      );
      return {
        bookmarkId: node.id,
        url: node.url,
        title: node.title || node.url,
        favicon: '',
        description: '',
        category: suggestion.category,
        folderId: suggestion.folderId || '',
        tags: suggestion.tags || [],
        summary: suggestion.summary || '',
        classificationSource: 'local',
        createdAt: node.dateAdded || Date.now()
      };
    });

    let moved = 0;
    let createdFolders = [];
    const createdManagedFolderIds = new Set();
    if (settings.bookmarkOrganizeEnabled) {
      const root = await resolveBookmarksBarRoot(api);
      if (!root) {
        return { status: 'missing', favorites, moved: 0 };
      }
      const registry = new Map();
      // 第一步：解析全部目标目录（可能创建），先拿到全部新绑定。
      const resolvedByBookmarkId = new Map();
      for (const favorite of favorites) {
        const resolved = await resolveFavoriteFolder(api, favorite, folders, {
          root,
          createdRegistry: registry
        });
        resolvedByBookmarkId.set(String(favorite.bookmarkId), resolved);
        (resolved.created || []).forEach((binding) => {
          createdFolders.push(binding);
          if (binding.browserFolderId) createdManagedFolderIds.add(String(binding.browserFolderId));
        });
      }
      // 第二步：目录绑定完成后再移动书签。
      if (createdFolders.length && typeof context.beforeMove === 'function') {
        try {
          await context.beforeMove({
            createdFolders,
            createdManagedFolderIds: [...createdManagedFolderIds]
          });
        } catch (error) {
          await removeEmptyCreatedFolders(api, [...createdManagedFolderIds]);
          return {
            status: 'error',
            favorites,
            moved: 0,
            createdFolders,
            createdManagedFolderIds: [...createdManagedFolderIds],
            message: error && error.message ? error.message : String(error)
          };
        }
      }
      for (const favorite of favorites) {
        const resolved = resolvedByBookmarkId.get(String(favorite.bookmarkId));
        if (!resolved || !resolved.folder) continue;
        await callApi(api, 'move', favorite.bookmarkId, { parentId: resolved.folder.id });
        moved += 1;
      }
    }
    return {
      status: 'ok',
      favorites,
      moved,
      createdFolders,
      createdManagedFolderIds: [...createdManagedFolderIds]
    };
  }

  const api = {
    ROOT_FOLDER_TITLE,
    findRoot,
    findRoots,
    resolveBookmarksBarRoot,
    findFolderById,
    findManagedFolderById,
    findOrCreateFolderPath,
    findOrCreateCategory,
    resolveFavoriteFolder,
    getBoundFolderIds,
    collectManagedIds,
    flattenBookmarks,
    findUrlMatches,
    writeFavorite,
    removeFavorite,
    removeFavoriteRecord,
    deduplicateManagedUrl,
    syncManagedCategories,
    moveManagedFavorite,
    reorderManagedSlots,
    reorderManagedCategories,
    reorderManagedFavorites,
    reorderManagedFavoriteRecords,
    syncManagedOrder,
    collectExternalBookmarks,
    collectManagedStructure,
    collectManagedBookmarks,
    isInsideManagedFolder,
    isInsideSmartFavFolder,
    getManagedBookmarkInfo,
    placeBookmarkInCategory,
    placeBookmarkInFolder,
    moveManagedFavoriteToFolder,
    syncManagedFolders,
    syncFolderNode,
    moveFolderNode,
    removeFolderNode,
    organizeBookmarks
  };

  globalScope.SmartFavBookmarks = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
