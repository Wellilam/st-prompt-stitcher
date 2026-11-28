/**
 * st-prompt-stitcher — 预设与世界书缝合管理
 * Copyright (C) 2026 Wellilam
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

const MODULE_ID = 'st-prompt-stitcher';
const EXTENSION_FOLDER = 'third-party/st-prompt-stitcher';
const CURRENT_EXT_VERSION = '1.0.0';
const UPDATE_CHECK_COOLDOWN_MS = 15 * 60 * 1000;
const SESSION_UPDATE_TS_KEY = 'st_ps_last_update_check_ts';
const SESSION_HAS_UPDATE_KEY = 'st_ps_update_available_cache';

const BUILTIN_PRESET_SLOTS = Object.freeze({
  main: { label: 'Main 主提示词', isPureMarker: false },
  worldInfoBefore: { label: '世界书 ↑ 角色前', isPureMarker: true },
  personaDescription: { label: 'User 人设描述', isPureMarker: true },
  charDescription: { label: '角色设定描述', isPureMarker: true },
  charPersonality: { label: '角色性格', isPureMarker: true },
  scenario: { label: '场景设定', isPureMarker: true },
  enhanceDefinitions: { label: 'Enhance 增强定义', isPureMarker: false },
  nsfw: { label: 'Auxiliary 辅助提示词', isPureMarker: false },
  worldInfoAfter: { label: '世界书 ↓ 角色后', isPureMarker: true },
  dialogueExamples: { label: '示例对话', isPureMarker: true },
  chatHistory: { label: '聊天记录 (Chat History)', isPureMarker: true },
  jailbreak: { label: '底部破限 (Post-History)', isPureMarker: false },
});

const DEFAULT_ORDER_IDENTIFIERS_100000 = Object.freeze([
  'main',
  'worldInfoBefore',
  'charDescription',
  'charPersonality',
  'scenario',
  'enhanceDefinitions',
  'nsfw',
  'worldInfoAfter',
  'dialogueExamples',
  'chatHistory',
  'jailbreak',
]);

const DEFAULT_ORDER_IDENTIFIERS_100001 = Object.freeze([
  'main',
  'worldInfoBefore',
  'personaDescription',
  'charDescription',
  'charPersonality',
  'scenario',
  'enhanceDefinitions',
  'nsfw',
  'worldInfoAfter',
  'dialogueExamples',
  'chatHistory',
  'jailbreak',
]);

const PRESET_ANCHORS = Object.freeze([
  {
    id: 'before_chatHistory',
    label: '📍 插在【聊天记录】紧邻上方（文风 / 思维链 / 状态栏推荐）',
    targetId: 'chatHistory',
    position: 'before',
  },
  {
    id: 'after_main',
    label: '📍 插在【Main 主提示词】紧邻下方（全局总纲 / 前置规则推荐）',
    targetId: 'main',
    position: 'after',
  },
  {
    id: 'before_worldInfoBefore',
    label: '📍 插在【世界书 ↑ 角色前】紧邻上方',
    targetId: 'worldInfoBefore',
    position: 'before',
  },
  {
    id: 'after_worldInfoAfter',
    label: '📍 插在【世界书 ↓ 角色后】紧邻下方',
    targetId: 'worldInfoAfter',
    position: 'after',
  },
  {
    id: 'after_jailbreak',
    label: '📍 插在【底部破限 Post-History】末尾（防抢话 / 强效尾置推荐）',
    targetId: 'jailbreak',
    position: 'after',
  },
]);

const WB_POSITION_LABELS = Object.freeze({
  0: '角色定义前',
  1: '角色定义后',
  2: '作者注释前',
  3: '作者注释后',
  4: '@D 深度注入',
  5: '示例对话前',
  6: '示例对话后',
  7: 'Outlet 插槽',
});

const WB_ROLE_TO_PRESET = Object.freeze({
  0: 'system',
  1: 'user',
  2: 'assistant',
});

const PRESET_ROLE_TO_WB = Object.freeze({
  system: 0,
  user: 1,
  assistant: 2,
});

const DEFAULT_SETTINGS = Object.freeze({
  enabled: true,
  showTopbarButton: true,
  showWandButton: true,
  autoCheckUpdate: true,
  ledger: {
    presets: {},
    worldbooks: {},
  },
});

const state = {
  initialized: false,
  disposers: [],
  modalOpen: false,
  mode: 'preset', // 'preset' | 'worldbook' | 'convert'
  convertDir: 'preset_to_wb', // 'preset_to_wb' | 'wb_to_preset'
  mobilePane: 'left', // 'left' | 'right'

  // Cached host lists & loaded payloads
  hostPresetNames: [],
  hostWorldbookNames: [],
  loadedHostPresets: new Map(),
  loadedHostWorldbooks: new Map(),

  // Session external files: Map<extId, { id, fileName, kind: 'preset'|'worldbook', presetData?, worldData?, sourceTitle }>
  externalFiles: new Map(),

  // Source selection state (Preset source)
  presetSourceType: 'host', // 'host' | 'external'
  presetSourceKey: '',
  presetSourceFilter: 'custom', // 'custom' | 'with_builtin' | 'enabled' | 'all'
  presetSourceSearch: '',
  selectedPresetItemIds: new Set(),
  lastClickedPresetItemId: '',
  expandedPresetPreviewIds: new Set(),

  // Target selection state (Preset target)
  presetTargetName: '',
  presetAnchorId: 'before_chatHistory',
  presetDefaultEnable: true,
  presetAddSourcePrefix: false,
  presetSaveMode: 'save_as', // 'save_as' | 'overwrite'
  presetNewName: '',
  presetNewNameDirty: false,
  presetSwitchActiveAfterSave: true,

  // Source selection state (Worldbook source)
  wbSourceType: 'host', // 'host' | 'external'
  wbSourceKey: '',
  wbSourceFilter: 'all', // 'all' | 'constant' | 'keyword' | 'enabled'
  wbSourceSearch: '',
  selectedWbItemUids: new Set(),
  lastClickedWbUid: null,
  expandedWbPreviewUids: new Set(),

  // Target selection state (Worldbook target)
  wbTargetName: '__NEW_BLANK__', // worldbook name or '__NEW_BLANK__'
  wbConflictStrategy: 'coexist', // 'coexist' | 'skip_same_title' | 'overwrite_same_title'
  wbAddSourcePrefix: false,
  wbSaveMode: 'save_as', // 'save_as' | 'overwrite'
  wbNewName: '',
  wbNewNameDirty: false,

  // Cross-conversion options
  convToWbTriggerMode: 'constant', // 'constant' | 'keyword'
  convToWbDefaultKey: '',
  convToWbPositionMode: 'auto', // 'auto' | '0' | '1' | '4'
  convToWbDepth: 4,
  convToWbSaveMode: 'new_wb', // 'new_wb' | 'append_wb'
  convToWbTargetName: '',
  convToWbNewName: '',
  convToWbNewNameDirty: false,

  convToPresetPositionMode: 'auto', // 'auto' | 'relative' | 'depth'
  convToPresetDepth: 4,
  convToPresetAnchorId: 'before_chatHistory',

  // Update checker state
  updateAvailable: false,
  updateDismissedThisSession: false,
  updateScopeGlobal: false,
  isCheckingUpdate: false,
  isUpdatingExtension: false,
  updateCheckTimerId: null,
  hasShownAutoUpdateToast: false,

  // Host modules
  hostWorldInfoModule: null,
  hostPopupModule: null,
  prevBackHandler: null,
};

function getContext() {
  const ctx = globalThis.SillyTavern?.getContext?.();
  if (!ctx) {
    throw new Error(`[${MODULE_ID}] SillyTavern.getContext() 不可用`);
  }
  return ctx;
}

function isTauriTavernHost() {
  return Boolean(
    globalThis.__TAURITAVERN__ ||
      globalThis.__TAURITAVERN_MAIN_READY__ ||
      globalThis.__TAURI_RUNNING__ ||
      globalThis.__TAURI__
  );
}

async function waitForTauriTavernReady() {
  const readyCandidate =
    globalThis.__TAURITAVERN__?.ready ?? globalThis.__TAURITAVERN_MAIN_READY__;
  if (readyCandidate && typeof readyCandidate.then === 'function') {
    try {
      await Promise.race([
        readyCandidate,
        new Promise((resolve) => setTimeout(resolve, 8000)),
      ]);
    } catch (err) {
      console.warn(`[${MODULE_ID}] 等待 TauriTavern 就绪告警:`, err);
    }
  }
}

async function probeHostModules() {
  if (!state.hostWorldInfoModule) {
    try {
      state.hostWorldInfoModule = await import('../../../world-info.js');
    } catch (_e) {
      try {
        state.hostWorldInfoModule = await import('/scripts/world-info.js');
      } catch (_e2) {}
    }
  }
  if (!state.hostPopupModule) {
    try {
      state.hostPopupModule = await import('../../../popup.js');
    } catch (_e) {
      try {
        state.hostPopupModule = await import('/scripts/popup.js');
      } catch (_e2) {}
    }
  }
}

function escapeHtml(val) {
  return String(val ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function escapeAttr(val) {
  return escapeHtml(val);
}

function deepClone(obj) {
  if (obj === null || obj === undefined) return obj;
  if (typeof globalThis.structuredClone === 'function') {
    try {
      return globalThis.structuredClone(obj);
    } catch (_e) {}
  }
  return JSON.parse(JSON.stringify(obj));
}

function notifyToast(type, message, title = '预设与世界书缝合管理') {
  const toastrObj = globalThis.toastr;
  if (toastrObj && typeof toastrObj[type] === 'function') {
    toastrObj[type](message, title);
    return;
  }
  console.log(`[${MODULE_ID}] [${type}] ${title}: ${message}`);
}

function getSettings() {
  const ctx = getContext();
  const extSettings = ctx.extensionSettings;
  if (!extSettings[MODULE_ID] || typeof extSettings[MODULE_ID] !== 'object') {
    extSettings[MODULE_ID] = deepClone(DEFAULT_SETTINGS);
  }
  const store = extSettings[MODULE_ID];
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
    if (store[k] === undefined) {
      store[k] = deepClone(v);
    }
  }
  if (!store.ledger || typeof store.ledger !== 'object') {
    store.ledger = { presets: {}, worldbooks: {} };
  }
  if (!store.ledger.presets || typeof store.ledger.presets !== 'object') {
    store.ledger.presets = {};
  }
  if (!store.ledger.worldbooks || typeof store.ledger.worldbooks !== 'object') {
    store.ledger.worldbooks = {};
  }
  return store;
}

function saveSettings() {
  try {
    const ctx = getContext();
    ctx.saveSettingsDebounced?.();
  } catch (err) {
    console.warn(`[${MODULE_ID}] saveSettingsDebounced 失败:`, err);
  }
}

function getRequestHeadersJson() {
  try {
    const ctx = getContext();
    if (typeof ctx.getRequestHeaders === 'function') {
      return {
        ...ctx.getRequestHeaders(),
        'Content-Type': 'application/json',
      };
    }
  } catch (_e) {}
  return { 'Content-Type': 'application/json' };
}

/**
 * 异步确认弹窗（兼容 TauriTavern Android/iOS/HarmonyOS WebView 禁用 window.confirm）
 */
function confirmUserAction(title, messageHtml, { okText = '确认执行', cancelText = '取消', danger = false } = {}) {
  return new Promise((resolve) => {
    const existing = document.getElementById('st_ps_confirm_dialog');
    if (existing) existing.remove();

    const dialog = document.createElement('dialog');
    dialog.id = 'st_ps_confirm_dialog';
    dialog.className = 'st-ps-async-dialog';
    dialog.innerHTML = `
      <div class="st-ps-dialog-card">
        <div class="st-ps-dialog-title">${escapeHtml(title)}</div>
        <div class="st-ps-dialog-body">${messageHtml}</div>
        <div class="st-ps-dialog-actions">
          <button type="button" class="menu_button interactable st-ps-btn-secondary" data-dialog-action="cancel">${escapeHtml(cancelText)}</button>
          <button type="button" class="menu_button interactable ${danger ? 'st-ps-btn-danger' : 'st-ps-primary-btn'}" data-dialog-action="ok">${escapeHtml(okText)}</button>
        </div>
      </div>
    `;
    document.body.appendChild(dialog);

    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      try {
        if (dialog.open) dialog.close();
      } catch (_e) {}
      dialog.remove();
      resolve(val);
    };

    dialog.addEventListener('cancel', (ev) => {
      ev.preventDefault();
      finish(false);
    });
    dialog.addEventListener('click', (ev) => {
      if (ev.target === dialog) {
        finish(false);
        return;
      }
      const btn = ev.target.closest('[data-dialog-action]');
      if (!btn) return;
      finish(btn.getAttribute('data-dialog-action') === 'ok');
    });

    try {
      dialog.showModal();
    } catch (_e) {
      dialog.setAttribute('open', 'open');
    }
  });
}

function downloadJsonFile(fileName, dataObj) {
  const safeName = String(fileName || 'export.json').endsWith('.json')
    ? String(fileName)
    : `${fileName}.json`;
  const jsonText = JSON.stringify(dataObj, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    link.remove();
    URL.revokeObjectURL(url);
  }, 1500);
}

function sanitizeFileStem(raw, fallback = '未命名') {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/\.(jsonl|json)$/i, '')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || fallback;
}

/* ============================================================================
 * 宿主预设与世界书无损读写层
 * ========================================================================== */

function getOpenAiPresetManager() {
  try {
    const ctx = getContext();
    return ctx.getPresetManager?.('openai') || null;
  } catch (_e) {
    return null;
  }
}

function getActiveOpenAiPresetName() {
  const pm = getOpenAiPresetManager();
  if (!pm) return '';
  try {
    return String(pm.getSelectedPresetName?.() || '').trim();
  } catch (_e) {
    return '';
  }
}

function refreshHostPresetNames() {
  const pm = getOpenAiPresetManager();
  const names = [];
  if (pm) {
    try {
      const all = pm.getAllPresets?.();
      if (Array.isArray(all)) {
        for (const n of all) {
          const s = String(n || '').trim();
          if (s && !names.includes(s)) names.push(s);
        }
      } else {
        const listInfo = pm.getPresetList?.('openai');
        const pn = listInfo?.preset_names;
        if (Array.isArray(pn)) {
          for (const n of pn) {
            const s = String(n || '').trim();
            if (s && !names.includes(s)) names.push(s);
          }
        } else if (pn && typeof pn === 'object') {
          for (const n of Object.keys(pn)) {
            const s = String(n || '').trim();
            if (s && !names.includes(s)) names.push(s);
          }
        }
      }
    } catch (err) {
      console.warn(`[${MODULE_ID}] 读取预设列表异常:`, err);
    }
  }
  state.hostPresetNames = names;
  return names;
}

function readHostOpenAiPreset(name) {
  const target = String(name || '').trim();
  if (!target) return null;
  const pm = getOpenAiPresetManager();

  if (pm) {
    try {
      const knownNames = pm.getAllPresets?.();
      const maybeExists = !Array.isArray(knownNames) || knownNames.includes(target);
      let raw = maybeExists ? pm.getCompletionPresetByName?.(target) : null;
      if (!raw) {
        const { presets, preset_names } = pm.getPresetList?.('openai') || {};
        if (Array.isArray(presets) && preset_names) {
          const idx = Array.isArray(preset_names)
            ? preset_names.indexOf(target)
            : preset_names[target];
          if (idx !== undefined && idx >= 0 && presets[idx]) {
            raw = presets[idx];
          }
        }
      }
      if (raw && typeof raw === 'object') {
        const cloned = deepClone(raw);
        state.loadedHostPresets.set(target, cloned);
        return deepClone(cloned);
      }
    } catch (err) {
      console.warn(`[${MODULE_ID}] 读取预设 "${target}" 失败:`, err);
    }
  }

  if (state.loadedHostPresets.has(target)) {
    return deepClone(state.loadedHostPresets.get(target));
  }
  return null;
}

async function hydrateHostOpenAiPresetIfNeeded(name) {
  const target = String(name || '').trim();
  if (!target) return null;
  const syncHit = readHostOpenAiPreset(target);
  if (syncHit) return syncHit;

  // 兼容 Luker 按需懒加载预设接口 (/api/presets/get)
  try {
    const resp = await fetch(
      `/api/presets/get?apiId=openai&name=${encodeURIComponent(target)}`,
      { headers: getRequestHeadersJson() }
    );
    if (resp.ok) {
      const doc = await resp.json();
      const unwrapped =
        doc && typeof doc === 'object' && doc.value && Array.isArray(doc.value.prompts)
          ? doc.value
          : doc;
      if (unwrapped && typeof unwrapped === 'object' && !Array.isArray(unwrapped)) {
        const normalized = ensureValidOpenAiPresetStructure(unwrapped);
        state.loadedHostPresets.set(target, normalized);
        return deepClone(normalized);
      }
    }
  } catch (err) {
    console.warn(`[${MODULE_ID}] 异步拉取预设 "${target}" 跳过:`, err);
  }
  return null;
}

async function saveHostOpenAiPreset(targetName, presetData, { switchActive = true } = {}) {
  const cleanName = sanitizeFileStem(targetName, '缝合预设');
  const payload = ensureValidOpenAiPresetStructure(deepClone(presetData));
  const pm = getOpenAiPresetManager();
  const prevSelected = getActiveOpenAiPresetName();

  if (pm && typeof pm.savePreset === 'function') {
    await pm.savePreset(cleanName, payload, {
      skipUpdate: false,
      select: Boolean(switchActive),
    });
    refreshHostPresetNames();
    const resolvedSavedName = state.hostPresetNames.includes(cleanName)
      ? cleanName
      : state.hostPresetNames.find((n) => n.toLowerCase() === cleanName.toLowerCase()) ||
        cleanName;
    state.loadedHostPresets.set(resolvedSavedName, deepClone(payload));

    if (!switchActive && prevSelected && prevSelected !== resolvedSavedName) {
      try {
        await pm.selectPreset?.(prevSelected);
      } catch (_e) {}
    }
    return resolvedSavedName;
  }

  const resp = await fetch('/api/presets/save', {
    method: 'POST',
    headers: getRequestHeadersJson(),
    body: JSON.stringify({
      preset: payload,
      name: cleanName,
      apiId: 'openai',
    }),
  });
  if (!resp.ok) {
    throw new Error(`保存预设失败 (HTTP ${resp.status})`);
  }
  const resJson = await resp.json();
  const savedName = String(resJson?.name || cleanName);
  state.loadedHostPresets.set(savedName, deepClone(payload));
  refreshHostPresetNames();
  return savedName;
}

function refreshHostWorldbookNames() {
  const seen = new Set();
  const names = [];
  const pushName = (raw) => {
    const s = String(raw ?? '').trim();
    if (!s || s === '---' || s.startsWith('—') || seen.has(s)) return;
    seen.add(s);
    names.push(s);
  };

  if (Array.isArray(globalThis.world_names)) {
    for (const w of globalThis.world_names) pushName(w);
  }
  if (Array.isArray(state.hostWorldInfoModule?.world_names)) {
    for (const w of state.hostWorldInfoModule.world_names) pushName(w);
  }
  for (const sel of ['#world_editor_select option', '#world_info option']) {
    document.querySelectorAll(sel).forEach((opt) => {
      if (opt.value === '') return;
      pushName(opt.textContent);
    });
  }

  state.hostWorldbookNames = names;
  return names;
}

async function readHostWorldbook(name, { forceRefresh = false } = {}) {
  const bookName = String(name || '').trim();
  if (!bookName || bookName === '__NEW_BLANK__') {
    return { entries: {} };
  }
  if (!forceRefresh && state.loadedHostWorldbooks.has(bookName)) {
    return deepClone(state.loadedHostWorldbooks.get(bookName));
  }

  try {
    const ctx = getContext();
    if (typeof ctx.loadWorldInfo === 'function') {
      const loaded = await ctx.loadWorldInfo(bookName);
      if (loaded && typeof loaded === 'object') {
        const normalized = ensureValidWorldbookObject(loaded);
        state.loadedHostWorldbooks.set(bookName, normalized);
        return deepClone(normalized);
      }
    }
  } catch (_e) {}

  const resp = await fetch('/api/worldinfo/get', {
    method: 'POST',
    headers: getRequestHeadersJson(),
    body: JSON.stringify({ name: bookName }),
  });
  if (!resp.ok) {
    throw new Error(`读取世界书 "${bookName}" 失败 (HTTP ${resp.status})`);
  }
  const raw = await resp.json();
  const normalized = ensureValidWorldbookObject(raw);
  state.loadedHostWorldbooks.set(bookName, normalized);
  return deepClone(normalized);
}

async function saveHostWorldbook(targetName, worldData) {
  const cleanName = sanitizeFileStem(targetName, '缝合世界书');
  const normalized = ensureValidWorldbookObject(deepClone(worldData));
  const ctx = getContext();

  let savedViaContext = false;
  if (typeof ctx.saveWorldInfo === 'function') {
    try {
      await ctx.saveWorldInfo(cleanName, normalized, true);
      savedViaContext = true;
    } catch (err) {
      console.warn(`[${MODULE_ID}] ctx.saveWorldInfo 回退到 /api/worldinfo/edit:`, err);
    }
  }

  if (!savedViaContext) {
    const resp = await fetch('/api/worldinfo/edit', {
      method: 'POST',
      headers: getRequestHeadersJson(),
      body: JSON.stringify({ name: cleanName, data: normalized }),
    });
    if (!resp.ok) {
      throw new Error(`保存世界书失败 (HTTP ${resp.status})`);
    }
  }

  state.loadedHostWorldbooks.set(cleanName, deepClone(normalized));

  // 刷新酒馆原生世界书下拉列表，确保新另存的世界书立即可见可选
  try {
    await probeHostModules();
    if (typeof ctx.updateWorldInfoList === 'function') {
      await ctx.updateWorldInfoList();
    } else if (typeof state.hostWorldInfoModule?.updateWorldInfoList === 'function') {
      await state.hostWorldInfoModule.updateWorldInfoList();
    }
  } catch (err) {
    console.warn(`[${MODULE_ID}] 刷新世界书下拉列表提示:`, err);
  }

  refreshHostWorldbookNames();
  if (!state.hostWorldbookNames.includes(cleanName)) {
    state.hostWorldbookNames.push(cleanName);
  }
  return cleanName;
}

/* ============================================================================
 * 数据结构校验、双源解析与缝合互转核心算法
 * ========================================================================== */

function isPureMarkerPrompt(promptObj) {
  if (!promptObj || typeof promptObj !== 'object') return false;
  if (promptObj.marker === true) return true;
  const slot = BUILTIN_PRESET_SLOTS[promptObj.identifier];
  return Boolean(slot?.isPureMarker);
}

function isBuiltinSystemPrompt(promptObj) {
  if (!promptObj || typeof promptObj !== 'object') return false;
  if (isPureMarkerPrompt(promptObj)) return true;
  if (promptObj.system_prompt === true) return true;
  return Boolean(BUILTIN_PRESET_SLOTS[promptObj.identifier]);
}

function getPrimaryOrderListFromPreset(presetData) {
  if (!presetData || !Array.isArray(presetData.prompt_order)) return null;
  const globalBucket =
    presetData.prompt_order.find((b) => Number(b?.character_id) === 100001) ||
    presetData.prompt_order.find((b) => Number(b?.character_id) === 100000) ||
    presetData.prompt_order[0];
  return Array.isArray(globalBucket?.order) ? globalBucket.order : null;
}

function ensureValidOpenAiPresetStructure(presetData) {
  const next = presetData && typeof presetData === 'object' ? presetData : {};
  if (!Array.isArray(next.prompts)) {
    next.prompts = [];
  }

  // 确保基础内置路标存在于 prompts 定义中（若底板是精简 JSON 则自动补齐必要路标定义）
  const existingIds = new Set(next.prompts.map((p) => String(p?.identifier || '')).filter(Boolean));
  for (const [slotId, meta] of Object.entries(BUILTIN_PRESET_SLOTS)) {
    if (!existingIds.has(slotId)) {
      if (meta.isPureMarker) {
        next.prompts.push({
          identifier: slotId,
          name: meta.label,
          system_prompt: true,
          marker: true,
        });
      } else {
        next.prompts.push({
          identifier: slotId,
          name: meta.label,
          system_prompt: true,
          marker: false,
          role: 'system',
          content: '',
        });
      }
      existingIds.add(slotId);
    }
  }

  if (!Array.isArray(next.prompt_order)) {
    next.prompt_order = [];
  }

  const ensureBucket = (charId, defaultSlots) => {
    let bucket = next.prompt_order.find((b) => Number(b?.character_id) === charId);
    if (!bucket) {
      const donor = getPrimaryOrderListFromPreset(next);
      bucket = {
        character_id: charId,
        order: donor
          ? deepClone(donor)
          : defaultSlots.map((id) => ({
              identifier: id,
              enabled: id !== 'enhanceDefinitions',
            })),
      };
      next.prompt_order.push(bucket);
    }
    if (!Array.isArray(bucket.order)) {
      bucket.order = defaultSlots.map((id) => ({
        identifier: id,
        enabled: id !== 'enhanceDefinitions',
      }));
    }
  };

  ensureBucket(100000, DEFAULT_ORDER_IDENTIFIERS_100000);
  ensureBucket(100001, DEFAULT_ORDER_IDENTIFIERS_100001);
  return next;
}

/**
 * 提取预设中的可视化有序模块列表（按 prompt_order 排序，末尾附上未入序孤儿模块）
 */
function extractPresetInspectItems(presetData) {
  if (!presetData || typeof presetData !== 'object') return [];
  const prompts = Array.isArray(presetData.prompts) ? presetData.prompts : [];
  const byId = new Map();
  for (const p of prompts) {
    const id = String(p?.identifier || '').trim();
    if (!id) continue;
    byId.set(id, p);
  }

  const orderArr = getPrimaryOrderListFromPreset(presetData) || [];
  const visited = new Set();
  const out = [];

  const buildItem = (p, enabledVal, inOrder) => {
    const id = String(p.identifier);
    const pureMarker = isPureMarkerPrompt(p);
    const builtin = isBuiltinSystemPrompt(p);
    const slotMeta = BUILTIN_PRESET_SLOTS[id];
    const content = String(p.content ?? '');
    const injPos = Number(p.injection_position ?? 0) === 1 ? 1 : 0;
    const injDepth = Number.isFinite(Number(p.injection_depth)) ? Number(p.injection_depth) : 4;
    const injOrder = Number.isFinite(Number(p.injection_order)) ? Number(p.injection_order) : 100;
    const role = ['system', 'user', 'assistant'].includes(String(p.role || '').toLowerCase())
      ? String(p.role).toLowerCase()
      : 'system';

    return {
      identifier: id,
      name: String(p.name || slotMeta?.label || id),
      slotLabel: slotMeta?.label || '',
      role,
      content,
      charCount: content.length,
      enabled: Boolean(enabledVal),
      inOrder,
      isPureMarker: pureMarker,
      isBuiltin: builtin,
      injectionPosition: injPos,
      injectionDepth: injDepth,
      injectionOrder: injOrder,
      forbidOverrides: Boolean(p.forbid_overrides),
      raw: p,
    };
  };

  for (const ord of orderArr) {
    const id = String(ord?.identifier || '').trim();
    if (!id || visited.has(id)) continue;
    const p = byId.get(id);
    if (!p) continue;
    visited.add(id);
    out.push(buildItem(p, ord?.enabled !== false, true));
  }

  for (const [id, p] of byId.entries()) {
    if (visited.has(id)) continue;
    visited.add(id);
    out.push(buildItem(p, p?.enabled === true, false));
  }

  return out;
}

function generateUniquePresetIdentifier(existingIdsSet, index = 0) {
  let candidate = '';
  let attempt = 0;
  do {
    const rand = Math.random().toString(36).slice(2, 7);
    candidate = `st_ps_${Date.now().toString(36)}_${index}_${rand}${attempt ? `_${attempt}` : ''}`;
    attempt += 1;
  } while (existingIdsSet.has(candidate));
  existingIdsSet.add(candidate);
  return candidate;
}

function insertOrderEntriesAtAnchor(orderArray, newOrderItems, anchorId) {
  const anchor = PRESET_ANCHORS.find((a) => a.id === anchorId) || PRESET_ANCHORS[0];
  const nextOrder = Array.isArray(orderArray) ? [...orderArray] : [];
  const existingSet = new Set(nextOrder.map((o) => String(o?.identifier || '')));
  const filteredToInsert = newOrderItems.filter((item) => !existingSet.has(item.identifier));
  if (filteredToInsert.length === 0) return nextOrder;

  const targetIdx = nextOrder.findIndex((o) => String(o?.identifier || '') === anchor.targetId);
  if (targetIdx >= 0) {
    const spliceAt = anchor.position === 'after' ? targetIdx + 1 : targetIdx;
    nextOrder.splice(spliceAt, 0, ...filteredToInsert);
    return nextOrder;
  }

  // 若某个自定义桶缺少该路标，按语义兜底插入，绝不漏进 prompt_order
  if (anchor.id === 'after_main' || anchor.id === 'before_worldInfoBefore') {
    nextOrder.unshift(...filteredToInsert);
  } else if (anchor.id === 'before_chatHistory') {
    const jbIdx = nextOrder.findIndex((o) => o?.identifier === 'jailbreak');
    if (jbIdx >= 0) {
      nextOrder.splice(jbIdx, 0, ...filteredToInsert);
    } else {
      nextOrder.push(...filteredToInsert);
    }
  } else {
    nextOrder.push(...filteredToInsert);
  }
  return nextOrder;
}

/**
 * 将挑选的模块缝入目标预设副本，并返回 { nextPreset, createdIds, createdNames }
 */
function stitchItemsIntoPresetData(
  basePresetData,
  selectedModules,
  { anchorId = 'before_chatHistory', defaultEnable = true, sourceName = '', addSourcePrefix = false } = {}
) {
  const nextPreset = ensureValidOpenAiPresetStructure(deepClone(basePresetData || {}));
  const existingIds = new Set(
    nextPreset.prompts.map((p) => String(p?.identifier || '')).filter(Boolean)
  );

  const createdIds = [];
  const createdNames = [];
  const orderEntries = [];
  const cleanSourceLabel = String(sourceName || '外部素材').trim();

  selectedModules.forEach((mod, idx) => {
    const newId = generateUniquePresetIdentifier(existingIds, idx);
    const rawTitle = String(mod.name || mod.identifier || `模块_${idx + 1}`).trim();
    const prefix = addSourcePrefix && cleanSourceLabel ? `[来自:${cleanSourceLabel}] ` : '';
    const finalName = rawTitle.startsWith('[来自:') ? rawTitle : `${prefix}${rawTitle}`;
    const role = ['system', 'user', 'assistant'].includes(String(mod.role || '').toLowerCase())
      ? String(mod.role).toLowerCase()
      : 'system';
    const injPos = Number(mod.injectionPosition ?? mod.injection_position ?? 0) === 1 ? 1 : 0;
    const injDepth = Number.isFinite(Number(mod.injectionDepth ?? mod.injection_depth))
      ? Number(mod.injectionDepth ?? mod.injection_depth)
      : 4;
    const injOrder = Number.isFinite(Number(mod.injectionOrder ?? mod.injection_order))
      ? Number(mod.injectionOrder ?? mod.injection_order)
      : 100;

    // 关键保障：system_prompt 与 marker 必须强制为 false，否则 SillyTavern openai.js 会将其过滤隐藏
    const newPromptBlock = {
      identifier: newId,
      name: finalName,
      system_prompt: false,
      marker: false,
      role,
      content: String(mod.content ?? ''),
      injection_position: injPos,
      injection_depth: injDepth,
      injection_order: injOrder,
      injection_trigger: Array.isArray(mod.raw?.injection_trigger)
        ? deepClone(mod.raw.injection_trigger)
        : [],
      forbid_overrides: Boolean(mod.forbidOverrides ?? mod.raw?.forbid_overrides ?? false),
    };

    nextPreset.prompts.push(newPromptBlock);
    const enabled = defaultEnable ? true : Boolean(mod.enabled);
    orderEntries.push({ identifier: newId, enabled });
    createdIds.push(newId);
    createdNames.push(finalName);
  });

  // 同步写入全部 prompt_order 桶（100000、100001 及任何角色独立顺序桶）
  nextPreset.prompt_order = nextPreset.prompt_order.map((bucket) => ({
    ...bucket,
    order: insertOrderEntriesAtAnchor(bucket?.order || [], deepClone(orderEntries), anchorId),
  }));

  return { nextPreset, createdIds, createdNames };
}

function unstitchBatchFromPresetData(presetData, itemIdsToRemove) {
  const removeSet = new Set((itemIdsToRemove || []).map((x) => String(x || '')).filter(Boolean));
  const nextPreset = ensureValidOpenAiPresetStructure(deepClone(presetData || {}));
  const beforeCount = nextPreset.prompts.length;

  nextPreset.prompts = nextPreset.prompts.filter(
    (p) => !removeSet.has(String(p?.identifier || ''))
  );
  nextPreset.prompt_order = nextPreset.prompt_order.map((bucket) => ({
    ...bucket,
    order: Array.isArray(bucket?.order)
      ? bucket.order.filter((o) => !removeSet.has(String(o?.identifier || '')))
      : [],
  }));

  const removedCount = beforeCount - nextPreset.prompts.length;
  return { nextPreset, removedCount };
}

/* ============================================================================
 * 世界书与角色卡内嵌书解析、查重与缝合算法
 * ========================================================================== */

function normalizePositionNumberFromAny(rawPos, extPos) {
  if (Number.isInteger(Number(extPos)) && Number(extPos) >= 0 && Number(extPos) <= 7) {
    return Number(extPos);
  }
  if (typeof rawPos === 'number' && Number.isFinite(rawPos)) {
    return Math.max(0, Math.min(7, Math.trunc(rawPos)));
  }
  const str = String(rawPos || '').trim().toLowerCase();
  if (str === 'before_char' || str === 'before') return 0;
  if (str === 'after_char' || str === 'after') return 1;
  if (str === 'an_top' || str === 'antop') return 2;
  if (str === 'an_bottom' || str === 'anbottom') return 3;
  if (str === 'at_depth' || str === 'atdepth') return 4;
  return 0;
}

function normalizeStringArray(val) {
  if (Array.isArray(val)) {
    return val.map((k) => String(k ?? '').trim()).filter(Boolean);
  }
  if (typeof val === 'string' && val.trim()) {
    return val
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeSingleWorldbookEntry(rawEntry, fallbackUid = 0) {
  const r = rawEntry && typeof rawEntry === 'object' ? rawEntry : {};
  const ext = r.extensions && typeof r.extensions === 'object' ? r.extensions : {};

  const key = normalizeStringArray(r.key !== undefined ? r.key : r.keys);
  const keysecondary = normalizeStringArray(
    r.keysecondary !== undefined ? r.keysecondary : r.secondary_keys
  );
  const comment = String(r.comment ?? r.name ?? '').trim();
  const content = String(r.content ?? '');
  const constant = Boolean(r.constant);
  const disable = r.disable !== undefined ? Boolean(r.disable) : r.enabled !== undefined ? !r.enabled : false;
  const order = Number.isFinite(Number(r.order ?? r.insertion_order))
    ? Number(r.order ?? r.insertion_order)
    : 100;
  const position = normalizePositionNumberFromAny(r.position, ext.position);
  const depth = Number.isFinite(Number(r.depth ?? ext.depth))
    ? Number(r.depth ?? ext.depth)
    : 4;
  const role = [0, 1, 2].includes(Number(r.role ?? ext.role))
    ? Number(r.role ?? ext.role)
    : 0;
  const uid = Number.isInteger(Number(r.uid ?? r.id)) && Number(r.uid ?? r.id) >= 0
    ? Number(r.uid ?? r.id)
    : fallbackUid;

  return {
    uid,
    key,
    keysecondary,
    comment,
    content,
    constant,
    vectorized: Boolean(r.vectorized),
    selective: r.selective !== undefined ? Boolean(r.selective) : true,
    selectiveLogic: Number.isFinite(Number(r.selectiveLogic ?? ext.selectiveLogic))
      ? Number(r.selectiveLogic ?? ext.selectiveLogic)
      : 0,
    addMemo: r.addMemo !== undefined ? Boolean(r.addMemo) : true,
    order,
    position,
    disable,
    ignoreBudget: Boolean(r.ignoreBudget),
    excludeRecursion: Boolean(r.excludeRecursion ?? ext.exclude_recursion),
    preventRecursion: Boolean(r.preventRecursion ?? ext.prevent_recursion),
    matchPersonaDescription: Boolean(r.matchPersonaDescription ?? ext.match_persona_description),
    matchCharacterDescription: Boolean(r.matchCharacterDescription ?? ext.match_character_description),
    matchCharacterPersonality: Boolean(r.matchCharacterPersonality ?? ext.match_character_personality),
    matchCharacterDepthPrompt: Boolean(r.matchCharacterDepthPrompt ?? ext.match_character_depth_prompt),
    matchScenario: Boolean(r.matchScenario ?? ext.match_scenario),
    matchCreatorNotes: Boolean(r.matchCreatorNotes ?? ext.match_creator_notes),
    delayUntilRecursion: Number.isFinite(Number(r.delayUntilRecursion ?? ext.delay_until_recursion))
      ? Number(r.delayUntilRecursion ?? ext.delay_until_recursion)
      : 0,
    probability: Number.isFinite(Number(r.probability ?? ext.probability))
      ? Number(r.probability ?? ext.probability)
      : 100,
    useProbability: r.useProbability !== undefined ? Boolean(r.useProbability) : true,
    depth,
    outletName: String(r.outletName ?? ''),
    group: String(r.group ?? ext.group ?? ''),
    groupOverride: Boolean(r.groupOverride ?? ext.group_override),
    groupWeight: Number.isFinite(Number(r.groupWeight ?? ext.group_weight))
      ? Number(r.groupWeight ?? ext.group_weight)
      : 100,
    scanDepth: r.scanDepth ?? ext.scan_depth ?? null,
    caseSensitive: r.caseSensitive ?? r.case_sensitive ?? null,
    matchWholeWords: r.matchWholeWords ?? ext.match_whole_words ?? null,
    useGroupScoring: r.useGroupScoring ?? ext.use_group_scoring ?? null,
    automationId: String(r.automationId ?? ext.automation_id ?? ''),
    role,
    sticky: r.sticky ?? ext.sticky ?? null,
    cooldown: r.cooldown ?? ext.cooldown ?? null,
    delay: r.delay ?? ext.delay ?? null,
    triggers: Array.isArray(r.triggers) ? [...r.triggers] : [],
    extensions: deepClone(ext),
  };
}

function ensureValidWorldbookObject(rawObj) {
  const entriesOut = {};
  const rawEntries =
    rawObj?.entries ??
    rawObj?.data?.character_book?.entries ??
    rawObj?.character_book?.entries ??
    {};

  const usedUids = new Set();
  const allocUid = (preferred) => {
    if (Number.isInteger(preferred) && preferred >= 0 && !usedUids.has(preferred)) {
      usedUids.add(preferred);
      return preferred;
    }
    let u = 0;
    while (usedUids.has(u)) u += 1;
    usedUids.add(u);
    return u;
  };

  if (Array.isArray(rawEntries)) {
    rawEntries.forEach((item, idx) => {
      const norm = normalizeSingleWorldbookEntry(item, idx);
      const uid = allocUid(norm.uid);
      norm.uid = uid;
      entriesOut[String(uid)] = norm;
    });
  } else if (rawEntries && typeof rawEntries === 'object') {
    Object.entries(rawEntries).forEach(([k, item], idx) => {
      const fallback = Number.isInteger(Number(k)) && Number(k) >= 0 ? Number(k) : idx;
      const norm = normalizeSingleWorldbookEntry(item, fallback);
      const uid = allocUid(norm.uid);
      norm.uid = uid;
      entriesOut[String(uid)] = norm;
    });
  }

  return { entries: entriesOut };
}

function extractWorldbookInspectItems(worldData) {
  const norm = ensureValidWorldbookObject(worldData || {});
  return Object.values(norm.entries)
    .sort((a, b) => Number(a.order ?? 100) - Number(b.order ?? 100) || a.uid - b.uid)
    .map((entry) => ({
      uid: entry.uid,
      title: String(entry.comment || entry.key?.[0] || `条目 #${entry.uid}`),
      comment: String(entry.comment || ''),
      keys: Array.isArray(entry.key) ? entry.key : [],
      secondaryKeys: Array.isArray(entry.keysecondary) ? entry.keysecondary : [],
      content: String(entry.content || ''),
      charCount: String(entry.content || '').length,
      constant: Boolean(entry.constant),
      enabled: !entry.disable,
      position: Number(entry.position ?? 0),
      depth: Number(entry.depth ?? 4),
      order: Number(entry.order ?? 100),
      role: Number(entry.role ?? 0),
      raw: entry,
    }));
}

function stripProvenanceTitlePrefix(title) {
  return String(title || '')
    .replace(/^\[来自:[^\]]+\]\s*/u, '')
    .trim();
}

function analyzeWorldbookCollisions(selectedSourceEntries, targetWorldData) {
  const targetItems = extractWorldbookInspectItems(targetWorldData);
  const targetTitleMap = new Map();
  const targetKeySet = new Set();

  for (const t of targetItems) {
    const cleanTitle = stripProvenanceTitlePrefix(t.comment).toLowerCase();
    if (cleanTitle) {
      targetTitleMap.set(cleanTitle, t);
    }
    for (const k of t.keys) {
      const ck = k.trim().toLowerCase();
      if (ck) targetKeySet.add(ck);
    }
  }

  const byUid = new Map();
  let sameTitleCount = 0;
  let overlappingKeyCount = 0;

  for (const src of selectedSourceEntries) {
    const cleanTitle = stripProvenanceTitlePrefix(src.comment).toLowerCase();
    const sameTitleTarget = cleanTitle ? targetTitleMap.get(cleanTitle) || null : null;
    const overlapKeys = (src.keys || []).filter((k) => targetKeySet.has(k.trim().toLowerCase()));

    if (sameTitleTarget) sameTitleCount += 1;
    if (overlapKeys.length > 0) overlappingKeyCount += 1;

    byUid.set(src.uid, {
      sameTitle: Boolean(sameTitleTarget),
      sameTitleUid: sameTitleTarget?.uid ?? null,
      overlapKeys,
    });
  }

  return {
    sameTitleCount,
    overlappingKeyCount,
    byUid,
  };
}

function stitchEntriesIntoWorldbookData(
  baseWorldData,
  selectedEntries,
  {
    conflictStrategy = 'coexist',
    sourceName = '',
    addSourcePrefix = false,
    batchId = '',
  } = {}
) {
  const nextWorld = ensureValidWorldbookObject(deepClone(baseWorldData || { entries: {} }));
  const usedUids = new Set(
    Object.values(nextWorld.entries).map((e) => Number(e.uid)).filter(Number.isInteger)
  );
  const allocNextUid = () => {
    let u = 0;
    while (usedUids.has(u) || Object.hasOwn(nextWorld.entries, String(u))) {
      u += 1;
    }
    usedUids.add(u);
    return u;
  };

  const existingByTitle = new Map();
  for (const e of Object.values(nextWorld.entries)) {
    const ct = stripProvenanceTitlePrefix(e.comment).toLowerCase();
    if (ct && !existingByTitle.has(ct)) {
      existingByTitle.set(ct, e);
    }
  }

  const createdUids = [];
  const createdNames = [];
  let skippedCount = 0;
  let overwrittenCount = 0;
  const cleanSource = String(sourceName || '外部世界书').trim();

  for (const src of selectedEntries) {
    const rawEntry = deepClone(src.raw || src);
    const baseTitle = String(rawEntry.comment || src.title || '').trim();
    const normTitle = stripProvenanceTitlePrefix(baseTitle).toLowerCase();
    const matchedTarget = normTitle ? existingByTitle.get(normTitle) : null;

    if (matchedTarget && conflictStrategy === 'skip_same_title') {
      skippedCount += 1;
      continue;
    }

    const prefix = addSourcePrefix && cleanSource ? `[来自:${cleanSource}] ` : '';
    const finalComment = baseTitle.startsWith('[来自:') ? baseTitle : `${prefix}${baseTitle}`;

    if (matchedTarget && conflictStrategy === 'overwrite_same_title') {
      const keepUid = matchedTarget.uid;
      const updated = normalizeSingleWorldbookEntry(
        {
          ...rawEntry,
          uid: keepUid,
          comment: finalComment,
        },
        keepUid
      );
      updated.extensions = {
        ...(updated.extensions || {}),
        st_prompt_stitcher: { batchId, sourceName: cleanSource },
      };
      nextWorld.entries[String(keepUid)] = updated;
      overwrittenCount += 1;
      createdUids.push(keepUid);
      createdNames.push(finalComment || `条目 #${keepUid}`);
      continue;
    }

    const newUid = allocNextUid();
    const freshEntry = normalizeSingleWorldbookEntry(
      {
        ...rawEntry,
        uid: newUid,
        comment: finalComment,
      },
      newUid
    );
    freshEntry.extensions = {
      ...(freshEntry.extensions || {}),
      st_prompt_stitcher: { batchId, sourceName: cleanSource },
    };
    nextWorld.entries[String(newUid)] = freshEntry;
    createdUids.push(newUid);
    createdNames.push(finalComment || `条目 #${newUid}`);
  }

  return {
    nextWorld,
    createdUids,
    createdNames,
    skippedCount,
    overwrittenCount,
  };
}

function unstitchBatchFromWorldbookData(worldData, uidsToRemove, batchId = '') {
  const uidSet = new Set(
    (uidsToRemove || []).map((u) => Number(u)).filter((n) => Number.isInteger(n))
  );
  const nextWorld = ensureValidWorldbookObject(deepClone(worldData || { entries: {} }));
  let removedCount = 0;

  for (const [k, entry] of Object.entries(nextWorld.entries)) {
    const matchUid = uidSet.has(Number(entry?.uid));
    const matchExtBatch =
      Boolean(batchId) && entry?.extensions?.st_prompt_stitcher?.batchId === batchId;
    if (matchUid || matchExtBatch) {
      delete nextWorld.entries[k];
      removedCount += 1;
    }
  }

  return { nextWorld, removedCount };
}

/* ============================================================================
 * 双向互转映射算法（预设 <-> 世界书）
 * ========================================================================== */

function convertPresetModulesToWorldbookEntries(
  presetModules,
  {
    triggerMode = 'constant',
    defaultKeyword = '',
    positionMode = 'auto',
    customDepth = 4,
  } = {}
) {
  return presetModules.map((mod, idx) => {
    const isConstant = triggerMode !== 'keyword';
    const rawTitle = String(mod.name || mod.identifier || `预设模块_${idx + 1}`).trim();
    const keys = isConstant
      ? []
      : normalizeStringArray(defaultKeyword || rawTitle);

    let position = 1; // 默认角色定义后
    let depth = Number.isFinite(Number(customDepth)) ? Number(customDepth) : 4;

    if (positionMode === 'auto') {
      if (Number(mod.injectionPosition) === 1) {
        position = 4; // @D 深度注入
        depth = Number.isFinite(Number(mod.injectionDepth)) ? Number(mod.injectionDepth) : depth;
      } else {
        position = 1;
      }
    } else {
      position = Number(positionMode);
    }

    const wbRole = PRESET_ROLE_TO_WB[String(mod.role || 'system').toLowerCase()] ?? 0;

    return {
      uid: idx,
      title: rawTitle,
      comment: rawTitle,
      keys,
      raw: normalizeSingleWorldbookEntry(
        {
          uid: idx,
          comment: rawTitle,
          key: keys,
          content: String(mod.content ?? ''),
          constant: isConstant,
          disable: false,
          position,
          depth,
          role: wbRole,
          order: 100 + idx,
        },
        idx
      ),
    };
  });
}

function convertWorldbookEntriesToPresetModules(
  wbEntries,
  { positionMode = 'auto', customDepth = 4 } = {}
) {
  return wbEntries.map((entry, idx) => {
    const role = WB_ROLE_TO_PRESET[Number(entry.role ?? 0)] || 'system';
    let injectionPosition = 0;
    let injectionDepth = Number.isFinite(Number(customDepth)) ? Number(customDepth) : 4;

    if (positionMode === 'auto') {
      if (Number(entry.position) === 4) {
        injectionPosition = 1;
        injectionDepth = Number.isFinite(Number(entry.depth)) ? Number(entry.depth) : injectionDepth;
      } else {
        injectionPosition = 0;
      }
    } else if (positionMode === 'depth') {
      injectionPosition = 1;
    } else {
      injectionPosition = 0;
    }

    return {
      identifier: `conv_wb_${entry.uid}_${idx}`,
      name: String(entry.comment || entry.title || `世界书条目_${idx + 1}`).trim(),
      role,
      content: String(entry.content ?? ''),
      enabled: entry.enabled !== false,
      injectionPosition,
      injectionDepth,
      injectionOrder: Number.isFinite(Number(entry.order)) ? Number(entry.order) : 100,
      forbidOverrides: false,
      raw: {},
    };
  });
}

/* ============================================================================
 * 外部本地 JSON 免导入智能识别器
 * ========================================================================== */

function parseExternalJsonPayload(fileName, rawText) {
  const parsed = JSON.parse(String(rawText || '').replace(/^\uFEFF/, ''));
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('JSON 顶层不是有效对象');
  }

  const baseTitle = String(fileName || '外部文件.json').replace(/\.json$/i, '').trim() || '外部文件';

  // 1. 识别角色卡 V2/V3 JSON 内嵌世界书 (data.character_book 或 character_book)
  const charBook = parsed?.data?.character_book || parsed?.character_book;
  if (charBook && (Array.isArray(charBook.entries) || (charBook.entries && typeof charBook.entries === 'object'))) {
    const charName = String(parsed?.data?.name || parsed?.name || baseTitle).trim();
    const worldData = ensureValidWorldbookObject({ entries: charBook.entries });
    return {
      kind: 'worldbook',
      subKind: 'character_book',
      sourceTitle: `${charName} (角色卡内嵌书)`,
      worldData,
    };
  }

  // 2. 识别标准世界书 JSON ({ entries: ... })
  if (parsed.entries && (Array.isArray(parsed.entries) || typeof parsed.entries === 'object')) {
    const worldData = ensureValidWorldbookObject(parsed);
    return {
      kind: 'worldbook',
      subKind: 'worldbook',
      sourceTitle: baseTitle,
      worldData,
    };
  }

  // 3. 识别 Chat Completion 预设 JSON ({ prompts: [...] })
  if (Array.isArray(parsed.prompts)) {
    const presetData = ensureValidOpenAiPresetStructure(parsed);
    return {
      kind: 'preset',
      subKind: 'openai_preset',
      sourceTitle: baseTitle,
      presetData,
    };
  }

  throw new Error('未识别的 JSON 结构：仅支持 Chat Completion 预设、世界书或带内嵌世界书的角色卡 JSON');
}

/* ============================================================================
 * 来源批次台账（Provenance Ledger）记录与继承
 * ========================================================================== */

function getPresetBatches(presetName) {
  if (!presetName) return [];
  const settings = getSettings();
  const list = settings.ledger.presets[presetName];
  return Array.isArray(list) ? list : [];
}

function recordPresetStitchBatch({
  basePresetName,
  savedPresetName,
  sourceName,
  sourceKind,
  createdIds,
  createdNames,
  finalPresetData,
}) {
  const settings = getSettings();
  const allValidIds = new Set(
    (finalPresetData?.prompts || []).map((p) => String(p?.identifier || ''))
  );

  // 若是另存为新预设，自动继承原底板仍在生效的历史来源批次，方便跨版本随时拆回
  let inherited = [];
  if (basePresetName && basePresetName !== savedPresetName) {
    const prevList = settings.ledger.presets[basePresetName] || [];
    inherited = deepClone(prevList)
      .map((b) => ({
        ...b,
        itemIds: (b.itemIds || []).filter((id) => allValidIds.has(id)),
      }))
      .filter((b) => b.itemIds.length > 0);
  } else {
    inherited = (settings.ledger.presets[savedPresetName] || [])
      .map((b) => ({
        ...b,
        itemIds: (b.itemIds || []).filter((id) => allValidIds.has(id)),
      }))
      .filter((b) => b.itemIds.length > 0);
  }

  const batchId = `pbatch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  inherited.unshift({
    batchId,
    sourceName: String(sourceName || '外部预设'),
    sourceKind: String(sourceKind || 'preset'),
    stitchedAt: new Date().toISOString(),
    itemIds: [...createdIds],
    itemNames: [...createdNames],
  });

  settings.ledger.presets[savedPresetName] = inherited;
  saveSettings();
  return batchId;
}

function removePresetBatchRecord(presetName, batchId) {
  const settings = getSettings();
  const cur = settings.ledger.presets[presetName];
  if (!Array.isArray(cur)) return;
  settings.ledger.presets[presetName] = cur.filter((b) => b.batchId !== batchId);
  saveSettings();
}

function getWorldbookBatches(bookName) {
  if (!bookName || bookName === '__NEW_BLANK__') return [];
  const settings = getSettings();
  const list = settings.ledger.worldbooks[bookName];
  return Array.isArray(list) ? list : [];
}

function recordWorldbookStitchBatch({
  baseBookName,
  savedBookName,
  sourceName,
  sourceKind,
  batchId,
  createdUids,
  createdNames,
  finalWorldData,
}) {
  const settings = getSettings();
  const validUidSet = new Set(
    Object.values(finalWorldData?.entries || {}).map((e) => Number(e.uid))
  );

  let inherited = [];
  if (baseBookName && baseBookName !== '__NEW_BLANK__' && baseBookName !== savedBookName) {
    const prevList = settings.ledger.worldbooks[baseBookName] || [];
    inherited = deepClone(prevList)
      .map((b) => ({
        ...b,
        uids: (b.uids || []).filter((u) => validUidSet.has(Number(u))),
      }))
      .filter((b) => b.uids.length > 0);
  } else {
    inherited = (settings.ledger.worldbooks[savedBookName] || [])
      .map((b) => ({
        ...b,
        uids: (b.uids || []).filter((u) => validUidSet.has(Number(u))),
      }))
      .filter((b) => b.uids.length > 0);
  }

  inherited.unshift({
    batchId,
    sourceName: String(sourceName || '外部世界书'),
    sourceKind: String(sourceKind || 'worldbook'),
    stitchedAt: new Date().toISOString(),
    uids: [...createdUids],
    itemNames: [...createdNames],
  });

  settings.ledger.worldbooks[savedBookName] = inherited;
  saveSettings();
}

function removeWorldbookBatchRecord(bookName, batchId) {
  const settings = getSettings();
  const cur = settings.ledger.worldbooks[bookName];
  if (!Array.isArray(cur)) return;
  settings.ledger.worldbooks[bookName] = cur.filter((b) => b.batchId !== batchId);
  saveSettings();
}

/* ============================================================================
 * 同源版本检查与一键更新器
 * ========================================================================== */

async function checkExtensionUpdateStatus({ manual = false } = {}) {
  if (state.isCheckingUpdate) return false;
  if (!manual) {
    try {
      const lastTs = Number(sessionStorage.getItem(SESSION_UPDATE_TS_KEY) || '0');
      if (Date.now() - lastTs < UPDATE_CHECK_COOLDOWN_MS) {
        if (sessionStorage.getItem(SESSION_HAS_UPDATE_KEY) === '1') {
          state.updateAvailable = true;
          renderSettingsUpdateBanner();
          if (state.modalOpen) renderWorkbenchModal();
        }
        return state.updateAvailable;
      }
    } catch (_e) {}
  }

  state.isCheckingUpdate = true;
  renderSettingsUpdateBanner();

  try {
    const headers = getRequestHeadersJson();
    let extType = 'local';
    try {
      const discResp = await fetch('/api/extensions/discover');
      if (discResp.ok) {
        const list = await discResp.json();
        if (Array.isArray(list)) {
          const found = list.find(
            (x) =>
              String(x?.name || '') === EXTENSION_FOLDER ||
              String(x?.name || '').endsWith(`/${MODULE_ID}`) ||
              String(x?.name || '') === MODULE_ID
          );
          if (found?.type) extType = found.type;
        }
      }
    } catch (_e) {}

    const isGlobal = extType === 'global';
    state.updateScopeGlobal = isGlobal;

    const verResp = await fetch('/api/extensions/version', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        extensionName: EXTENSION_FOLDER,
        global: isGlobal,
      }),
    });

    if (!verResp.ok) {
      if (manual) {
        notifyToast('info', '当前扩展目录为本地开发目录（非 Git 克隆），无需在线检查更新。');
      }
      return false;
    }

    const verInfo = await verResp.json();
    try {
      sessionStorage.setItem(SESSION_UPDATE_TS_KEY, String(Date.now()));
    } catch (_e) {}

    const upToDate = verInfo?.isUpToDate !== false;
    state.updateAvailable = !upToDate;

    try {
      sessionStorage.setItem(SESSION_HAS_UPDATE_KEY, state.updateAvailable ? '1' : '0');
    } catch (_e) {}

    if (state.updateAvailable) {
      state.updateDismissedThisSession = false;
      if (manual || !state.hasShownAutoUpdateToast) {
        state.hasShownAutoUpdateToast = true;
        notifyToast('info', '检测到《预设与世界书缝合管理》有新版本，可在工作台顶部一键更新！');
      }
    } else if (manual) {
      notifyToast('success', `当前已是最新版本 (v${CURRENT_EXT_VERSION})。`);
    }

    return state.updateAvailable;
  } catch (err) {
    if (manual) {
      notifyToast('warning', `检查更新未完成：${err?.message || err}`);
    }
    return false;
  } finally {
    state.isCheckingUpdate = false;
    renderSettingsUpdateBanner();
    if (state.modalOpen) renderWorkbenchModal();
  }
}

async function performExtensionSelfUpdate() {
  if (state.isUpdatingExtension) return;
  state.isUpdatingExtension = true;
  renderSettingsUpdateBanner();
  if (state.modalOpen) renderWorkbenchModal();

  try {
    const resp = await fetch('/api/extensions/update', {
      method: 'POST',
      headers: getRequestHeadersJson(),
      body: JSON.stringify({
        extensionName: EXTENSION_FOLDER,
        global: state.updateScopeGlobal,
      }),
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    try {
      sessionStorage.removeItem(SESSION_HAS_UPDATE_KEY);
      sessionStorage.removeItem(SESSION_UPDATE_TS_KEY);
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch (_e) {}

    notifyToast('success', '扩展更新成功，即将自动刷新页面生效…');
    setTimeout(() => {
      window.location.reload();
    }, 900);
  } catch (err) {
    state.isUpdatingExtension = false;
    notifyToast('error', `自动更新失败：${err?.message || err}`);
    renderSettingsUpdateBanner();
    if (state.modalOpen) renderWorkbenchModal();
  }
}

/* ============================================================================
 * 工作台状态对齐与数据获取辅助
 * ========================================================================== */

function getExternalPresets() {
  return [...state.externalFiles.values()].filter((f) => f.kind === 'preset');
}

function getExternalWorldbooks() {
  return [...state.externalFiles.values()].filter((f) => f.kind === 'worldbook');
}

function syncDefaultSelections() {
  refreshHostPresetNames();
  refreshHostWorldbookNames();

  const activePreset = getActiveOpenAiPresetName();
  const extPresets = getExternalPresets();
  const extWbs = getExternalWorldbooks();

  // Preset source
  if (state.presetSourceType === 'host') {
    if (!state.presetSourceKey || !state.hostPresetNames.includes(state.presetSourceKey)) {
      state.presetSourceKey = activePreset || state.hostPresetNames[0] || '';
    }
  } else if (state.presetSourceType === 'external') {
    if (!state.presetSourceKey || !state.externalFiles.has(state.presetSourceKey)) {
      state.presetSourceKey = extPresets[0]?.id || '';
    }
  }

  // Preset target
  if (!state.presetTargetName || !state.hostPresetNames.includes(state.presetTargetName)) {
    state.presetTargetName = activePreset || state.hostPresetNames[0] || '';
    state.presetNewNameDirty = false;
  }
  if (!state.presetNewNameDirty) {
    const stem = state.presetTargetName || '默认预设';
    state.presetNewName = `${stem}_缝合版`;
  }

  // Worldbook source
  if (state.wbSourceType === 'host') {
    if (!state.wbSourceKey || !state.hostWorldbookNames.includes(state.wbSourceKey)) {
      state.wbSourceKey = state.hostWorldbookNames[0] || '';
    }
  } else if (state.wbSourceType === 'external') {
    if (!state.wbSourceKey || !state.externalFiles.has(state.wbSourceKey)) {
      state.wbSourceKey = extWbs[0]?.id || '';
    }
  }

  // Worldbook target
  if (
    state.wbTargetName !== '__NEW_BLANK__' &&
    !state.hostWorldbookNames.includes(state.wbTargetName)
  ) {
    state.wbTargetName = state.hostWorldbookNames[0] || '__NEW_BLANK__';
    state.wbNewNameDirty = false;
  }
  if (state.wbTargetName === '__NEW_BLANK__' && state.wbSaveMode === 'overwrite') {
    state.wbSaveMode = 'save_as';
  }
  if (!state.wbNewNameDirty) {
    if (state.wbTargetName && state.wbTargetName !== '__NEW_BLANK__') {
      state.wbNewName = `${state.wbTargetName}_缝合版`;
    } else {
      const srcTitle = getActiveWorldbookSourceTitle() || '新建世界书';
      state.wbNewName = `${srcTitle}_整理版`;
    }
  }

  // Convert -> Worldbook target
  if (!state.convToWbTargetName || !state.hostWorldbookNames.includes(state.convToWbTargetName)) {
    state.convToWbTargetName = state.hostWorldbookNames[0] || '';
  }
  if (!state.convToWbNewNameDirty) {
    const pTitle = getActivePresetSourceTitle() || '预设模块';
    state.convToWbNewName = `${pTitle}_提取世界书`;
  }
}

function getActivePresetSourceData() {
  if (state.presetSourceType === 'external') {
    return state.externalFiles.get(state.presetSourceKey)?.presetData || null;
  }
  if (!state.presetSourceKey) return null;
  return readHostOpenAiPreset(state.presetSourceKey);
}

function getActivePresetSourceTitle() {
  if (state.presetSourceType === 'external') {
    return state.externalFiles.get(state.presetSourceKey)?.sourceTitle || '';
  }
  return state.presetSourceKey || '';
}

function getActiveWorldbookSourceDataSync() {
  if (state.wbSourceType === 'external') {
    return state.externalFiles.get(state.wbSourceKey)?.worldData || null;
  }
  if (!state.wbSourceKey) return null;
  return state.loadedHostWorldbooks.get(state.wbSourceKey) || null;
}

function getActiveWorldbookSourceTitle() {
  if (state.wbSourceType === 'external') {
    return state.externalFiles.get(state.wbSourceKey)?.sourceTitle || '';
  }
  return state.wbSourceKey || '';
}

async function ensureActiveWorldbooksHydrated() {
  const tasks = [];
  if (state.presetSourceType === 'host' && state.presetSourceKey) {
    tasks.push(hydrateHostOpenAiPresetIfNeeded(state.presetSourceKey));
  }
  if (state.presetTargetName) {
    tasks.push(hydrateHostOpenAiPresetIfNeeded(state.presetTargetName));
  }
  if (state.wbSourceType === 'host' && state.wbSourceKey && !state.loadedHostWorldbooks.has(state.wbSourceKey)) {
    tasks.push(readHostWorldbook(state.wbSourceKey).catch((e) => console.warn(e)));
  }
  if (
    state.wbTargetName &&
    state.wbTargetName !== '__NEW_BLANK__' &&
    !state.loadedHostWorldbooks.has(state.wbTargetName)
  ) {
    tasks.push(readHostWorldbook(state.wbTargetName).catch((e) => console.warn(e)));
  }
  if (
    state.convToWbTargetName &&
    !state.loadedHostWorldbooks.has(state.convToWbTargetName)
  ) {
    tasks.push(readHostWorldbook(state.convToWbTargetName).catch((e) => console.warn(e)));
  }
  if (tasks.length > 0) {
    await Promise.all(tasks);
  }
}

function getFilteredPresetSourceItems() {
  const srcData = getActivePresetSourceData();
  const allItems = extractPresetInspectItems(srcData);
  const q = state.presetSourceSearch.trim().toLowerCase();

  return allItems.filter((item) => {
    if (state.presetSourceFilter === 'custom') {
      if (item.isBuiltin) return false;
    } else if (state.presetSourceFilter === 'with_builtin') {
      if (item.isPureMarker) return false;
      if (item.isBuiltin && !item.content.trim()) return false;
    } else if (state.presetSourceFilter === 'enabled') {
      if (item.isPureMarker || !item.enabled) return false;
    }
    if (q) {
      const hay = `${item.name}\n${item.identifier}\n${item.content}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function getCheckedPresetModulesInOrder() {
  const srcData = getActivePresetSourceData();
  const allItems = extractPresetInspectItems(srcData);
  return allItems.filter(
    (item) => !item.isPureMarker && state.selectedPresetItemIds.has(item.identifier)
  );
}

function getFilteredWorldbookSourceItems() {
  const srcData = getActiveWorldbookSourceDataSync();
  const allItems = extractWorldbookInspectItems(srcData);
  const q = state.wbSourceSearch.trim().toLowerCase();

  return allItems.filter((item) => {
    if (state.wbSourceFilter === 'constant' && !item.constant) return false;
    if (state.wbSourceFilter === 'keyword' && item.constant) return false;
    if (state.wbSourceFilter === 'enabled' && !item.enabled) return false;
    if (q) {
      const hay = `${item.title}\n${item.keys.join(' ')}\n${item.content}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function getCheckedWorldbookEntriesInOrder() {
  const srcData = getActiveWorldbookSourceDataSync();
  const allItems = extractWorldbookInspectItems(srcData);
  return allItems.filter((item) => state.selectedWbItemUids.has(item.uid));
}

/* ============================================================================
 * UI 渲染层：预设源、世界书源、目标底板与批次拆线
 * ========================================================================== */

function formatShortTime(isoStr) {
  if (!isoStr) return '';
  try {
    const d = new Date(isoStr);
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch (_e) {
    return '';
  }
}

function renderPresetSourcePaneHtml({ forConvert = false } = {}) {
  const extPresets = getExternalPresets();
  const visibleItems = getFilteredPresetSourceItems();
  const checkedItems = getCheckedPresetModulesInOrder();
  const totalChars = checkedItems.reduce((acc, x) => acc + x.charCount, 0);

  const sourceSelectOptions =
    state.presetSourceType === 'host'
      ? state.hostPresetNames.length > 0
        ? state.hostPresetNames
            .map(
              (n) =>
                `<option value="${escapeAttr(n)}" ${n === state.presetSourceKey ? 'selected' : ''}>${escapeHtml(n)}${n === getActiveOpenAiPresetName() ? ' (当前使用)' : ''}</option>`
            )
            .join('')
        : `<option value="">（暂无可用 OpenAI 预设）</option>`
      : extPresets.length > 0
        ? extPresets
            .map(
              (f) =>
                `<option value="${escapeAttr(f.id)}" ${f.id === state.presetSourceKey ? 'selected' : ''}>📄 ${escapeHtml(f.sourceTitle)}</option>`
            )
            .join('')
        : `<option value="">（请点击右侧按钮选择本地预设 JSON）</option>`;

  const filterChips = [
    { id: 'custom', label: '自定义模块' },
    { id: 'with_builtin', label: '含内置非空项' },
    { id: 'enabled', label: '仅已启用' },
    { id: 'all', label: '全部项' },
  ]
    .map(
      (f) =>
        `<button type="button" class="st-ps-chip ${state.presetSourceFilter === f.id ? 'is-active' : ''}" data-action="set-preset-filter" data-filter="${f.id}">${escapeHtml(f.label)}</button>`
    )
    .join('');

  const listHtml =
    visibleItems.length === 0
      ? `<div class="st-ps-empty-box">
          <i class="fa-regular fa-folder-open"></i>
          <div>${
            state.presetSourceType === 'external' && extPresets.length === 0
              ? '点击上方「打开外部 JSON」即可免导入拆解下载好的预设文件'
              : '当前筛选条件下没有匹配的预设模块（可切到「含内置非空项」查看写在 Main/破限槽里的内容）'
          }</div>
        </div>`
      : visibleItems
          .map((item) => {
            const isChecked = state.selectedPresetItemIds.has(item.identifier);
            const isExpanded = state.expandedPresetPreviewIds.has(item.identifier);
            const roleUpper = item.role.toUpperCase();
            const posBadge =
              item.injectionPosition === 1
                ? `<span class="st-ps-badge is-depth">@D 深度 ${item.injectionDepth}</span>`
                : `<span class="st-ps-badge is-rel">相对顺序</span>`;
            const kindBadge = item.isPureMarker
              ? `<span class="st-ps-badge is-marker">系统槽位路标</span>`
              : item.isBuiltin
                ? `<span class="st-ps-badge is-builtin">内置槽·缝入转独立块</span>`
                : '';
            const enableBadge = item.isPureMarker
              ? ''
              : item.enabled
                ? `<span class="st-ps-badge is-on">原已启用</span>`
                : `<span class="st-ps-badge is-off">原未启用</span>`;

            return `
              <div class="st-ps-item-card ${isChecked ? 'is-selected' : ''} ${item.isPureMarker ? 'is-disabled-marker' : ''}" data-preset-item-id="${escapeAttr(item.identifier)}">
                <div class="st-ps-item-main" data-action="${item.isPureMarker ? '' : 'toggle-preset-item'}" data-item-id="${escapeAttr(item.identifier)}">
                  <input type="checkbox" class="st-ps-checkbox" ${isChecked ? 'checked' : ''} ${item.isPureMarker ? 'disabled' : ''} tabindex="-1" />
                  <div class="st-ps-item-info">
                    <div class="st-ps-item-title-row">
                      <span class="st-ps-item-title">${escapeHtml(item.name)}</span>
                      <span class="st-ps-badge is-role-${escapeAttr(item.role)}">${escapeHtml(roleUpper)}</span>
                      ${posBadge}
                      ${enableBadge}
                      ${kindBadge}
                    </div>
                    <div class="st-ps-item-sub">
                      <span>${item.isPureMarker ? '宿主动态填充槽位（不可拆作独立文本模块）' : `${item.charCount} 字 · ${escapeHtml(item.content.replace(/\s+/g, ' ').slice(0, 68) || '（空内容）')}${item.content.length > 68 ? '…' : ''}`}</span>
                    </div>
                  </div>
                  ${
                    item.isPureMarker
                      ? ''
                      : `<button type="button" class="menu_button interactable st-ps-mini-btn" data-action="toggle-preset-preview" data-item-id="${escapeAttr(item.identifier)}">${isExpanded ? '收起' : '预览'}</button>`
                  }
                </div>
                ${
                  isExpanded
                    ? `<pre class="st-ps-preview-code">${escapeHtml(item.content || '（内容为空）')}</pre>`
                    : ''
                }
              </div>
            `;
          })
          .join('');

  return `
    <div class="st-ps-pane-card">
      <div class="st-ps-pane-header">
        <div class="st-ps-step-title">① 挑选预设模块素材${forConvert ? '（准备转为世界书）' : ''}</div>
        <div class="st-ps-source-tabs">
          <button type="button" class="st-ps-seg-btn ${state.presetSourceType === 'host' ? 'is-active' : ''}" data-action="set-preset-source-type" data-src-type="host">酒馆已有预设</button>
          <button type="button" class="st-ps-seg-btn ${state.presetSourceType === 'external' ? 'is-active' : ''}" data-action="set-preset-source-type" data-src-type="external">外部 JSON (${extPresets.length})</button>
          <button type="button" class="menu_button interactable st-ps-upload-btn" data-action="open-external-json" data-expect="preset" title="免导入直接解析本地预设 JSON 文件">
            <i class="fa-solid fa-folder-open"></i>
            <span>打开外部 JSON</span>
          </button>
        </div>
      </div>

      <div class="st-ps-source-row">
        <select class="text_pole st-ps-select" data-change="preset-source-select">
          ${sourceSelectOptions}
        </select>
        <button type="button" class="menu_button interactable st-ps-icon-btn" data-action="download-active-preset-source" title="导出当前源预设 JSON">
          <i class="fa-solid fa-download"></i>
        </button>
      </div>

      <div class="st-ps-toolbar-row">
        <input type="search" class="text_pole st-ps-search-input" placeholder="搜索模块标题或提示词正文…" value="${escapeAttr(state.presetSourceSearch)}" data-input="preset-source-search" />
        <div class="st-ps-chip-group">${filterChips}</div>
      </div>

      <div class="st-ps-batch-bar">
        <div class="st-ps-batch-btns">
          <button type="button" class="menu_button interactable st-ps-mini-btn" data-action="select-all-visible-preset">全选可见</button>
          <button type="button" class="menu_button interactable st-ps-mini-btn" data-action="clear-selected-preset">清空勾选</button>
        </div>
        <div class="st-ps-selection-stat">
          已选 <b>${checkedItems.length}</b> 项 · 共 <b>${totalChars}</b> 字（支持 Shift 连选）
        </div>
      </div>

      <div class="st-ps-scroll-list">
        ${listHtml}
      </div>
    </div>
  `;
}

function renderWorldbookSourcePaneHtml({ forConvert = false } = {}) {
  const extWbs = getExternalWorldbooks();
  const visibleItems = getFilteredWorldbookSourceItems();
  const checkedItems = getCheckedWorldbookEntriesInOrder();
  const totalChars = checkedItems.reduce((acc, x) => acc + x.charCount, 0);

  // 仅在缝世界书模式下实时计算与目标底板的撞车冲突
  const targetWbData =
    !forConvert && state.wbTargetName && state.wbTargetName !== '__NEW_BLANK__'
      ? state.loadedHostWorldbooks.get(state.wbTargetName) || { entries: {} }
      : { entries: {} };
  const collisionInfo = !forConvert
    ? analyzeWorldbookCollisions(visibleItems, targetWbData)
    : { byUid: new Map() };

  const sourceSelectOptions =
    state.wbSourceType === 'host'
      ? state.hostWorldbookNames.length > 0
        ? state.hostWorldbookNames
            .map(
              (n) =>
                `<option value="${escapeAttr(n)}" ${n === state.wbSourceKey ? 'selected' : ''}>📚 ${escapeHtml(n)}</option>`
            )
            .join('')
        : `<option value="">（酒馆内暂无世界书，可打开外部 JSON）</option>`
      : extWbs.length > 0
        ? extWbs
            .map(
              (f) =>
                `<option value="${escapeAttr(f.id)}" ${f.id === state.wbSourceKey ? 'selected' : ''}>📄 ${escapeHtml(f.sourceTitle)}</option>`
            )
            .join('')
        : `<option value="">（请点击右侧按钮选择本地世界书/角色卡 JSON）</option>`;

  const filterChips = [
    { id: 'all', label: '全部条目' },
    { id: 'constant', label: '🔵 常驻蓝灯' },
    { id: 'keyword', label: '🟢 关键词绿灯' },
    { id: 'enabled', label: '仅已启用' },
  ]
    .map(
      (f) =>
        `<button type="button" class="st-ps-chip ${state.wbSourceFilter === f.id ? 'is-active' : ''}" data-action="set-wb-filter" data-filter="${f.id}">${escapeHtml(f.label)}</button>`
    )
    .join('');

  const listHtml =
    visibleItems.length === 0
      ? `<div class="st-ps-empty-box">
          <i class="fa-solid fa-book-open"></i>
          <div>${
            state.wbSourceType === 'external' && extWbs.length === 0
              ? '点击上方「打开外部 JSON」可直接拆解本地世界书或角色卡 JSON 内嵌世界书'
              : '当前筛选条件下没有匹配的世界书条目'
          }</div>
        </div>`
      : visibleItems
          .map((item) => {
            const isChecked = state.selectedWbItemUids.has(item.uid);
            const isExpanded = state.expandedWbPreviewUids.has(item.uid);
            const col = collisionInfo.byUid.get(item.uid);
            const posText =
              item.position === 4
                ? `@D 深度 ${item.depth}`
                : WB_POSITION_LABELS[item.position] || '角色前';

            return `
              <div class="st-ps-item-card ${isChecked ? 'is-selected' : ''}" data-wb-uid="${item.uid}">
                <div class="st-ps-item-main" data-action="toggle-wb-item" data-uid="${item.uid}">
                  <input type="checkbox" class="st-ps-checkbox" ${isChecked ? 'checked' : ''} tabindex="-1" />
                  <div class="st-ps-item-info">
                    <div class="st-ps-item-title-row">
                      <span class="st-ps-badge ${item.constant ? 'is-constant' : 'is-keyword'}">${item.constant ? '🔵 常驻' : '🟢 关键词'}</span>
                      <span class="st-ps-item-title">${escapeHtml(item.title)}</span>
                      <span class="st-ps-badge is-rel">${escapeHtml(posText)}</span>
                      ${item.enabled ? '' : '<span class="st-ps-badge is-off">原已禁用</span>'}
                      ${col?.sameTitle ? '<span class="st-ps-badge is-warn">⚠️ 底板同名</span>' : ''}
                      ${col?.overlapKeys?.length ? `<span class="st-ps-badge is-warn" title="重合触发词：${escapeAttr(col.overlapKeys.join(', '))}">⚠️ 关键词重合</span>` : ''}
                    </div>
                    <div class="st-ps-item-sub">
                      <span>${item.keys.length ? `触发词: ${escapeHtml(item.keys.slice(0, 5).join(', '))} · ` : ''}${item.charCount} 字 · ${escapeHtml(item.content.replace(/\s+/g, ' ').slice(0, 62) || '（空内容）')}${item.content.length > 62 ? '…' : ''}</span>
                    </div>
                  </div>
                  <button type="button" class="menu_button interactable st-ps-mini-btn" data-action="toggle-wb-preview" data-uid="${item.uid}">${isExpanded ? '收起' : '预览'}</button>
                </div>
                ${
                  isExpanded
                    ? `<pre class="st-ps-preview-code">${escapeHtml(item.content || '（内容为空）')}</pre>`
                    : ''
                }
              </div>
            `;
          })
          .join('');

  return `
    <div class="st-ps-pane-card">
      <div class="st-ps-pane-header">
        <div class="st-ps-step-title">① 挑选世界书条目素材${forConvert ? '（准备缝入预设）' : ''}</div>
        <div class="st-ps-source-tabs">
          <button type="button" class="st-ps-seg-btn ${state.wbSourceType === 'host' ? 'is-active' : ''}" data-action="set-wb-source-type" data-src-type="host">酒馆已有世界书</button>
          <button type="button" class="st-ps-seg-btn ${state.wbSourceType === 'external' ? 'is-active' : ''}" data-action="set-wb-source-type" data-src-type="external">外部 JSON (${extWbs.length})</button>
          <button type="button" class="menu_button interactable st-ps-upload-btn" data-action="open-external-json" data-expect="worldbook" title="免导入解析世界书 JSON 或角色卡 JSON 内嵌书">
            <i class="fa-solid fa-folder-open"></i>
            <span>打开外部 JSON</span>
          </button>
        </div>
      </div>

      <div class="st-ps-source-row">
        <select class="text_pole st-ps-select" data-change="wb-source-select">
          ${sourceSelectOptions}
        </select>
        <button type="button" class="menu_button interactable st-ps-icon-btn" data-action="download-active-wb-source" title="导出当前源世界书 JSON">
          <i class="fa-solid fa-download"></i>
        </button>
      </div>

      <div class="st-ps-toolbar-row">
        <input type="search" class="text_pole st-ps-search-input" placeholder="搜索条目标题、触发词或正文…" value="${escapeAttr(state.wbSourceSearch)}" data-input="wb-source-search" />
        <div class="st-ps-chip-group">${filterChips}</div>
      </div>

      <div class="st-ps-batch-bar">
        <div class="st-ps-batch-btns">
          <button type="button" class="menu_button interactable st-ps-mini-btn" data-action="select-all-visible-wb">全选可见</button>
          <button type="button" class="menu_button interactable st-ps-mini-btn" data-action="clear-selected-wb">清空勾选</button>
        </div>
        <div class="st-ps-selection-stat">
          已选 <b>${checkedItems.length}</b> 条 · 共 <b>${totalChars}</b> 字（支持 Shift 连选）
        </div>
      </div>

      <div class="st-ps-scroll-list">
        ${listHtml}
      </div>
    </div>
  `;
}

function renderPresetTargetPaneHtml({ fromWorldbookConvert = false } = {}) {
  const checkedModules = fromWorldbookConvert
    ? convertWorldbookEntriesToPresetModules(getCheckedWorldbookEntriesInOrder(), {
        positionMode: state.convToPresetPositionMode,
        customDepth: state.convToPresetDepth,
      })
    : getCheckedPresetModulesInOrder();

  const activeAnchorId = fromWorldbookConvert
    ? state.convToPresetAnchorId
    : state.presetAnchorId;

  const basePresetData = state.presetTargetName
    ? readHostOpenAiPreset(state.presetTargetName)
    : null;

  // 构造实时排布预览（含即将插入的高亮虚拟项）
  let previewRowsHtml = '';
  if (basePresetData) {
    const previewMerged =
      checkedModules.length > 0
        ? stitchItemsIntoPresetData(basePresetData, checkedModules, {
            anchorId: activeAnchorId,
            defaultEnable: state.presetDefaultEnable,
            sourceName: fromWorldbookConvert
              ? getActiveWorldbookSourceTitle()
              : getActivePresetSourceTitle(),
            addSourcePrefix: state.presetAddSourcePrefix,
          })
        : { nextPreset: basePresetData, createdIds: [] };
    const newIdSet = new Set(previewMerged.createdIds);
    const orderedItems = extractPresetInspectItems(previewMerged.nextPreset).filter(
      (x) => x.inOrder
    );

    previewRowsHtml = orderedItems
      .map((item) => {
        const isIncoming = newIdSet.has(item.identifier);
        if (item.isPureMarker || item.isBuiltin) {
          return `
            <div class="st-ps-order-row is-landmark">
              <span class="st-ps-landmark-tag">📌 路标槽位</span>
              <span class="st-ps-order-name">${escapeHtml(item.slotLabel || item.name)}</span>
              <span class="st-ps-muted-note">${item.enabled ? '开启' : '关闭'}</span>
            </div>
          `;
        }
        if (isIncoming) {
          return `
            <div class="st-ps-order-row is-incoming">
              <span class="st-ps-incoming-tag">✨ 即将缝入</span>
              <span class="st-ps-order-name">${escapeHtml(item.name)}</span>
              <span class="st-ps-badge is-role-${escapeAttr(item.role)}">${escapeHtml(item.role.toUpperCase())}</span>
              ${item.injectionPosition === 1 ? `<span class="st-ps-badge is-depth">@D ${item.injectionDepth}</span>` : ''}
            </div>
          `;
        }
        return `
          <div class="st-ps-order-row">
            <span class="st-ps-custom-tag">模块</span>
            <span class="st-ps-order-name">${escapeHtml(item.name)}</span>
            <div class="st-ps-order-actions">
              <button type="button" class="menu_button interactable st-ps-tiny-btn" data-action="move-base-preset-item" data-dir="up" data-item-id="${escapeAttr(item.identifier)}" title="在底板中上移">↑</button>
              <button type="button" class="menu_button interactable st-ps-tiny-btn" data-action="move-base-preset-item" data-dir="down" data-item-id="${escapeAttr(item.identifier)}" title="在底板中下移">↓</button>
            </div>
          </div>
        `;
      })
      .join('');
  } else {
    previewRowsHtml = `<div class="st-ps-empty-box">未找到可用的酒馆底板预设</div>`;
  }

  const batches = getPresetBatches(state.presetTargetName);
  const batchesHtml =
    batches.length === 0
      ? `<div class="st-ps-muted-note">当前底板暂无缝合批次记录。通过本工具缝入的每一包都会记录在这里，方便日后一键整包拆回。</div>`
      : batches
          .map(
            (b) => `
          <div class="st-ps-batch-record">
            <div class="st-ps-batch-record-info">
              <div class="st-ps-batch-record-title">
                <b>来自：${escapeHtml(b.sourceName)}</b>
                <span class="st-ps-badge is-on">${(b.itemIds || []).length} 项</span>
                <span class="st-ps-muted-note">${escapeHtml(formatShortTime(b.stitchedAt))}</span>
              </div>
              <div class="st-ps-batch-record-sub">${escapeHtml((b.itemNames || []).slice(0, 4).join('、'))}${(b.itemNames || []).length > 4 ? '…' : ''}</div>
            </div>
            <button type="button" class="menu_button interactable st-ps-btn-danger st-ps-mini-btn" data-action="unstitch-preset-batch" data-batch-id="${escapeAttr(b.batchId)}">
              <i class="fa-solid fa-rotate-left"></i> 整包拆回
            </button>
          </div>
        `
          )
          .join('');

  const targetOptions = state.hostPresetNames
    .map(
      (n) =>
        `<option value="${escapeAttr(n)}" ${n === state.presetTargetName ? 'selected' : ''}>🎯 ${escapeHtml(n)}${n === getActiveOpenAiPresetName() ? ' (当前使用)' : ''}</option>`
    )
    .join('');

  const anchorOptions = PRESET_ANCHORS.map(
    (a) =>
      `<option value="${escapeAttr(a.id)}" ${a.id === activeAnchorId ? 'selected' : ''}>${escapeHtml(a.label)}</option>`
  ).join('');

  return `
    <div class="st-ps-pane-card">
      <div class="st-ps-pane-header">
        <div class="st-ps-step-title">② 选择目标底板预设、插入路标与拆线</div>
      </div>

      ${
        fromWorldbookConvert
          ? `
        <div class="st-ps-form-block">
          <label class="st-ps-field-label">世界书 ➔ 预设注入方式映射</label>
          <select class="text_pole st-ps-select" data-change="conv-to-preset-pos-mode">
            <option value="auto" ${state.convToPresetPositionMode === 'auto' ? 'selected' : ''}>智能映射（原 @D 深度项保留深度，其余按下方路标相对插入）</option>
            <option value="relative" ${state.convToPresetPositionMode === 'relative' ? 'selected' : ''}>全部转为相对顺序模块（按下方路标插入）</option>
            <option value="depth" ${state.convToPresetPositionMode === 'depth' ? 'selected' : ''}>全部转为聊天内 @D 指定深度模块</option>
          </select>
          ${
            state.convToPresetPositionMode === 'depth'
              ? `<div class="st-ps-inline-row">
                  <span>统一 @D 深度：</span>
                  <input type="number" min="0" max="99" class="text_pole st-ps-num-input" value="${state.convToPresetDepth}" data-input="conv-to-preset-depth" />
                </div>`
              : ''
          }
        </div>
      `
          : ''
      }

      <div class="st-ps-form-block">
        <label class="st-ps-field-label">选择作为底板的预设</label>
        <div class="st-ps-source-row">
          <select class="text_pole st-ps-select" data-change="preset-target-select">
            ${targetOptions}
          </select>
          <button type="button" class="menu_button interactable st-ps-mini-btn" data-action="backup-base-preset" title="导出原底板备份文件">
            <i class="fa-solid fa-shield-halved"></i> 备份原底板
          </button>
        </div>

        <label class="st-ps-field-label">缝入到哪个路标位置？（自动同步全部 prompt_order 防隐身）</label>
        <select class="text_pole st-ps-select" data-change="${fromWorldbookConvert ? 'conv-preset-anchor-select' : 'preset-anchor-select'}">
          ${anchorOptions}
        </select>

        <div class="st-ps-checks-grid">
          <label class="checkbox_label">
            <input type="checkbox" ${state.presetDefaultEnable ? 'checked' : ''} data-change="preset-default-enable" />
            <span>缝入后默认启用这些模块</span>
          </label>
          <label class="checkbox_label">
            <input type="checkbox" ${state.presetAddSourcePrefix ? 'checked' : ''} data-change="preset-add-prefix" />
            <span>标题前加 <code>[来自:源名]</code> 标记</span>
          </label>
        </div>
      </div>

      <div class="st-ps-save-box">
        <div class="st-ps-save-mode-tabs">
          <button type="button" class="st-ps-seg-btn ${state.presetSaveMode === 'save_as' ? 'is-active' : ''}" data-action="set-preset-save-mode" data-save-mode="save_as">🛡️ 另存为新预设（推荐）</button>
          <button type="button" class="st-ps-seg-btn ${state.presetSaveMode === 'overwrite' ? 'is-active' : ''}" data-action="set-preset-save-mode" data-save-mode="overwrite">⚡ 直接写入原底板</button>
        </div>

        ${
          state.presetSaveMode === 'save_as'
            ? `<div class="st-ps-inline-row">
                <span class="st-ps-inline-label">新预设名称：</span>
                <input type="text" class="text_pole st-ps-text-input" value="${escapeAttr(state.presetNewName)}" placeholder="输入另存的新预设名称…" data-input="preset-new-name" />
              </div>`
            : `<div class="st-ps-warn-note">将直接更新底板预设「<b>${escapeHtml(state.presetTargetName)}</b>」，建议先点上方「备份原底板」。</div>`
        }

        <label class="checkbox_label">
          <input type="checkbox" ${state.presetSwitchActiveAfterSave ? 'checked' : ''} data-change="preset-switch-active" />
          <span>保存后立即切换为当前生效预设</span>
        </label>

        <div class="st-ps-cta-row">
          <button type="button" class="menu_button interactable st-ps-primary-btn st-ps-cta-main" data-action="${fromWorldbookConvert ? 'execute-wb-to-preset' : 'execute-preset-stitch'}" ${checkedModules.length === 0 ? 'disabled' : ''}>
            <i class="fa-solid fa-wand-magic-sparkles"></i>
            <span>${state.presetSaveMode === 'save_as' ? '另存为新预设' : '缝入原预设'}（已选 ${checkedModules.length} 项）</span>
          </button>
          <button type="button" class="menu_button interactable st-ps-btn-secondary" data-action="${fromWorldbookConvert ? 'download-wb-to-preset' : 'download-stitched-preset'}" ${checkedModules.length === 0 ? 'disabled' : ''}>
            <i class="fa-solid fa-file-arrow-down"></i> 仅下载 JSON
          </button>
        </div>
      </div>

      <div class="st-ps-subpanel">
        <div class="st-ps-subpanel-title">🧵 已缝入来源批次（一键按来源整包拆回）</div>
        <div class="st-ps-batches-list">${batchesHtml}</div>
      </div>

      <div class="st-ps-subpanel">
        <div class="st-ps-subpanel-title">📋 目标底板排布实时预览（含 ✨ 即将落位预览）</div>
        <div class="st-ps-order-preview">${previewRowsHtml}</div>
      </div>
    </div>
  `;
}

function renderWorldbookTargetPaneHtml() {
  const checkedEntries = getCheckedWorldbookEntriesInOrder();
  const isBlankBase = state.wbTargetName === '__NEW_BLANK__';
  const baseWorldData = isBlankBase
    ? { entries: {} }
    : state.loadedHostWorldbooks.get(state.wbTargetName) || { entries: {} };
  const baseItems = extractWorldbookInspectItems(baseWorldData);
  const collisions = analyzeWorldbookCollisions(checkedEntries, baseWorldData);

  const targetOptions = [
    `<option value="__NEW_BLANK__" ${isBlankBase ? 'selected' : ''}>✨ 新建空白底板世界书（多书提取重组）</option>`,
    ...state.hostWorldbookNames.map(
      (n) =>
        `<option value="${escapeAttr(n)}" ${n === state.wbTargetName ? 'selected' : ''}>📚 ${escapeHtml(n)}</option>`
    ),
  ].join('');

  const batches = getWorldbookBatches(state.wbTargetName);
  const batchesHtml = isBlankBase
    ? `<div class="st-ps-muted-note">当前选中的是「新建空白底板」，选中已有世界书底板后可在此查看和整包拆回历史缝合批次。</div>`
    : batches.length === 0
      ? `<div class="st-ps-muted-note">「${escapeHtml(state.wbTargetName)}」暂无缝合批次记录。</div>`
      : batches
          .map(
            (b) => `
          <div class="st-ps-batch-record">
            <div class="st-ps-batch-record-info">
              <div class="st-ps-batch-record-title">
                <b>来自：${escapeHtml(b.sourceName)}</b>
                <span class="st-ps-badge is-on">${(b.uids || []).length} 条</span>
                <span class="st-ps-muted-note">${escapeHtml(formatShortTime(b.stitchedAt))}</span>
              </div>
              <div class="st-ps-batch-record-sub">${escapeHtml((b.itemNames || []).slice(0, 4).join('、'))}${(b.itemNames || []).length > 4 ? '…' : ''}</div>
            </div>
            <button type="button" class="menu_button interactable st-ps-btn-danger st-ps-mini-btn" data-action="unstitch-wb-batch" data-batch-id="${escapeAttr(b.batchId)}">
              <i class="fa-solid fa-rotate-left"></i> 整包拆回
            </button>
          </div>
        `
          )
          .join('');

  const previewRows = [
    ...checkedEntries.map(
      (e) => `
      <div class="st-ps-order-row is-incoming">
        <span class="st-ps-incoming-tag">✨ 待缝入</span>
        <span class="st-ps-order-name">${escapeHtml(e.title)}</span>
        <span class="st-ps-badge ${e.constant ? 'is-constant' : 'is-keyword'}">${e.constant ? '常驻' : '关键词'}</span>
      </div>`
    ),
    ...baseItems.slice(0, 40).map(
      (e) => `
      <div class="st-ps-order-row">
        <span class="st-ps-custom-tag">#${e.uid}</span>
        <span class="st-ps-order-name">${escapeHtml(e.title)}</span>
        <span class="st-ps-muted-note">${e.constant ? '🔵 常驻' : `🟢 ${e.keys.slice(0, 2).join(',') || '无词'}`}</span>
      </div>`
    ),
  ].join('');

  return `
    <div class="st-ps-pane-card">
      <div class="st-ps-pane-header">
        <div class="st-ps-step-title">② 选择目标世界书、冲突策略与拆线</div>
      </div>

      <div class="st-ps-form-block">
        <label class="st-ps-field-label">选择目标底板世界书</label>
        <div class="st-ps-source-row">
          <select class="text_pole st-ps-select" data-change="wb-target-select">
            ${targetOptions}
          </select>
          ${
            isBlankBase
              ? ''
              : `<button type="button" class="menu_button interactable st-ps-mini-btn" data-action="backup-base-wb" title="导出原世界书 JSON 备份">
                  <i class="fa-solid fa-shield-halved"></i> 备份原书
                </button>`
          }
        </div>

        <div class="st-ps-collision-banner ${collisions.sameTitleCount || collisions.overlappingKeyCount ? 'has-warn' : 'is-clean'}">
          ${
            checkedEntries.length === 0
              ? '请在左侧勾选需要缝入的世界书条目'
              : collisions.sameTitleCount || collisions.overlappingKeyCount
                ? `⚠️ 撞车检测：所选条目与底板存在 <b>${collisions.sameTitleCount}</b> 条同名标题、<b>${collisions.overlappingKeyCount}</b> 条触发词重合`
                : `✅ 撞车检测：所选 ${checkedEntries.length} 条目与目标底板无同名或触发词冲突`
          }
        </div>

        <label class="st-ps-field-label">同名条目冲突处理方式</label>
        <select class="text_pole st-ps-select" data-change="wb-conflict-strategy">
          <option value="coexist" ${state.wbConflictStrategy === 'coexist' ? 'selected' : ''}>共存保留（自动重排不冲突新 UID，两边都保留）</option>
          <option value="skip_same_title" ${state.wbConflictStrategy === 'skip_same_title' ? 'selected' : ''}>跳过同名标题项（保留底板原有条目）</option>
          <option value="overwrite_same_title" ${state.wbConflictStrategy === 'overwrite_same_title' ? 'selected' : ''}>覆盖同名标题项（用新勾选条目替换底板同名项）</option>
        </select>

        <label class="checkbox_label">
          <input type="checkbox" ${state.wbAddSourcePrefix ? 'checked' : ''} data-change="wb-add-prefix" />
          <span>在条目标题前加上 <code>[来自:源名]</code> 标记</span>
        </label>
      </div>

      <div class="st-ps-save-box">
        <div class="st-ps-save-mode-tabs">
          <button type="button" class="st-ps-seg-btn ${state.wbSaveMode === 'save_as' ? 'is-active' : ''}" data-action="set-wb-save-mode" data-save-mode="save_as">🛡️ 另存为新世界书（推荐）</button>
          <button type="button" class="st-ps-seg-btn ${state.wbSaveMode === 'overwrite' ? 'is-active' : ''}" data-action="set-wb-save-mode" data-save-mode="overwrite" ${isBlankBase ? 'disabled' : ''}>⚡ 直接写入原世界书</button>
        </div>

        ${
          state.wbSaveMode === 'save_as' || isBlankBase
            ? `<div class="st-ps-inline-row">
                <span class="st-ps-inline-label">新世界书名：</span>
                <input type="text" class="text_pole st-ps-text-input" value="${escapeAttr(state.wbNewName)}" placeholder="输入新世界书名称…" data-input="wb-new-name" />
              </div>`
            : `<div class="st-ps-warn-note">将直接更新原世界书「<b>${escapeHtml(state.wbTargetName)}</b>」，建议先点「备份原书」。</div>`
        }

        <div class="st-ps-cta-row">
          <button type="button" class="menu_button interactable st-ps-primary-btn st-ps-cta-main" data-action="execute-wb-stitch" ${checkedEntries.length === 0 ? 'disabled' : ''}>
            <i class="fa-solid fa-book-medical"></i>
            <span>${state.wbSaveMode === 'save_as' || isBlankBase ? '另存为新世界书' : '缝入原世界书'}（已选 ${checkedEntries.length} 条）</span>
          </button>
          <button type="button" class="menu_button interactable st-ps-btn-secondary" data-action="download-stitched-wb" ${checkedEntries.length === 0 ? 'disabled' : ''}>
            <i class="fa-solid fa-file-arrow-down"></i> 仅下载 JSON
          </button>
        </div>
      </div>

      <div class="st-ps-subpanel">
        <div class="st-ps-subpanel-title">🧵 已缝入来源批次（一键按来源整包拆回）</div>
        <div class="st-ps-batches-list">${batchesHtml}</div>
      </div>

      <div class="st-ps-subpanel">
        <div class="st-ps-subpanel-title">📋 底板条目预览（现有 ${baseItems.length} 条）</div>
        <div class="st-ps-order-preview">${previewRows || '<div class="st-ps-muted-note">暂无条目</div>'}</div>
      </div>
    </div>
  `;
}

function renderPresetToWorldbookTargetPaneHtml() {
  const checkedModules = getCheckedPresetModulesInOrder();
  const wbTargetOpts = state.hostWorldbookNames
    .map(
      (n) =>
        `<option value="${escapeAttr(n)}" ${n === state.convToWbTargetName ? 'selected' : ''}>📚 ${escapeHtml(n)}</option>`
    )
    .join('');

  return `
    <div class="st-ps-pane-card">
      <div class="st-ps-pane-header">
        <div class="st-ps-step-title">② 配置预设 ➔ 世界书转换规则并保存</div>
      </div>

      <div class="st-ps-form-block">
        <div class="st-ps-tip-box">
          适合把大预设里的<b>局部文风、画风、小剧场、状态栏规则</b>单独抽成世界书，按角色或按 User 人设灵活挂载开关！
        </div>

        <label class="st-ps-field-label">转换后的世界书触发灯态</label>
        <select class="text_pole st-ps-select" data-change="conv-to-wb-trigger">
          <option value="constant" ${state.convToWbTriggerMode === 'constant' ? 'selected' : ''}>🔵 全部设为常驻蓝灯（推荐，挂载世界书即生效）</option>
          <option value="keyword" ${state.convToWbTriggerMode === 'keyword' ? 'selected' : ''}>🟢 设为关键词绿灯（按关键词激活）</option>
        </select>

        ${
          state.convToWbTriggerMode === 'keyword'
            ? `<div class="st-ps-inline-row">
                <span class="st-ps-inline-label">默认触发词：</span>
                <input type="text" class="text_pole st-ps-text-input" value="${escapeAttr(state.convToWbDefaultKey)}" placeholder="留空则自动用各模块标题做触发词（多个词用逗号隔开）" data-input="conv-to-wb-key" />
              </div>`
            : ''
        }

        <label class="st-ps-field-label">注入位置与深度映射</label>
        <select class="text_pole st-ps-select" data-change="conv-to-wb-pos">
          <option value="auto" ${state.convToWbPositionMode === 'auto' ? 'selected' : ''}>智能映射（原预设 @D 深度项保留深度与 Role，其余设为【角色定义后】）</option>
          <option value="0" ${state.convToWbPositionMode === '0' ? 'selected' : ''}>统一设为【角色定义前 (Before Char)】</option>
          <option value="1" ${state.convToWbPositionMode === '1' ? 'selected' : ''}>统一设为【角色定义后 (After Char)】</option>
          <option value="4" ${state.convToWbPositionMode === '4' ? 'selected' : ''}>统一设为【@D 指定深度注入】</option>
        </select>

        ${
          state.convToWbPositionMode === '4'
            ? `<div class="st-ps-inline-row">
                <span class="st-ps-inline-label">指定 @D 深度：</span>
                <input type="number" min="0" max="99" class="text_pole st-ps-num-input" value="${state.convToWbDepth}" data-input="conv-to-wb-depth" />
              </div>`
            : ''
        }
      </div>

      <div class="st-ps-save-box">
        <div class="st-ps-save-mode-tabs">
          <button type="button" class="st-ps-seg-btn ${state.convToWbSaveMode === 'new_wb' ? 'is-active' : ''}" data-action="set-conv-wb-save-mode" data-save-mode="new_wb">✨ 生成全新世界书（推荐）</button>
          <button type="button" class="st-ps-seg-btn ${state.convToWbSaveMode === 'append_wb' ? 'is-active' : ''}" data-action="set-conv-wb-save-mode" data-save-mode="append_wb" ${state.hostWorldbookNames.length === 0 ? 'disabled' : ''}>➕ 追加缝入已有世界书</button>
        </div>

        ${
          state.convToWbSaveMode === 'new_wb'
            ? `<div class="st-ps-inline-row">
                <span class="st-ps-inline-label">新世界书名：</span>
                <input type="text" class="text_pole st-ps-text-input" value="${escapeAttr(state.convToWbNewName)}" placeholder="输入生成的世界书名称…" data-input="conv-to-wb-new-name" />
              </div>`
            : `<div class="st-ps-inline-row">
                <span class="st-ps-inline-label">追加到：</span>
                <select class="text_pole st-ps-select" data-change="conv-to-wb-target-select">${wbTargetOpts}</select>
              </div>`
        }

        <div class="st-ps-cta-row">
          <button type="button" class="menu_button interactable st-ps-primary-btn st-ps-cta-main" data-action="execute-preset-to-wb" ${checkedModules.length === 0 ? 'disabled' : ''}>
            <i class="fa-solid fa-right-left"></i>
            <span>立即转为世界书并保存（已选 ${checkedModules.length} 项）</span>
          </button>
          <button type="button" class="menu_button interactable st-ps-btn-secondary" data-action="download-preset-to-wb" ${checkedModules.length === 0 ? 'disabled' : ''}>
            <i class="fa-solid fa-file-arrow-down"></i> 仅下载世界书 JSON
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderWorkbenchModal() {
  const modal = document.getElementById('st_ps_workbench_modal');
  if (!modal) return;

  // 保存左右滚动条位置防止重绘跳顶
  const prevScrolls = [];
  modal.querySelectorAll('.st-ps-scroll-list, .st-ps-order-preview').forEach((el, idx) => {
    prevScrolls[idx] = el.scrollTop;
  });

  syncDefaultSelections();

  const activeSelectedCount =
    state.mode === 'preset' || (state.mode === 'convert' && state.convertDir === 'preset_to_wb')
      ? getCheckedPresetModulesInOrder().length
      : getCheckedWorldbookEntriesInOrder().length;

  let leftHtml = '';
  let rightHtml = '';

  if (state.mode === 'preset') {
    leftHtml = renderPresetSourcePaneHtml({ forConvert: false });
    rightHtml = renderPresetTargetPaneHtml({ fromWorldbookConvert: false });
  } else if (state.mode === 'worldbook') {
    leftHtml = renderWorldbookSourcePaneHtml({ forConvert: false });
    rightHtml = renderWorldbookTargetPaneHtml();
  } else {
    if (state.convertDir === 'preset_to_wb') {
      leftHtml = renderPresetSourcePaneHtml({ forConvert: true });
      rightHtml = renderPresetToWorldbookTargetPaneHtml();
    } else {
      leftHtml = renderWorldbookSourcePaneHtml({ forConvert: true });
      rightHtml = renderPresetTargetPaneHtml({ fromWorldbookConvert: true });
    }
  }

  const updateBannerHtml =
    state.updateAvailable && !state.updateDismissedThisSession
      ? `
      <div class="st-ps-update-banner">
        <div class="st-ps-update-text">
          <i class="fa-solid fa-circle-up"></i>
          <span>发现《预设与世界书缝合管理》有新版本更新！点击右侧即可原位拉取并自动清缓存生效。</span>
        </div>
        <div class="st-ps-update-btns">
          <button type="button" class="menu_button interactable st-ps-primary-btn st-ps-mini-btn" data-action="perform-self-update" ${state.isUpdatingExtension ? 'disabled' : ''}>
            ${state.isUpdatingExtension ? '正在更新…' : '立即一键更新'}
          </button>
          <button type="button" class="menu_button interactable st-ps-mini-btn" data-action="dismiss-update-banner">稍后</button>
        </div>
      </div>
    `
      : '';

  const convertDirSubbar =
    state.mode === 'convert'
      ? `
      <div class="st-ps-convert-subbar">
        <button type="button" class="st-ps-seg-btn ${state.convertDir === 'preset_to_wb' ? 'is-active' : ''}" data-action="set-convert-dir" data-dir="preset_to_wb">
          📤 预设模块 ➔ 转为世界书
        </button>
        <button type="button" class="st-ps-seg-btn ${state.convertDir === 'wb_to_preset' ? 'is-active' : ''}" data-action="set-convert-dir" data-dir="wb_to_preset">
          📥 世界书条目 ➔ 缝入预设
        </button>
      </div>
    `
      : '';

  modal.innerHTML = `
    <div class="st-ps-modal-backdrop" data-action="backdrop-close">
      <div class="st-ps-modal-window" role="dialog" aria-modal="true" aria-label="预设与世界书缝合管理">
        <div class="st-ps-topbar">
          <div class="st-ps-brand">
            <i class="fa-solid fa-scissors"></i>
            <span class="st-ps-brand-title">预设与世界书缝合管理</span>
            <span class="st-ps-ver-pill">v${CURRENT_EXT_VERSION}</span>
          </div>

          <div class="st-ps-mode-tabs" role="tablist">
            <button type="button" role="tab" class="st-ps-mode-tab ${state.mode === 'preset' ? 'is-active' : ''}" data-action="switch-mode" data-mode="preset">
              🧩 缝预设
            </button>
            <button type="button" role="tab" class="st-ps-mode-tab ${state.mode === 'worldbook' ? 'is-active' : ''}" data-action="switch-mode" data-mode="worldbook">
              📚 缝世界书
            </button>
            <button type="button" role="tab" class="st-ps-mode-tab ${state.mode === 'convert' ? 'is-active' : ''}" data-action="switch-mode" data-mode="convert">
              🔄 预设 ↔ 世界书互转
            </button>
          </div>

          <div class="st-ps-top-actions">
            <button type="button" class="menu_button interactable st-ps-icon-btn" data-action="refresh-host-lists" title="重新读取酒馆预设与世界书列表">
              <i class="fa-solid fa-rotate"></i>
            </button>
            <button type="button" class="menu_button interactable st-ps-icon-btn st-ps-close-btn" data-action="close-workbench" title="关闭工作台">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>

        ${updateBannerHtml}
        ${convertDirSubbar}

        <div class="st-ps-mobile-steps">
          <button type="button" class="st-ps-mobile-step-btn ${state.mobilePane === 'left' ? 'is-active' : ''}" data-action="set-mobile-pane" data-pane="left">
            ① 挑素材（已选 ${activeSelectedCount}）
          </button>
          <button type="button" class="st-ps-mobile-step-btn ${state.mobilePane === 'right' ? 'is-active' : ''}" data-action="set-mobile-pane" data-pane="right">
            ② 底板配置与保存
          </button>
        </div>

        <div class="st-ps-columns" data-mobile-pane="${escapeAttr(state.mobilePane)}">
          <div class="st-ps-col st-ps-col-left">${leftHtml}</div>
          <div class="st-ps-col st-ps-col-right">${rightHtml}</div>
        </div>

        ${
          state.mobilePane === 'left' && activeSelectedCount > 0
            ? `<div class="st-ps-mobile-next-bar">
                <span>已勾选 <b>${activeSelectedCount}</b> 项素材</span>
                <button type="button" class="menu_button interactable st-ps-primary-btn st-ps-mini-btn" data-action="set-mobile-pane" data-pane="right">
                  下一步：选底板并保存 <i class="fa-solid fa-arrow-right"></i>
                </button>
              </div>`
            : ''
        }

        <input id="st_ps_hidden_file_input" type="file" accept=".json,application/json" multiple hidden />
      </div>
    </div>
  `;

  modal.querySelectorAll('.st-ps-scroll-list, .st-ps-order-preview').forEach((el, idx) => {
    if (prevScrolls[idx]) el.scrollTop = prevScrolls[idx];
  });
}

/* ============================================================================
 * 交互动作处理（缝合、另存、互转、拆回、外部文件导入）
 * ========================================================================== */

async function openWorkbenchModal(initialMode = null) {
  if (initialMode && ['preset', 'worldbook', 'convert'].includes(initialMode)) {
    state.mode = initialMode;
  }
  state.modalOpen = true;

  let modal = document.getElementById('st_ps_workbench_modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'st_ps_workbench_modal';
    modal.className = 'st-ps-modal-root';
    bindModalDelegatedEvents(modal);
    document.body.appendChild(modal);
  }
  modal.hidden = false;

  syncDefaultSelections();
  await ensureActiveWorldbooksHydrated();
  renderWorkbenchModal();
}

function closeWorkbenchModal() {
  state.modalOpen = false;
  const modal = document.getElementById('st_ps_workbench_modal');
  if (modal) {
    modal.hidden = true;
    modal.innerHTML = '';
  }
}

async function handleExternalJsonFilesSelected(fileList, expectedKind) {
  if (!fileList || fileList.length === 0) return;
  let loadedPresetId = '';
  let loadedWbId = '';
  let okCount = 0;

  for (const file of Array.from(fileList)) {
    try {
      const text = await file.text();
      const info = parseExternalJsonPayload(file.name, text);
      const extId = `ext_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      state.externalFiles.set(extId, {
        id: extId,
        fileName: file.name,
        ...info,
      });
      okCount += 1;
      if (info.kind === 'preset') loadedPresetId = extId;
      if (info.kind === 'worldbook') loadedWbId = extId;
    } catch (err) {
      notifyToast('error', `解析「${file.name}」失败：${err?.message || err}`);
    }
  }

  if (okCount === 0) return;

  if (loadedPresetId && (expectedKind === 'preset' || !loadedWbId)) {
    state.presetSourceType = 'external';
    state.presetSourceKey = loadedPresetId;
    state.selectedPresetItemIds.clear();
    state.presetNewNameDirty = false;
    if (state.mode === 'worldbook') {
      state.mode = 'preset';
      notifyToast('info', '识别为 Chat Completion 预设 JSON，已自动切至「缝预设」页签！');
    } else {
      notifyToast('success', `成功免导入拆解 ${okCount} 个外部预设文件！`);
    }
  } else if (loadedWbId) {
    state.wbSourceType = 'external';
    state.wbSourceKey = loadedWbId;
    state.selectedWbItemUids.clear();
    state.wbNewNameDirty = false;
    if (state.mode === 'preset') {
      state.mode = 'worldbook';
      notifyToast('info', '识别为世界书/角色卡内嵌书 JSON，已自动切至「缝世界书」页签！');
    } else {
      notifyToast('success', `成功免导入拆解 ${okCount} 个外部世界书/角色卡文件！`);
    }
  }

  await ensureActiveWorldbooksHydrated();
  renderWorkbenchModal();
}

async function executePresetStitch({ fromWorldbook = false, downloadOnly = false } = {}) {
  const checkedModules = fromWorldbook
    ? convertWorldbookEntriesToPresetModules(getCheckedWorldbookEntriesInOrder(), {
        positionMode: state.convToPresetPositionMode,
        customDepth: state.convToPresetDepth,
      })
    : getCheckedPresetModulesInOrder();

  if (checkedModules.length === 0) {
    notifyToast('warning', '请先在左侧勾选至少 1 个条目！');
    return;
  }

  const basePreset = readHostOpenAiPreset(state.presetTargetName);
  if (!basePreset) {
    notifyToast('error', '未读取到目标底板预设，请先选择一个有效底板预设。');
    return;
  }

  const sourceTitle = fromWorldbook
    ? getActiveWorldbookSourceTitle() || '世界书互转'
    : getActivePresetSourceTitle() || '外部预设';
  const anchorId = fromWorldbook ? state.convToPresetAnchorId : state.presetAnchorId;

  const { nextPreset, createdIds, createdNames } = stitchItemsIntoPresetData(
    basePreset,
    checkedModules,
    {
      anchorId,
      defaultEnable: state.presetDefaultEnable,
      sourceName: sourceTitle,
      addSourcePrefix: state.presetAddSourcePrefix,
    }
  );

  const desiredName =
    state.presetSaveMode === 'save_as'
      ? sanitizeFileStem(state.presetNewName, `${state.presetTargetName}_缝合版`)
      : state.presetTargetName;

  if (downloadOnly) {
    downloadJsonFile(`${desiredName}.json`, nextPreset);
    notifyToast('success', `已导出缝合预设文件「${desiredName}.json」！`);
    return;
  }

  if (state.presetSaveMode === 'overwrite') {
    const ok = await confirmUserAction(
      '确认直接写入原底板预设？',
      `即将把 <b>${createdIds.length}</b> 个模块直接写入原预设「<b>${escapeHtml(state.presetTargetName)}</b>」。<br/>写入后仍可在下方「来源批次」中一键整包拆回。`,
      { okText: '确认写入原预设' }
    );
    if (!ok) return;
  }

  try {
    const savedName = await saveHostOpenAiPreset(desiredName, nextPreset, {
      switchActive: state.presetSwitchActiveAfterSave,
    });

    recordPresetStitchBatch({
      basePresetName: state.presetTargetName,
      savedPresetName: savedName,
      sourceName: sourceTitle,
      sourceKind: fromWorldbook ? 'worldbook_convert' : 'preset',
      createdIds,
      createdNames,
      finalPresetData: nextPreset,
    });

    state.presetTargetName = savedName;
    state.presetNewNameDirty = false;
    if (fromWorldbook) {
      state.selectedWbItemUids.clear();
    } else {
      state.selectedPresetItemIds.clear();
    }

    notifyToast(
      'success',
      `已成功将 ${createdIds.length} 个模块缝入预设「${savedName}」，并已登记来源拆线台账！`
    );
    renderWorkbenchModal();
  } catch (err) {
    notifyToast('error', `保存预设失败：${err?.message || err}`);
  }
}

async function handleUnstitchPresetBatch(batchId) {
  const targetName = state.presetTargetName;
  const batches = getPresetBatches(targetName);
  const batch = batches.find((b) => b.batchId === batchId);
  if (!batch) return;

  const ok = await confirmUserAction(
    '确认按来源整包拆回？',
    `即将从预设「<b>${escapeHtml(targetName)}</b>」中整包移除来自「<b>${escapeHtml(batch.sourceName)}</b>」的 <b>${batch.itemIds.length}</b> 个模块，不影响底板其他原生内容。`,
    { okText: '确认整包拆回', danger: true }
  );
  if (!ok) return;

  const curPreset = readHostOpenAiPreset(targetName);
  if (!curPreset) return;

  const { nextPreset, removedCount } = unstitchBatchFromPresetData(curPreset, batch.itemIds);
  try {
    const isActive = getActiveOpenAiPresetName() === targetName;
    await saveHostOpenAiPreset(targetName, nextPreset, { switchActive: isActive });
    removePresetBatchRecord(targetName, batchId);
    notifyToast('success', `已从「${targetName}」干净拆回 ${removedCount} 个模块！`);
    renderWorkbenchModal();
  } catch (err) {
    notifyToast('error', `拆回批次失败：${err?.message || err}`);
  }
}

async function handleMoveBasePresetItem(itemId, direction) {
  const targetName = state.presetTargetName;
  const curPreset = readHostOpenAiPreset(targetName);
  if (!curPreset) return;

  const nextPreset = ensureValidOpenAiPresetStructure(curPreset);
  let moved = false;

  for (const bucket of nextPreset.prompt_order) {
    if (!Array.isArray(bucket?.order)) continue;
    const idx = bucket.order.findIndex((o) => String(o?.identifier || '') === itemId);
    if (idx < 0) continue;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= bucket.order.length) continue;
    const tmp = bucket.order[idx];
    bucket.order[idx] = bucket.order[swapIdx];
    bucket.order[swapIdx] = tmp;
    moved = true;
  }

  if (!moved) return;
  const isActive = getActiveOpenAiPresetName() === targetName;
  await saveHostOpenAiPreset(targetName, nextPreset, { switchActive: isActive });
  renderWorkbenchModal();
}

async function executeWorldbookStitch({ downloadOnly = false } = {}) {
  const checkedEntries = getCheckedWorldbookEntriesInOrder();
  if (checkedEntries.length === 0) {
    notifyToast('warning', '请先在左侧勾选至少 1 条世界书条目！');
    return;
  }

  const isBlankBase = state.wbTargetName === '__NEW_BLANK__';
  const baseWorld = isBlankBase
    ? { entries: {} }
    : await readHostWorldbook(state.wbTargetName);

  const sourceTitle = getActiveWorldbookSourceTitle() || '外部世界书';
  const batchId = `wbatch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  const { nextWorld, createdUids, createdNames, skippedCount, overwrittenCount } =
    stitchEntriesIntoWorldbookData(baseWorld, checkedEntries, {
      conflictStrategy: state.wbConflictStrategy,
      sourceName: sourceTitle,
      addSourcePrefix: state.wbAddSourcePrefix,
      batchId,
    });

  const saveAs = isBlankBase || state.wbSaveMode === 'save_as';
  const desiredName = saveAs
    ? sanitizeFileStem(state.wbNewName, '缝合世界书')
    : state.wbTargetName;

  if (downloadOnly) {
    downloadJsonFile(`${desiredName}.json`, nextWorld);
    notifyToast('success', `已导出世界书「${desiredName}.json」！`);
    return;
  }

  if (!saveAs) {
    const ok = await confirmUserAction(
      '确认直接写入原世界书？',
      `即将更新世界书「<b>${escapeHtml(state.wbTargetName)}</b>」（新增/更新 <b>${createdUids.length}</b> 条${skippedCount ? `，跳过同名 ${skippedCount} 条` : ''}）。`,
      { okText: '确认写入原世界书' }
    );
    if (!ok) return;
  }

  try {
    const savedBookName = await saveHostWorldbook(desiredName, nextWorld);
    if (createdUids.length > 0) {
      recordWorldbookStitchBatch({
        baseBookName: state.wbTargetName,
        savedBookName,
        sourceName: sourceTitle,
        sourceKind: 'worldbook',
        batchId,
        createdUids,
        createdNames,
        finalWorldData: nextWorld,
      });
    }

    state.wbTargetName = savedBookName;
    state.wbNewNameDirty = false;
    state.selectedWbItemUids.clear();

    const extraNote = [
      overwrittenCount ? `覆盖同名 ${overwrittenCount} 条` : '',
      skippedCount ? `跳过同名 ${skippedCount} 条` : '',
    ]
      .filter(Boolean)
      .join('，');

    notifyToast(
      'success',
      `世界书「${savedBookName}」保存成功（缝入 ${createdUids.length} 条${extraNote ? `，${extraNote}` : ''}）！`
    );
    renderWorkbenchModal();
  } catch (err) {
    notifyToast('error', `保存世界书失败：${err?.message || err}`);
  }
}

async function handleUnstitchWorldbookBatch(batchId) {
  const bookName = state.wbTargetName;
  if (!bookName || bookName === '__NEW_BLANK__') return;
  const batches = getWorldbookBatches(bookName);
  const batch = batches.find((b) => b.batchId === batchId);
  if (!batch) return;

  const ok = await confirmUserAction(
    '确认按来源整包拆回世界书条目？',
    `即将从世界书「<b>${escapeHtml(bookName)}</b>」中移除来自「<b>${escapeHtml(batch.sourceName)}</b>」的 <b>${batch.uids.length}</b> 条设定，不影响其他条目。`,
    { okText: '确认整包拆回', danger: true }
  );
  if (!ok) return;

  try {
    const curWorld = await readHostWorldbook(bookName, { forceRefresh: true });
    const { nextWorld, removedCount } = unstitchBatchFromWorldbookData(
      curWorld,
      batch.uids,
      batchId
    );
    await saveHostWorldbook(bookName, nextWorld);
    removeWorldbookBatchRecord(bookName, batchId);
    notifyToast('success', `已从世界书「${bookName}」干净拆回 ${removedCount} 条设定！`);
    renderWorkbenchModal();
  } catch (err) {
    notifyToast('error', `拆回世界书批次失败：${err?.message || err}`);
  }
}

async function executePresetToWorldbookConvert({ downloadOnly = false } = {}) {
  const checkedModules = getCheckedPresetModulesInOrder();
  if (checkedModules.length === 0) {
    notifyToast('warning', '请先在左侧勾选要转为世界书的预设模块！');
    return;
  }

  const convertedEntries = convertPresetModulesToWorldbookEntries(checkedModules, {
    triggerMode: state.convToWbTriggerMode,
    defaultKeyword: state.convToWbDefaultKey,
    positionMode: state.convToWbPositionMode,
    customDepth: state.convToWbDepth,
  });

  const isNewWb = state.convToWbSaveMode === 'new_wb' || !state.convToWbTargetName;
  const baseWorld = isNewWb
    ? { entries: {} }
    : await readHostWorldbook(state.convToWbTargetName);

  const sourceTitle = `${getActivePresetSourceTitle() || '预设'}(预设转入)`;
  const batchId = `wbatch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  const { nextWorld, createdUids, createdNames } = stitchEntriesIntoWorldbookData(
    baseWorld,
    convertedEntries,
    {
      conflictStrategy: 'coexist',
      sourceName: sourceTitle,
      addSourcePrefix: false,
      batchId,
    }
  );

  const desiredName = isNewWb
    ? sanitizeFileStem(state.convToWbNewName, '预设提取世界书')
    : state.convToWbTargetName;

  if (downloadOnly) {
    downloadJsonFile(`${desiredName}.json`, nextWorld);
    notifyToast('success', `已导出转换后的世界书「${desiredName}.json」！`);
    return;
  }

  try {
    const savedBook = await saveHostWorldbook(desiredName, nextWorld);
    recordWorldbookStitchBatch({
      baseBookName: isNewWb ? '__NEW_BLANK__' : state.convToWbTargetName,
      savedBookName: savedBook,
      sourceName: sourceTitle,
      sourceKind: 'preset_convert',
      batchId,
      createdUids,
      createdNames,
      finalWorldData: nextWorld,
    });

    state.selectedPresetItemIds.clear();
    state.wbTargetName = savedBook;
    notifyToast(
      'success',
      `已将 ${createdUids.length} 个预设模块转存为世界书「${savedBook}」，可在酒馆世界书或人设管理中直接选用！`
    );
    renderWorkbenchModal();
  } catch (err) {
    notifyToast('error', `转换保存世界书失败：${err?.message || err}`);
  }
}

/* ============================================================================
 * 事件委托绑定（工作台 + 设置页 + 宿主顶栏/魔棒入口）
 * ========================================================================== */

function bindModalDelegatedEvents(modal) {
  modal.addEventListener('click', async (ev) => {
    const actionEl = ev.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.getAttribute('data-action');
    if (!action) return;

    if (action === 'backdrop-close') {
      if (ev.target === actionEl) closeWorkbenchModal();
      return;
    }
    if (action === 'close-workbench') {
      closeWorkbenchModal();
      return;
    }
    if (action === 'switch-mode') {
      const nextMode = actionEl.getAttribute('data-mode');
      if (nextMode && state.mode !== nextMode) {
        state.mode = nextMode;
        state.mobilePane = 'left';
        await ensureActiveWorldbooksHydrated();
        renderWorkbenchModal();
      }
      return;
    }
    if (action === 'set-convert-dir') {
      const dir = actionEl.getAttribute('data-dir');
      if (dir && state.convertDir !== dir) {
        state.convertDir = dir;
        state.mobilePane = 'left';
        await ensureActiveWorldbooksHydrated();
        renderWorkbenchModal();
      }
      return;
    }
    if (action === 'set-mobile-pane') {
      state.mobilePane = actionEl.getAttribute('data-pane') || 'left';
      renderWorkbenchModal();
      return;
    }
    if (action === 'refresh-host-lists') {
      state.loadedHostPresets.clear();
      state.loadedHostWorldbooks.clear();
      refreshHostPresetNames();
      refreshHostWorldbookNames();
      await ensureActiveWorldbooksHydrated();
      renderWorkbenchModal();
      notifyToast('success', '已刷新酒馆预设与世界书列表！');
      return;
    }
    if (action === 'open-external-json') {
      const expect = actionEl.getAttribute('data-expect') || 'preset';
      const fileInput = modal.querySelector('#st_ps_hidden_file_input');
      if (fileInput) {
        fileInput.setAttribute('data-expect', expect);
        fileInput.value = '';
        fileInput.click();
      }
      return;
    }
    if (action === 'set-preset-source-type') {
      state.presetSourceType = actionEl.getAttribute('data-src-type') || 'host';
      state.selectedPresetItemIds.clear();
      state.presetNewNameDirty = false;
      renderWorkbenchModal();
      return;
    }
    if (action === 'set-wb-source-type') {
      state.wbSourceType = actionEl.getAttribute('data-src-type') || 'host';
      state.selectedWbItemUids.clear();
      state.wbNewNameDirty = false;
      await ensureActiveWorldbooksHydrated();
      renderWorkbenchModal();
      return;
    }
    if (action === 'set-preset-filter') {
      state.presetSourceFilter = actionEl.getAttribute('data-filter') || 'custom';
      renderWorkbenchModal();
      return;
    }
    if (action === 'set-wb-filter') {
      state.wbSourceFilter = actionEl.getAttribute('data-filter') || 'all';
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-preset-preview') {
      ev.stopPropagation();
      const id = actionEl.getAttribute('data-item-id');
      if (!id) return;
      if (state.expandedPresetPreviewIds.has(id)) {
        state.expandedPresetPreviewIds.delete(id);
      } else {
        state.expandedPresetPreviewIds.add(id);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-wb-preview') {
      ev.stopPropagation();
      const uid = Number(actionEl.getAttribute('data-uid'));
      if (!Number.isInteger(uid)) return;
      if (state.expandedWbPreviewUids.has(uid)) {
        state.expandedWbPreviewUids.delete(uid);
      } else {
        state.expandedWbPreviewUids.add(uid);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-preset-item') {
      if (ev.target.closest('[data-action="toggle-preset-preview"]')) return;
      const id = actionEl.getAttribute('data-item-id');
      if (!id) return;
      const visible = getFilteredPresetSourceItems().filter((x) => !x.isPureMarker);
      const willSelect = !state.selectedPresetItemIds.has(id);

      if (ev.shiftKey && state.lastClickedPresetItemId) {
        const idxA = visible.findIndex((x) => x.identifier === state.lastClickedPresetItemId);
        const idxB = visible.findIndex((x) => x.identifier === id);
        if (idxA >= 0 && idxB >= 0) {
          const [start, end] = idxA < idxB ? [idxA, idxB] : [idxB, idxA];
          for (let i = start; i <= end; i += 1) {
            if (willSelect) state.selectedPresetItemIds.add(visible[i].identifier);
            else state.selectedPresetItemIds.delete(visible[i].identifier);
          }
        }
      } else if (willSelect) {
        state.selectedPresetItemIds.add(id);
      } else {
        state.selectedPresetItemIds.delete(id);
      }
      state.lastClickedPresetItemId = id;
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-wb-item') {
      if (ev.target.closest('[data-action="toggle-wb-preview"]')) return;
      const uid = Number(actionEl.getAttribute('data-uid'));
      if (!Number.isInteger(uid)) return;
      const visible = getFilteredWorldbookSourceItems();
      const willSelect = !state.selectedWbItemUids.has(uid);

      if (ev.shiftKey && state.lastClickedWbUid !== null) {
        const idxA = visible.findIndex((x) => x.uid === state.lastClickedWbUid);
        const idxB = visible.findIndex((x) => x.uid === uid);
        if (idxA >= 0 && idxB >= 0) {
          const [start, end] = idxA < idxB ? [idxA, idxB] : [idxB, idxA];
          for (let i = start; i <= end; i += 1) {
            if (willSelect) state.selectedWbItemUids.add(visible[i].uid);
            else state.selectedWbItemUids.delete(visible[i].uid);
          }
        }
      } else if (willSelect) {
        state.selectedWbItemUids.add(uid);
      } else {
        state.selectedWbItemUids.delete(uid);
      }
      state.lastClickedWbUid = uid;
      renderWorkbenchModal();
      return;
    }
    if (action === 'select-all-visible-preset') {
      for (const item of getFilteredPresetSourceItems()) {
        if (!item.isPureMarker) state.selectedPresetItemIds.add(item.identifier);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'clear-selected-preset') {
      state.selectedPresetItemIds.clear();
      renderWorkbenchModal();
      return;
    }
    if (action === 'select-all-visible-wb') {
      for (const item of getFilteredWorldbookSourceItems()) {
        state.selectedWbItemUids.add(item.uid);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'clear-selected-wb') {
      state.selectedWbItemUids.clear();
      renderWorkbenchModal();
      return;
    }
    if (action === 'set-preset-save-mode') {
      state.presetSaveMode = actionEl.getAttribute('data-save-mode') || 'save_as';
      renderWorkbenchModal();
      return;
    }
    if (action === 'set-wb-save-mode') {
      state.wbSaveMode = actionEl.getAttribute('data-save-mode') || 'save_as';
      renderWorkbenchModal();
      return;
    }
    if (action === 'set-conv-wb-save-mode') {
      state.convToWbSaveMode = actionEl.getAttribute('data-save-mode') || 'new_wb';
      renderWorkbenchModal();
      return;
    }
    if (action === 'backup-base-preset') {
      const data = readHostOpenAiPreset(state.presetTargetName);
      if (data) {
        downloadJsonFile(`${state.presetTargetName}_原底板备份.json`, data);
        notifyToast('success', `已导出「${state.presetTargetName}」备份文件！`);
      }
      return;
    }
    if (action === 'backup-base-wb') {
      if (state.wbTargetName && state.wbTargetName !== '__NEW_BLANK__') {
        const data = await readHostWorldbook(state.wbTargetName);
        downloadJsonFile(`${state.wbTargetName}_原世界书备份.json`, data);
        notifyToast('success', `已导出「${state.wbTargetName}」备份文件！`);
      }
      return;
    }
    if (action === 'download-active-preset-source') {
      const data = getActivePresetSourceData();
      const title = getActivePresetSourceTitle() || '预设导出';
      if (data) downloadJsonFile(`${title}.json`, data);
      return;
    }
    if (action === 'download-active-wb-source') {
      const data = getActiveWorldbookSourceDataSync();
      const title = getActiveWorldbookSourceTitle() || '世界书导出';
      if (data) downloadJsonFile(`${title}.json`, data);
      return;
    }
    if (action === 'execute-preset-stitch') {
      await executePresetStitch({ fromWorldbook: false, downloadOnly: false });
      return;
    }
    if (action === 'download-stitched-preset') {
      await executePresetStitch({ fromWorldbook: false, downloadOnly: true });
      return;
    }
    if (action === 'execute-wb-to-preset') {
      await executePresetStitch({ fromWorldbook: true, downloadOnly: false });
      return;
    }
    if (action === 'download-wb-to-preset') {
      await executePresetStitch({ fromWorldbook: true, downloadOnly: true });
      return;
    }
    if (action === 'execute-wb-stitch') {
      await executeWorldbookStitch({ downloadOnly: false });
      return;
    }
    if (action === 'download-stitched-wb') {
      await executeWorldbookStitch({ downloadOnly: true });
      return;
    }
    if (action === 'execute-preset-to-wb') {
      await executePresetToWorldbookConvert({ downloadOnly: false });
      return;
    }
    if (action === 'download-preset-to-wb') {
      await executePresetToWorldbookConvert({ downloadOnly: true });
      return;
    }
    if (action === 'unstitch-preset-batch') {
      const batchId = actionEl.getAttribute('data-batch-id');
      if (batchId) await handleUnstitchPresetBatch(batchId);
      return;
    }
    if (action === 'unstitch-wb-batch') {
      const batchId = actionEl.getAttribute('data-batch-id');
      if (batchId) await handleUnstitchWorldbookBatch(batchId);
      return;
    }
    if (action === 'move-base-preset-item') {
      const itemId = actionEl.getAttribute('data-item-id');
      const dir = actionEl.getAttribute('data-dir');
      if (itemId && dir) await handleMoveBasePresetItem(itemId, dir);
      return;
    }
    if (action === 'perform-self-update') {
      await performExtensionSelfUpdate();
      return;
    }
    if (action === 'dismiss-update-banner') {
      state.updateDismissedThisSession = true;
      renderWorkbenchModal();
    }
  });

  modal.addEventListener('change', async (ev) => {
    const target = ev.target;
    if (target.id === 'st_ps_hidden_file_input') {
      const expect = target.getAttribute('data-expect') || 'preset';
      await handleExternalJsonFilesSelected(target.files, expect);
      return;
    }

    const changeKey = target.getAttribute('data-change');
    if (!changeKey) return;

    if (changeKey === 'preset-source-select') {
      state.presetSourceKey = target.value;
      state.selectedPresetItemIds.clear();
      state.convToWbNewNameDirty = false;
      await ensureActiveWorldbooksHydrated();
      renderWorkbenchModal();
    } else if (changeKey === 'wb-source-select') {
      state.wbSourceKey = target.value;
      state.selectedWbItemUids.clear();
      state.wbNewNameDirty = false;
      await ensureActiveWorldbooksHydrated();
      renderWorkbenchModal();
    } else if (changeKey === 'preset-target-select') {
      state.presetTargetName = target.value;
      state.presetNewNameDirty = false;
      await ensureActiveWorldbooksHydrated();
      renderWorkbenchModal();
    } else if (changeKey === 'preset-anchor-select') {
      state.presetAnchorId = target.value;
      renderWorkbenchModal();
    } else if (changeKey === 'conv-preset-anchor-select') {
      state.convToPresetAnchorId = target.value;
      renderWorkbenchModal();
    } else if (changeKey === 'preset-default-enable') {
      state.presetDefaultEnable = Boolean(target.checked);
      renderWorkbenchModal();
    } else if (changeKey === 'preset-add-prefix') {
      state.presetAddSourcePrefix = Boolean(target.checked);
      renderWorkbenchModal();
    } else if (changeKey === 'preset-switch-active') {
      state.presetSwitchActiveAfterSave = Boolean(target.checked);
    } else if (changeKey === 'wb-target-select') {
      state.wbTargetName = target.value;
      state.wbNewNameDirty = false;
      if (state.wbTargetName === '__NEW_BLANK__') {
        state.wbSaveMode = 'save_as';
      }
      await ensureActiveWorldbooksHydrated();
      renderWorkbenchModal();
    } else if (changeKey === 'wb-conflict-strategy') {
      state.wbConflictStrategy = target.value;
    } else if (changeKey === 'wb-add-prefix') {
      state.wbAddSourcePrefix = Boolean(target.checked);
    } else if (changeKey === 'conv-to-wb-trigger') {
      state.convToWbTriggerMode = target.value;
      renderWorkbenchModal();
    } else if (changeKey === 'conv-to-wb-pos') {
      state.convToWbPositionMode = target.value;
      renderWorkbenchModal();
    } else if (changeKey === 'conv-to-wb-target-select') {
      state.convToWbTargetName = target.value;
      await ensureActiveWorldbooksHydrated();
      renderWorkbenchModal();
    } else if (changeKey === 'conv-to-preset-pos-mode') {
      state.convToPresetPositionMode = target.value;
      renderWorkbenchModal();
    }
  });

  modal.addEventListener('input', (ev) => {
    const target = ev.target;
    const inputKey = target.getAttribute('data-input');
    if (!inputKey) return;

    if (inputKey === 'preset-source-search') {
      const cursor = target.selectionStart;
      state.presetSourceSearch = target.value;
      renderWorkbenchModal();
      const nextInput = modal.querySelector('[data-input="preset-source-search"]');
      if (nextInput) {
        nextInput.focus();
        try {
          nextInput.setSelectionRange(cursor, cursor);
        } catch (_e) {}
      }
    } else if (inputKey === 'wb-source-search') {
      const cursor = target.selectionStart;
      state.wbSourceSearch = target.value;
      renderWorkbenchModal();
      const nextInput = modal.querySelector('[data-input="wb-source-search"]');
      if (nextInput) {
        nextInput.focus();
        try {
          nextInput.setSelectionRange(cursor, cursor);
        } catch (_e) {}
      }
    } else if (inputKey === 'preset-new-name') {
      state.presetNewName = target.value;
      state.presetNewNameDirty = true;
    } else if (inputKey === 'wb-new-name') {
      state.wbNewName = target.value;
      state.wbNewNameDirty = true;
    } else if (inputKey === 'conv-to-wb-new-name') {
      state.convToWbNewName = target.value;
      state.convToWbNewNameDirty = true;
    } else if (inputKey === 'conv-to-wb-key') {
      state.convToWbDefaultKey = target.value;
    } else if (inputKey === 'conv-to-wb-depth') {
      state.convToWbDepth = Math.max(0, Number(target.value) || 0);
    } else if (inputKey === 'conv-to-preset-depth') {
      state.convToPresetDepth = Math.max(0, Number(target.value) || 0);
    }
  });
}

/* ============================================================================
 * 入口挂载（顶栏图标、魔棒菜单、设置页、斜杠命令、TRT 返回手势）
 * ========================================================================== */

function syncHostEntryButtons() {
  const settings = getSettings();

  // 1. 顶栏图标按钮
  let topBtn = document.getElementById('st_ps_topbar_holder');
  if (settings.showTopbarButton) {
    if (!topBtn) {
      const topBar =
        document.getElementById('top-settings-holder') ||
        document.getElementById('top-bar');
      if (topBar) {
        topBtn = document.createElement('div');
        topBtn.id = 'st_ps_topbar_holder';
        topBtn.className = 'drawer st-ps-topbar-drawer';
        topBtn.innerHTML = `
          <div class="drawer-toggle">
            <div id="st_ps_topbar_icon" class="drawer-icon fa-solid fa-scissors fa-fw closedIcon interactable" tabindex="0" role="button" title="预设与世界书缝合管理"></div>
          </div>
        `;
        topBtn.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          openWorkbenchModal();
        });
        topBar.appendChild(topBtn);
      }
    }
  } else if (topBtn) {
    topBtn.remove();
  }

  // 2. 魔棒扩展菜单入口
  let wandItem = document.getElementById('st_ps_wand_menu_item');
  if (settings.showWandButton) {
    if (!wandItem) {
      const extMenu = document.getElementById('extensionsMenu');
      if (extMenu) {
        wandItem = document.createElement('div');
        wandItem.id = 'st_ps_wand_menu_item';
        wandItem.className = 'list-group-item flex-container flexGap5 interactable';
        wandItem.tabIndex = 0;
        wandItem.innerHTML = `
          <div class="fa-solid fa-scissors extensionsMenuExtensionButton"></div>
          <span>预设与世界书缝合管理</span>
        `;
        wandItem.addEventListener('click', () => {
          openWorkbenchModal();
        });
        extMenu.appendChild(wandItem);
      }
    }
  } else if (wandItem) {
    wandItem.remove();
  }
}

function renderSettingsUpdateBanner() {
  const banner = document.getElementById('st_ps_settings_update_banner');
  if (!banner) return;
  if (!state.updateAvailable) {
    banner.hidden = true;
    banner.innerHTML = '';
    return;
  }
  banner.hidden = false;
  banner.innerHTML = `
    <span>✨ 检测到新版本可用！</span>
    <button id="st_ps_settings_do_update_btn" type="button" class="menu_button interactable st-ps-primary-btn st-ps-mini-btn" ${state.isUpdatingExtension ? 'disabled' : ''}>
      ${state.isUpdatingExtension ? '更新中…' : '一键更新并刷新'}
    </button>
  `;
  banner.querySelector('#st_ps_settings_do_update_btn')?.addEventListener('click', () => {
    performExtensionSelfUpdate();
  });
}

async function mountSettingsPanel() {
  if (document.getElementById('st_ps_settings_panel')) return;
  const container = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
  if (!container) return;

  try {
    const htmlUrl = new URL('./settings.html', import.meta.url).href;
    const resp = await fetch(htmlUrl);
    if (!resp.ok) return;
    const html = await resp.text();
    const wrapper = document.createElement('div');
    wrapper.innerHTML = html;
    const root = wrapper.firstElementChild;
    if (!root) return;
    container.appendChild(root);

    const settings = getSettings();
    const topbarCb = root.querySelector('#st_ps_cfg_topbar');
    const wandCb = root.querySelector('#st_ps_cfg_wand');
    const autoUpdCb = root.querySelector('#st_ps_cfg_auto_update');
    const verLabel = root.querySelector('#st_ps_version_label');

    if (verLabel) verLabel.textContent = `当前版本 v${CURRENT_EXT_VERSION}`;
    if (topbarCb) {
      topbarCb.checked = Boolean(settings.showTopbarButton);
      topbarCb.addEventListener('change', () => {
        settings.showTopbarButton = Boolean(topbarCb.checked);
        saveSettings();
        syncHostEntryButtons();
      });
    }
    if (wandCb) {
      wandCb.checked = Boolean(settings.showWandButton);
      wandCb.addEventListener('change', () => {
        settings.showWandButton = Boolean(wandCb.checked);
        saveSettings();
        syncHostEntryButtons();
      });
    }
    if (autoUpdCb) {
      autoUpdCb.checked = Boolean(settings.autoCheckUpdate);
      autoUpdCb.addEventListener('change', () => {
        settings.autoCheckUpdate = Boolean(autoUpdCb.checked);
        saveSettings();
      });
    }

    root.querySelector('#st_ps_open_workbench_btn')?.addEventListener('click', () => {
      openWorkbenchModal();
    });
    root.querySelector('#st_ps_check_update_btn')?.addEventListener('click', () => {
      checkExtensionUpdateStatus({ manual: true });
    });
    renderSettingsUpdateBanner();
  } catch (err) {
    console.warn(`[${MODULE_ID}] 挂载扩展设置面板提示:`, err);
  }
}

function registerSlashCommand() {
  try {
    const ctx = getContext();
    const parser = ctx.SlashCommandParser;
    const cmdClass = ctx.SlashCommand;
    if (!parser?.addCommandObject || !cmdClass?.fromProps) return;
    if (parser.commands?.stitcher) return;

    parser.addCommandObject(
      cmdClass.fromProps({
        name: 'stitcher',
        callback: async (_args, unnamed) => {
          const m = String(unnamed || '').trim().toLowerCase();
          if (m === 'wb' || m === 'worldbook') await openWorkbenchModal('worldbook');
          else if (m === 'convert') await openWorkbenchModal('convert');
          else await openWorkbenchModal('preset');
          return '';
        },
        helpString: '打开预设与世界书缝合管理工作台（可选参数：preset / worldbook / convert）',
      })
    );
  } catch (_e) {}
}

function registerBackGestureAndEsc() {
  const onKeyDown = (ev) => {
    if (ev.key === 'Escape' && state.modalOpen && !document.getElementById('st_ps_confirm_dialog')) {
      ev.stopPropagation();
      closeWorkbenchModal();
    }
  };
  document.addEventListener('keydown', onKeyDown);
  state.disposers.push(() => document.removeEventListener('keydown', onKeyDown));

  const prevBack = globalThis.__TAURITAVERN_HANDLE_BACK__;
  state.prevBackHandler = typeof prevBack === 'function' ? prevBack : null;

  const ourBackHandler = () => {
    const confirmDlg = document.getElementById('st_ps_confirm_dialog');
    if (confirmDlg) {
      confirmDlg.querySelector('[data-dialog-action="cancel"]')?.click();
      return true;
    }
    if (state.modalOpen) {
      closeWorkbenchModal();
      return true;
    }
    if (typeof state.prevBackHandler === 'function') {
      return state.prevBackHandler();
    }
    return false;
  };

  globalThis.__TAURITAVERN_HANDLE_BACK__ = ourBackHandler;
  state.disposers.push(() => {
    if (globalThis.__TAURITAVERN_HANDLE_BACK__ === ourBackHandler) {
      globalThis.__TAURITAVERN_HANDLE_BACK__ = state.prevBackHandler || undefined;
    }
  });
}

async function initExtensionRuntime() {
  if (state.initialized) return;
  state.initialized = true;

  if (isTauriTavernHost()) {
    await waitForTauriTavernReady();
  }

  getSettings();
  await probeHostModules();
  await mountSettingsPanel();
  syncHostEntryButtons();
  registerSlashCommand();
  registerBackGestureAndEsc();

  const ctx = getContext();
  const evSource = ctx.eventSource;
  const evTypes = ctx.event_types || {};
  if (evSource?.on && evTypes.APP_READY) {
    const onReady = () => {
      mountSettingsPanel();
      syncHostEntryButtons();
    };
    evSource.on(evTypes.APP_READY, onReady);
    state.disposers.push(() => evSource.removeListener?.(evTypes.APP_READY, onReady));
  }

  if (getSettings().autoCheckUpdate) {
    state.updateCheckTimerId = setTimeout(() => {
      checkExtensionUpdateStatus({ manual: false });
    }, 3500);
  }
}

export function onActivate() {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initExtensionRuntime(), { once: true });
  } else {
    setTimeout(() => initExtensionRuntime(), 0);
  }
}

export function onDisable() {
  state.initialized = false;
  if (state.updateCheckTimerId) {
    clearTimeout(state.updateCheckTimerId);
    state.updateCheckTimerId = null;
  }
  for (const dispose of state.disposers.splice(0)) {
    try {
      dispose();
    } catch (_e) {}
  }
  closeWorkbenchModal();
  document.getElementById('st_ps_confirm_dialog')?.remove();
  document.getElementById('st_ps_workbench_modal')?.remove();
  document.getElementById('st_ps_topbar_holder')?.remove();
  document.getElementById('st_ps_wand_menu_item')?.remove();
  document.getElementById('st_ps_settings_panel')?.remove();
}

export function onClean() {
  onDisable();
}

// 兼容未执行 hooks.activate 的旧版 SillyTavern / Luker 加载器自动自举
setTimeout(() => {
  if (!state.initialized) {
    initExtensionRuntime().catch((err) => {
      console.error(`[${MODULE_ID}] 初始化异常:`, err);
    });
  }
}, 50);
