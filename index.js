/**
 * st-prompt-stitcher — 预设与世界书缝合管理
 * Copyright (C) 2026 Wellilam
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

const MODULE_ID = 'st-prompt-stitcher';
const EXTENSION_FOLDER = 'third-party/st-prompt-stitcher';
const CURRENT_EXT_VERSION = '1.5.2';
const UPDATE_CHECK_COOLDOWN_MS = 15 * 60 * 1000;
const SESSION_UPDATE_TS_KEY = 'st_ps_last_update_check_ts';
const SESSION_HAS_UPDATE_KEY = 'st_ps_update_available_cache';

const BUILTIN_PRESET_SLOTS = Object.freeze({
  main: { label: 'Main 主提示词', isPureMarker: false },
  worldInfoBefore: { label: '世界书 (角色前)', isPureMarker: true },
  personaDescription: { label: 'User 人设描述', isPureMarker: true },
  charDescription: { label: '角色设定描述', isPureMarker: true },
  charPersonality: { label: '角色性格', isPureMarker: true },
  scenario: { label: '场景设定', isPureMarker: true },
  enhanceDefinitions: { label: 'Enhance 增强定义', isPureMarker: false },
  nsfw: { label: 'Auxiliary 辅助提示词', isPureMarker: false },
  worldInfoAfter: { label: '世界书 (角色后)', isPureMarker: true },
  dialogueExamples: { label: '示例对话', isPureMarker: true },
  chatHistory: { label: '聊天记录 (Chat History)', isPureMarker: true },
  jailbreak: { label: '底部指令 (Post-History)', isPureMarker: false },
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

const WB_POSITION_LABELS = Object.freeze({
  0: '角色前',
  1: '角色后',
  2: '注释前',
  3: '注释后',
  4: '@D 深度',
  5: '示例前',
  6: '示例后',
  7: '➡️ 锚点',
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
  lastWorkspaceView: 'stitch',
  ledger: {
    presets: {},
    worldbooks: {},
  },
});

const state = {
  initialized: false,
  disposers: [],
  modalOpen: false,
  workspaceView: 'stitch', // 'stitch' | 'manage'
  manageDomain: 'preset', // 'preset' | 'worldbook'
  manageSearch: '',
  managePresetFilter: 'all_ordered', // 'all_ordered' | 'custom_only' | 'enabled_only'
  manageWbFilter: 'all', // 'all' | 'constant' | 'keyword' | 'enabled'
  manageSelectedPresetIds: new Set(),
  manageLastClickedPresetId: '',
  manageSelectedWbUids: new Set(),
  manageLastClickedWbUid: null,
  manageBatchTargetRow: '1',
  wbAutoSyncOrderOnMove: true,
  wbOrderSortDir: 'asc', // 'asc' | 'desc'
  mode: 'preset', // 'preset' | 'worldbook' | 'convert'
  convertDir: 'preset_to_wb', // 'preset_to_wb' | 'wb_to_preset'
  mobilePane: 'left', // 'left' | 'right'

  hostPresetNames: [],
  hostWorldbookNames: [],
  apiFetchedWorldbookNames: [],
  hasFetchedWorldbookListFromApi: false,
  hostAccountHandle: '',
  loadedHostPresets: new Map(),
  loadedHostWorldbooks: new Map(),
  externalFiles: new Map(),

  // 左侧预设素材状态
  presetSourceType: 'host', // 'host' | 'external'
  presetSourceKey: '',
  presetSourceFilter: 'custom', // 'custom' | 'regex_only' | 'script_only' | 'prompt_only' | 'with_builtin' | 'enabled' | 'all'
  presetSourceSearch: '',
  presetSourceGroupMode: 'auto', // 'auto' | 'grouped' | 'flat'
  expandedPresetSourceGroupKeys: new Set(),
  sourceGroupsInitializedFor: '',
  selectedPresetItemIds: new Set(),
  selectedPresetRegexIds: new Set(),
  selectedPresetScriptIds: new Set(),
  lastClickedPresetItemId: '',
  expandedPresetPreviewIds: new Set(),
  expandedPresetRegexPreviewIds: new Set(),
  expandedPresetScriptPreviewIds: new Set(),

  // 右侧目标预设草稿与任意条目定位状态
  presetTargetName: '',
  presetDraft: null, // { baseName, data, stagedMeta: Map, stagedRegexMeta: Map, stagedScriptMeta: Map, dirty: boolean }
  presetAnchorTargetId: 'chatHistory', // '__TOP__' | '__BOTTOM__' | entry identifier
  presetAnchorPos: 'before', // 'before' | 'after'
  presetDefaultEnable: true,
  presetAddSourcePrefix: false,
  presetSaveMode: 'save_as', // 'save_as' | 'overwrite'
  presetNewName: '',
  presetNewNameDirty: false,
  presetSwitchActiveAfterSave: true,
  presetShowHistoryDrawer: false,
  presetTargetGroupMode: 'auto', // 'auto' | 'grouped' | 'flat'
  expandedPresetTargetGroupKeys: new Set(),
  targetGroupsInitializedFor: '',
  expandedTargetPresetIds: new Set(),
  expandedTargetRegexIds: new Set(),
  expandedTargetScriptIds: new Set(),

  // 左侧世界书素材状态
  wbSourceType: 'host', // 'host' | 'external'
  wbSourceKey: '',
  wbSourceFilter: 'all', // 'all' | 'constant' | 'keyword' | 'enabled'
  wbSourceSearch: '',
  selectedWbItemUids: new Set(),
  lastClickedWbUid: null,
  expandedWbPreviewUids: new Set(),

  // 右侧目标世界书草稿与任意条目定位状态
  wbTargetName: '',
  wbUserExplicitlyPickedBlank: false,
  wbDraft: null, // { baseName, data, uidOrder: number[], stagedMeta: Map<uid, { sourceName, sourceKind, name }>, dirty: boolean }
  wbAnchorTargetUid: '__BOTTOM__', // '__TOP__' | '__BOTTOM__' | number uid
  wbAnchorPos: 'after', // 'before' | 'after'
  wbConflictStrategy: 'coexist', // 'coexist' | 'skip_same_title' | 'overwrite_same_title'
  wbAddSourcePrefix: false,
  wbSaveMode: 'save_as', // 'save_as' | 'overwrite'
  wbNewName: '',
  wbNewNameDirty: false,
  wbShowHistoryDrawer: false,
  expandedTargetWbUids: new Set(),

  // 互转转换参数
  convToWbTriggerMode: 'constant', // 'constant' | 'keyword'
  convToWbDefaultKey: '',
  convToWbPositionMode: 'auto', // 'auto' | '0' | '1' | '4'
  convToWbDepth: 4,
  convToPresetPositionMode: 'auto', // 'auto' | 'relative' | 'depth'
  convToPresetDepth: 4,

  // 拖拽排序临时状态
  dragContext: null, // { kind: 'preset'|'wb', id: string|number }
  pointerDrag: null,

  // 可搜索、可分类筛选的 A/B 资源选择器弹层状态
  pickerOpenFor: '', // '' | 'source' | 'target'
  pickerTab: 'preset', // 'preset' | 'worldbook' | 'external' | 'all'
  pickerSearch: '',

  // 「放进 B」的目标插入位置选择弹层与新插入定位高亮状态
  insertPickerOpen: false,
  insertPickerSearch: '',
  insertPickerPending: null, // { mode: 'checked' | 'single' | 'group', itemId?: string, uid?: number, itemIds?: string[], groupLabel?: string }
  insertPickerSelectedRegexIds: new Set(),
  insertPickerSelectedScriptIds: new Set(),
  insertPickerSyncScriptVars: false,
  insertPickerSyncPromptGroups: true,
  insertPickerMacroMode: 'unwrap', // 'unwrap' | 'bundle_chain' | 'keep_raw'
  justInsertedPresetIds: new Set(),
  justInsertedRegexIds: new Set(),
  justInsertedScriptIds: new Set(),
  justInsertedWbUids: new Set(),
  pendingScrollToInserted: false,

  // 更新检测状态
  updateAvailable: false,
  updateDismissedThisSession: false,
  updateScopeGlobal: false,
  isCheckingUpdate: false,
  isUpdatingExtension: false,
  updateCheckTimerId: null,
  hasShownAutoUpdateToast: false,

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

function confirmUserAction(title, messageHtml, { okText = '确认', cancelText = '取消', danger = false } = {}) {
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
          <button type="button" class="menu_button interactable" data-dialog-action="cancel">${escapeHtml(cancelText)}</button>
          <button type="button" class="menu_button interactable ${danger ? 'st-ps-btn-danger' : 'st-ps-btn-accent'}" data-dialog-action="ok">${escapeHtml(okText)}</button>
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
 * 宿主预设与世界书读写层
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

/**
 * SillyTavern openai.js settingsToUpdate 精确映射表：[presetJsonKey, oaiSettingsKey, isConnectionField]
 * 注意：oai_settings 中温度等 8 项采样键名为 temp_openai / freq_pen_openai 等，与预设 JSON 键名不同！
 */
const OAI_PRESET_SETTINGS_BINDINGS = Object.freeze([
  ['chat_completion_source', 'chat_completion_source', true],
  ['temperature', 'temp_openai', false],
  ['frequency_penalty', 'freq_pen_openai', false],
  ['presence_penalty', 'pres_pen_openai', false],
  ['top_p', 'top_p_openai', false],
  ['top_k', 'top_k_openai', false],
  ['top_a', 'top_a_openai', false],
  ['min_p', 'min_p_openai', false],
  ['repetition_penalty', 'repetition_penalty_openai', false],
  ['max_context_unlocked', 'max_context_unlocked', false],
  ['group_models', 'group_models', true],
  ['sort_models', 'sort_models', true],
  ['openai_model', 'openai_model', true],
  ['claude_model', 'claude_model', true],
  ['openrouter_model', 'openrouter_model', true],
  ['openrouter_use_fallback', 'openrouter_use_fallback', true],
  ['openrouter_providers', 'openrouter_providers', true],
  ['openrouter_quantizations', 'openrouter_quantizations', true],
  ['openrouter_allow_fallbacks', 'openrouter_allow_fallbacks', true],
  ['openrouter_middleout', 'openrouter_middleout', true],
  ['tool_reasoning_mode', 'tool_reasoning_mode', false],
  ['ai21_model', 'ai21_model', true],
  ['mistralai_model', 'mistralai_model', true],
  ['cohere_model', 'cohere_model', true],
  ['perplexity_model', 'perplexity_model', true],
  ['groq_model', 'groq_model', true],
  ['chutes_model', 'chutes_model', true],
  ['siliconflow_model', 'siliconflow_model', true],
  ['siliconflow_endpoint', 'siliconflow_endpoint', true],
  ['minimax_model', 'minimax_model', true],
  ['minimax_endpoint', 'minimax_endpoint', true],
  ['electronhub_model', 'electronhub_model', true],
  ['nanogpt_model', 'nanogpt_model', true],
  ['nanogpt_provider', 'nanogpt_provider', true],
  ['nanogpt_payg_override', 'nanogpt_payg_override', true],
  ['deepseek_model', 'deepseek_model', true],
  ['aimlapi_model', 'aimlapi_model', true],
  ['xai_model', 'xai_model', true],
  ['pollinations_model', 'pollinations_model', true],
  ['pollinations_endpoint', 'pollinations_endpoint', true],
  ['moonshot_model', 'moonshot_model', true],
  ['fireworks_model', 'fireworks_model', true],
  ['cometapi_model', 'cometapi_model', true],
  ['custom_model', 'custom_model', true],
  ['custom_url', 'custom_url', true],
  ['custom_include_body', 'custom_include_body', true],
  ['custom_exclude_body', 'custom_exclude_body', true],
  ['custom_include_headers', 'custom_include_headers', true],
  ['custom_prompt_post_processing', 'custom_prompt_post_processing', true],
  ['google_model', 'google_model', true],
  ['vertexai_model', 'vertexai_model', true],
  ['zai_model', 'zai_model', true],
  ['zai_endpoint', 'zai_endpoint', true],
  ['workers_ai_model', 'workers_ai_model', true],
  ['workers_ai_account_id', 'workers_ai_account_id', true],
  ['openai_max_context', 'openai_max_context', false],
  ['openai_max_tokens', 'openai_max_tokens', false],
  ['names_behavior', 'names_behavior', false],
  ['send_if_empty', 'send_if_empty', false],
  ['impersonation_prompt', 'impersonation_prompt', false],
  ['new_chat_prompt', 'new_chat_prompt', false],
  ['new_group_chat_prompt', 'new_group_chat_prompt', false],
  ['new_example_chat_prompt', 'new_example_chat_prompt', false],
  ['continue_nudge_prompt', 'continue_nudge_prompt', false],
  ['bias_preset_selected', 'bias_preset_selected', false],
  ['reverse_proxy', 'reverse_proxy', true],
  ['wi_format', 'wi_format', false],
  ['scenario_format', 'scenario_format', false],
  ['personality_format', 'personality_format', false],
  ['group_nudge_prompt', 'group_nudge_prompt', false],
  ['stream_openai', 'stream_openai', false],
  ['prompts', 'prompts', false],
  ['prompt_order', 'prompt_order', false],
  ['show_external_models', 'show_external_models', true],
  ['proxy_password', 'proxy_password', true],
  ['assistant_prefill', 'assistant_prefill', false],
  ['assistant_impersonation', 'assistant_impersonation', false],
  ['use_sysprompt', 'use_sysprompt', false],
  ['vertexai_auth_mode', 'vertexai_auth_mode', true],
  ['vertexai_region', 'vertexai_region', true],
  ['vertexai_express_project_id', 'vertexai_express_project_id', true],
  ['squash_system_messages', 'squash_system_messages', false],
  ['media_inlining', 'media_inlining', false],
  ['inline_image_quality', 'inline_image_quality', false],
  ['continue_prefill', 'continue_prefill', false],
  ['continue_postfix', 'continue_postfix', false],
  ['function_calling', 'function_calling', false],
  ['tool_call_recurse_limit', 'tool_call_recurse_limit', false],
  ['show_thoughts', 'show_thoughts', false],
  ['reasoning_effort', 'reasoning_effort', false],
  ['verbosity', 'verbosity', false],
  ['enable_web_search', 'enable_web_search', false],
  ['seed', 'seed', false],
  ['n', 'n', false],
  ['bypass_status_check', 'bypass_status_check', true],
  ['request_images', 'request_images', false],
  ['request_image_aspect_ratio', 'request_image_aspect_ratio', false],
  ['request_image_resolution', 'request_image_resolution', false],
  ['azure_base_url', 'azure_base_url', true],
  ['azure_deployment_name', 'azure_deployment_name', true],
  ['azure_api_version', 'azure_api_version', true],
  ['azure_openai_model', 'azure_openai_model', true],
]);

function tryParsePresetObj(raw) {
  if (!raw) return null;
  let obj = raw;
  if (typeof obj === 'string') {
    try {
      obj = JSON.parse(obj);
    } catch (_e) {
      return null;
    }
  }
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    return obj;
  }
  return null;
}

/**
 * 直接从宿主 PresetManager 内存列表读取指定预设的最新已保存对象（绕过旧会话缓存）
 */
function readStoredOpenAiPresetFromManager(name) {
  const target = String(name || '').trim();
  if (!target) return null;
  const pm = getOpenAiPresetManager();
  if (!pm) return null;

  try {
    const { presets, preset_names } = pm.getPresetList?.('openai') || pm.getPresetList?.() || {};
    let raw = null;
    if (Array.isArray(presets) && preset_names) {
      let idx = -1;
      if (Array.isArray(preset_names)) {
        idx = preset_names.indexOf(target);
        if (idx < 0) {
          idx = preset_names.findIndex(
            (n) => String(n || '').trim().toLowerCase() === target.toLowerCase()
          );
        }
      } else if (typeof preset_names === 'object') {
        if (preset_names[target] !== undefined) {
          idx = Number(preset_names[target]);
        } else {
          const hitKey = Object.keys(preset_names).find(
            (k) => k.trim().toLowerCase() === target.toLowerCase()
          );
          if (hitKey !== undefined) idx = Number(preset_names[hitKey]);
        }
      }
      if (Number.isInteger(idx) && idx >= 0 && presets[idx]) {
        raw = tryParsePresetObj(presets[idx]);
      }
    }

    if (!raw) {
      const knownNames = pm.getAllPresets?.();
      const maybeExists = !Array.isArray(knownNames) || knownNames.includes(target);
      if (maybeExists) {
        raw = tryParsePresetObj(pm.getCompletionPresetByName?.(target));
      }
    }

    return raw ? deepClone(raw) : null;
  } catch (err) {
    console.warn(`[${MODULE_ID}] 读取预设 "${target}" 失败:`, err);
    return null;
  }
}

/**
 * 读取酒馆面板内当前激活预设的内存实时状态（含未点更新预设按钮的条目开关、人称/文风选项、正文修改、采样滑块与助手变量）
 */
function readLivePanelOpenAiPresetIfActive(name) {
  const target = String(name || '').trim();
  if (!target) return null;
  const activeName = getActiveOpenAiPresetName();
  if (!activeName || activeName.toLowerCase() !== target.toLowerCase()) {
    return null;
  }

  // 始终优先取 PresetManager 最新已保存对象作为基底，避免首次打开或点击刷新后基底为空对象
  const baseStored =
    readStoredOpenAiPresetFromManager(activeName) ||
    readStoredOpenAiPresetFromManager(target) ||
    state.loadedHostPresets.get(target) ||
    {};

  try {
    const ctx = getContext();
    const liveOai = ctx?.chatCompletionSettings;
    if (
      liveOai &&
      typeof liveOai === 'object' &&
      !Array.isArray(liveOai) &&
      Array.isArray(liveOai.prompts) &&
      liveOai.prompts.length > 0
    ) {
      const merged = deepClone(baseStored);
      const bindConn = liveOai.bind_preset_to_connection !== false;

      for (const [presetKey, settingsKey, isConnection] of OAI_PRESET_SETTINGS_BINDINGS) {
        if (isConnection && !bindConn && merged[presetKey] !== undefined) {
          continue;
        }
        if (liveOai[settingsKey] !== undefined) {
          merged[presetKey] = deepClone(liveOai[settingsKey]);
        } else if (liveOai[presetKey] !== undefined) {
          // 兼容单测或部分宿主直接以预设键名暴露在 chatCompletionSettings 上的情况
          merged[presetKey] = deepClone(liveOai[presetKey]);
        }
      }

      const mergedExt = {
        ...(baseStored.extensions || {}),
        ...(liveOai.extensions || {}),
      };
      merged.extensions = deepClone(mergedExt);

      // 确保 100001（酒馆 OpenAI 实时激活桶）中的开关状态同步覆盖到 100000 备用桶
      const normalized = ensureValidOpenAiPresetStructure(merged);
      const bucket100001 = normalized.prompt_order?.find(
        (b) => Number(b?.character_id) === 100001
      );
      const bucket100000 = normalized.prompt_order?.find(
        (b) => Number(b?.character_id) === 100000
      );
      if (Array.isArray(bucket100001?.order) && Array.isArray(bucket100000?.order)) {
        const liveEnableMap = new Map(
          bucket100001.order.map((o) => [String(o?.identifier || ''), Boolean(o?.enabled)])
        );
        for (const item of bucket100000.order) {
          const id = String(item?.identifier || '');
          if (liveEnableMap.has(id)) {
            item.enabled = liveEnableMap.get(id);
          }
        }
      }
      return normalized;
    }
  } catch (_e) {}

  const pm = getOpenAiPresetManager();
  if (pm && typeof pm.getPresetSettings === 'function') {
    try {
      const liveSettings = pm.getPresetSettings(activeName);
      if (
        liveSettings &&
        typeof liveSettings === 'object' &&
        !Array.isArray(liveSettings) &&
        Array.isArray(liveSettings.prompts) &&
        liveSettings.prompts.length > 0
      ) {
        const mergedExt = {
          ...(baseStored.extensions || {}),
          ...(liveSettings.extensions || {}),
        };
        return ensureValidOpenAiPresetStructure(
          deepClone({
            ...baseStored,
            ...liveSettings,
            extensions: mergedExt,
          })
        );
      }
    } catch (err) {
      console.warn(`[${MODULE_ID}] pm.getPresetSettings 读取异常:`, err);
    }
  }

  return null;
}

function syncLiveActivePresetFromHostPanel() {
  const activeName = getActiveOpenAiPresetName();
  if (!activeName) return null;
  const live = readLivePanelOpenAiPresetIfActive(activeName);
  if (live) {
    state.loadedHostPresets.set(activeName, deepClone(live));
  }
  return live;
}

function refreshHostPresetNames() {
  const pm = getOpenAiPresetManager();
  const seen = new Set();
  const names = [];
  const pushName = (raw) => {
    const s = String(raw ?? '').trim();
    if (!s || s === '---' || s.startsWith('--') || s.startsWith('—') || seen.has(s)) return;
    seen.add(s);
    names.push(s);
  };

  if (pm) {
    try {
      const all = pm.getAllPresets?.();
      if (Array.isArray(all)) {
        for (const n of all) pushName(n);
      }
    } catch (err) {
      console.warn(`[${MODULE_ID}] pm.getAllPresets 读取异常:`, err);
    }

    try {
      const listInfo = pm.getPresetList?.('openai') || pm.getPresetList?.();
      const pn = listInfo?.preset_names;
      if (Array.isArray(pn)) {
        for (const n of pn) pushName(n);
      } else if (pn && typeof pn === 'object') {
        for (const n of Object.keys(pn)) pushName(n);
      }
    } catch (err) {
      console.warn(`[${MODULE_ID}] pm.getPresetList 读取异常:`, err);
    }
  }

  document.querySelectorAll('#settings_preset_openai option').forEach((opt) => {
    if (opt.value === '' || opt.disabled) return;
    pushName(opt.textContent);
  });

  state.hostPresetNames = names;
  return names;
}

function readHostOpenAiPreset(name) {
  const target = String(name || '').trim();
  if (!target) return null;

  // 1) 若读取的是当前正在使用的激活预设，始终优先读取酒馆内存实时状态（保留刚改过的人称/开关/滑块/变量）
  const liveActive = readLivePanelOpenAiPresetIfActive(target);
  if (liveActive) {
    state.loadedHostPresets.set(target, deepClone(liveActive));
    return deepClone(liveActive);
  }

  // 2) 直接从 PresetManager 内存列表读取最新已保存预设（绝不因旧缓存而读回刚导入时的初始状态）
  const freshStored = readStoredOpenAiPresetFromManager(target);
  if (freshStored) {
    const normalized = ensureValidOpenAiPresetStructure(deepClone(freshStored));
    state.loadedHostPresets.set(target, normalized);
    return deepClone(normalized);
  }

  // 3) 兜底：异步拉取缓存（如 Luker 按需加载的非当前预设或离线单测注入）
  if (state.loadedHostPresets.has(target)) {
    return deepClone(state.loadedHostPresets.get(target));
  }
  return null;
}

async function resolveHostAccountQueryParam() {
  if (state.hostAccountHandle) return state.hostAccountHandle;
  try {
    const resp = await fetch('/api/bootstrap/metadata', {
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (resp.ok) {
      const data = await resp.json();
      if (typeof data?.account === 'string' && data.account.trim()) {
        state.hostAccountHandle = data.account.trim();
        return state.hostAccountHandle;
      }
    }
  } catch (_e) {}
  return '';
}

async function hydrateHostOpenAiPresetIfNeeded(name, { forceBackendRefresh = false } = {}) {
  const target = String(name || '').trim();
  if (!target) return null;

  const liveActive = readLivePanelOpenAiPresetIfActive(target);
  if (liveActive) {
    state.loadedHostPresets.set(target, deepClone(liveActive));
    return deepClone(liveActive);
  }

  if (!forceBackendRefresh) {
    const syncHit = readHostOpenAiPreset(target);
    if (syncHit) return syncHit;
  } else {
    const managerHit = readStoredOpenAiPresetFromManager(target);
    if (managerHit) {
      const normalized = ensureValidOpenAiPresetStructure(deepClone(managerHit));
      state.loadedHostPresets.set(target, normalized);
      return deepClone(normalized);
    }
  }

  // 1) Luker v2.9+ 原生 context.readPresetDocument('openai', target)
  try {
    const ctx = getContext();
    if (typeof ctx.readPresetDocument === 'function') {
      const doc = await ctx.readPresetDocument('openai', target);
      if (doc && typeof doc === 'object' && !Array.isArray(doc)) {
        const normalized = ensureValidOpenAiPresetStructure(deepClone(doc));
        state.loadedHostPresets.set(target, normalized);
        return deepClone(normalized);
      }
    }
  } catch (_e) {}

  // 2) 带 account 参数的 /api/presets/get（兼容 Luker 账号作用域资源校验）及无 account 回退
  try {
    const account = await resolveHostAccountQueryParam();
    const urls = account
      ? [
          `/api/presets/get?account=${encodeURIComponent(account)}&apiId=openai&name=${encodeURIComponent(target)}`,
          `/api/presets/get?apiId=openai&name=${encodeURIComponent(target)}`,
        ]
      : [`/api/presets/get?apiId=openai&name=${encodeURIComponent(target)}`];

    for (const url of urls) {
      const resp = await fetch(url, { headers: getRequestHeadersJson(), cache: 'no-store' });
      if (!resp.ok) continue;
      const doc = await resp.json();
      const unwrapped =
        doc && typeof doc === 'object' && doc.value && typeof doc.value === 'object'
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
  return readHostOpenAiPreset(target);
}

function updateStoredPresetInManagerMemory(presetName, presetObj) {
  const pm = getOpenAiPresetManager();
  if (!pm) return false;
  try {
    const { presets, preset_names } = pm.getPresetList?.('openai') || pm.getPresetList?.() || {};
    if (!Array.isArray(presets) || !preset_names) return false;
    let idx = -1;
    if (Array.isArray(preset_names)) {
      idx = preset_names.findIndex(
        (n) => String(n || '').trim().toLowerCase() === String(presetName || '').trim().toLowerCase()
      );
    } else if (typeof preset_names === 'object') {
      const hitKey = Object.keys(preset_names).find(
        (k) => k.trim().toLowerCase() === String(presetName || '').trim().toLowerCase()
      );
      if (hitKey !== undefined) idx = Number(preset_names[hitKey]);
    }
    if (Number.isInteger(idx) && idx >= 0 && idx < presets.length) {
      presets[idx] = deepClone(presetObj);
      return true;
    }
  } catch (_e) {}
  return false;
}

function waitForOaiPresetChangeSettle(timeoutMs = 350) {
  try {
    const ctx = getContext();
    const evSource = ctx?.eventSource;
    const afterEvt = ctx?.event_types?.OAI_PRESET_CHANGED_AFTER || 'oai_preset_changed_after';
    if (!evSource || typeof evSource.once !== 'function') {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      let done = false;
      let timer = 0;
      const finish = () => {
        if (done) return;
        done = true;
        if (timer) clearTimeout(timer);
        try {
          evSource.removeListener?.(afterEvt, finish);
        } catch (_e) {}
        resolve();
      };
      timer = setTimeout(finish, timeoutMs);
      evSource.once(afterEvt, finish);
    });
  } catch (_e) {
    return Promise.resolve();
  }
}

async function saveHostOpenAiPreset(
  targetName,
  presetData,
  { switchActive = true, silentDiskAndMemoryOnly = false } = {}
) {
  const cleanName = sanitizeFileStem(targetName, '缝合预设');
  const payload = ensureValidOpenAiPresetStructure(deepClone(presetData));
  const pm = getOpenAiPresetManager();
  const prevSelected = getActiveOpenAiPresetName();
  const isSameAsPrevActive =
    Boolean(prevSelected) && prevSelected.toLowerCase() === cleanName.toLowerCase();

  const syncActiveHostPresetExtensions = (savedName) => {
    try {
      const ctx = getContext();
      const curActive = getActiveOpenAiPresetName();
      if (
        ctx?.chatCompletionSettings &&
        curActive &&
        curActive.toLowerCase() === String(savedName || '').toLowerCase()
      ) {
        const nextExt = {
          ...(ctx.chatCompletionSettings.extensions || {}),
          ...(payload.extensions || {}),
          regex_scripts: deepClone(payload.extensions?.regex_scripts || []),
        };
        if (payload.extensions?.tavern_helper !== undefined) {
          nextExt.tavern_helper = deepClone(payload.extensions.tavern_helper);
        }
        if (payload.extensions?.baibaiToolkit !== undefined) {
          nextExt.baibaiToolkit = deepClone(payload.extensions.baibaiToolkit);
        }
        ctx.chatCompletionSettings.extensions = nextExt;
      }
    } catch (_e) {}
  };

  if (pm && typeof pm.savePreset === 'function') {
    const existsAlready = Boolean(readStoredOpenAiPresetFromManager(cleanName));
    const shouldSkipUiTrigger =
      silentDiskAndMemoryOnly || (!switchActive && !isSameAsPrevActive && existsAlready);

    if (shouldSkipUiTrigger) {
      await pm.savePreset(cleanName, payload, { skipUpdate: true });
      updateStoredPresetInManagerMemory(cleanName, payload);
      refreshHostPresetNames();
      const resolvedSavedName = state.hostPresetNames.includes(cleanName)
        ? cleanName
        : state.hostPresetNames.find((n) => n.toLowerCase() === cleanName.toLowerCase()) ||
          cleanName;
      state.loadedHostPresets.set(resolvedSavedName, deepClone(payload));
      syncActiveHostPresetExtensions(resolvedSavedName);
      return resolvedSavedName;
    }

    const settlePromise = waitForOaiPresetChangeSettle(350);
    await pm.savePreset(cleanName, payload, {
      skipUpdate: false,
      select: Boolean(switchActive),
    });
    await settlePromise;

    refreshHostPresetNames();
    const resolvedSavedName = state.hostPresetNames.includes(cleanName)
      ? cleanName
      : state.hostPresetNames.find((n) => n.toLowerCase() === cleanName.toLowerCase()) ||
        cleanName;
    state.loadedHostPresets.set(resolvedSavedName, deepClone(payload));

    if (!switchActive && prevSelected && prevSelected.toLowerCase() !== resolvedSavedName.toLowerCase()) {
      try {
        const prevOptionVal = pm.findPreset?.(prevSelected);
        if (prevOptionVal !== undefined && prevOptionVal !== null && prevOptionVal !== '') {
          await pm.selectPreset?.(prevOptionVal);
        }
      } catch (_e) {}
    }
    syncActiveHostPresetExtensions(resolvedSavedName);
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
  updateStoredPresetInManagerMemory(savedName, payload);
  state.loadedHostPresets.set(savedName, deepClone(payload));
  refreshHostPresetNames();
  syncActiveHostPresetExtensions(savedName);
  return savedName;
}

function isPlaceholderWorldbookName(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return true;
  if (
    s === '---' ||
    s.startsWith('--') ||
    s.startsWith('—') ||
    /^[-—\s]*pick to edit/i.test(s) ||
    /^[-—\s]*world info not found/i.test(s) ||
    /^[-—\s]*select/i.test(s) ||
    s.includes('未找到世界书') ||
    s.includes('选择以编辑') ||
    s.includes('请选择')
  ) {
    return true;
  }
  return false;
}

function refreshHostWorldbookNames() {
  const seen = new Set();
  const names = [];
  const pushName = (raw) => {
    const s = String(raw ?? '').trim();
    if (isPlaceholderWorldbookName(s) || seen.has(s)) return;
    seen.add(s);
    names.push(s);
  };

  if (Array.isArray(state.apiFetchedWorldbookNames)) {
    for (const w of state.apiFetchedWorldbookNames) pushName(w);
  }

  try {
    const ctx = getContext();
    if (typeof ctx.getWorldInfoNames === 'function') {
      const ctxNames = ctx.getWorldInfoNames();
      if (Array.isArray(ctxNames)) {
        for (const w of ctxNames) pushName(w);
      }
    }
    if (Array.isArray(ctx.world_names)) {
      for (const w of ctx.world_names) pushName(w);
    }
  } catch (_e) {}

  if (Array.isArray(globalThis.world_names)) {
    for (const w of globalThis.world_names) pushName(w);
  }
  if (Array.isArray(state.hostWorldInfoModule?.world_names)) {
    for (const w of state.hostWorldInfoModule.world_names) pushName(w);
  }

  if (names.length === 0) {
    for (const sel of [
      '#world_editor_select option',
      '#world_info option',
      '#character_world option',
      '#persona_description_lorebook option',
    ]) {
      document.querySelectorAll(sel).forEach((opt) => {
        if (opt.value === '' || opt.disabled) return;
        pushName(opt.textContent);
      });
    }
  }

  state.hostWorldbookNames = names;
  return names;
}

async function fetchHostWorldbookListFromApi({ force = false } = {}) {
  if (!force && state.hasFetchedWorldbookListFromApi && state.hostWorldbookNames.length > 0) {
    return state.hostWorldbookNames;
  }
  state.hasFetchedWorldbookListFromApi = true;

  try {
    const resp = await fetch('/api/worldinfo/list', {
      method: 'POST',
      headers: getRequestHeadersJson(),
      body: JSON.stringify({}),
      cache: 'no-store',
    });
    if (resp.ok) {
      const data = await resp.json();
      const list = Array.isArray(data)
        ? data
            .map((item) =>
              typeof item === 'string'
                ? item.trim()
                : String(item?.file_id || item?.name || '').trim()
            )
            .filter((s) => !isPlaceholderWorldbookName(s))
        : Array.isArray(data?.names)
          ? data.names.map((s) => String(s || '').trim()).filter((s) => !isPlaceholderWorldbookName(s))
          : [];
      if (list.length > 0) {
        state.apiFetchedWorldbookNames = list;
        return refreshHostWorldbookNames();
      }
    }
  } catch (_e) {}

  return refreshHostWorldbookNames();
}

/**
 * 若用户在酒馆原生世界书面板刚新增/修改了条目但防抖尚未落盘（<1s），从 worldInfoCache 读取实时最新快照
 */
function tryReadUnflushedLiveWorldInfoCache(bookName) {
  try {
    const wiDrawer = document.getElementById('WorldInfo');
    const isEditorVisible = wiDrawer && !wiDrawer.classList?.contains('closedDrawer');
    if (!isEditorVisible) return null;
    const curSel = document
      .querySelector('#world_editor_select option:checked')
      ?.textContent?.trim();
    if (!curSel || curSel !== bookName) return null;
    const cache = state.hostWorldInfoModule?.worldInfoCache;
    if (cache?.has?.(bookName)) {
      const cached = cache.get(bookName);
      if (cached && typeof cached === 'object') {
        return ensureValidWorldbookObject(cached);
      }
    }
  } catch (_e) {}
  return null;
}

async function readHostWorldbook(name, { forceRefresh = false } = {}) {
  const bookName = String(name || '')
    .trim()
    .replace(/\.json$/i, '');
  if (!bookName || bookName === '__NEW_BLANK__' || isPlaceholderWorldbookName(bookName)) {
    return { entries: {} };
  }
  if (!forceRefresh && state.loadedHostWorldbooks.has(bookName)) {
    return deepClone(state.loadedHostWorldbooks.get(bookName));
  }

  const pickFresherWithUnflushedCache = (diskNormalized) => {
    const liveCacheNorm = tryReadUnflushedLiveWorldInfoCache(bookName);
    if (!liveCacheNorm) return diskNormalized;
    const cacheCount = Object.keys(liveCacheNorm.entries || {}).length;
    const diskCount = Object.keys(diskNormalized.entries || {}).length;
    if (cacheCount !== diskCount || JSON.stringify(liveCacheNorm) !== JSON.stringify(diskNormalized)) {
      return liveCacheNorm;
    }
    return diskNormalized;
  };

  // 1) 优先直接调用 POST /api/worldinfo/get（加 cache: 'no-store' 杜绝 TRT / 移动端 WebView 缓存旧世界书）
  try {
    const resp = await fetch('/api/worldinfo/get', {
      method: 'POST',
      headers: getRequestHeadersJson(),
      body: JSON.stringify({ name: bookName }),
      cache: 'no-store',
    });
    if (resp.ok) {
      const raw = await resp.json();
      const unwrapped =
        raw && typeof raw === 'object' && raw.value && typeof raw.value === 'object'
          ? raw.value
          : raw;
      if (unwrapped && typeof unwrapped === 'object') {
        const normalized = pickFresherWithUnflushedCache(
          ensureValidWorldbookObject(unwrapped)
        );
        state.loadedHostWorldbooks.set(bookName, normalized);
        return deepClone(normalized);
      }
    }
  } catch (_e) {}

  // 2) 回退到宿主 context.loadWorldInfo(bookName)
  try {
    const ctx = getContext();
    if (typeof ctx.loadWorldInfo === 'function') {
      if (forceRefresh) {
        state.hostWorldInfoModule?.worldInfoCache?.delete?.(bookName);
      }
      const loaded = await ctx.loadWorldInfo(bookName);
      if (loaded && typeof loaded === 'object') {
        const normalized = ensureValidWorldbookObject(loaded);
        state.loadedHostWorldbooks.set(bookName, normalized);
        return deepClone(normalized);
      }
    }
  } catch (err) {
    console.warn(`[${MODULE_ID}] loadWorldInfo("${bookName}") 失败:`, err);
  }

  // 3) 兼容 Luker GET /api/worldinfo/get?account=...&name=...
  try {
    const account = await resolveHostAccountQueryParam();
    if (account) {
      const resp = await fetch(
        `/api/worldinfo/get?account=${encodeURIComponent(account)}&name=${encodeURIComponent(bookName)}`,
        { headers: getRequestHeadersJson(), cache: 'no-store' }
      );
      if (resp.ok) {
        const raw = await resp.json();
        const unwrapped =
          raw && typeof raw === 'object' && raw.value && typeof raw.value === 'object'
            ? raw.value
            : raw;
        if (unwrapped && typeof unwrapped === 'object') {
          const normalized = ensureValidWorldbookObject(unwrapped);
          state.loadedHostWorldbooks.set(bookName, normalized);
          return deepClone(normalized);
        }
      }
    }
  } catch (_e) {}

  // 4) 离线测试环境兜底
  if (state.loadedHostWorldbooks.has(bookName)) {
    return deepClone(state.loadedHostWorldbooks.get(bookName));
  }

  throw new Error(`读取世界书 "${bookName}" 失败`);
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

  try {
    await probeHostModules();
    state.hostWorldInfoModule?.worldInfoCache?.delete?.(cleanName);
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
 * 预设与世界书结构规范化 + 任意条目前后插入与草稿工作区引擎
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

  if (!next.extensions || typeof next.extensions !== 'object' || Array.isArray(next.extensions)) {
    next.extensions = {};
  }
  const rawRegexList = Array.isArray(next.extensions.regex_scripts)
    ? next.extensions.regex_scripts
    : Array.isArray(next.regex_scripts)
      ? next.regex_scripts
      : Array.isArray(next.extensions.regex)
        ? next.extensions.regex
        : [];
  const usedRegexIds = new Set();
  next.extensions.regex_scripts = rawRegexList
    .filter((r) => r && typeof r === 'object' && !Array.isArray(r))
    .map((r, idx) => normalizeSinglePresetRegexScript(r, idx, usedRegexIds));

  // 若预设包含 tavern_helper（对象或旧版二元数组格式），无损规范化其预设绑定脚本树与预设变量
  const rawThContainer = extractRawTavernHelperContainer(next);
  if (rawThContainer.present) {
    const usedScriptIds = new Set();
    const normScripts = rawThContainer.scripts
      .filter((s) => s && typeof s === 'object' && !Array.isArray(s))
      .map((s, idx) => normalizeSinglePresetHelperScriptNode(s, idx, usedScriptIds));
    writeBackTavernHelperContainer(next.extensions, {
      scripts: normScripts,
      variables: rawThContainer.variables,
      baseContainer: rawThContainer,
    });
  }

  return next;
}

function unwrapLegacyHelperNodeEnvelope(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return {};
  if (
    (item.type === 'script' || item.type === 'folder') &&
    item.value &&
    typeof item.value === 'object' &&
    !Array.isArray(item.value)
  ) {
    const merged = {
      ...deepClone(item.value),
      type: item.type,
    };
    return merged;
  }
  return deepClone(item);
}

function looksLikeHelperScriptNode(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
  const u =
    (item.type === 'script' || item.type === 'folder') &&
    item.value &&
    typeof item.value === 'object' &&
    !Array.isArray(item.value)
      ? { ...item.value, type: item.type }
      : item;
  if (u.type === 'script' && typeof u.content === 'string') return true;
  if (
    u.type === 'folder' &&
    (Array.isArray(u.scripts) || Array.isArray(u.value))
  ) {
    return true;
  }
  return (
    typeof u.content === 'string' &&
    (Object.hasOwn(u, 'button') ||
      Object.hasOwn(u, 'buttons') ||
      Object.hasOwn(u, 'export_with')) &&
    !Object.hasOwn(u, 'key') &&
    !Object.hasOwn(u, 'uid') &&
    !Object.hasOwn(u, 'findRegex')
  );
}

function extractRawTavernHelperContainer(presetData) {
  const th = presetData?.extensions?.tavern_helper ?? presetData?.tavern_helper;
  if (th === undefined || th === null) {
    return {
      present: false,
      isTupleArray: false,
      scripts: [],
      variables: {},
      restObj: {},
      restTuples: [],
    };
  }
  if (Array.isArray(th)) {
    let scripts = [];
    let variables = {};
    const restTuples = [];
    for (const entry of th) {
      if (Array.isArray(entry) && entry.length >= 2) {
        const [k, v] = entry;
        if (k === 'scripts' && Array.isArray(v)) {
          scripts = deepClone(v);
        } else if (k === 'variables' && v && typeof v === 'object' && !Array.isArray(v)) {
          variables = deepClone(v);
        } else {
          restTuples.push(deepClone(entry));
        }
      }
    }
    return {
      present: true,
      isTupleArray: true,
      scripts,
      variables,
      restObj: {},
      restTuples,
    };
  }
  if (typeof th === 'object') {
    const cloned = deepClone(th);
    const scripts = Array.isArray(cloned.scripts) ? cloned.scripts : [];
    const variables =
      cloned.variables && typeof cloned.variables === 'object' && !Array.isArray(cloned.variables)
        ? cloned.variables
        : {};
    delete cloned.scripts;
    delete cloned.variables;
    return {
      present: true,
      isTupleArray: false,
      scripts,
      variables,
      restObj: cloned,
      restTuples: [],
    };
  }
  return {
    present: false,
    isTupleArray: false,
    scripts: [],
    variables: {},
    restObj: {},
    restTuples: [],
  };
}

function writeBackTavernHelperContainer(
  extensionsObj,
  { scripts = [], variables = {}, baseContainer = null } = {}
) {
  if (!extensionsObj || typeof extensionsObj !== 'object') return;
  const hasScripts = Array.isArray(scripts) && scripts.length > 0;
  const hasVars =
    variables && typeof variables === 'object' && Object.keys(variables).length > 0;
  if (!baseContainer?.present && !hasScripts && !hasVars) {
    return;
  }
  if (baseContainer?.isTupleArray) {
    extensionsObj.tavern_helper = [
      ...(baseContainer.restTuples || []),
      ['scripts', deepClone(scripts)],
      ['variables', deepClone(variables || {})],
    ];
    return;
  }
  extensionsObj.tavern_helper = {
    ...(baseContainer?.restObj || {}),
    scripts: deepClone(scripts),
    variables: deepClone(variables || {}),
  };
}

function normalizeHelperButtonConfig(rawButton, legacyButtons) {
  if (rawButton && typeof rawButton === 'object' && !Array.isArray(rawButton)) {
    const btns = Array.isArray(rawButton.buttons)
      ? rawButton.buttons
          .filter((b) => b && typeof b === 'object')
          .map((b) => ({
            ...b,
            name: String(b.name ?? '').trim(),
            visible: b.visible !== false,
          }))
          .filter((b) => b.name)
      : [];
    return {
      ...rawButton,
      enabled: rawButton.enabled !== false,
      buttons: btns,
    };
  }
  if (Array.isArray(legacyButtons)) {
    const btns = legacyButtons
      .filter((b) => b && typeof b === 'object')
      .map((b) => ({
        ...b,
        name: String(b.name ?? '').trim(),
        visible: b.visible !== false,
      }))
      .filter((b) => b.name);
    return { enabled: true, buttons: btns };
  }
  return { enabled: true, buttons: [] };
}

function normalizeSinglePresetHelperScriptNode(rawNode, fallbackIdx = 0, usedIdsSet = null) {
  const r = unwrapLegacyHelperNodeEnvelope(rawNode);
  const allocScriptId = (preferred, tag = 'sc', subIdx = 0) => {
    const clean = String(preferred || '').trim();
    if (clean && (!usedIdsSet || !usedIdsSet.has(clean))) {
      if (usedIdsSet) usedIdsSet.add(clean);
      return clean;
    }
    let candidate = '';
    let attempt = 0;
    do {
      candidate = `st_ps_${tag}_${Date.now().toString(36)}_${fallbackIdx}_${subIdx}_${Math.random().toString(36).slice(2, 6)}${attempt ? `_${attempt}` : ''}`;
      attempt += 1;
    } while (usedIdsSet && usedIdsSet.has(candidate));
    if (usedIdsSet) usedIdsSet.add(candidate);
    return candidate;
  };

  const isFolder =
    r.type === 'folder' || Array.isArray(r.scripts) || Array.isArray(r.value);

  if (isFolder) {
    const folderId = allocScriptId(r.id, 'fd', 0);
    const rawChildren = Array.isArray(r.scripts)
      ? r.scripts
      : Array.isArray(r.value)
        ? r.value
        : [];
    const children = rawChildren
      .filter((c) => c && typeof c === 'object' && !Array.isArray(c))
      .map((child, cIdx) => {
        const c = unwrapLegacyHelperNodeEnvelope(child);
        const childId = allocScriptId(c.id, 'sc', cIdx + 1);
        const button = normalizeHelperButtonConfig(c.button, c.buttons);
        return {
          ...c,
          type: 'script',
          id: childId,
          name: String(c.name ?? `子脚本_${cIdx + 1}`).trim(),
          enabled: c.enabled !== false,
          content: String(c.content ?? ''),
          info: String(c.info ?? ''),
          button,
          data:
            c.data && typeof c.data === 'object' && !Array.isArray(c.data)
              ? c.data
              : {},
          export_with:
            c.export_with && typeof c.export_with === 'object'
              ? {
                  ...c.export_with,
                  data: c.export_with.data !== false,
                  button: c.export_with.button !== false,
                }
              : { data: true, button: true },
        };
      });

    const outFolder = {
      ...r,
      type: 'folder',
      id: folderId,
      name: String(r.name ?? `脚本夹_${fallbackIdx + 1}`).trim(),
      enabled: r.enabled !== false,
      icon: String(r.icon ?? 'fa-folder'),
      color: String(r.color ?? ''),
      scripts: children,
    };
    if (Object.hasOwn(r, 'value') && !Object.hasOwn(r, 'scripts')) {
      delete outFolder.value;
    } else if (Object.hasOwn(r, 'value')) {
      outFolder.value = deepClone(children);
    }
    return outFolder;
  }

  const scriptId = allocScriptId(r.id, 'sc', 0);
  const button = normalizeHelperButtonConfig(r.button, r.buttons);
  return {
    ...r,
    type: 'script',
    id: scriptId,
    name: String(r.name ?? `助手脚本_${fallbackIdx + 1}`).trim(),
    enabled: r.enabled !== false,
    content: String(r.content ?? ''),
    info: String(r.info ?? ''),
    button,
    data:
      r.data && typeof r.data === 'object' && !Array.isArray(r.data) ? r.data : {},
    export_with:
      r.export_with && typeof r.export_with === 'object'
        ? {
            ...r.export_with,
            data: r.export_with.data !== false,
            button: r.export_with.button !== false,
          }
        : { data: true, button: true },
  };
}

function extractPresetHelperVariablesObject(presetData) {
  const container = extractRawTavernHelperContainer(presetData);
  return container.variables || {};
}

function extractPresetHelperScriptInspectItems(presetData) {
  if (!presetData || typeof presetData !== 'object') return [];
  const container = extractRawTavernHelperContainer(presetData);
  if (!container.scripts.length) return [];
  const usedIds = new Set();
  return container.scripts
    .filter((s) => s && typeof s === 'object' && !Array.isArray(s))
    .map((s, idx) => {
      const norm = normalizeSinglePresetHelperScriptNode(s, idx, usedIds);
      const isFolder = norm.type === 'folder';
      if (isFolder) {
        const children = Array.isArray(norm.scripts) ? norm.scripts : [];
        const buttonNames = [];
        let totalChars = 0;
        let totalLines = 0;
        for (const ch of children) {
          const code = String(ch.content || '');
          totalChars += code.length;
          totalLines += code ? code.split(/\r?\n/).length : 0;
          if (ch.button?.enabled !== false && Array.isArray(ch.button?.buttons)) {
            for (const b of ch.button.buttons) {
              if (b?.name) buttonNames.push(b.name);
            }
          }
        }
        const previewText = children
          .map(
            (ch, cIdx) =>
              `// [${cIdx + 1}/${children.length}] ${ch.name} (${ch.enabled !== false ? '启用' : '停用'})\n${String(ch.content || '')}`
          )
          .join('\n\n');
        return {
          id: norm.id,
          isFolder: true,
          name: norm.name,
          enabled: norm.enabled !== false,
          content: previewText,
          info: '',
          childCount: children.length,
          lineCount: totalLines,
          charCount: totalChars,
          buttonNames,
          scopeLabel: `脚本夹·${children.length}项`,
          raw: norm,
        };
      }

      const content = String(norm.content || '');
      const lineCount = content ? content.split(/\r?\n/).length : 0;
      const buttonNames =
        norm.button?.enabled !== false && Array.isArray(norm.button?.buttons)
          ? norm.button.buttons.map((b) => String(b?.name || '').trim()).filter(Boolean)
          : [];
      const btnSummary =
        buttonNames.length === 0
          ? '无按钮'
          : buttonNames.length === 1
            ? `按钮:${buttonNames[0]}`
            : `按钮:${buttonNames[0]}+${buttonNames.length - 1}`;
      return {
        id: norm.id,
        isFolder: false,
        name: norm.name,
        enabled: norm.enabled !== false,
        content,
        info: String(norm.info || ''),
        childCount: 0,
        lineCount,
        charCount: content.length,
        buttonNames,
        scopeLabel: btnSummary,
        raw: norm,
      };
    });
}

/* ============================================================================
 * 宏变量耦合链（{{setvar}} ↔ {{getvar}}）平衡解析与一键剥壳引擎
 * ========================================================================== */

function scanBalancedMacroBlocks(text) {
  const src = String(text ?? '');
  const blocks = [];
  let i = 0;
  while (i < src.length - 1) {
    if (src[i] === '{' && src[i + 1] === '{') {
      const start = i;
      let j = i + 2;
      let depth = 1;
      while (j < src.length - 1 && depth > 0) {
        if (src[j] === '{' && src[j + 1] === '{') {
          depth += 1;
          j += 2;
        } else if (src[j] === '}' && src[j + 1] === '}') {
          depth -= 1;
          j += 2;
        } else {
          j += 1;
        }
      }
      if (depth === 0) {
        blocks.push({
          start,
          end: j,
          inner: src.slice(start + 2, j - 2),
          raw: src.slice(start, j),
        });
        i = j;
        continue;
      }
    }
    i += 1;
  }
  return blocks;
}

function parseMacroVarInstruction(inner) {
  const rawInner = String(inner ?? '');
  const trimmed = rawInner.trim();
  if (!trimmed) return { kind: 'other' };
  if (trimmed.startsWith('//')) return { kind: 'comment' };
  if (trimmed.toLowerCase() === 'trim') return { kind: 'trim' };

  const firstSep = rawInner.indexOf('::');
  if (firstSep < 0) return { kind: 'other' };
  const op = rawInner.slice(0, firstSep).trim().toLowerCase();
  const afterOp = rawInner.slice(firstSep + 2);

  if (
    op === 'setvar' ||
    op === 'addvar' ||
    op === 'setglobalvar' ||
    op === 'addglobalvar'
  ) {
    const secondSep = afterOp.indexOf('::');
    const varName = (secondSep >= 0 ? afterOp.slice(0, secondSep) : afterOp).trim();
    const valBody = secondSep >= 0 ? afterOp.slice(secondSep + 2) : '';
    if (!varName) return { kind: 'other' };
    return {
      kind: 'write',
      op,
      varName,
      valBody,
      isReset: valBody.trim().length === 0,
    };
  }

  if (op === 'getvar' || op === 'getglobalvar' || op === 'var') {
    const secondSep = afterOp.indexOf('::');
    const varName = (secondSep >= 0 ? afterOp.slice(0, secondSep) : afterOp).trim();
    if (!varName) return { kind: 'other' };
    return {
      kind: 'read',
      op,
      varName,
    };
  }

  return { kind: 'other' };
}

function collectNestedReadVarsFromText(text, targetSet) {
  const blocks = scanBalancedMacroBlocks(text);
  for (const blk of blocks) {
    const parsed = parseMacroVarInstruction(blk.inner);
    if (parsed.kind === 'read') {
      targetSet.add(parsed.varName);
    } else if (parsed.kind === 'write' && parsed.valBody) {
      collectNestedReadVarsFromText(parsed.valBody, targetSet);
    } else if (blk.inner.includes('{{')) {
      collectNestedReadVarsFromText(blk.inner, targetSet);
    }
  }
}

function analyzeSinglePromptMacroUsage(content) {
  const src = String(content ?? '');
  if (!src.includes('{{')) {
    return {
      setVarsNonEmpty: [],
      resetVars: [],
      getVars: [],
      isPureSetvarWrapper: false,
      isPureResetHeader: false,
    };
  }

  const topBlocks = scanBalancedMacroBlocks(src);
  const setVarsNonEmpty = [];
  const resetVars = [];
  const getVarsSet = new Set();

  let cursor = 0;
  const outsideChunks = [];

  for (const blk of topBlocks) {
    if (blk.start > cursor) {
      outsideChunks.push(src.slice(cursor, blk.start));
    }
    cursor = blk.end;
    const parsed = parseMacroVarInstruction(blk.inner);
    if (parsed.kind === 'write') {
      if (parsed.isReset) {
        resetVars.push(parsed.varName);
      } else {
        setVarsNonEmpty.push({
          name: parsed.varName,
          body: parsed.valBody,
          op: parsed.op,
        });
        collectNestedReadVarsFromText(parsed.valBody, getVarsSet);
      }
    } else if (parsed.kind === 'read') {
      getVarsSet.add(parsed.varName);
    } else if (parsed.kind === 'trim' || parsed.kind === 'comment') {
      // 不产生直出文本
    } else {
      outsideChunks.push(blk.raw);
      if (blk.inner.includes('{{')) {
        collectNestedReadVarsFromText(blk.inner, getVarsSet);
      }
    }
  }
  if (cursor < src.length) {
    outsideChunks.push(src.slice(cursor));
  }

  const outsideLiteral = outsideChunks.join('').trim();
  const getVars = [...getVarsSet];
  const isPureSetvarWrapper =
    outsideLiteral.length === 0 && setVarsNonEmpty.length > 0 && getVars.length === 0;
  const isPureResetHeader =
    outsideLiteral.length === 0 &&
    setVarsNonEmpty.length === 0 &&
    resetVars.length > 0 &&
    getVars.length === 0;

  return {
    setVarsNonEmpty,
    resetVars,
    getVars,
    isPureSetvarWrapper,
    isPureResetHeader,
  };
}

function unwrapSetvarContent(content) {
  const src = String(content ?? '');
  if (!src.includes('{{')) return src;
  const topBlocks = scanBalancedMacroBlocks(src);
  if (topBlocks.length === 0) return src;

  let cursor = 0;
  const out = [];
  for (const blk of topBlocks) {
    if (blk.start > cursor) {
      out.push(src.slice(cursor, blk.start));
    }
    cursor = blk.end;
    const parsed = parseMacroVarInstruction(blk.inner);
    if (parsed.kind === 'write') {
      if (!parsed.isReset) {
        const cleanBody = parsed.valBody.replace(/^\r?\n/, '').replace(/\r?\n$/, '');
        out.push(cleanBody);
      }
    } else if (parsed.kind === 'trim') {
      // 剥壳后无需保留空的 {{trim}}
    } else {
      out.push(blk.raw);
    }
  }
  if (cursor < src.length) {
    out.push(src.slice(cursor));
  }
  return out.join('').replace(/^\s*\r?\n/, '').trim();
}

function analyzePresetMacroVariableGraph(promptItems) {
  const byItemId = new Map();
  const readersByVar = new Map(); // varLower -> Set<itemId>
  const writersByVar = new Map(); // varLower -> Set<itemId>
  const resetsByVar = new Map(); // varLower -> Set<itemId>

  const addSetMap = (map, key, val) => {
    const k = String(key || '').trim().toLowerCase();
    if (!k) return;
    if (!map.has(k)) map.set(k, new Set());
    map.get(k).add(val);
  };

  for (const item of promptItems || []) {
    if (!item || item.isPureMarker) continue;
    const info = analyzeSinglePromptMacroUsage(item.content);
    byItemId.set(item.identifier, info);
    for (const w of info.setVarsNonEmpty) {
      addSetMap(writersByVar, w.name, item.identifier);
    }
    for (const r of info.resetVars) {
      addSetMap(resetsByVar, r, item.identifier);
    }
    for (const g of info.getVars) {
      addSetMap(readersByVar, g, item.identifier);
    }
  }

  return { byItemId, readersByVar, writersByVar, resetsByVar };
}

function findMacroChainDiagnosisForInsert(
  pendingPromptItems,
  sourcePromptItems,
  targetPresetData
) {
  if (!Array.isArray(pendingPromptItems) || pendingPromptItems.length === 0) {
    return {
      isolatedWrapperItems: [],
      companionChainItems: [],
      unfedGateItems: [],
      suggestedEnabledWriterItems: [],
    };
  }

  const srcList = Array.isArray(sourcePromptItems) ? sourcePromptItems : [];
  const srcById = new Map(srcList.map((x) => [x.identifier, x]));
  const srcGraph = analyzePresetMacroVariableGraph(srcList);
  const tgtItems = extractPresetInspectItems(targetPresetData);
  const tgtGraph = analyzePresetMacroVariableGraph(tgtItems);

  const pendingIdSet = new Set(pendingPromptItems.map((x) => x.identifier));
  const pendingReadVarsLower = new Set();
  const pendingWriteVarsLower = new Set();

  for (const item of pendingPromptItems) {
    const info =
      srcGraph.byItemId.get(item.identifier) || analyzeSinglePromptMacroUsage(item.content);
    for (const g of info.getVars) pendingReadVarsLower.add(g.trim().toLowerCase());
    for (const w of info.setVarsNonEmpty) pendingWriteVarsLower.add(w.name.trim().toLowerCase());
  }

  const isolatedWrapperItems = [];
  const companionChainIds = new Set();

  for (const item of pendingPromptItems) {
    const info =
      srcGraph.byItemId.get(item.identifier) || analyzeSinglePromptMacroUsage(item.content);
    if (!info.isPureSetvarWrapper) continue;

    const missingVars = info.setVarsNonEmpty.filter((w) => {
      const k = w.name.trim().toLowerCase();
      return !pendingReadVarsLower.has(k) && !tgtGraph.readersByVar.has(k);
    });

    if (missingVars.length > 0) {
      isolatedWrapperItems.push({
        item,
        varNames: missingVars.map((w) => w.name),
      });
      for (const w of missingVars) {
        const k = w.name.trim().toLowerCase();
        for (const readerId of srcGraph.readersByVar.get(k) || []) {
          if (!pendingIdSet.has(readerId)) companionChainIds.add(readerId);
        }
        for (const resetId of srcGraph.resetsByVar.get(k) || []) {
          const resetInfo = srcGraph.byItemId.get(resetId);
          if (resetInfo?.isPureResetHeader && !pendingIdSet.has(resetId)) {
            companionChainIds.add(resetId);
          }
        }
      }
    }
  }

  const companionChainItems = srcList.filter((x) => companionChainIds.has(x.identifier));

  // 反向检测：用户只选了 {{getvar}} 总闸门条目，却没选它读取的 {{setvar}} 子条目
  const unfedGateItems = [];
  const suggestedWriterIds = new Set();
  for (const item of pendingPromptItems) {
    const info =
      srcGraph.byItemId.get(item.identifier) || analyzeSinglePromptMacroUsage(item.content);
    if (info.getVars.length === 0) continue;
    const missingReadVars = info.getVars.filter((vName) => {
      const k = vName.trim().toLowerCase();
      return !pendingWriteVarsLower.has(k) && !tgtGraph.writersByVar.has(k);
    });
    if (missingReadVars.length > 0) {
      unfedGateItems.push({ item, missingReadVars });
      for (const vName of missingReadVars) {
        const k = vName.trim().toLowerCase();
        for (const writerId of srcGraph.writersByVar.get(k) || []) {
          const wItem = srcById.get(writerId);
          if (wItem && wItem.enabled && !pendingIdSet.has(writerId)) {
            suggestedWriterIds.add(writerId);
          }
        }
        for (const resetId of srcGraph.resetsByVar.get(k) || []) {
          const rInfo = srcGraph.byItemId.get(resetId);
          if (rInfo?.isPureResetHeader && !pendingIdSet.has(resetId)) {
            suggestedWriterIds.add(resetId);
          }
        }
      }
    }
  }
  const suggestedEnabledWriterItems = srcList.filter((x) =>
    suggestedWriterIds.has(x.identifier)
  );

  return {
    isolatedWrapperItems,
    companionChainItems,
    unfedGateItems,
    suggestedEnabledWriterItems,
  };
}

/* ============================================================================
 * 提示词分组折叠模型（兼容 baibaiToolkit.presetPromptGroups 与视觉成对/分隔头）
 * ========================================================================== */

function extractCleanVisualGroupTitle(rawName) {
  const s = String(rawName || '').trim();
  return s
    .replace(/^[┏┗┌└╔╚╭╰]+/, '')
    .replace(/[┓┛┐┘╗╝╮╯]+$/, '')
    .replace(/^[-─━═<【〖]+/, '')
    .replace(/[-─━═>】〗]+$/, '')
    .trim() || s;
}

function isVisualOpenBracketTitle(name) {
  const s = String(name || '').trim();
  if (!s) return false;
  if (/^[┏┌╔╭]/.test(s)) return true;
  if (/开始[】〗>\-─━═]*$/u.test(s) && !s.includes('打开前置开始')) return true;
  return false;
}

function isVisualCloseBracketTitle(name) {
  const s = String(name || '').trim();
  if (!s) return false;
  if (/^[┗└╚╰]/.test(s)) return true;
  if (/结束[】〗>\-─━═]*$/u.test(s) && !s.includes('打开后置结束')) return true;
  return false;
}

function isZeroLengthVisualDividerItem(item) {
  if (!item || item.isBuiltin || item.isPureMarker) return false;
  if (item.charCount > 0) return false;
  const s = String(item.name || '').trim();
  if (!s) return false;
  if (isVisualOpenBracketTitle(s) || isVisualCloseBracketTitle(s)) return false;
  return /^(?:——|──|━━|══|--|<==|【|〖|◈|❖|✦|▼|▲)/.test(s);
}

function buildPresetGroupingModel(items, presetData) {
  const list = Array.isArray(items) ? items : [];
  if (list.length === 0) {
    return { hasGroups: false, groupCount: 0, entries: [] };
  }

  const bbt = presetData?.extensions?.baibaiToolkit?.presetPromptGroups;
  const bbtGroupById = new Map();
  if (Array.isArray(bbt?.groups)) {
    for (const g of bbt.groups) {
      if (g && g.id) {
        bbtGroupById.set(String(g.id), {
          id: String(g.id),
          name: String(g.name || '未命名分组').trim() || '未命名分组',
        });
      }
    }
  }
  const bbtPrompts =
    bbt?.prompts && typeof bbt.prompts === 'object' ? bbt.prompts : {};

  const assigned = new Array(list.length).fill(null);

  // 1) 优先映射 baibaiToolkit 显式分组
  list.forEach((item, idx) => {
    const mappedGid = String(bbtPrompts?.[item.identifier]?.groupId || '').trim();
    if (mappedGid && bbtGroupById.has(mappedGid)) {
      const grp = bbtGroupById.get(mappedGid);
      assigned[idx] = {
        baseKey: `bbt:${grp.id}`,
        groupName: grp.name,
        sourceGroupId: grp.id,
        isBaibaiGroup: true,
      };
    }
  });

  // 2) 对未被显式分组的连续区段，智能识别 ┏…┓/┗…┛ 成对框线或零字数分隔标题
  let i = 0;
  while (i < list.length) {
    if (assigned[i] || list[i].isPureMarker) {
      i += 1;
      continue;
    }
    const cur = list[i];
    if (isVisualOpenBracketTitle(cur.name)) {
      const coreTitle = extractCleanVisualGroupTitle(cur.name);
      let closeIdx = -1;
      for (let j = i + 1; j < Math.min(list.length, i + 120); j += 1) {
        if (assigned[j] || list[j].isPureMarker) break;
        if (isVisualCloseBracketTitle(list[j].name)) {
          closeIdx = j;
          break;
        }
      }
      if (closeIdx > i) {
        const gKey = `vis_pair:${i}:${coreTitle}`;
        for (let k = i; k <= closeIdx; k += 1) {
          assigned[k] = {
            baseKey: gKey,
            groupName: coreTitle,
            sourceGroupId: '',
            isBaibaiGroup: false,
          };
        }
        i = closeIdx + 1;
        continue;
      }
    }

    if (isZeroLengthVisualDividerItem(cur)) {
      const coreTitle = extractCleanVisualGroupTitle(cur.name);
      let endIdx = i;
      for (let j = i + 1; j < Math.min(list.length, i + 80); j += 1) {
        if (assigned[j] || list[j].isPureMarker || list[j].isBuiltin) break;
        if (
          isVisualOpenBracketTitle(list[j].name) ||
          isVisualCloseBracketTitle(list[j].name) ||
          isZeroLengthVisualDividerItem(list[j])
        ) {
          break;
        }
        endIdx = j;
      }
      if (endIdx > i) {
        const gKey = `vis_div:${i}:${coreTitle}`;
        for (let k = i; k <= endIdx; k += 1) {
          assigned[k] = {
            baseKey: gKey,
            groupName: coreTitle,
            sourceGroupId: '',
            isBaibaiGroup: false,
          };
        }
        i = endIdx + 1;
        continue;
      }
    }
    i += 1;
  }

  // 3) 按真实顺序聚合成连续折叠组（保持 prompt_order 顺序 100% 不变）
  const entries = [];
  const seenRunCounts = new Map();
  let groupCount = 0;

  let cursor = 0;
  while (cursor < list.length) {
    const meta = assigned[cursor];
    if (!meta) {
      entries.push({ kind: 'item', item: list[cursor] });
      cursor += 1;
      continue;
    }
    const groupItems = [list[cursor]];
    let next = cursor + 1;
    while (next < list.length && assigned[next]?.baseKey === meta.baseKey) {
      groupItems.push(list[next]);
      next += 1;
    }

    // 若自动推断的视觉分组不足 2 条，退化为普通单行避免多余嵌套
    if (!meta.isBaibaiGroup && groupItems.length < 2) {
      for (const it of groupItems) entries.push({ kind: 'item', item: it });
      cursor = next;
      continue;
    }

    const occ = (seenRunCounts.get(meta.baseKey) || 0) + 1;
    seenRunCounts.set(meta.baseKey, occ);
    const groupKey = occ === 1 ? meta.baseKey : `${meta.baseKey}#${occ}`;
    entries.push({
      kind: 'group',
      groupKey,
      groupName: meta.groupName,
      sourceGroupId: meta.sourceGroupId,
      isBaibaiGroup: meta.isBaibaiGroup,
      items: groupItems,
    });
    groupCount += 1;
    cursor = next;
  }

  return {
    hasGroups: groupCount >= 2 || (groupCount >= 1 && list.length >= 12),
    groupCount,
    entries,
  };
}

function resolvePromptGroupNameMapForPreset(presetData) {
  const map = new Map(); // promptIdentifier -> groupName
  const allItems = extractPresetInspectItems(presetData);
  const model = buildPresetGroupingModel(allItems, presetData);
  for (const entry of model.entries) {
    if (entry.kind === 'group' && entry.groupName) {
      for (const it of entry.items) {
        if (!it.isPureMarker) {
          map.set(it.identifier, entry.groupName);
        }
      }
    }
  }
  return map;
}

function attachPromptIdsToTargetBaibaiGroup(draftData, promptIds, groupName) {
  const cleanName = String(groupName || '').trim();
  if (!cleanName || !Array.isArray(promptIds) || promptIds.length === 0) return;
  if (!draftData.extensions || typeof draftData.extensions !== 'object') {
    draftData.extensions = {};
  }
  if (
    !draftData.extensions.baibaiToolkit ||
    typeof draftData.extensions.baibaiToolkit !== 'object'
  ) {
    draftData.extensions.baibaiToolkit = {};
  }
  const bbt = draftData.extensions.baibaiToolkit;
  if (!bbt.presetPromptGroups || typeof bbt.presetPromptGroups !== 'object') {
    bbt.presetPromptGroups = {
      version: 1,
      groups: [],
      prompts: {},
    };
  }
  const ppg = bbt.presetPromptGroups;
  if (!Array.isArray(ppg.groups)) ppg.groups = [];
  if (!ppg.prompts || typeof ppg.prompts !== 'object') ppg.prompts = {};

  let hitGroup = ppg.groups.find(
    (g) => String(g?.name || '').trim().toLowerCase() === cleanName.toLowerCase()
  );
  if (!hitGroup) {
    const newGid = `st_ps_grp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    hitGroup = {
      id: newGid,
      name: cleanName,
      order: ppg.groups.length,
      collapsed: true,
      enabled: true,
    };
    ppg.groups.push(hitGroup);
  }
  for (const pid of promptIds) {
    ppg.prompts[pid] = { groupId: hitGroup.id };
  }
}

function pruneOrphanBaibaiPromptGroups(presetData, removedIdsSet) {
  const ppg = presetData?.extensions?.baibaiToolkit?.presetPromptGroups;
  if (!ppg || typeof ppg !== 'object') return;
  if (ppg.prompts && typeof ppg.prompts === 'object') {
    for (const rid of removedIdsSet) {
      delete ppg.prompts[rid];
    }
  }
  if (Array.isArray(ppg.groups) && ppg.prompts) {
    const referencedGroupIds = new Set(
      Object.values(ppg.prompts)
        .map((v) => String(v?.groupId || ''))
        .filter(Boolean)
    );
    ppg.groups = ppg.groups.filter(
      (g) =>
        !String(g?.id || '').startsWith('st_ps_grp_') ||
        referencedGroupIds.has(String(g.id))
    );
  }
}

function looksLikeRegexScriptObject(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
  return (
    Object.hasOwn(item, 'findRegex') ||
    Object.hasOwn(item, 'scriptName') ||
    (Object.hasOwn(item, 'regex') && Object.hasOwn(item, 'replaceString'))
  );
}

function normalizeSinglePresetRegexScript(raw, fallbackIdx = 0, usedIdsSet = null) {
  const r = raw && typeof raw === 'object' ? deepClone(raw) : {};
  let id = String(r.id || '').trim();
  if (!id || (usedIdsSet && usedIdsSet.has(id))) {
    id = `st_ps_rx_${Date.now().toString(36)}_${fallbackIdx}_${Math.random().toString(36).slice(2, 6)}`;
  }
  if (usedIdsSet) usedIdsSet.add(id);

  const scriptName = String(r.scriptName ?? r.name ?? `正则脚本_${fallbackIdx + 1}`).trim();
  const findRegex = String(r.findRegex ?? r.regex ?? '');
  const replaceString = String(r.replaceString ?? r.replace ?? '');
  const trimStrings = Array.isArray(r.trimStrings)
    ? r.trimStrings.map((s) => String(s ?? ''))
    : typeof r.trimStrings === 'string' && r.trimStrings.trim()
      ? r.trimStrings.split('\n')
      : [];
  const placement = Array.isArray(r.placement) && r.placement.length > 0
    ? r.placement.map((n) => Number(n)).filter(Number.isInteger)
    : [2];

  return {
    ...r,
    id,
    scriptName,
    findRegex,
    replaceString,
    trimStrings,
    placement,
    disabled: Boolean(r.disabled),
    markdownOnly: Boolean(r.markdownOnly),
    promptOnly: Boolean(r.promptOnly),
    runOnEdit: r.runOnEdit !== undefined ? Boolean(r.runOnEdit) : true,
    substituteRegex: Number.isFinite(Number(r.substituteRegex))
      ? Number(r.substituteRegex)
      : 0,
    minDepth:
      r.minDepth === null || r.minDepth === undefined || r.minDepth === ''
        ? null
        : Number(r.minDepth),
    maxDepth:
      r.maxDepth === null || r.maxDepth === undefined || r.maxDepth === ''
        ? null
        : Number(r.maxDepth),
  };
}

function describeRegexScopeBadge(rx) {
  const pl = Array.isArray(rx?.placement) ? rx.placement : [2];
  const parts = [];
  if (pl.includes(2)) parts.push('AI输出');
  if (pl.includes(1)) parts.push('用户输入');
  if (pl.includes(5)) parts.push('世界书');
  if (pl.includes(6)) parts.push('思维链');
  if (parts.length === 0) parts.push('AI输出');
  const stage = rx?.markdownOnly ? '仅显示' : rx?.promptOnly ? '仅提示词' : '';
  return stage ? `${parts[0]}·${stage}` : parts.join('/');
}

function extractPresetRegexInspectItems(presetData) {
  if (!presetData || typeof presetData !== 'object') return [];
  const rawList = Array.isArray(presetData?.extensions?.regex_scripts)
    ? presetData.extensions.regex_scripts
    : Array.isArray(presetData?.regex_scripts)
      ? presetData.regex_scripts
      : [];
  const usedIds = new Set();
  return rawList
    .filter((r) => r && typeof r === 'object' && !Array.isArray(r))
    .map((r, idx) => {
      const norm = normalizeSinglePresetRegexScript(r, idx, usedIds);
      return {
        id: norm.id,
        scriptName: norm.scriptName,
        findRegex: norm.findRegex,
        replaceString: norm.replaceString,
        placement: norm.placement,
        enabled: !norm.disabled,
        markdownOnly: norm.markdownOnly,
        promptOnly: norm.promptOnly,
        scopeLabel: describeRegexScopeBadge(norm),
        raw: norm,
      };
    });
}

/**
 * 智能识别某条提示词在源预设 A 中是否有配套关联正则（按 XML 标签名与标题特征词双向匹配）
 */
function findMatchingRegexesForPromptItem(promptItem, regexItems) {
  if (!promptItem || promptItem.isPureMarker || !Array.isArray(regexItems) || regexItems.length === 0) {
    return [];
  }
  const content = String(promptItem.content || '');
  const title = stripProvenanceTitlePrefix(promptItem.name || '');

  // 1) 提取提示词正文中的自定义标签名（如 <thinking>, <details>, <summary>, <status>, <cot>, <scene>）
  const genericHtmlTags = new Set(['br', 'hr', 'div', 'span', 'b', 'i', 'u', 'p', 'a', 'ul', 'ol', 'li']);
  const tagSet = new Set();
  const tagMatches = content.matchAll(/<\/?([A-Za-z][A-Za-z0-9_-]{1,24})\b/g);
  for (const m of tagMatches) {
    const t = String(m[1] || '').toLowerCase();
    if (t && !genericHtmlTags.has(t)) tagSet.add(t);
  }

  // 2) 提取提示词标题中的 2 字以上中文核心词或 3 字母以上英文词
  const stopWords = new Set(['预设', '模块', '条目', '提示', '提示词', '指令', '规则', '通用', '全局', '轻量']);
  const titleTokens = (title.match(/[\u4e00-\u9fa5]{2,8}|[A-Za-z]{3,16}/g) || [])
    .map((t) => t.toLowerCase())
    .filter((t) => !stopWords.has(t));

  return regexItems.filter((rx) => {
    const findLower = String(rx.findRegex || '').toLowerCase();
    const rxNameLower = String(rx.scriptName || '').toLowerCase();

    for (const tag of tagSet) {
      if (findLower.includes(tag) || rxNameLower.includes(tag)) {
        return true;
      }
    }
    for (const tok of titleTokens) {
      if (tok.length >= 2 && (rxNameLower.includes(tok) || findLower.includes(tok))) {
        return true;
      }
    }
    return false;
  });
}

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

/**
 * 支持精确按目标预设任意条目 identifier 的「之前 (before) / 之后 (after)」插入，
 * 若某个角色独立顺序桶不含该自定义条目，按其在主顺序表中的最近邻居自动定位。
 */
function insertOrderEntriesRelativeToEntry(
  orderArray,
  newOrderItems,
  anchorTargetId,
  anchorPos,
  referencePrimaryOrder = []
) {
  const nextOrder = Array.isArray(orderArray) ? [...orderArray] : [];
  const existingSet = new Set(nextOrder.map((o) => String(o?.identifier || '')));
  const filtered = newOrderItems.filter((item) => !existingSet.has(item.identifier));
  if (filtered.length === 0) return nextOrder;

  if (anchorTargetId === '__TOP__') {
    nextOrder.unshift(...filtered);
    return nextOrder;
  }
  if (anchorTargetId === '__BOTTOM__' || !anchorTargetId) {
    nextOrder.push(...filtered);
    return nextOrder;
  }

  const directIdx = nextOrder.findIndex((o) => String(o?.identifier || '') === anchorTargetId);
  if (directIdx >= 0) {
    const spliceAt = anchorPos === 'after' ? directIdx + 1 : directIdx;
    nextOrder.splice(spliceAt, 0, ...filtered);
    return nextOrder;
  }

  // 在主参考桶中向后寻找第一个也存在于当前桶的邻居条目
  const refIdx = referencePrimaryOrder.findIndex(
    (o) => String(o?.identifier || '') === anchorTargetId
  );
  if (refIdx >= 0) {
    const startSearch = anchorPos === 'after' ? refIdx + 1 : refIdx;
    for (let i = startSearch; i < referencePrimaryOrder.length; i += 1) {
      const neighborId = String(referencePrimaryOrder[i]?.identifier || '');
      const hitIdx = nextOrder.findIndex((o) => String(o?.identifier || '') === neighborId);
      if (hitIdx >= 0) {
        nextOrder.splice(hitIdx, 0, ...filtered);
        return nextOrder;
      }
    }
  }

  const chatHistIdx = nextOrder.findIndex((o) => o?.identifier === 'chatHistory');
  if (chatHistIdx >= 0) {
    nextOrder.splice(chatHistIdx, 0, ...filtered);
    return nextOrder;
  }
  nextOrder.push(...filtered);
  return nextOrder;
}

/**
 * 当草稿含有尚未保存的暂存缝合项、但用户在酒馆面板中刚切换过开关或改过原条目时，
 * 将所有未在缝合台内手改过的开关、条目正文与变量无损对齐到最新宿主状态。
 */
function reconcilePresetDraftWithLiveHost() {
  const draft = state.presetDraft;
  const targetName = state.presetTargetName;
  if (!draft || !targetName || draft.baseName !== targetName) return;

  const latestRaw = readHostOpenAiPreset(targetName);
  if (!latestRaw) return;
  const latest = ensureValidOpenAiPresetStructure(deepClone(latestRaw));

  const snapPromptsMap = new Map(
    (draft.baseSnapshot?.prompts || []).map((p) => [String(p?.identifier || ''), p])
  );
  const livePromptsMap = new Map(
    (latest.prompts || []).map((p) => [String(p?.identifier || ''), p])
  );

  draft.data.prompts = (draft.data.prompts || []).map((dp) => {
    const id = String(dp?.identifier || '');
    if (draft.stagedMeta?.has(id)) return dp;
    const snapP = snapPromptsMap.get(id);
    const liveP = livePromptsMap.get(id);
    if (snapP && liveP && JSON.stringify(dp) === JSON.stringify(snapP)) {
      return deepClone(liveP);
    }
    return dp;
  });

  const snapPrimary = getPrimaryOrderListFromPreset(draft.baseSnapshot) || [];
  const draftPrimary = getPrimaryOrderListFromPreset(draft.data) || [];
  const livePrimary = getPrimaryOrderListFromPreset(latest) || [];
  const snapEnabledMap = new Map(
    snapPrimary.map((o) => [String(o?.identifier || ''), Boolean(o?.enabled)])
  );
  const draftEnabledMap = new Map(
    draftPrimary.map((o) => [String(o?.identifier || ''), Boolean(o?.enabled)])
  );
  const liveEnabledMap = new Map(
    livePrimary.map((o) => [String(o?.identifier || ''), Boolean(o?.enabled)])
  );

  for (const bucket of draft.data.prompt_order || []) {
    if (!Array.isArray(bucket?.order)) continue;
    for (const item of bucket.order) {
      const id = String(item?.identifier || '');
      if (!id || draft.stagedMeta?.has(id)) continue;
      if (
        snapEnabledMap.has(id) &&
        draftEnabledMap.get(id) === snapEnabledMap.get(id) &&
        liveEnabledMap.has(id)
      ) {
        item.enabled = liveEnabledMap.get(id);
      }
    }
  }

  draft.baseSnapshot = deepClone(latest);
}

function resetPresetDraftFromHost(force = false) {
  const targetName = state.presetTargetName;
  if (!targetName) {
    state.presetDraft = null;
    return;
  }
  const hostData = readHostOpenAiPreset(targetName);
  if (
    !force &&
    state.presetDraft &&
    state.presetDraft.baseName === targetName &&
    (state.presetDraft.hydrated || !hostData)
  ) {
    return;
  }
  if (!hostData) {
    state.presetDraft = null;
    return;
  }
  const normalized = ensureValidOpenAiPresetStructure(deepClone(hostData));
  state.presetDraft = {
    baseName: targetName,
    baseSnapshot: deepClone(normalized),
    data: normalized,
    stagedMeta: new Map(),
    stagedRegexMeta: new Map(),
    stagedScriptMeta: new Map(),
    dirty: false,
    hydrated: true,
  };

  // 确保锚点条目存在于当前底板中，默认定位在 chatHistory 之前
  const orderedIds = extractPresetInspectItems(normalized)
    .filter((x) => x.inOrder)
    .map((x) => x.identifier);
  if (
    state.presetAnchorTargetId !== '__TOP__' &&
    state.presetAnchorTargetId !== '__BOTTOM__' &&
    !orderedIds.includes(state.presetAnchorTargetId)
  ) {
    if (orderedIds.includes('chatHistory')) {
      state.presetAnchorTargetId = 'chatHistory';
      state.presetAnchorPos = 'before';
    } else {
      state.presetAnchorTargetId = orderedIds[orderedIds.length - 1] || '__BOTTOM__';
      state.presetAnchorPos = 'after';
    }
  }
}

function insertModulesIntoPresetDraft(
  modulesToInsert,
  {
    sourceName = '外部素材',
    sourceKind = 'preset',
    groupNameMap = null,
    syncPromptGroups = false,
  } = {}
) {
  resetPresetDraftFromHost(false);
  if (!state.presetDraft || !Array.isArray(modulesToInsert) || modulesToInsert.length === 0) {
    return [];
  }

  const draftData = state.presetDraft.data;
  const referencePrimaryOrder = deepClone(getPrimaryOrderListFromPreset(draftData) || []);
  const existingIds = new Set(
    draftData.prompts.map((p) => String(p?.identifier || '')).filter(Boolean)
  );

  const createdIds = [];
  const orderEntries = [];
  const newIdsByGroupName = new Map();
  const cleanSource = String(sourceName || '外部素材').trim();

  modulesToInsert.forEach((mod, idx) => {
    const newId = generateUniquePresetIdentifier(existingIds, idx);
    const rawTitle = String(mod.name || mod.identifier || `模块_${idx + 1}`).trim();
    const prefix = state.presetAddSourcePrefix && cleanSource ? `[${cleanSource}] ` : '';
    const finalName = rawTitle.startsWith(`[${cleanSource}]`) ? rawTitle : `${prefix}${rawTitle}`;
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

    draftData.prompts.push({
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
    });

    const enabled = state.presetDefaultEnable ? true : Boolean(mod.enabled);
    orderEntries.push({ identifier: newId, enabled });
    createdIds.push(newId);
    state.presetDraft.stagedMeta.set(newId, {
      sourceName: cleanSource,
      sourceKind,
      name: finalName,
    });

    if (syncPromptGroups && groupNameMap && typeof groupNameMap.get === 'function') {
      const origId = String(mod.identifier || '');
      const grpName = origId ? groupNameMap.get(origId) : '';
      if (grpName) {
        if (!newIdsByGroupName.has(grpName)) newIdsByGroupName.set(grpName, []);
        newIdsByGroupName.get(grpName).push(newId);
      }
    }
  });

  for (const [grpName, pids] of newIdsByGroupName.entries()) {
    attachPromptIdsToTargetBaibaiGroup(draftData, pids, grpName);
  }

  draftData.prompt_order = draftData.prompt_order.map((bucket) => ({
    ...bucket,
    order: insertOrderEntriesRelativeToEntry(
      bucket?.order || [],
      deepClone(orderEntries),
      state.presetAnchorTargetId,
      state.presetAnchorPos,
      referencePrimaryOrder
    ),
  }));

  // 连续点击单条插入时，让锚点顺移到刚插入末尾项之后，保持正序追加
  if (createdIds.length > 0 && state.presetAnchorPos === 'after') {
    state.presetAnchorTargetId = createdIds[createdIds.length - 1];
  }

  state.presetDraft.dirty = true;
  return createdIds;
}

function applyNewPrimaryOrderToAllPresetBuckets(draftData, nextPrimaryOrder) {
  const rankMap = new Map(
    nextPrimaryOrder.map((o, idx) => [String(o?.identifier || ''), idx])
  );
  const enabledMap = new Map(
    nextPrimaryOrder.map((o) => [String(o?.identifier || ''), Boolean(o?.enabled)])
  );
  for (const bucket of draftData.prompt_order || []) {
    if (!Array.isArray(bucket?.order)) continue;
    if (Number(bucket.character_id) === 100001) {
      bucket.order = deepClone(nextPrimaryOrder);
    } else {
      bucket.order = [...bucket.order]
        .map((item) => {
          const id = String(item?.identifier || '');
          return enabledMap.has(id)
            ? { ...item, enabled: enabledMap.get(id) }
            : item;
        })
        .sort((a, b) => {
          const ra = rankMap.get(String(a?.identifier || ''));
          const rb = rankMap.get(String(b?.identifier || ''));
          if (ra === undefined && rb === undefined) return 0;
          if (ra === undefined) return 1;
          if (rb === undefined) return -1;
          return ra - rb;
        });
    }
  }
}

function reorderPresetDraftItemsRelative(sourceIds, targetId, pos = 'before') {
  if (!state.presetDraft || !targetId) return [];
  const rawIds = Array.isArray(sourceIds) ? sourceIds : [sourceIds];
  const moveSet = new Set(rawIds.map((x) => String(x || '')).filter(Boolean));
  if (moveSet.size === 0) return [];
  if (moveSet.size === 1 && moveSet.has(String(targetId))) return [];

  const draftData = state.presetDraft.data;
  const primary = deepClone(getPrimaryOrderListFromPreset(draftData) || []);
  const moving = primary.filter((o) => moveSet.has(String(o?.identifier || '')));
  if (moving.length === 0) return [];
  const rest = primary.filter((o) => !moveSet.has(String(o?.identifier || '')));

  if (targetId === '__TOP__') {
    rest.unshift(...moving);
  } else if (targetId === '__BOTTOM__') {
    rest.push(...moving);
  } else {
    const tIdx = rest.findIndex((o) => String(o?.identifier || '') === String(targetId));
    if (tIdx >= 0) {
      rest.splice(pos === 'after' ? tIdx + 1 : tIdx, 0, ...moving);
    } else {
      rest.push(...moving);
    }
  }

  applyNewPrimaryOrderToAllPresetBuckets(draftData, rest);
  state.presetDraft.dirty = true;
  return moving.map((o) => String(o.identifier));
}

function movePresetDraftItemsToRow(sourceIds, targetOneBasedRow) {
  if (!state.presetDraft) return [];
  const rawIds = Array.isArray(sourceIds) ? sourceIds : [sourceIds];
  const moveSet = new Set(rawIds.map((x) => String(x || '')).filter(Boolean));
  if (moveSet.size === 0) return [];

  const draftData = state.presetDraft.data;
  const primary = deepClone(getPrimaryOrderListFromPreset(draftData) || []);
  const moving = primary.filter((o) => moveSet.has(String(o?.identifier || '')));
  if (moving.length === 0) return [];
  const rest = primary.filter((o) => !moveSet.has(String(o?.identifier || '')));

  const desiredRow = Math.max(1, Math.trunc(Number(targetOneBasedRow) || 1));
  const spliceIdx = Math.max(0, Math.min(rest.length, desiredRow - 1));
  rest.splice(spliceIdx, 0, ...moving);

  applyNewPrimaryOrderToAllPresetBuckets(draftData, rest);
  state.presetDraft.dirty = true;
  return moving.map((o) => String(o.identifier));
}

function batchSetPresetDraftEntriesEnabled(itemIds, enabledVal) {
  if (!state.presetDraft || !Array.isArray(itemIds) || itemIds.length === 0) return 0;
  const idSet = new Set(itemIds.map((x) => String(x || '')).filter(Boolean));
  let changed = 0;
  for (const bucket of state.presetDraft.data.prompt_order || []) {
    if (!Array.isArray(bucket?.order)) continue;
    for (const entry of bucket.order) {
      const id = String(entry?.identifier || '');
      if (idSet.has(id) && Boolean(entry.enabled) !== Boolean(enabledVal)) {
        entry.enabled = Boolean(enabledVal);
        changed += 1;
      }
    }
  }
  if (changed > 0) state.presetDraft.dirty = true;
  return idSet.size;
}

function reorderPresetDraftEntry(sourceId, targetId, pos = 'before') {
  reorderPresetDraftItemsRelative([sourceId], targetId, pos);
}

function stepMovePresetDraftEntry(itemId, direction) {
  if (!state.presetDraft || !itemId) return;
  const draftData = state.presetDraft.data;
  for (const bucket of draftData.prompt_order) {
    if (!Array.isArray(bucket?.order)) continue;
    const idx = bucket.order.findIndex((o) => String(o?.identifier || '') === itemId);
    if (idx < 0) continue;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= bucket.order.length) continue;
    const tmp = bucket.order[idx];
    bucket.order[idx] = bucket.order[swapIdx];
    bucket.order[swapIdx] = tmp;
  }
  state.presetDraft.dirty = true;
}

function togglePresetDraftEntryEnabled(itemId) {
  if (!state.presetDraft || !itemId) return;
  const primary = getPrimaryOrderListFromPreset(state.presetDraft.data) || [];
  const cur = primary.find((o) => String(o?.identifier || '') === itemId);
  const nextVal = cur ? !cur.enabled : true;

  for (const bucket of state.presetDraft.data.prompt_order) {
    if (!Array.isArray(bucket?.order)) continue;
    const entry = bucket.order.find((o) => String(o?.identifier || '') === itemId);
    if (entry) entry.enabled = nextVal;
    else bucket.order.push({ identifier: itemId, enabled: nextVal });
  }
  state.presetDraft.dirty = true;
}

function deletePresetDraftEntry(itemId) {
  if (!state.presetDraft || !itemId) return;
  const draftData = state.presetDraft.data;
  const target = draftData.prompts.find((p) => String(p?.identifier || '') === itemId);
  if (!target || isBuiltinSystemPrompt(target)) return;

  draftData.prompts = draftData.prompts.filter((p) => String(p?.identifier || '') !== itemId);
  for (const bucket of draftData.prompt_order) {
    if (Array.isArray(bucket?.order)) {
      bucket.order = bucket.order.filter((o) => String(o?.identifier || '') !== itemId);
    }
  }
  pruneOrphanBaibaiPromptGroups(draftData, new Set([String(itemId)]));
  state.presetDraft.stagedMeta.delete(itemId);
  state.expandedTargetPresetIds.delete(itemId);
  if (state.presetAnchorTargetId === itemId) {
    state.presetAnchorTargetId = 'chatHistory';
    state.presetAnchorPos = 'before';
  }
  state.presetDraft.dirty = true;
}

function insertRegexScriptsIntoPresetDraft(
  regexItemsToInsert,
  { sourceName = '外部预设', sourceKind = 'preset_regex' } = {}
) {
  resetPresetDraftFromHost(false);
  if (!state.presetDraft || !Array.isArray(regexItemsToInsert) || regexItemsToInsert.length === 0) {
    return [];
  }

  const draft = state.presetDraft;
  if (!draft.data.extensions || typeof draft.data.extensions !== 'object') {
    draft.data.extensions = {};
  }
  if (!Array.isArray(draft.data.extensions.regex_scripts)) {
    draft.data.extensions.regex_scripts = [];
  }

  const list = draft.data.extensions.regex_scripts;
  const usedIds = new Set(list.map((r) => String(r?.id || '')).filter(Boolean));
  const cleanSource = String(sourceName || '外部预设').trim();
  const createdRegexIds = [];

  regexItemsToInsert.forEach((rxItem, idx) => {
    const rawRx = deepClone(rxItem.raw || rxItem);
    const baseName = String(rawRx.scriptName || rxItem.scriptName || `正则_${idx + 1}`).trim();
    const prefix = state.presetAddSourcePrefix && cleanSource ? `[${cleanSource}] ` : '';
    const finalScriptName = baseName.startsWith(`[${cleanSource}]`)
      ? baseName
      : `${prefix}${baseName}`;

    // 若目标预设 B 中已有同名且同表达式的正则，则原地更新避免重复堆叠
    const existingHit = list.find(
      (r) =>
        stripProvenanceTitlePrefix(r?.scriptName).toLowerCase() ===
          stripProvenanceTitlePrefix(baseName).toLowerCase() &&
        String(r?.findRegex || '') === String(rawRx.findRegex || '')
    );

    if (existingHit) {
      const keepId = String(existingHit.id);
      const updated = normalizeSinglePresetRegexScript(
        { ...rawRx, id: keepId, scriptName: finalScriptName },
        idx
      );
      Object.assign(existingHit, updated);
      createdRegexIds.push(keepId);
      draft.stagedRegexMeta.set(keepId, {
        sourceName: cleanSource,
        sourceKind,
        name: finalScriptName,
      });
      return;
    }

    const freshRx = normalizeSinglePresetRegexScript(
      { ...rawRx, id: '', scriptName: finalScriptName },
      list.length + idx,
      usedIds
    );
    list.push(freshRx);
    createdRegexIds.push(freshRx.id);
    draft.stagedRegexMeta.set(freshRx.id, {
      sourceName: cleanSource,
      sourceKind,
      name: finalScriptName,
    });
  });

  if (createdRegexIds.length > 0) {
    draft.dirty = true;
  }
  return createdRegexIds;
}

function stepMovePresetDraftRegex(regexId, direction) {
  if (!state.presetDraft || !regexId) return;
  const list = state.presetDraft.data?.extensions?.regex_scripts;
  if (!Array.isArray(list)) return;
  const idx = list.findIndex((r) => String(r?.id || '') === String(regexId));
  if (idx < 0) return;
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= list.length) return;
  const tmp = list[idx];
  list[idx] = list[swapIdx];
  list[swapIdx] = tmp;
  state.presetDraft.dirty = true;
}

function togglePresetDraftRegexEnabled(regexId) {
  if (!state.presetDraft || !regexId) return;
  const list = state.presetDraft.data?.extensions?.regex_scripts;
  if (!Array.isArray(list)) return;
  const target = list.find((r) => String(r?.id || '') === String(regexId));
  if (!target) return;
  target.disabled = !target.disabled;
  state.presetDraft.dirty = true;
}

function deletePresetDraftRegex(regexId) {
  if (!state.presetDraft || !regexId) return;
  const idStr = String(regexId);
  const list = state.presetDraft.data?.extensions?.regex_scripts;
  if (Array.isArray(list)) {
    state.presetDraft.data.extensions.regex_scripts = list.filter(
      (r) => String(r?.id || '') !== idStr
    );
  }
  state.presetDraft.stagedRegexMeta?.delete(idStr);
  state.expandedTargetRegexIds.delete(idStr);
  state.justInsertedRegexIds.delete(idStr);
  state.presetDraft.dirty = true;
}

function collectAllHelperScriptTreeIds(scriptNodes) {
  const used = new Set();
  for (const node of scriptNodes || []) {
    if (!node || typeof node !== 'object') continue;
    if (node.id) used.add(String(node.id));
    const children = Array.isArray(node.scripts)
      ? node.scripts
      : Array.isArray(node.value)
        ? node.value
        : [];
    for (const ch of children) {
      if (ch?.id) used.add(String(ch.id));
    }
  }
  return used;
}

function insertHelperScriptsIntoPresetDraft(
  scriptItemsToInsert,
  {
    sourceName = '外部预设',
    sourceKind = 'preset_script',
    sourceVariables = null,
    syncVariables = false,
  } = {}
) {
  resetPresetDraftFromHost(false);
  if (
    !state.presetDraft ||
    !Array.isArray(scriptItemsToInsert) ||
    scriptItemsToInsert.length === 0
  ) {
    return [];
  }

  const draft = state.presetDraft;
  if (!draft.data.extensions || typeof draft.data.extensions !== 'object') {
    draft.data.extensions = {};
  }
  if (!draft.stagedScriptMeta) {
    draft.stagedScriptMeta = new Map();
  }

  const baseContainer = extractRawTavernHelperContainer(draft.data);
  const scriptsList = deepClone(baseContainer.scripts || []);
  const variablesObj = deepClone(baseContainer.variables || {});
  const usedIds = collectAllHelperScriptTreeIds(scriptsList);
  const cleanSource = String(sourceName || '外部预设').trim();
  const createdScriptIds = [];
  const addedVarKeys = [];

  if (syncVariables && sourceVariables && typeof sourceVariables === 'object') {
    for (const [vk, vv] of Object.entries(sourceVariables)) {
      if (!Object.hasOwn(variablesObj, vk)) {
        variablesObj[vk] = deepClone(vv);
        addedVarKeys.push(vk);
      }
    }
  }

  scriptItemsToInsert.forEach((scItem, idx) => {
    const rawSc = deepClone(scItem.raw || scItem);
    const baseName = String(rawSc.name || scItem.name || `助手脚本_${idx + 1}`).trim();
    const prefix = state.presetAddSourcePrefix && cleanSource ? `[${cleanSource}] ` : '';
    const finalName = baseName.startsWith(`[${cleanSource}]`)
      ? baseName
      : `${prefix}${baseName}`;

    // 若目标预设 B 已有同名且同类型的脚本节点，原地更新避免重复挂载两份相同悬浮窗/按钮
    const existingIdx = scriptsList.findIndex(
      (s) =>
        (s?.type || 'script') === (rawSc.type || 'script') &&
        stripProvenanceTitlePrefix(s?.name).toLowerCase() ===
          stripProvenanceTitlePrefix(baseName).toLowerCase()
    );

    if (existingIdx >= 0) {
      const keepId = String(scriptsList[existingIdx].id || '');
      usedIds.delete(keepId);
      const updated = normalizeSinglePresetHelperScriptNode(
        { ...rawSc, id: keepId, name: finalName },
        idx,
        usedIds
      );
      scriptsList[existingIdx] = updated;
      createdScriptIds.push(updated.id);
      draft.stagedScriptMeta.set(updated.id, {
        sourceName: cleanSource,
        sourceKind,
        name: finalName,
        addedVarKeys: idx === 0 ? addedVarKeys : [],
      });
      return;
    }

    // 分配全新不冲突的脚本及子脚本 ID
    const strippedIdsRaw = deepClone(rawSc);
    strippedIdsRaw.id = '';
    if (Array.isArray(strippedIdsRaw.scripts)) {
      strippedIdsRaw.scripts = strippedIdsRaw.scripts.map((c) => ({ ...c, id: '' }));
    }
    if (Array.isArray(strippedIdsRaw.value)) {
      strippedIdsRaw.value = strippedIdsRaw.value.map((c) => ({ ...c, id: '' }));
    }
    const freshNode = normalizeSinglePresetHelperScriptNode(
      { ...strippedIdsRaw, name: finalName },
      scriptsList.length + idx,
      usedIds
    );
    scriptsList.push(freshNode);
    createdScriptIds.push(freshNode.id);
    draft.stagedScriptMeta.set(freshNode.id, {
      sourceName: cleanSource,
      sourceKind,
      name: finalName,
      addedVarKeys: idx === 0 ? addedVarKeys : [],
    });
  });

  writeBackTavernHelperContainer(draft.data.extensions, {
    scripts: scriptsList,
    variables: variablesObj,
    baseContainer: { ...baseContainer, present: true },
  });

  if (createdScriptIds.length > 0) {
    draft.dirty = true;
  }
  return createdScriptIds;
}

function stepMovePresetDraftScript(scriptId, direction) {
  if (!state.presetDraft || !scriptId) return;
  const container = extractRawTavernHelperContainer(state.presetDraft.data);
  const list = container.scripts;
  if (!Array.isArray(list) || list.length < 2) return;
  const idx = list.findIndex((s) => String(s?.id || '') === String(scriptId));
  if (idx < 0) return;
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= list.length) return;
  const tmp = list[idx];
  list[idx] = list[swapIdx];
  list[swapIdx] = tmp;
  writeBackTavernHelperContainer(state.presetDraft.data.extensions, {
    scripts: list,
    variables: container.variables,
    baseContainer: container,
  });
  state.presetDraft.dirty = true;
}

function togglePresetDraftScriptEnabled(scriptId) {
  if (!state.presetDraft || !scriptId) return;
  const container = extractRawTavernHelperContainer(state.presetDraft.data);
  const list = container.scripts;
  const target = list.find((s) => String(s?.id || '') === String(scriptId));
  if (!target) return;
  target.enabled = !(target.enabled !== false);
  writeBackTavernHelperContainer(state.presetDraft.data.extensions, {
    scripts: list,
    variables: container.variables,
    baseContainer: container,
  });
  state.presetDraft.dirty = true;
}

function updatePresetDraftScriptField(scriptId, field, value) {
  if (!state.presetDraft || !scriptId) return;
  const container = extractRawTavernHelperContainer(state.presetDraft.data);
  const list = container.scripts;
  const target = list.find((s) => String(s?.id || '') === String(scriptId));
  if (!target) return;
  if (field === 'name') {
    target.name = String(value ?? '');
  } else if (field === 'content' && target.type !== 'folder') {
    target.content = String(value ?? '');
  }
  writeBackTavernHelperContainer(state.presetDraft.data.extensions, {
    scripts: list,
    variables: container.variables,
    baseContainer: container,
  });
  state.presetDraft.dirty = true;
}

function deletePresetDraftScript(scriptId) {
  if (!state.presetDraft || !scriptId) return;
  const idStr = String(scriptId);
  const stagedInfo = state.presetDraft.stagedScriptMeta?.get(idStr);
  const container = extractRawTavernHelperContainer(state.presetDraft.data);
  const nextScripts = container.scripts.filter((s) => String(s?.id || '') !== idStr);
  const nextVars = deepClone(container.variables || {});
  if (Array.isArray(stagedInfo?.addedVarKeys)) {
    for (const vk of stagedInfo.addedVarKeys) {
      delete nextVars[vk];
    }
  }
  const hadTh = extractRawTavernHelperContainer(state.presetDraft.baseSnapshot).present;
  if (!hadTh && nextScripts.length === 0 && Object.keys(nextVars).length === 0) {
    delete state.presetDraft.data.extensions?.tavern_helper;
  } else {
    writeBackTavernHelperContainer(state.presetDraft.data.extensions, {
      scripts: nextScripts,
      variables: nextVars,
      baseContainer: container,
    });
  }
  state.presetDraft.stagedScriptMeta?.delete(idStr);
  state.expandedTargetScriptIds.delete(idStr);
  state.justInsertedScriptIds.delete(idStr);
  state.presetDraft.dirty = true;
}

function unstitchBatchFromPresetData(
  presetData,
  itemIdsToRemove,
  regexIdsToRemove = [],
  scriptIdsToRemove = [],
  varKeysToRemove = []
) {
  const removeSet = new Set((itemIdsToRemove || []).map((x) => String(x || '')).filter(Boolean));
  const removeRxSet = new Set((regexIdsToRemove || []).map((x) => String(x || '')).filter(Boolean));
  const removeScSet = new Set((scriptIdsToRemove || []).map((x) => String(x || '')).filter(Boolean));
  const nextPreset = ensureValidOpenAiPresetStructure(deepClone(presetData || {}));
  const beforePromptCount = nextPreset.prompts.length;
  const beforeRxCount = (nextPreset.extensions?.regex_scripts || []).length;
  const thBefore = extractRawTavernHelperContainer(nextPreset);
  const beforeScCount = thBefore.scripts.length;

  nextPreset.prompts = nextPreset.prompts.filter(
    (p) => !removeSet.has(String(p?.identifier || ''))
  );
  nextPreset.prompt_order = nextPreset.prompt_order.map((bucket) => ({
    ...bucket,
    order: Array.isArray(bucket?.order)
      ? bucket.order.filter((o) => !removeSet.has(String(o?.identifier || '')))
      : [],
  }));
  if (removeSet.size > 0) {
    pruneOrphanBaibaiPromptGroups(nextPreset, removeSet);
  }

  if (Array.isArray(nextPreset.extensions?.regex_scripts) && removeRxSet.size > 0) {
    nextPreset.extensions.regex_scripts = nextPreset.extensions.regex_scripts.filter(
      (r) => !removeRxSet.has(String(r?.id || ''))
    );
  }

  let removedScCount = 0;
  if (thBefore.present && (removeScSet.size > 0 || (varKeysToRemove && varKeysToRemove.length > 0))) {
    const nextScripts = thBefore.scripts.filter(
      (s) => !removeScSet.has(String(s?.id || ''))
    );
    removedScCount = beforeScCount - nextScripts.length;
    const nextVars = deepClone(thBefore.variables || {});
    for (const vk of varKeysToRemove || []) {
      delete nextVars[vk];
    }
    writeBackTavernHelperContainer(nextPreset.extensions, {
      scripts: nextScripts,
      variables: nextVars,
      baseContainer: thBefore,
    });
  }

  const removedPromptCount = beforePromptCount - nextPreset.prompts.length;
  const removedRxCount =
    beforeRxCount - (nextPreset.extensions?.regex_scripts || []).length;
  return {
    nextPreset,
    removedCount: removedPromptCount + removedRxCount + removedScCount,
    removedPromptCount,
    removedRxCount,
    removedScCount,
  };
}

/* ============================================================================
 * 世界书规范化、任意条目前后插入与草稿工作区引擎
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
      .split(/[,，]/)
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
  const disable =
    r.disable !== undefined ? Boolean(r.disable) : r.enabled !== undefined ? !r.enabled : false;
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
  const uid =
    Number.isInteger(Number(r.uid ?? r.id)) && Number(r.uid ?? r.id) >= 0
      ? Number(r.uid ?? r.id)
      : fallbackUid;
  const displayIndex = Number.isFinite(Number(r.displayIndex ?? ext.display_index))
    ? Number(r.displayIndex ?? ext.display_index)
    : uid;
  const outletName = String(r.outletName ?? ext.outlet_name ?? '');
  const nextExt = deepClone(ext);
  nextExt.display_index = displayIndex;
  if (outletName) {
    nextExt.outlet_name = outletName;
  }

  return {
    uid,
    displayIndex,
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
    outletName,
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
    extensions: nextExt,
  };
}

function looksLikeWorldbookEntryObject(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
  return (
    Object.hasOwn(item, 'content') ||
    Object.hasOwn(item, 'key') ||
    Object.hasOwn(item, 'keys') ||
    Object.hasOwn(item, 'comment') ||
    Object.hasOwn(item, 'constant') ||
    Object.hasOwn(item, 'uid') ||
    Object.hasOwn(item, 'insertion_order')
  );
}

function extractRawWorldbookEntriesContainer(rawObj) {
  if (!rawObj || typeof rawObj !== 'object') return {};
  if (Array.isArray(rawObj)) return rawObj;

  const unwrapped =
    rawObj.value && typeof rawObj.value === 'object' ? rawObj.value : rawObj;

  const candidates = [
    unwrapped.entries,
    unwrapped.originalData?.entries,
    unwrapped.data?.character_book?.entries,
    unwrapped.character_book?.entries,
    unwrapped.data?.character_book,
    unwrapped.character_book,
    unwrapped.world_info?.entries,
    unwrapped.lorebook?.entries,
    unwrapped.book?.entries,
    unwrapped.data?.entries,
  ];

  for (const c of candidates) {
    if (Array.isArray(c) && c.some(looksLikeWorldbookEntryObject)) {
      return c;
    }
    if (c && typeof c === 'object' && !Array.isArray(c) && Object.keys(c).length > 0) {
      return c;
    }
  }

  for (const c of candidates) {
    if (Array.isArray(c) || (c && typeof c === 'object')) {
      return c;
    }
  }

  // 兼容顶层直接是 { "0": { key, content }, "1": { ... } } 的无 entries 包装世界书
  const values = Object.values(unwrapped);
  if (values.length > 0 && values.every((v) => v === null || looksLikeWorldbookEntryObject(v))) {
    return unwrapped;
  }

  return {};
}

function ensureValidWorldbookObject(rawObj) {
  const entriesOut = {};
  const rawEntries = extractRawWorldbookEntriesContainer(rawObj);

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
      if (!item || typeof item !== 'object' || Array.isArray(item)) return;
      const norm = normalizeSingleWorldbookEntry(item, idx);
      const uid = allocUid(norm.uid);
      norm.uid = uid;
      entriesOut[String(uid)] = norm;
    });
  } else if (rawEntries && typeof rawEntries === 'object') {
    Object.entries(rawEntries).forEach(([k, item], idx) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return;
      const fallback = Number.isInteger(Number(k)) && Number(k) >= 0 ? Number(k) : idx;
      const norm = normalizeSingleWorldbookEntry(item, fallback);
      const uid = allocUid(norm.uid);
      norm.uid = uid;
      entriesOut[String(uid)] = norm;
    });
  }

  return { entries: entriesOut };
}

function mapWorldEntryToInspectItem(entry) {
  return {
    uid: entry.uid,
    displayIndex: Number(entry.displayIndex ?? entry.extensions?.display_index ?? entry.uid),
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
    outletName: String(entry.outletName || entry.extensions?.outlet_name || ''),
    raw: entry,
  };
}

function extractWorldbookInspectItems(worldData, customUidOrder = null) {
  const norm = ensureValidWorldbookObject(worldData || {});
  if (Array.isArray(customUidOrder) && customUidOrder.length > 0) {
    const out = [];
    const seen = new Set();
    for (const u of customUidOrder) {
      const e = norm.entries[String(u)];
      if (!e || seen.has(e.uid)) continue;
      seen.add(e.uid);
      out.push(mapWorldEntryToInspectItem(e));
    }
    for (const e of Object.values(norm.entries)) {
      if (!seen.has(e.uid)) out.push(mapWorldEntryToInspectItem(e));
    }
    return out;
  }

  return Object.values(norm.entries)
    .sort(
      (a, b) =>
        Number(a.order ?? 100) - Number(b.order ?? 100) ||
        Number(a.displayIndex ?? a.uid) - Number(b.displayIndex ?? b.uid) ||
        a.uid - b.uid
    )
    .map(mapWorldEntryToInspectItem);
}

function stripProvenanceTitlePrefix(title) {
  return String(title || '')
    .replace(/^\[(?:来自:)?[^\]]+\]\s*/u, '')
    .trim();
}

function analyzeWorldbookCollisions(selectedSourceEntries, targetWorldData) {
  const targetItems = extractWorldbookInspectItems(targetWorldData);
  const targetTitleMap = new Map();
  const targetKeySet = new Set();

  for (const t of targetItems) {
    const cleanTitle = stripProvenanceTitlePrefix(t.comment).toLowerCase();
    if (cleanTitle) targetTitleMap.set(cleanTitle, t);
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

  return { sameTitleCount, overlappingKeyCount, byUid };
}

function syncWbDraftDisplayIndexFromUidOrder() {
  if (!state.wbDraft) return;
  const entries = state.wbDraft.data.entries;
  state.wbDraft.uidOrder.forEach((uid, idx) => {
    const e = entries[String(uid)];
    if (e) {
      e.displayIndex = idx;
      if (!e.extensions || typeof e.extensions !== 'object') {
        e.extensions = {};
      }
      e.extensions.display_index = idx;
    }
  });
}

function renumberWbDraftOrdersFromUidOrder({
  start = 10,
  step = 10,
  direction = state.wbOrderSortDir || 'asc',
} = {}) {
  if (!state.wbDraft) return;
  const entries = state.wbDraft.data.entries;
  const total = state.wbDraft.uidOrder.length;
  const topDescStart = Math.max(start, total * step);
  state.wbDraft.uidOrder.forEach((uid, idx) => {
    const e = entries[String(uid)];
    if (!e) return;
    e.order =
      direction === 'desc'
        ? Math.max(0, topDescStart - idx * step)
        : start + idx * step;
  });
  syncWbDraftDisplayIndexFromUidOrder();
}

function syncWbDraftOrdersFromUidOrder() {
  if (!state.wbDraft) return;
  if (state.wbAutoSyncOrderOnMove) {
    renumberWbDraftOrdersFromUidOrder({
      start: 10,
      step: 10,
      direction: state.wbOrderSortDir || 'asc',
    });
  } else {
    syncWbDraftDisplayIndexFromUidOrder();
  }
}

/**
 * 当草稿含有未保存改动、同时用户又在酒馆/TRT 原生世界书页面新增或修改了条目时，
 * 自动将外部新增条目、外部删除及外部未冲突改动三路同步进当前世界书草稿（遇暂存 UID 冲突自动重分配）。
 */
function reconcileWbDraftWithLiveHost() {
  const draft = state.wbDraft;
  const targetName = state.wbTargetName || '__NEW_BLANK__';
  if (!draft || targetName === '__NEW_BLANK__' || draft.baseName !== targetName) return;
  if (!state.loadedHostWorldbooks.has(targetName)) return;

  const latest = ensureValidWorldbookObject(
    deepClone(state.loadedHostWorldbooks.get(targetName) || { entries: {} })
  );
  const snapEntries = draft.baseSnapshot?.entries || {};
  const liveEntries = latest.entries || {};
  const draftEntries = draft.data?.entries || {};

  // 1) 若暂存的新插入项 UID 恰好与宿主新加条目的 UID 撞号，先把暂存项顺移到新空闲 UID
  const allUsedUids = new Set([
    ...Object.values(liveEntries).map((e) => Number(e.uid)).filter(Number.isInteger),
    ...Object.values(draftEntries).map((e) => Number(e.uid)).filter(Number.isInteger),
  ]);
  const allocFreeUid = () => {
    let u = 0;
    while (allUsedUids.has(u)) u += 1;
    allUsedUids.add(u);
    return u;
  };

  for (const [stagedUid, meta] of [...(draft.stagedMeta?.entries() || [])]) {
    if (Object.hasOwn(liveEntries, String(stagedUid)) && !Object.hasOwn(snapEntries, String(stagedUid))) {
      const stagedEntry = draftEntries[String(stagedUid)];
      if (!stagedEntry) continue;
      const freshUid = allocFreeUid();
      const movedEntry = deepClone(stagedEntry);
      movedEntry.uid = freshUid;
      delete draftEntries[String(stagedUid)];
      draftEntries[String(freshUid)] = movedEntry;
      draft.stagedMeta.delete(stagedUid);
      draft.stagedMeta.set(freshUid, meta);
      draft.uidOrder = draft.uidOrder.map((u) => (u === stagedUid ? freshUid : u));
    }
  }

  // 2) 移除宿主中已删除的原条目（排除暂存项）
  for (const k of Object.keys(snapEntries)) {
    const uidNum = Number(k);
    if (!Object.hasOwn(liveEntries, k) && !draft.stagedMeta?.has(uidNum)) {
      delete draftEntries[k];
      draft.uidOrder = draft.uidOrder.filter((u) => u !== uidNum);
    }
  }

  // 3) 同步宿主中未在缝合台改过的条目 + 并入宿主外部新增条目（例如从 8 条新增 5 条变为 13 条）
  const liveSortedItems = extractWorldbookInspectItems(latest);
  for (const item of liveSortedItems) {
    const k = String(item.uid);
    const liveE = liveEntries[k];
    if (!liveE) continue;
    if (!Object.hasOwn(snapEntries, k) && !Object.hasOwn(draftEntries, k)) {
      draftEntries[k] = deepClone(liveE);
      if (!draft.uidOrder.includes(item.uid)) {
        draft.uidOrder.push(item.uid);
      }
    } else if (
      Object.hasOwn(snapEntries, k) &&
      Object.hasOwn(draftEntries, k) &&
      !draft.stagedMeta?.has(item.uid) &&
      JSON.stringify(draftEntries[k]) === JSON.stringify(snapEntries[k])
    ) {
      draftEntries[k] = deepClone(liveE);
    }
  }

  draft.baseSnapshot = deepClone(latest);
  draft.hydrated = true;
}

function resetWbDraftFromHost(force = false) {
  const targetName = state.wbTargetName || '__NEW_BLANK__';
  const isLoadedInHostMap =
    targetName === '__NEW_BLANK__' || state.loadedHostWorldbooks.has(targetName);
  if (
    !force &&
    state.wbDraft &&
    state.wbDraft.baseName === targetName &&
    (state.wbDraft.hydrated || !isLoadedInHostMap)
  ) {
    return;
  }
  const baseRaw =
    targetName === '__NEW_BLANK__'
      ? { entries: {} }
      : state.loadedHostWorldbooks.get(targetName) || { entries: {} };
  const normalized = ensureValidWorldbookObject(deepClone(baseRaw));
  const sortedItems = extractWorldbookInspectItems(normalized);
  const uidOrder = sortedItems.map((x) => x.uid);

  state.wbDraft = {
    baseName: targetName,
    baseSnapshot: deepClone(normalized),
    data: normalized,
    uidOrder,
    stagedMeta: new Map(),
    dirty: false,
    hydrated: isLoadedInHostMap,
  };

  if (
    state.wbAnchorTargetUid !== '__TOP__' &&
    state.wbAnchorTargetUid !== '__BOTTOM__' &&
    !uidOrder.includes(Number(state.wbAnchorTargetUid))
  ) {
    state.wbAnchorTargetUid = uidOrder.length > 0 ? uidOrder[uidOrder.length - 1] : '__BOTTOM__';
    state.wbAnchorPos = 'after';
  }
}

function insertEntriesIntoWbDraft(
  entriesToInsert,
  { sourceName = '外部世界书', sourceKind = 'worldbook' } = {}
) {
  resetWbDraftFromHost(false);
  if (!state.wbDraft || !Array.isArray(entriesToInsert) || entriesToInsert.length === 0) {
    return { createdUids: [], skippedCount: 0, overwrittenCount: 0 };
  }

  const draft = state.wbDraft;
  const entriesObj = draft.data.entries;
  const usedUids = new Set(Object.values(entriesObj).map((e) => Number(e.uid)).filter(Number.isInteger));
  const allocNextUid = () => {
    let u = 0;
    while (usedUids.has(u) || Object.hasOwn(entriesObj, String(u))) u += 1;
    usedUids.add(u);
    return u;
  };

  const existingByTitle = new Map();
  for (const e of Object.values(entriesObj)) {
    const ct = stripProvenanceTitlePrefix(e.comment).toLowerCase();
    if (ct && !existingByTitle.has(ct)) existingByTitle.set(ct, e);
  }

  const createdUids = [];
  const newlyPlacedUids = [];
  let skippedCount = 0;
  let overwrittenCount = 0;
  const cleanSource = String(sourceName || '外部世界书').trim();

  for (const src of entriesToInsert) {
    const rawEntry = deepClone(src.raw || src);
    const baseTitle = String(rawEntry.comment || src.title || '').trim();
    const normTitle = stripProvenanceTitlePrefix(baseTitle).toLowerCase();
    const matchedTarget = normTitle ? existingByTitle.get(normTitle) : null;

    if (matchedTarget && state.wbConflictStrategy === 'skip_same_title') {
      skippedCount += 1;
      continue;
    }

    const prefix = state.wbAddSourcePrefix && cleanSource ? `[${cleanSource}] ` : '';
    const finalComment = baseTitle.startsWith(`[${cleanSource}]`)
      ? baseTitle
      : `${prefix}${baseTitle}`;

    if (matchedTarget && state.wbConflictStrategy === 'overwrite_same_title') {
      const keepUid = matchedTarget.uid;
      const updated = normalizeSingleWorldbookEntry(
        { ...rawEntry, uid: keepUid, comment: finalComment },
        keepUid
      );
      entriesObj[String(keepUid)] = updated;
      overwrittenCount += 1;
      createdUids.push(keepUid);
      draft.stagedMeta.set(keepUid, {
        sourceName: cleanSource,
        sourceKind,
        name: finalComment || `条目 #${keepUid}`,
      });
      continue;
    }

    const newUid = allocNextUid();
    const freshEntry = normalizeSingleWorldbookEntry(
      { ...rawEntry, uid: newUid, comment: finalComment },
      newUid
    );
    entriesObj[String(newUid)] = freshEntry;
    createdUids.push(newUid);
    newlyPlacedUids.push(newUid);
    draft.stagedMeta.set(newUid, {
      sourceName: cleanSource,
      sourceKind,
      name: finalComment || `条目 #${newUid}`,
    });
  }

  if (newlyPlacedUids.length > 0) {
    if (state.wbAnchorTargetUid === '__TOP__') {
      draft.uidOrder.unshift(...newlyPlacedUids);
    } else if (state.wbAnchorTargetUid === '__BOTTOM__') {
      draft.uidOrder.push(...newlyPlacedUids);
    } else {
      const anchorUid = Number(state.wbAnchorTargetUid);
      const idx = draft.uidOrder.indexOf(anchorUid);
      if (idx >= 0) {
        const spliceAt = state.wbAnchorPos === 'after' ? idx + 1 : idx;
        draft.uidOrder.splice(spliceAt, 0, ...newlyPlacedUids);
      } else {
        draft.uidOrder.push(...newlyPlacedUids);
      }
    }
    syncWbDraftOrdersFromUidOrder();

    if (state.wbAnchorPos === 'after') {
      state.wbAnchorTargetUid = newlyPlacedUids[newlyPlacedUids.length - 1];
    }
  }

  if (createdUids.length > 0) {
    draft.dirty = true;
  }
  return { createdUids, skippedCount, overwrittenCount };
}

function reorderWbDraftItemsRelative(sourceUids, targetUid, pos = 'before') {
  if (!state.wbDraft || targetUid === undefined || targetUid === null) return [];
  const rawList = Array.isArray(sourceUids) ? sourceUids : [sourceUids];
  const moveSet = new Set(
    rawList.map((u) => Number(u)).filter((n) => Number.isInteger(n))
  );
  if (moveSet.size === 0) return [];
  if (
    targetUid !== '__TOP__' &&
    targetUid !== '__BOTTOM__' &&
    moveSet.size === 1 &&
    moveSet.has(Number(targetUid))
  ) {
    return [];
  }

  const curOrder = state.wbDraft.uidOrder;
  const moving = curOrder.filter((u) => moveSet.has(u));
  if (moving.length === 0) return [];
  const rest = curOrder.filter((u) => !moveSet.has(u));

  if (targetUid === '__TOP__') {
    rest.unshift(...moving);
  } else if (targetUid === '__BOTTOM__') {
    rest.push(...moving);
  } else {
    const tUid = Number(targetUid);
    const toIdx = rest.indexOf(tUid);
    if (toIdx >= 0) {
      rest.splice(pos === 'after' ? toIdx + 1 : toIdx, 0, ...moving);
    } else {
      rest.push(...moving);
    }
  }

  state.wbDraft.uidOrder = rest;
  syncWbDraftOrdersFromUidOrder();
  state.wbDraft.dirty = true;
  return moving;
}

function moveWbDraftItemsToRow(sourceUids, targetOneBasedRow) {
  if (!state.wbDraft) return [];
  const rawList = Array.isArray(sourceUids) ? sourceUids : [sourceUids];
  const moveSet = new Set(
    rawList.map((u) => Number(u)).filter((n) => Number.isInteger(n))
  );
  if (moveSet.size === 0) return [];

  const curOrder = state.wbDraft.uidOrder;
  const moving = curOrder.filter((u) => moveSet.has(u));
  if (moving.length === 0) return [];
  const rest = curOrder.filter((u) => !moveSet.has(u));

  const desiredRow = Math.max(1, Math.trunc(Number(targetOneBasedRow) || 1));
  const spliceIdx = Math.max(0, Math.min(rest.length, desiredRow - 1));
  rest.splice(spliceIdx, 0, ...moving);

  state.wbDraft.uidOrder = rest;
  syncWbDraftOrdersFromUidOrder();
  state.wbDraft.dirty = true;
  return moving;
}

function sortWbDraftByOrderDirection(direction = 'asc') {
  if (!state.wbDraft) return;
  const entries = state.wbDraft.data.entries;
  const prevRank = new Map(state.wbDraft.uidOrder.map((u, i) => [u, i]));
  const sign = direction === 'desc' ? -1 : 1;
  state.wbOrderSortDir = direction === 'desc' ? 'desc' : 'asc';
  state.wbDraft.uidOrder = [...state.wbDraft.uidOrder].sort((ua, ub) => {
    const ea = entries[String(ua)];
    const eb = entries[String(ub)];
    const oa = Number(ea?.order ?? 100);
    const ob = Number(eb?.order ?? 100);
    if (oa !== ob) return sign * (oa - ob);
    return (prevRank.get(ua) ?? 0) - (prevRank.get(ub) ?? 0);
  });
  syncWbDraftDisplayIndexFromUidOrder();
  state.wbDraft.dirty = true;
}

function updateSingleWbDraftEntryOrder(uid, newOrderValue, { resortList = true } = {}) {
  if (!state.wbDraft) return false;
  const u = Number(uid);
  const entry = state.wbDraft.data?.entries?.[String(u)];
  if (!entry) return false;
  const parsed = Number(newOrderValue);
  if (!Number.isFinite(parsed)) return false;
  entry.order = Math.trunc(parsed);
  if (resortList) {
    sortWbDraftByOrderDirection(state.wbOrderSortDir || 'asc');
  } else {
    syncWbDraftDisplayIndexFromUidOrder();
  }
  state.wbDraft.dirty = true;
  return true;
}

function batchSetWbDraftEntriesEnabled(uids, enabledVal) {
  if (!state.wbDraft || !Array.isArray(uids) || uids.length === 0) return 0;
  let count = 0;
  for (const rawUid of uids) {
    const entry = state.wbDraft.data?.entries?.[String(Number(rawUid))];
    if (entry) {
      entry.disable = !enabledVal;
      count += 1;
    }
  }
  if (count > 0) state.wbDraft.dirty = true;
  return count;
}

function reorderWbDraftEntry(sourceUid, targetUid, pos = 'before') {
  reorderWbDraftItemsRelative([sourceUid], targetUid, pos);
}

function stepMoveWbDraftEntry(uid, direction) {
  if (!state.wbDraft) return;
  const order = state.wbDraft.uidOrder;
  const idx = order.indexOf(Number(uid));
  if (idx < 0) return;
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= order.length) return;
  const tmp = order[idx];
  order[idx] = order[swapIdx];
  order[swapIdx] = tmp;
  syncWbDraftOrdersFromUidOrder();
  state.wbDraft.dirty = true;
}

function deleteWbDraftEntry(uid) {
  if (!state.wbDraft) return;
  const u = Number(uid);
  delete state.wbDraft.data.entries[String(u)];
  state.wbDraft.uidOrder = state.wbDraft.uidOrder.filter((x) => x !== u);
  state.wbDraft.stagedMeta.delete(u);
  state.expandedTargetWbUids.delete(u);
  if (Number(state.wbAnchorTargetUid) === u) {
    state.wbAnchorTargetUid = state.wbDraft.uidOrder[0] ?? '__BOTTOM__';
  }
  syncWbDraftOrdersFromUidOrder();
  state.wbDraft.dirty = true;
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
 * 双向互转映射算法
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
    const keys = isConstant ? [] : normalizeStringArray(defaultKeyword || rawTitle);

    let position = 1;
    let depth = Number.isFinite(Number(customDepth)) ? Number(customDepth) : 4;

    if (positionMode === 'auto') {
      if (Number(mod.injectionPosition) === 1) {
        position = 4;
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
        injectionDepth = Number.isFinite(Number(entry.depth))
          ? Number(entry.depth)
          : injectionDepth;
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
 * 外部本地 JSON 免导入解析器
 * ========================================================================== */

function decodeBase64Utf8(b64) {
  const clean = String(b64 || '').replace(/[^A-Za-z0-9+/=]/g, '');
  const binStr = atob(clean);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i += 1) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

/**
 * 免导入直接从角色卡 PNG 二进制中提取 tEXt / iTXt 内嵌的 chara / ccv3 JSON 文本
 */
function extractJsonTextFromPngBuffer(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  if (
    bytes.length < 24 ||
    bytes[0] !== 0x89 ||
    bytes[1] !== 0x50 ||
    bytes[2] !== 0x4e ||
    bytes[3] !== 0x47
  ) {
    throw new Error('不是有效的 PNG 图像文件');
  }

  const view = new DataView(arrayBuffer);
  const asciiDecoder = new TextDecoder('latin1');
  let offset = 8;
  let charaPayload = '';
  let ccv3Payload = '';

  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset, false);
    const type = asciiDecoder.decode(bytes.subarray(offset + 4, offset + 8));
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > bytes.length) break;

    if (type === 'tEXt' || type === 'iTXt') {
      const chunkBytes = bytes.subarray(dataStart, dataEnd);
      const nullIdx = chunkBytes.indexOf(0);
      if (nullIdx > 0) {
        const keyword = asciiDecoder.decode(chunkBytes.subarray(0, nullIdx)).toLowerCase();
        if (keyword === 'chara' || keyword === 'ccv3') {
          let textStart = nullIdx + 1;
          if (type === 'iTXt') {
            // iTXt: compressionFlag(1), compressionMethod(1), languageTag\0, translatedKeyword\0
            let zeroes = 0;
            textStart = nullIdx + 3;
            while (textStart < chunkBytes.length && zeroes < 2) {
              if (chunkBytes[textStart] === 0) zeroes += 1;
              textStart += 1;
            }
          }
          const rawB64 = asciiDecoder.decode(chunkBytes.subarray(textStart)).trim();
          if (keyword === 'ccv3') ccv3Payload = rawB64;
          else if (!charaPayload) charaPayload = rawB64;
        }
      }
    }

    if (type === 'IEND') break;
    offset = dataEnd + 4;
  }

  const chosen = ccv3Payload || charaPayload;
  if (!chosen) {
    throw new Error('该 PNG 图片中未找到角色卡数据 (chara / ccv3)');
  }
  return chosen.startsWith('{') ? chosen : decodeBase64Utf8(chosen);
}

function parseExternalJsonPayload(fileName, rawText) {
  const cleanedText = String(rawText || '')
    .replace(/^\uFEFF/, '')
    .trim();
  if (!cleanedText) {
    throw new Error('文件内容为空');
  }

  let parsed = JSON.parse(cleanedText);
  if (typeof parsed?.json_data === 'string' && parsed.json_data.trim().startsWith('{')) {
    try {
      const inner = JSON.parse(parsed.json_data);
      if (inner && typeof inner === 'object') parsed = { ...parsed, ...inner };
    } catch (_e) {}
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('JSON 顶层不是有效对象');
  }

  const baseTitle =
    String(fileName || '外部文件.json')
      .replace(/\.(json|png)$/i, '')
      .trim() || '外部文件';

  // 1) Chat Completion 预设 JSON
  if (Array.isArray(parsed.prompts)) {
    const presetData = ensureValidOpenAiPresetStructure(parsed);
    return {
      kind: 'preset',
      subKind: 'openai_preset',
      sourceTitle: baseTitle,
      presetData,
    };
  }

  // 1.5) 独立导出的酒馆正则脚本 JSON（单条正则对象或正则数组，免手动进正则面板导入，直接作为源 A 缝入预设 B）
  if (
    looksLikeRegexScriptObject(parsed) ||
    (Array.isArray(parsed) && parsed.some(looksLikeRegexScriptObject)) ||
    (Array.isArray(parsed?.regex_scripts) && parsed.regex_scripts.some(looksLikeRegexScriptObject))
  ) {
    const rawList = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.regex_scripts)
        ? parsed.regex_scripts
        : [parsed];
    const presetData = ensureValidOpenAiPresetStructure({
      prompts: [],
      extensions: {
        regex_scripts: rawList,
      },
    });
    return {
      kind: 'preset',
      subKind: 'regex_bundle',
      sourceTitle: `${baseTitle} (本地正则)`,
      presetData,
    };
  }

  // 1.6) 独立导出的酒馆助手脚本 / 脚本夹 JSON（单个脚本/脚本夹、脚本数组或 tavern_helper 导出包，免导入直接作为源 A 缝入预设 B）
  const rawThScriptsCandidate = looksLikeHelperScriptNode(parsed)
    ? [parsed]
    : Array.isArray(parsed) && parsed.some(looksLikeHelperScriptNode)
      ? parsed.filter(looksLikeHelperScriptNode)
      : Array.isArray(parsed?.scripts) && parsed.scripts.some(looksLikeHelperScriptNode)
        ? parsed.scripts.filter(looksLikeHelperScriptNode)
        : Array.isArray(parsed?.tavern_helper?.scripts) &&
            parsed.tavern_helper.scripts.some(looksLikeHelperScriptNode)
          ? parsed.tavern_helper.scripts.filter(looksLikeHelperScriptNode)
          : null;

  if (rawThScriptsCandidate && rawThScriptsCandidate.length > 0) {
    const rawVars =
      parsed?.tavern_helper?.variables && typeof parsed.tavern_helper.variables === 'object'
        ? parsed.tavern_helper.variables
        : parsed?.variables && typeof parsed.variables === 'object'
          ? parsed.variables
          : {};
    const presetData = ensureValidOpenAiPresetStructure({
      prompts: [],
      extensions: {
        tavern_helper: {
          scripts: rawThScriptsCandidate,
          variables: rawVars,
        },
      },
    });
    return {
      kind: 'preset',
      subKind: 'helper_script_bundle',
      sourceTitle: `${baseTitle} (本地脚本)`,
      presetData,
    };
  }

  // 2) 角色卡 V2 / V3 JSON（含内嵌 character_book）
  const charBook = parsed?.data?.character_book || parsed?.character_book;
  if (
    charBook &&
    (Array.isArray(charBook) ||
      Array.isArray(charBook.entries) ||
      (charBook.entries && typeof charBook.entries === 'object'))
  ) {
    const charName = String(parsed?.data?.name || parsed?.name || baseTitle).trim();
    const worldData = ensureValidWorldbookObject(
      Array.isArray(charBook) ? { entries: charBook } : { entries: charBook.entries }
    );
    return {
      kind: 'worldbook',
      subKind: 'character_book',
      sourceTitle: `${charName} (卡内世界书)`,
      worldData,
    };
  }

  // 3) 各类标准/变体世界书 JSON（entries / originalData.entries / world_info / lorebook / 顶层数组或 UID 字典）
  const extractedContainer = extractRawWorldbookEntriesContainer(parsed);
  const hasEntriesKey =
    Object.hasOwn(parsed, 'entries') ||
    Object.hasOwn(parsed, 'originalData') ||
    Object.hasOwn(parsed, 'world_info') ||
    Object.hasOwn(parsed, 'lorebook') ||
    Object.hasOwn(parsed, 'book');
  const containerCount = Array.isArray(extractedContainer)
    ? extractedContainer.length
    : Object.keys(extractedContainer || {}).length;

  if (hasEntriesKey || containerCount > 0) {
    const worldData = ensureValidWorldbookObject(parsed);
    return {
      kind: 'worldbook',
      subKind: 'worldbook',
      sourceTitle: String(parsed?.name || baseTitle).trim() || baseTitle,
      worldData,
    };
  }

  if (parsed?.data?.name || parsed?.spec === 'chara_card_v2' || parsed?.spec === 'chara_card_v3') {
    throw new Error('该角色卡未内嵌世界书 (character_book 为空)');
  }

  throw new Error('未识别的文件结构：仅支持 Chat Completion 预设、世界书或带世界书的角色卡 (.json / .png)');
}

/* ============================================================================
 * 来源批次台账（支持一次保存中按多个不同来源分组登记）
 * ========================================================================== */

function getPresetBatches(presetName) {
  if (!presetName) return [];
  const settings = getSettings();
  const list = settings.ledger.presets[presetName];
  return Array.isArray(list) ? list : [];
}

function commitStagedPresetLedgerBatches({
  basePresetName,
  savedPresetName,
  stagedMeta,
  stagedRegexMeta,
  stagedScriptMeta,
  finalPresetData,
}) {
  const settings = getSettings();
  const validIds = new Set(
    (finalPresetData?.prompts || []).map((p) => String(p?.identifier || ''))
  );
  const validRegexIds = new Set(
    (finalPresetData?.extensions?.regex_scripts || []).map((r) => String(r?.id || ''))
  );
  const finalThContainer = extractRawTavernHelperContainer(finalPresetData);
  const validScriptIds = new Set(
    (finalThContainer.scripts || []).map((s) => String(s?.id || '')).filter(Boolean)
  );

  const filterExistingList = (rawList) =>
    deepClone(rawList || [])
      .map((b) => ({
        ...b,
        itemIds: (b.itemIds || []).filter((id) => validIds.has(id)),
        regexIds: (b.regexIds || []).filter((id) => validRegexIds.has(id)),
        scriptIds: (b.scriptIds || []).filter((id) => validScriptIds.has(id)),
        addedVarKeys: Array.isArray(b.addedVarKeys) ? b.addedVarKeys : [],
      }))
      .filter(
        (b) =>
          b.itemIds.length > 0 ||
          (b.regexIds && b.regexIds.length > 0) ||
          (b.scriptIds && b.scriptIds.length > 0)
      );

  let list =
    basePresetName && basePresetName !== savedPresetName
      ? filterExistingList(settings.ledger.presets[basePresetName])
      : filterExistingList(settings.ledger.presets[savedPresetName]);

  const bySource = new Map();
  const ensureGroup = (sourceName, sourceKind) => {
    const cleanName = String(sourceName || '外部预设');
    if (!bySource.has(cleanName)) {
      bySource.set(cleanName, {
        sourceName: cleanName,
        sourceKind: sourceKind || 'preset',
        itemIds: [],
        regexIds: [],
        scriptIds: [],
        addedVarKeys: [],
        itemNames: [],
      });
    }
    return bySource.get(cleanName);
  };

  for (const [id, meta] of (stagedMeta || new Map()).entries()) {
    if (!validIds.has(id)) continue;
    const g = ensureGroup(meta.sourceName, meta.sourceKind);
    g.itemIds.push(id);
    const livePrompt = finalPresetData.prompts.find((p) => p.identifier === id);
    g.itemNames.push(String(livePrompt?.name || meta.name || id));
  }

  for (const [rxId, meta] of (stagedRegexMeta || new Map()).entries()) {
    if (!validRegexIds.has(rxId)) continue;
    const g = ensureGroup(meta.sourceName, meta.sourceKind);
    g.regexIds.push(rxId);
    const liveRx = (finalPresetData?.extensions?.regex_scripts || []).find(
      (r) => String(r?.id || '') === rxId
    );
    g.itemNames.push(`[正则] ${String(liveRx?.scriptName || meta.name || rxId)}`);
  }

  for (const [scId, meta] of (stagedScriptMeta || new Map()).entries()) {
    if (!validScriptIds.has(scId)) continue;
    const g = ensureGroup(meta.sourceName, meta.sourceKind);
    g.scriptIds.push(scId);
    for (const vk of meta?.addedVarKeys || []) {
      if (!g.addedVarKeys.includes(vk)) g.addedVarKeys.push(vk);
    }
    const liveSc = (finalThContainer.scripts || []).find(
      (s) => String(s?.id || '') === scId
    );
    g.itemNames.push(`[脚本] ${String(liveSc?.name || meta.name || scId)}`);
  }

  for (const g of bySource.values()) {
    list.unshift({
      batchId: `pbatch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      sourceName: g.sourceName,
      sourceKind: g.sourceKind,
      stitchedAt: new Date().toISOString(),
      itemIds: g.itemIds,
      regexIds: g.regexIds,
      scriptIds: g.scriptIds,
      addedVarKeys: g.addedVarKeys,
      itemNames: g.itemNames,
    });
  }

  settings.ledger.presets[savedPresetName] = list;
  saveSettings();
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

function commitStagedWbLedgerBatches({ baseBookName, savedBookName, stagedMeta, finalWorldData }) {
  const settings = getSettings();
  const validUids = new Set(
    Object.values(finalWorldData?.entries || {}).map((e) => Number(e.uid))
  );

  let list = [];
  if (baseBookName && baseBookName !== '__NEW_BLANK__' && baseBookName !== savedBookName) {
    list = deepClone(settings.ledger.worldbooks[baseBookName] || [])
      .map((b) => ({
        ...b,
        uids: (b.uids || []).filter((u) => validUids.has(Number(u))),
      }))
      .filter((b) => b.uids.length > 0);
  } else {
    list = (settings.ledger.worldbooks[savedBookName] || [])
      .map((b) => ({
        ...b,
        uids: (b.uids || []).filter((u) => validUids.has(Number(u))),
      }))
      .filter((b) => b.uids.length > 0);
  }

  const bySource = new Map();
  for (const [uid, meta] of (stagedMeta || new Map()).entries()) {
    if (!validUids.has(Number(uid))) continue;
    const key = `${meta.sourceKind}::${meta.sourceName}`;
    if (!bySource.has(key)) {
      bySource.set(key, {
        sourceName: meta.sourceName,
        sourceKind: meta.sourceKind,
        uids: [],
        itemNames: [],
      });
    }
    const g = bySource.get(key);
    g.uids.push(Number(uid));
    const liveEntry = finalWorldData.entries[String(uid)];
    g.itemNames.push(String(liveEntry?.comment || meta.name || `#${uid}`));
  }

  for (const g of bySource.values()) {
    const batchId = `wbatch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    for (const u of g.uids) {
      const e = finalWorldData.entries[String(u)];
      if (e) {
        e.extensions = {
          ...(e.extensions || {}),
          st_prompt_stitcher: { batchId, sourceName: g.sourceName },
        };
      }
    }
    list.unshift({
      batchId,
      sourceName: g.sourceName,
      sourceKind: g.sourceKind,
      stitchedAt: new Date().toISOString(),
      uids: g.uids,
      itemNames: g.itemNames,
    });
  }

  settings.ledger.worldbooks[savedBookName] = list;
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
        notifyToast('info', '当前为本地目录安装（非 Git 克隆），无需在线检查更新。');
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
        notifyToast('info', '《预设与世界书缝合管理》有新版本可用，可在工作台顶部直接更新。');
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
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

    try {
      sessionStorage.removeItem(SESSION_HAS_UPDATE_KEY);
      sessionStorage.removeItem(SESSION_UPDATE_TS_KEY);
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch (_e) {}

    notifyToast('success', '更新完成，正在刷新页面…');
    setTimeout(() => {
      window.location.reload();
    }, 800);
  } catch (err) {
    state.isUpdatingExtension = false;
    notifyToast('error', `自动更新失败：${err?.message || err}`);
    renderSettingsUpdateBanner();
    if (state.modalOpen) renderWorkbenchModal();
  }
}

/* ============================================================================
 * 状态同步与查询辅助
 * ========================================================================== */

function getExternalPresets() {
  return [...state.externalFiles.values()].filter((f) => f.kind === 'preset');
}

function getExternalWorldbooks() {
  return [...state.externalFiles.values()].filter((f) => f.kind === 'worldbook');
}

function isUsingPresetSource() {
  return (
    state.mode === 'preset' ||
    (state.mode === 'convert' && state.convertDir === 'preset_to_wb')
  );
}

function isUsingPresetTarget() {
  if (state.workspaceView === 'manage') {
    return state.manageDomain === 'preset';
  }
  return (
    state.mode === 'preset' ||
    (state.mode === 'convert' && state.convertDir === 'wb_to_preset')
  );
}

function syncDefaultSelections() {
  refreshHostPresetNames();
  refreshHostWorldbookNames();

  const activePreset = getActiveOpenAiPresetName();
  const extPresets = getExternalPresets();
  const extWbs = getExternalWorldbooks();

  // 1) 先确定右侧目标预设（默认当前激活预设）
  if (!state.presetTargetName || !state.hostPresetNames.includes(state.presetTargetName)) {
    state.presetTargetName = activePreset || state.hostPresetNames[0] || '';
    state.presetNewNameDirty = false;
  }
  if (!state.presetNewNameDirty) {
    state.presetNewName = `${state.presetTargetName || '默认预设'}_缝合`;
  }

  // 2) 左侧源预设：默认优先选酒馆内另一个不同的预设，直接支持「酒馆内俩预设互缝」
  if (state.presetSourceType === 'host') {
    if (!state.presetSourceKey || !state.hostPresetNames.includes(state.presetSourceKey)) {
      const anotherHostPreset = state.hostPresetNames.find((n) => n !== state.presetTargetName);
      state.presetSourceKey = anotherHostPreset || activePreset || state.hostPresetNames[0] || '';
    }
  } else if (!state.presetSourceKey || !state.externalFiles.has(state.presetSourceKey)) {
    if (extPresets.length > 0) {
      state.presetSourceKey = extPresets[0].id;
    } else {
      state.presetSourceType = 'host';
      const anotherHostPreset = state.hostPresetNames.find((n) => n !== state.presetTargetName);
      state.presetSourceKey = anotherHostPreset || activePreset || state.hostPresetNames[0] || '';
    }
  }

  // 3) 右侧目标世界书：若酒馆内有已安装的世界书，默认选中第一本（即使首次异步拉列表前曾暂落为 __NEW_BLANK__，拉到列表后也自动选上第一本）
  if (
    !state.wbTargetName ||
    (state.wbTargetName === '__NEW_BLANK__' &&
      !state.wbUserExplicitlyPickedBlank &&
      state.hostWorldbookNames.length > 0) ||
    (state.wbTargetName !== '__NEW_BLANK__' &&
      !state.hostWorldbookNames.includes(state.wbTargetName))
  ) {
    state.wbTargetName = state.hostWorldbookNames[0] || '__NEW_BLANK__';
    state.wbNewNameDirty = false;
  }
  if (state.wbTargetName === '__NEW_BLANK__' && state.wbSaveMode === 'overwrite') {
    state.wbSaveMode = 'save_as';
  }

  // 4) 左侧源世界书：若酒馆内有多本世界书，默认优先选与右侧不同的另一本世界书
  if (state.wbSourceType === 'host') {
    if (!state.wbSourceKey || !state.hostWorldbookNames.includes(state.wbSourceKey)) {
      const anotherHostWb = state.hostWorldbookNames.find((n) => n !== state.wbTargetName);
      state.wbSourceKey = anotherHostWb || state.hostWorldbookNames[0] || '';
    }
  } else if (!state.wbSourceKey || !state.externalFiles.has(state.wbSourceKey)) {
    if (extWbs.length > 0) {
      state.wbSourceKey = extWbs[0].id;
    } else {
      state.wbSourceType = 'host';
      const anotherHostWb = state.hostWorldbookNames.find((n) => n !== state.wbTargetName);
      state.wbSourceKey = anotherHostWb || state.hostWorldbookNames[0] || '';
    }
  }

  if (!state.wbNewNameDirty) {
    if (state.wbTargetName && state.wbTargetName !== '__NEW_BLANK__') {
      state.wbNewName = `${state.wbTargetName}_缝合`;
    } else {
      const stem = isUsingPresetSource()
        ? getActivePresetSourceTitle() || '预设提取'
        : getActiveWorldbookSourceTitle() || '新建世界书';
      state.wbNewName = `${stem}_世界书`;
    }
  }

  resetPresetDraftFromHost(false);
  resetWbDraftFromHost(false);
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

async function ensureActiveResourcesHydrated({ forceRefreshWorldbooks = false } = {}) {
  syncLiveActivePresetFromHostPanel();
  await fetchHostWorldbookListFromApi({ force: forceRefreshWorldbooks });
  syncDefaultSelections();

  const tasks = [];
  if (state.presetSourceType === 'host' && state.presetSourceKey) {
    tasks.push(hydrateHostOpenAiPresetIfNeeded(state.presetSourceKey));
  }
  if (state.presetTargetName) {
    tasks.push(hydrateHostOpenAiPresetIfNeeded(state.presetTargetName));
  }
  if (
    state.wbSourceType === 'host' &&
    state.wbSourceKey &&
    (forceRefreshWorldbooks || !state.loadedHostWorldbooks.has(state.wbSourceKey))
  ) {
    tasks.push(
      readHostWorldbook(state.wbSourceKey, { forceRefresh: forceRefreshWorldbooks }).catch((e) => {
        console.warn(`[${MODULE_ID}] 加载源世界书 "${state.wbSourceKey}" 失败:`, e);
      })
    );
  }
  if (
    state.wbTargetName &&
    state.wbTargetName !== '__NEW_BLANK__' &&
    (forceRefreshWorldbooks || !state.loadedHostWorldbooks.has(state.wbTargetName))
  ) {
    tasks.push(
      readHostWorldbook(state.wbTargetName, { forceRefresh: forceRefreshWorldbooks }).catch((e) => {
        console.warn(`[${MODULE_ID}] 加载目标世界书 "${state.wbTargetName}" 失败:`, e);
      })
    );
  }
  if (tasks.length > 0) {
    await Promise.all(tasks);
  }
  resetPresetDraftFromHost(false);
  resetWbDraftFromHost(false);
}

function getFilteredPresetSourceItems() {
  if (
    state.presetSourceFilter === 'regex_only' ||
    state.presetSourceFilter === 'script_only'
  ) {
    return [];
  }
  const srcData = getActivePresetSourceData();
  const allItems = extractPresetInspectItems(srcData);
  const q = state.presetSourceSearch.trim().toLowerCase();

  return allItems.filter((item) => {
    if (
      state.presetSourceFilter === 'custom' ||
      state.presetSourceFilter === 'prompt_only'
    ) {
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

function getFilteredPresetSourceRegexItems() {
  if (
    state.presetSourceFilter === 'prompt_only' ||
    state.presetSourceFilter === 'script_only'
  ) {
    return [];
  }
  const srcData = getActivePresetSourceData();
  const allRegexes = extractPresetRegexInspectItems(srcData);
  const q = state.presetSourceSearch.trim().toLowerCase();

  return allRegexes.filter((rx) => {
    if (state.presetSourceFilter === 'enabled' && !rx.enabled) return false;
    if (q) {
      const hay = `${rx.scriptName}\n${rx.findRegex}\n${rx.replaceString}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function getFilteredPresetSourceScriptItems() {
  if (
    state.presetSourceFilter === 'prompt_only' ||
    state.presetSourceFilter === 'regex_only'
  ) {
    return [];
  }
  const srcData = getActivePresetSourceData();
  const allScripts = extractPresetHelperScriptInspectItems(srcData);
  const q = state.presetSourceSearch.trim().toLowerCase();

  return allScripts.filter((sc) => {
    if (state.presetSourceFilter === 'enabled' && !sc.enabled) return false;
    if (q) {
      const hay = `${sc.name}\n${sc.buttonNames.join(' ')}\n${sc.info}\n${sc.content}`.toLowerCase();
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

function getCheckedPresetRegexesInOrder() {
  const srcData = getActivePresetSourceData();
  const allRegexes = extractPresetRegexInspectItems(srcData);
  return allRegexes.filter((rx) => state.selectedPresetRegexIds.has(rx.id));
}

function getCheckedPresetScriptsInOrder() {
  const srcData = getActivePresetSourceData();
  const allScripts = extractPresetHelperScriptInspectItems(srcData);
  return allScripts.filter((sc) => state.selectedPresetScriptIds.has(sc.id));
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

/* ============================================================================
 * 干净原生酒馆风格 UI 渲染层（去 Emoji、全高左右条目对照、任意条目前后插入线）
 * ========================================================================== */

function applySourceTargetDomainPair(srcDomain, tgtDomain) {
  if (srcDomain === 'preset' && tgtDomain === 'preset') {
    state.mode = 'preset';
  } else if (srcDomain === 'worldbook' && tgtDomain === 'worldbook') {
    state.mode = 'worldbook';
  } else if (srcDomain === 'preset' && tgtDomain === 'worldbook') {
    state.mode = 'convert';
    state.convertDir = 'preset_to_wb';
  } else {
    state.mode = 'convert';
    state.convertDir = 'wb_to_preset';
  }
}

function buildUnifiedAnySourceOptionsHtml() {
  const usingPresetSrc = isUsingPresetSource();
  const extPresets = getExternalPresets();
  const extWbs = getExternalWorldbooks();
  const activePreset = getActiveOpenAiPresetName();

  const hostPresetOpts = state.hostPresetNames
    .map((n) => {
      const isSel =
        usingPresetSrc && state.presetSourceType === 'host' && n === state.presetSourceKey;
      return `<option value="preset_host::${escapeAttr(n)}" ${isSel ? 'selected' : ''}>[预设] ${escapeHtml(n)}${n === activePreset ? ' · 当前' : ''}</option>`;
    })
    .join('');

  const hostWbOpts = state.hostWorldbookNames
    .map((n) => {
      const isSel = !usingPresetSrc && state.wbSourceType === 'host' && n === state.wbSourceKey;
      return `<option value="wb_host::${escapeAttr(n)}" ${isSel ? 'selected' : ''}>[世界书] ${escapeHtml(n)}</option>`;
    })
    .join('');

  const extOpts = [
    ...extPresets.map((f) => {
      const isSel =
        usingPresetSrc && state.presetSourceType === 'external' && f.id === state.presetSourceKey;
      return `<option value="preset_ext::${escapeAttr(f.id)}" ${isSel ? 'selected' : ''}>[本地预设] ${escapeHtml(f.sourceTitle)}</option>`;
    }),
    ...extWbs.map((f) => {
      const isSel =
        !usingPresetSrc && state.wbSourceType === 'external' && f.id === state.wbSourceKey;
      return `<option value="wb_ext::${escapeAttr(f.id)}" ${isSel ? 'selected' : ''}>[本地世界书] ${escapeHtml(f.sourceTitle)}</option>`;
    }),
  ].join('');

  return (
    (extOpts ? `<optgroup label="本地打开的文件（免导入）">${extOpts}</optgroup>` : '') +
    (hostPresetOpts
      ? `<optgroup label="酒馆内已安装预设">${hostPresetOpts}</optgroup>`
      : '') +
    (hostWbOpts
      ? `<optgroup label="酒馆内已安装世界书">${hostWbOpts}</optgroup>`
      : '') +
    (!hostPresetOpts && !hostWbOpts && !extOpts
      ? '<option value="">暂无可用预设或世界书</option>'
      : '')
  );
}

function buildUnifiedAnyTargetOptionsHtml() {
  const usingPresetTgt = isUsingPresetTarget();
  const activePreset = getActiveOpenAiPresetName();
  const isBlankWb = !usingPresetTgt && state.wbTargetName === '__NEW_BLANK__';

  const hostPresetOpts = state.hostPresetNames
    .map((n) => {
      const isSel = usingPresetTgt && n === state.presetTargetName;
      return `<option value="preset_target::${escapeAttr(n)}" ${isSel ? 'selected' : ''}>[预设] ${escapeHtml(n)}${n === activePreset ? ' [当前]' : ''}</option>`;
    })
    .join('');

  const hostWbOpts = [
    ...state.hostWorldbookNames.map((n) => {
      const isSel = !usingPresetTgt && n === state.wbTargetName;
      return `<option value="wb_target::${escapeAttr(n)}" ${isSel ? 'selected' : ''}>[世界书] ${escapeHtml(n)}</option>`;
    }),
    `<option value="wb_target::__NEW_BLANK__" ${isBlankWb ? 'selected' : ''}>[世界书] + 新建空白世界书</option>`,
  ].join('');

  return (
    (hostPresetOpts ? `<optgroup label="缝入酒馆内预设">${hostPresetOpts}</optgroup>` : '') +
    `<optgroup label="缝入酒馆内世界书">${hostWbOpts}</optgroup>`
  );
}

function getCurrentSourceSummary() {
  if (isUsingPresetSource()) {
    if (state.presetSourceType === 'external') {
      const f = state.externalFiles.get(state.presetSourceKey);
      return {
        kindBadge: '本地预设',
        name: f?.sourceTitle || '未选本地预设',
        selectedVal: `preset_ext::${state.presetSourceKey}`,
        defaultTab: 'external',
      };
    }
    return {
      kindBadge: '预设',
      name: state.presetSourceKey || '未选预设',
      selectedVal: `preset_host::${state.presetSourceKey}`,
      defaultTab: 'preset',
    };
  }

  if (state.wbSourceType === 'external') {
    const f = state.externalFiles.get(state.wbSourceKey);
    return {
      kindBadge: '本地世界书',
      name: f?.sourceTitle || '未选本地世界书',
      selectedVal: `wb_ext::${state.wbSourceKey}`,
      defaultTab: 'external',
    };
  }
  return {
    kindBadge: '世界书',
    name: state.wbSourceKey || '未选世界书',
    selectedVal: `wb_host::${state.wbSourceKey}`,
    defaultTab: 'worldbook',
  };
}

function getCurrentTargetSummary() {
  if (isUsingPresetTarget()) {
    return {
      kindBadge: '预设',
      name: state.presetTargetName || '未选预设',
      selectedVal: `preset_target::${state.presetTargetName}`,
      defaultTab: 'preset',
    };
  }
  const isBlank = state.wbTargetName === '__NEW_BLANK__';
  return {
    kindBadge: '世界书',
    name: isBlank ? '+ 新建空白世界书' : state.wbTargetName || '未选世界书',
    selectedVal: `wb_target::${state.wbTargetName || '__NEW_BLANK__'}`,
    defaultTab: 'worldbook',
  };
}

function renderPickerTriggerHtml(side, { compactMobile = false } = {}) {
  const isSource = side === 'source';
  const info = isSource ? getCurrentSourceSummary() : getCurrentTargetSummary();
  const isOpen = state.pickerOpenFor === side;
  const tagText = compactMobile
    ? isSource
      ? '从A'
      : '进B'
    : info.kindBadge;
  return `
    <button type="button"
            class="st-ps-picker-trigger ${isOpen ? 'is-open' : ''}"
            data-action="toggle-resource-picker"
            data-side="${side}"
            title="${escapeAttr(`[${info.kindBadge}] ${info.name}（点击搜索或切换）`)}">
      <span class="st-ps-trig-kind ${isSource ? '' : 'is-target'}">${escapeHtml(tagText)}</span>
      <span class="st-ps-trig-name">${escapeHtml(info.name)}</span>
      <i class="fa-solid ${isOpen ? 'fa-chevron-up' : 'fa-chevron-down'}"></i>
    </button>
  `;
}

function renderResourcePickerPopoverHtml() {
  const side = state.pickerOpenFor;
  if (side !== 'source' && side !== 'target') return '';

  const isSource = side === 'source';
  const currentInfo = isSource ? getCurrentSourceSummary() : getCurrentTargetSummary();
  const activePreset = getActiveOpenAiPresetName();
  const extPresets = getExternalPresets();
  const extWbs = getExternalWorldbooks();
  const q = state.pickerSearch.trim().toLowerCase();

  const presetItems = state.hostPresetNames.map((n) => ({
    tab: 'preset',
    kindLabel: '预设',
    title: n,
    badge: n === activePreset ? '当前使用' : '',
    val: isSource ? `preset_host::${n}` : `preset_target::${n}`,
  }));

  const wbItems = [
    ...(!isSource
      ? [
          {
            tab: 'worldbook',
            kindLabel: '新建',
            title: '+ 新建空白世界书',
            badge: '空白底板',
            val: 'wb_target::__NEW_BLANK__',
          },
        ]
      : []),
    ...state.hostWorldbookNames.map((n) => ({
      tab: 'worldbook',
      kindLabel: '世界书',
      title: n,
      badge: '',
      val: isSource ? `wb_host::${n}` : `wb_target::${n}`,
    })),
  ];

  const extItems = isSource
    ? [
        ...extPresets.map((f) => ({
          tab: 'external',
          kindLabel: '本地预设',
          title: f.sourceTitle,
          badge: f.fileName || '',
          val: `preset_ext::${f.id}`,
        })),
        ...extWbs.map((f) => ({
          tab: 'external',
          kindLabel: '本地世界书',
          title: f.sourceTitle,
          badge: f.fileName || '',
          val: `wb_ext::${f.id}`,
        })),
      ]
    : [];

  const matchQuery = (item) => !q || item.title.toLowerCase().includes(q);
  const filteredPresets = presetItems.filter(matchQuery);
  const filteredWbs = wbItems.filter(matchQuery);
  const filteredExts = extItems.filter(matchQuery);

  let activeTab = state.pickerTab;
  if (!isSource && activeTab === 'external') activeTab = 'preset';

  let listToShow = [];
  if (activeTab === 'preset') listToShow = filteredPresets;
  else if (activeTab === 'worldbook') listToShow = filteredWbs;
  else if (activeTab === 'external') listToShow = filteredExts;
  else listToShow = [...filteredPresets, ...filteredWbs, ...filteredExts];

  const rowsHtml =
    listToShow.length === 0
      ? `<div class="st-ps-picker-empty">
          ${
            activeTab === 'external' && extItems.length === 0
              ? '尚未打开本地文件，可点击下方按钮免导入打开本地预设 / 世界书 JSON 或角色卡 PNG'
              : q
                ? `当前分类下未找到包含「${escapeHtml(state.pickerSearch)}」的项（可切上方「全部」查看）`
                : '当前分类暂无条目'
          }
        </div>`
      : listToShow
          .map((item) => {
            const isSelected = item.val === currentInfo.selectedVal;
            return `
              <button type="button"
                      class="st-ps-picker-item ${isSelected ? 'is-selected' : ''}"
                      data-action="pick-resource-item"
                      data-side="${side}"
                      data-val="${escapeAttr(item.val)}">
                <span class="st-ps-picker-item-kind ${item.tab === 'worldbook' ? 'is-wb' : item.tab === 'external' ? 'is-ext' : ''}">${escapeHtml(item.kindLabel)}</span>
                <span class="st-ps-picker-item-title">${escapeHtml(item.title)}</span>
                ${item.badge ? `<span class="st-ps-meta-tag">${escapeHtml(item.badge)}</span>` : ''}
                ${isSelected ? '<span class="st-ps-picker-check">✓</span>' : ''}
              </button>
            `;
          })
          .join('');

  return `
    <div class="st-ps-picker-backdrop" data-action="close-resource-picker">
      <div class="st-ps-picker-popover" data-stop-picker-close="1">
        <div class="st-ps-picker-head">
          <span class="st-ps-picker-title">
            ${isSource ? '选择来源 A' : '选择目标 B'}
          </span>
          <div style="display:inline-flex;align-items:center;gap:4px;flex-shrink:0;">
            <button type="button" class="menu_button interactable st-ps-compact-btn" data-action="refresh-host-lists" title="重新从酒馆同步最新预设与世界书条目">
              <i class="fa-solid fa-rotate"></i>
              <span>刷新</span>
            </button>
            <button type="button" class="st-ps-icon-act" data-action="close-resource-picker" title="关闭">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>

        <div class="st-ps-picker-toolbar">
          <div class="st-ps-picker-tabs">
            <button type="button" class="st-ps-picker-tab ${activeTab === 'preset' ? 'is-active' : ''}" data-action="set-picker-tab" data-tab="preset">
              只看预设 (${filteredPresets.length})
            </button>
            <button type="button" class="st-ps-picker-tab ${activeTab === 'worldbook' ? 'is-active' : ''}" data-action="set-picker-tab" data-tab="worldbook">
              只看世界书 (${filteredWbs.length})
            </button>
            ${
              isSource
                ? `<button type="button" class="st-ps-picker-tab ${activeTab === 'external' ? 'is-active' : ''}" data-action="set-picker-tab" data-tab="external">
                    本地文件 (${filteredExts.length})
                  </button>`
                : ''
            }
            <button type="button" class="st-ps-picker-tab ${activeTab === 'all' ? 'is-active' : ''}" data-action="set-picker-tab" data-tab="all">
              全部 (${filteredPresets.length + filteredWbs.length + filteredExts.length})
            </button>
          </div>

          <input type="search"
                 class="text_pole st-ps-picker-search"
                 placeholder="输入名称搜索哪个预设、哪个世界书…"
                 value="${escapeAttr(state.pickerSearch)}"
                 data-input="resource-picker-search" />
        </div>

        <div class="st-ps-picker-list" data-scroll-id="resource-picker-list">
          ${rowsHtml}
        </div>

        ${
          isSource
            ? `<div class="st-ps-picker-foot">
                <button type="button" class="menu_button interactable st-ps-compact-btn" data-action="open-external-json" data-expect="${activeTab === 'worldbook' ? 'worldbook' : 'preset'}">
                  <i class="fa-solid fa-folder-open"></i>
                  <span>+ 免导入打开本地 JSON / 角色卡 PNG</span>
                </button>
              </div>`
            : ''
        }
      </div>
    </div>
  `;
}

async function applyPickedResourceValue(side, val) {
  const raw = String(val || '');
  if (!raw) return;

  if (side === 'source') {
    const curTgtDomain = isUsingPresetTarget() ? 'preset' : 'worldbook';
    if (raw.startsWith('preset_ext::')) {
      state.presetSourceType = 'external';
      state.presetSourceKey = raw.slice('preset_ext::'.length);
      state.selectedPresetItemIds.clear();
      state.selectedPresetRegexIds.clear();
      state.selectedPresetScriptIds.clear();
      applySourceTargetDomainPair('preset', curTgtDomain);
    } else if (raw.startsWith('preset_host::')) {
      state.presetSourceType = 'host';
      state.presetSourceKey = raw.slice('preset_host::'.length);
      state.selectedPresetItemIds.clear();
      state.selectedPresetRegexIds.clear();
      state.selectedPresetScriptIds.clear();
      applySourceTargetDomainPair('preset', curTgtDomain);
    } else if (raw.startsWith('wb_ext::')) {
      state.wbSourceType = 'external';
      state.wbSourceKey = raw.slice('wb_ext::'.length);
      state.selectedWbItemUids.clear();
      applySourceTargetDomainPair('worldbook', curTgtDomain);
    } else if (raw.startsWith('wb_host::')) {
      state.wbSourceType = 'host';
      state.wbSourceKey = raw.slice('wb_host::'.length);
      state.selectedWbItemUids.clear();
      applySourceTargetDomainPair('worldbook', curTgtDomain);
    }
    state.pickerOpenFor = '';
    await ensureActiveResourcesHydrated({ forceRefreshWorldbooks: true });
    renderWorkbenchModal();
    return;
  }

  if (side === 'target') {
    const curSrcDomain = isUsingPresetSource() ? 'preset' : 'worldbook';
    if (raw.startsWith('preset_target::')) {
      state.presetTargetName = raw.slice('preset_target::'.length);
      state.presetNewNameDirty = false;
      state.manageDomain = 'preset';
      state.manageSelectedPresetIds.clear();
      applySourceTargetDomainPair(curSrcDomain, 'preset');
      state.pickerOpenFor = '';
      await ensureActiveResourcesHydrated({ forceRefreshWorldbooks: true });
      resetPresetDraftFromHost(true);
    } else if (raw.startsWith('wb_target::')) {
      state.wbTargetName = raw.slice('wb_target::'.length);
      state.wbUserExplicitlyPickedBlank = state.wbTargetName === '__NEW_BLANK__';
      state.wbNewNameDirty = false;
      state.manageDomain = 'worldbook';
      state.manageSelectedWbUids.clear();
      if (state.wbTargetName === '__NEW_BLANK__') state.wbSaveMode = 'save_as';
      applySourceTargetDomainPair(curSrcDomain, 'worldbook');
      state.pickerOpenFor = '';
      await ensureActiveResourcesHydrated({ forceRefreshWorldbooks: true });
      resetWbDraftFromHost(true);
    }
    renderWorkbenchModal();
  }
}

function getStagedPresetSourceGroups() {
  const draft = state.presetDraft;
  if (!draft) return [];
  const hasPrompts = draft.stagedMeta && draft.stagedMeta.size > 0;
  const hasRegexes = draft.stagedRegexMeta && draft.stagedRegexMeta.size > 0;
  const hasScripts = draft.stagedScriptMeta && draft.stagedScriptMeta.size > 0;
  if (!hasPrompts && !hasRegexes && !hasScripts) return [];

  const promptMap = new Map(
    (draft.data?.prompts || []).map((p) => [String(p?.identifier || ''), p])
  );
  const regexMap = new Map(
    (draft.data?.extensions?.regex_scripts || []).map((r) => [String(r?.id || ''), r])
  );
  const thContainer = extractRawTavernHelperContainer(draft.data);
  const scriptMap = new Map(
    (thContainer.scripts || []).map((s) => [String(s?.id || ''), s])
  );
  const groups = new Map();
  const ensureGroup = (srcName, srcKind) => {
    const clean = String(srcName || '外部预设');
    if (!groups.has(clean)) {
      groups.set(clean, {
        sourceName: clean,
        sourceKind: srcKind || 'preset',
        itemIds: [],
        regexIds: [],
        scriptIds: [],
        items: [],
      });
    }
    return groups.get(clean);
  };

  for (const [id, meta] of (draft.stagedMeta || new Map()).entries()) {
    if (!promptMap.has(id)) continue;
    const p = promptMap.get(id);
    const g = ensureGroup(meta?.sourceName, meta?.sourceKind);
    g.itemIds.push(id);
    g.items.push({
      id,
      kind: 'prompt',
      name: String(p?.name || meta?.name || id),
    });
  }

  for (const [rxId, meta] of (draft.stagedRegexMeta || new Map()).entries()) {
    if (!regexMap.has(rxId)) continue;
    const rx = regexMap.get(rxId);
    const g = ensureGroup(meta?.sourceName, meta?.sourceKind);
    g.regexIds.push(rxId);
    g.items.push({
      id: rxId,
      kind: 'regex',
      name: `[正则] ${String(rx?.scriptName || meta?.name || rxId)}`,
    });
  }

  for (const [scId, meta] of (draft.stagedScriptMeta || new Map()).entries()) {
    if (!scriptMap.has(scId)) continue;
    const sc = scriptMap.get(scId);
    const g = ensureGroup(meta?.sourceName, meta?.sourceKind);
    g.scriptIds.push(scId);
    g.items.push({
      id: scId,
      kind: 'script',
      name: `[脚本] ${String(sc?.name || meta?.name || scId)}`,
    });
  }

  return [...groups.values()];
}

function getStagedWbSourceGroups() {
  const draft = state.wbDraft;
  if (!draft || !draft.stagedMeta || draft.stagedMeta.size === 0) return [];
  const entriesObj = draft.data?.entries || {};
  const groups = new Map();
  for (const [uid, meta] of draft.stagedMeta.entries()) {
    const e = entriesObj[String(uid)];
    if (!e) continue;
    const srcName = String(meta?.sourceName || '外部世界书');
    if (!groups.has(srcName)) {
      groups.set(srcName, {
        sourceName: srcName,
        sourceKind: meta?.sourceKind || 'worldbook',
        uids: [],
        items: [],
      });
    }
    const g = groups.get(srcName);
    g.uids.push(Number(uid));
    g.items.push({
      uid: Number(uid),
      name: String(e?.comment || meta?.name || `#${uid}`),
    });
  }
  return [...groups.values()];
}

function getPendingItemsForInsertPicker() {
  const pending = state.insertPickerPending;
  const usingPresetSrc = isUsingPresetSource();
  if (usingPresetSrc) {
    const all = extractPresetInspectItems(getActivePresetSourceData()).filter(
      (x) => !x.isPureMarker
    );
    if (pending?.mode === 'single' && pending.itemId) {
      const hit = all.find((x) => x.identifier === pending.itemId);
      return hit ? [hit] : [];
    }
    if (pending?.mode === 'group' && Array.isArray(pending.itemIds)) {
      const idSet = new Set(pending.itemIds);
      return all.filter((x) => idSet.has(x.identifier));
    }
    return getCheckedPresetModulesInOrder();
  }
  const allWb = extractWorldbookInspectItems(getActiveWorldbookSourceDataSync());
  if (pending?.mode === 'single' && Number.isInteger(pending.uid)) {
    const hit = allWb.find((x) => x.uid === pending.uid);
    return hit ? [hit] : [];
  }
  return getCheckedWorldbookEntriesInOrder();
}

function describeCurrentTargetAnchorLabel() {
  if (isUsingPresetTarget()) {
    resetPresetDraftFromHost(false);
    const ordered = state.presetDraft
      ? extractPresetInspectItems(state.presetDraft.data).filter((x) => x.inOrder)
      : [];
    if (state.presetAnchorTargetId === '__TOP__') return '列表最顶部';
    if (state.presetAnchorTargetId === '__BOTTOM__') return '列表最末尾';
    const hit = ordered.find((x) => x.identifier === state.presetAnchorTargetId);
    const title = hit ? hit.slotLabel || hit.name : state.presetAnchorTargetId;
    return `在「${title}」${state.presetAnchorPos === 'before' ? '之前' : '之后'}`;
  }
  resetWbDraftFromHost(false);
  const ordered = state.wbDraft
    ? extractWorldbookInspectItems(state.wbDraft.data, state.wbDraft.uidOrder)
    : [];
  if (state.wbAnchorTargetUid === '__TOP__') return '列表最顶部';
  if (state.wbAnchorTargetUid === '__BOTTOM__') return '列表最末尾';
  const hit = ordered.find((x) => x.uid === Number(state.wbAnchorTargetUid));
  const title = hit ? hit.title : `#${state.wbAnchorTargetUid}`;
  return `在「${title}」${state.wbAnchorPos === 'before' ? '之前' : '之后'}`;
}

function getPendingCompanionRegexesForInsertPicker(pendingPromptItems) {
  if (!isUsingPresetSource() || !isUsingPresetTarget()) return [];
  const allRegexes = extractPresetRegexInspectItems(getActivePresetSourceData());
  if (allRegexes.length === 0) return [];

  const byId = new Map();
  for (const rx of getCheckedPresetRegexesInOrder()) {
    byId.set(rx.id, rx);
  }
  for (const item of pendingPromptItems || []) {
    for (const matched of findMatchingRegexesForPromptItem(item, allRegexes)) {
      if (!byId.has(matched.id)) {
        byId.set(matched.id, matched);
      }
    }
  }
  return [...byId.values()];
}

function renderInsertPositionPickerPopoverHtml() {
  if (!state.insertPickerOpen) return '';
  const pendingItems = getPendingItemsForInsertPicker();
  if (pendingItems.length === 0) return '';

  const toPreset = isUsingPresetTarget();
  const usingPresetSrc = isUsingPresetSource();
  const srcData = usingPresetSrc ? getActivePresetSourceData() : null;
  const allSourcePromptItems = usingPresetSrc ? extractPresetInspectItems(srcData) : [];
  const allSourceRegexes =
    toPreset && usingPresetSrc ? extractPresetRegexInspectItems(srcData) : [];
  const allSourceScripts =
    toPreset && usingPresetSrc ? extractPresetHelperScriptInspectItems(srcData) : [];
  const sourceHelperVars =
    toPreset && usingPresetSrc ? extractPresetHelperVariablesObject(srcData) : {};
  const sourceHelperVarCount = Object.keys(sourceHelperVars || {}).length;

  const autoMatchedRegexes = getPendingCompanionRegexesForInsertPicker(pendingItems);
  const autoMatchedIdSet = new Set(autoMatchedRegexes.map((r) => r.id));
  const selectedRxCount = allSourceRegexes.filter((r) =>
    state.insertPickerSelectedRegexIds.has(r.id)
  ).length;
  const selectedScCount = allSourceScripts.filter((s) =>
    state.insertPickerSelectedScriptIds.has(s.id)
  ).length;

  if (toPreset) resetPresetDraftFromHost(false);
  const macroDiag =
    toPreset && usingPresetSrc
      ? findMacroChainDiagnosisForInsert(
          pendingItems,
          allSourcePromptItems,
          state.presetDraft?.data
        )
      : {
          isolatedWrapperItems: [],
          companionChainItems: [],
          unfedGateItems: [],
          suggestedEnabledWriterItems: [],
        };

  const srcGroupMap =
    toPreset && usingPresetSrc ? resolvePromptGroupNameMapForPreset(srcData) : new Map();
  const pendingGroupedCount = pendingItems.filter((it) =>
    srcGroupMap.has(it.identifier)
  ).length;

  const tgtSummary = getCurrentTargetSummary();
  const q = state.insertPickerSearch.trim().toLowerCase();
  const firstTitle = String(
    pendingItems[0]?.name || pendingItems[0]?.title || '已选条目'
  ).trim();
  const groupHint = state.insertPickerPending?.groupLabel
    ? `（分组：${state.insertPickerPending.groupLabel}）`
    : '';
  const summaryLabel =
    pendingItems.length === 1
      ? `即将放入 1 项：「${firstTitle}」${groupHint}`
      : `即将放入 ${pendingItems.length} 项：「${firstTitle}」等${groupHint}`;

  let targetRows = [];
  let hasChatHistory = false;
  let curAnchorTarget = '__BOTTOM__';
  let curAnchorPos = 'after';

  if (toPreset) {
    const draft = state.presetDraft;
    const ordered = draft
      ? extractPresetInspectItems(draft.data).filter((x) => x.inOrder)
      : [];
    hasChatHistory = ordered.some((x) => x.identifier === 'chatHistory');
    curAnchorTarget = state.presetAnchorTargetId || 'chatHistory';
    curAnchorPos = state.presetAnchorPos || 'before';
    targetRows = ordered.map((item, idx) => ({
      idx: idx + 1,
      id: item.identifier,
      title: item.slotLabel || item.name,
      badge: item.isPureMarker ? '系统槽' : item.isBuiltin ? '内置' : item.role,
      isStaged: Boolean(draft?.stagedMeta?.has(item.identifier)),
    }));
  } else {
    resetWbDraftFromHost(false);
    const draft = state.wbDraft;
    const ordered = draft
      ? extractWorldbookInspectItems(draft.data, draft.uidOrder)
      : [];
    curAnchorTarget = String(state.wbAnchorTargetUid ?? '__BOTTOM__');
    curAnchorPos = state.wbAnchorPos || 'after';
    targetRows = ordered.map((item, idx) => ({
      idx: idx + 1,
      id: String(item.uid),
      title: item.title,
      badge:
        item.position === 4
          ? `@D${item.depth}`
          : WB_POSITION_LABELS[item.position] || '角色前',
      isStaged: Boolean(draft?.stagedMeta?.has(item.uid)),
    }));
  }

  const filteredRows = targetRows.filter(
    (r) => !q || r.title.toLowerCase().includes(q) || String(r.idx) === q
  );
  const currentAnchorDesc = describeCurrentTargetAnchorLabel();

  const macroGuardHtml =
    macroDiag.isolatedWrapperItems.length > 0
      ? `<div class="st-ps-macro-guard-box">
          <div class="st-ps-macro-guard-title">
            <span class="st-ps-macro-tag">变量壳检测</span>
            <span>所选条目中有 ${macroDiag.isolatedWrapperItems.length} 条内容包裹在 <code>{{setvar}}</code> 变量壳内（B 中无对应输出口，直接原样放入不会发给 AI）：</span>
          </div>
          <div class="st-ps-macro-guard-opts">
            <button type="button"
                    class="st-ps-regex-chip ${state.insertPickerMacroMode === 'unwrap' ? 'is-selected' : ''}"
                    data-action="set-insert-macro-mode"
                    data-macro-mode="unwrap">
              <span class="st-ps-regex-chip-box">${state.insertPickerMacroMode === 'unwrap' ? '✓' : ''}</span>
              <span>自动剥去 setvar 外壳转为直出提示词（推荐）</span>
            </button>
            ${
              macroDiag.companionChainItems.length > 0
                ? `<button type="button"
                          class="st-ps-regex-chip ${state.insertPickerMacroMode === 'bundle_chain' ? 'is-selected' : ''}"
                          data-action="set-insert-macro-mode"
                          data-macro-mode="bundle_chain"
                          title="${escapeAttr(`连带缝入：${macroDiag.companionChainItems.map((x) => x.name).join('、')}`)}">
                    <span class="st-ps-regex-chip-box">${state.insertPickerMacroMode === 'bundle_chain' ? '✓' : ''}</span>
                    <span>保留变量壳，连带缝入总闸门与清零头 (+${macroDiag.companionChainItems.length}条)</span>
                  </button>`
                : ''
            }
            <button type="button"
                    class="st-ps-regex-chip ${state.insertPickerMacroMode === 'keep_raw' ? 'is-selected' : ''}"
                    data-action="set-insert-macro-mode"
                    data-macro-mode="keep_raw">
              <span class="st-ps-regex-chip-box">${state.insertPickerMacroMode === 'keep_raw' ? '✓' : ''}</span>
              <span>保持原样不处理</span>
            </button>
          </div>
        </div>`
      : macroDiag.unfedGateItems.length > 0 &&
          macroDiag.suggestedEnabledWriterItems.length > 0
        ? `<div class="st-ps-macro-guard-box">
            <div class="st-ps-macro-guard-title">
              <span class="st-ps-macro-tag">总闸门检测</span>
              <span>所选条目读取了 ${macroDiag.unfedGateItems[0].missingReadVars.length} 个宏变量，尚未包含对应的 <code>{{setvar}}</code> 子条目：</span>
            </div>
            <div class="st-ps-macro-guard-opts">
              <button type="button"
                      class="st-ps-beam-btn is-primary"
                      data-action="picker-include-gate-writers"
                      title="${escapeAttr(macroDiag.suggestedEnabledWriterItems.map((x) => x.name).join('、'))}">
                + 一键并入源预设已启用的关联变量条目与清零头 (+${macroDiag.suggestedEnabledWriterItems.length}条)
              </button>
            </div>
          </div>`
        : '';

  const rowsHtml =
    filteredRows.length === 0
      ? `<div class="st-ps-picker-empty">未在 B 中找到包含「${escapeHtml(state.insertPickerSearch)}」的条目</div>`
      : filteredRows
          .map(
            (r) => `
          <div class="st-ps-pos-pick-row ${r.isStaged ? 'is-staged' : ''}">
            <span class="st-ps-idx">${r.idx}</span>
            <span class="st-ps-picker-item-title" title="${escapeAttr(r.title)}">${escapeHtml(r.title)}</span>
            <span class="st-ps-meta-tag">${escapeHtml(r.badge)}</span>
            ${r.isStaged ? '<span class="st-ps-staged-tag">新插入</span>' : ''}
            <div class="st-ps-pos-pick-acts">
              <button type="button"
                      class="st-ps-pos-chip"
                      data-action="confirm-insert-pos"
                      data-target="${escapeAttr(r.id)}"
                      data-pos="before">
                插在它前面
              </button>
              <button type="button"
                      class="st-ps-pos-chip is-active"
                      data-action="confirm-insert-pos"
                      data-target="${escapeAttr(r.id)}"
                      data-pos="after">
                插在它后面
              </button>
            </div>
          </div>`
          )
          .join('');

  return `
    <div class="st-ps-picker-backdrop" data-action="close-insert-pos-picker">
      <div class="st-ps-picker-popover st-ps-pos-picker-popover" data-stop-picker-close="1">
        <div class="st-ps-picker-head">
          <div style="min-width:0;flex:1;">
            <div class="st-ps-picker-title">选择放进 B（${escapeHtml(tgtSummary.name)}）的哪个位置</div>
            <div class="st-ps-muted st-ps-ellipsis" style="font-size:11.5px;margin-top:2px;">${escapeHtml(summaryLabel)}</div>
          </div>
          <button type="button" class="st-ps-icon-act" data-action="close-insert-pos-picker" title="关闭">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>

        <div class="st-ps-picker-toolbar">
          <div class="st-ps-pos-quick-bar">
            <button type="button"
                    class="st-ps-picker-tab is-active"
                    data-action="confirm-insert-pos"
                    data-target="${escapeAttr(curAnchorTarget)}"
                    data-pos="${escapeAttr(curAnchorPos)}">
              当前插槽：${escapeHtml(currentAnchorDesc)}
            </button>
            ${
              toPreset && hasChatHistory && !(curAnchorTarget === 'chatHistory' && curAnchorPos === 'before')
                ? `<button type="button"
                          class="st-ps-picker-tab"
                          data-action="confirm-insert-pos"
                          data-target="chatHistory"
                          data-pos="before">
                    聊天记录之前（常用）
                  </button>`
                : ''
            }
            <button type="button"
                    class="st-ps-picker-tab"
                    data-action="confirm-insert-pos"
                    data-target="__TOP__"
                    data-pos="before">
              放到 B 最顶部
            </button>
            <button type="button"
                    class="st-ps-picker-tab"
                    data-action="confirm-insert-pos"
                    data-target="__BOTTOM__"
                    data-pos="after">
              放到 B 最末尾
            </button>
            ${
              toPreset && pendingGroupedCount > 0
                ? `<label class="st-ps-inline-opt-label" title="将源预设的分组文件夹名称同步写入目标预设 B，方便折叠管理">
                    <input type="checkbox" class="st-ps-cb" ${state.insertPickerSyncPromptGroups ? 'checked' : ''} data-change="toggle-insert-picker-sync-groups" />
                    <span>同步分组文件夹 (${pendingGroupedCount})</span>
                  </label>`
                : ''
            }
          </div>

          ${macroGuardHtml}

          <input type="search"
                 class="text_pole st-ps-picker-search"
                 placeholder="搜索 B 里的条目名称，点右侧「插在它前面 / 后面」…"
                 value="${escapeAttr(state.insertPickerSearch)}"
                 data-input="insert-pos-picker-search" />

          ${
            toPreset && allSourceRegexes.length > 0
              ? `<div class="st-ps-regex-picker-box">
                  <div class="st-ps-regex-picker-head">
                    <span>可勾选要一起缝过来的预设正则（已选 ${selectedRxCount}/${allSourceRegexes.length}）</span>
                    <div style="display:inline-flex;align-items:center;gap:8px;">
                      <button type="button" class="st-ps-text-act" data-action="picker-select-all-regexes">全选</button>
                      <button type="button" class="st-ps-text-act" data-action="picker-clear-all-regexes">不带正则</button>
                    </div>
                  </div>
                  <div class="st-ps-regex-chip-list">
                    ${allSourceRegexes
                      .map((rx) => {
                        const isSel = state.insertPickerSelectedRegexIds.has(rx.id);
                        const isAuto = autoMatchedIdSet.has(rx.id);
                        return `
                          <button type="button"
                                  class="st-ps-regex-chip ${isSel ? 'is-selected' : ''}"
                                  data-action="toggle-picker-regex-chip"
                                  data-regex-id="${escapeAttr(rx.id)}"
                                  title="${escapeAttr(`查找：${rx.findRegex}`)}">
                            <span class="st-ps-regex-chip-box">${isSel ? '✓' : ''}</span>
                            <span class="st-ps-ellipsis">${escapeHtml(rx.scriptName)}</span>
                            ${isAuto ? '<span class="st-ps-rx-tag is-link">关联</span>' : ''}
                          </button>
                        `;
                      })
                      .join('')}
                  </div>
                </div>`
              : ''
          }

          ${
            toPreset && allSourceScripts.length > 0
              ? `<div class="st-ps-regex-picker-box">
                  <div class="st-ps-regex-picker-head">
                    <span>可勾选要一起缝过来的预设绑定脚本（已选 ${selectedScCount}/${allSourceScripts.length}）</span>
                    <div style="display:inline-flex;align-items:center;gap:8px;">
                      ${
                        selectedScCount > 0 && sourceHelperVarCount > 0
                          ? `<label class="st-ps-inline-opt-label" title="将源预设 tavern_helper.variables 中缺失的变量键合并到 B（不覆盖 B 已有同名变量）">
                              <input type="checkbox" class="st-ps-cb" ${state.insertPickerSyncScriptVars ? 'checked' : ''} data-change="toggle-insert-picker-sync-script-vars" />
                              <span>同步初始变量(${sourceHelperVarCount})</span>
                            </label>`
                          : ''
                      }
                      <button type="button" class="st-ps-text-act" data-action="picker-select-all-scripts">全选</button>
                      <button type="button" class="st-ps-text-act" data-action="picker-clear-all-scripts">不带脚本</button>
                    </div>
                  </div>
                  <div class="st-ps-regex-chip-list">
                    ${allSourceScripts
                      .map((sc) => {
                        const isSel = state.insertPickerSelectedScriptIds.has(sc.id);
                        return `
                          <button type="button"
                                  class="st-ps-regex-chip ${isSel ? 'is-selected' : ''}"
                                  data-action="toggle-picker-script-chip"
                                  data-script-id="${escapeAttr(sc.id)}"
                                  title="${escapeAttr(`${sc.name} · ${sc.scopeLabel} · ${sc.lineCount}行`)}">
                            <span class="st-ps-regex-chip-box">${isSel ? '✓' : ''}</span>
                            <span class="st-ps-ellipsis">${escapeHtml(sc.name)}</span>
                            <span class="st-ps-script-tag">脚本</span>
                          </button>
                        `;
                      })
                      .join('')}
                  </div>
                </div>`
              : ''
          }
        </div>

        <div class="st-ps-picker-list" data-scroll-id="insert-pos-picker-list">
          ${rowsHtml}
        </div>
      </div>
    </div>
  `;
}

function renderPresetSourcePaneHtml() {
  const extPresets = getExternalPresets();
  const srcData = getActivePresetSourceData();
  const allSourcePrompts = extractPresetInspectItems(srcData);
  const srcMacroGraph = analyzePresetMacroVariableGraph(allSourcePrompts);
  const allSourceRegexes = extractPresetRegexInspectItems(srcData);
  const allSourceScripts = extractPresetHelperScriptInspectItems(srcData);
  const visibleItems = getFilteredPresetSourceItems();
  const visibleRegexItems = getFilteredPresetSourceRegexItems();
  const visibleScriptItems = getFilteredPresetSourceScriptItems();
  const checkedItems = getCheckedPresetModulesInOrder();
  const checkedRegexes = getCheckedPresetRegexesInOrder();
  const checkedScripts = getCheckedPresetScriptsInOrder();
  const toPresetTarget = isUsingPresetTarget();
  const totalCheckedCount =
    checkedItems.length +
    (toPresetTarget ? checkedRegexes.length + checkedScripts.length : 0);

  const srcGroupModel = buildPresetGroupingModel(visibleItems, srcData);
  const srcIdentityKey = `${state.presetSourceType}::${state.presetSourceKey}::${state.presetSourceFilter}`;
  if (state.sourceGroupsInitializedFor !== srcIdentityKey) {
    state.sourceGroupsInitializedFor = srcIdentityKey;
    state.expandedPresetSourceGroupKeys.clear();
    if (srcGroupModel.groupCount > 0 && srcGroupModel.groupCount <= 3) {
      for (const e of srcGroupModel.entries) {
        if (e.kind === 'group') state.expandedPresetSourceGroupKeys.add(e.groupKey);
      }
    }
  }

  const isSearchingSource = state.presetSourceSearch.trim().length > 0;
  const useSourceGroupedView =
    srcGroupModel.hasGroups &&
    (state.presetSourceGroupMode === 'grouped' ||
      (state.presetSourceGroupMode === 'auto' && visibleItems.length >= 10));

  const renderSingleSourcePromptRow = (item) => {
    const isChecked = state.selectedPresetItemIds.has(item.identifier);
    const isExpanded = state.expandedPresetPreviewIds.has(item.identifier);
    const posMeta = item.injectionPosition === 1 ? `@D${item.injectionDepth}` : '相对';
    const matchedRx =
      toPresetTarget && !item.isPureMarker
        ? findMatchingRegexesForPromptItem(item, allSourceRegexes)
        : [];
    const macroInfo = !item.isPureMarker
      ? srcMacroGraph.byItemId.get(item.identifier)
      : null;

    let macroBadgeHtml = '';
    if (macroInfo?.isPureSetvarWrapper) {
      const varList = macroInfo.setVarsNonEmpty.map((w) => w.name).join('、');
      macroBadgeHtml = `<span class="st-ps-macro-tag" title="内容包裹在 {{setvar::${escapeAttr(varList)}}} 中；单缝进 B 时将提示自动剥壳或连带缝入输出口">变量壳</span>`;
    } else if (macroInfo?.isPureResetHeader) {
      macroBadgeHtml = `<span class="st-ps-macro-tag is-soft" title="初始化清零 ${macroInfo.resetVars.length} 个宏变量">变量清零(${macroInfo.resetVars.length})</span>`;
    } else if (macroInfo && macroInfo.getVars.length > 0) {
      macroBadgeHtml = `<span class="st-ps-macro-tag is-gate" title="读取并输出宏变量：${escapeAttr(macroInfo.getVars.slice(0, 8).join('、'))}${macroInfo.getVars.length > 8 ? '…' : ''}">变量出口(${macroInfo.getVars.length})</span>`;
    }

    return `
      <div class="st-ps-row ${isChecked ? 'is-checked' : ''} ${item.isPureMarker ? 'is-marker' : ''}" data-preset-item-id="${escapeAttr(item.identifier)}">
        <div class="st-ps-row-head" data-action="${item.isPureMarker ? '' : 'toggle-preset-item'}" data-item-id="${escapeAttr(item.identifier)}">
          <input type="checkbox" class="st-ps-cb" ${isChecked ? 'checked' : ''} ${item.isPureMarker ? 'disabled' : ''} tabindex="-1" />
          <div class="st-ps-row-main">
            <div class="st-ps-row-title-line">
              <span class="st-ps-row-title" title="${escapeAttr(item.name)}">${escapeHtml(item.name)}</span>
            </div>
            <div class="st-ps-row-meta-line">
              ${macroBadgeHtml}
              ${
                matchedRx.length > 0
                  ? `<span class="st-ps-rx-tag is-link" title="自动匹配到关联正则：${escapeAttr(matchedRx.map((r) => r.scriptName).join('、'))}（缝入时可顺带带上）">关联正则(${matchedRx.length})</span>`
                  : ''
              }
              <span class="st-ps-meta-tag">${escapeHtml(item.role)}</span>
              ${item.isPureMarker ? '<span class="st-ps-meta-tag">系统槽</span>' : `<span class="st-ps-meta-tag">${escapeHtml(posMeta)}</span>`}
              ${!item.isPureMarker && !item.enabled ? '<span class="st-ps-meta-tag is-dim">未启用</span>' : ''}
              ${!item.isPureMarker ? `<span class="st-ps-char-count">${item.charCount}字</span>` : ''}
            </div>
          </div>
          ${
            item.isPureMarker
              ? ''
              : `<div class="st-ps-row-btns">
                  <button type="button" class="st-ps-icon-act" data-action="toggle-preset-preview" data-item-id="${escapeAttr(item.identifier)}" title="${isExpanded ? '收起内容' : '查看内容'}">
                    <i class="fa-solid ${isExpanded ? 'fa-chevron-up' : 'fa-chevron-down'}"></i>
                  </button>
                  <button type="button" class="st-ps-icon-act is-insert" data-action="quick-insert-preset-item" data-item-id="${escapeAttr(item.identifier)}" title="选择位置放进 B">
                    <i class="fa-solid fa-plus"></i>
                  </button>
                </div>`
          }
        </div>
        ${
          isExpanded
            ? `<pre class="st-ps-code-box">${escapeHtml(item.content || '（空）')}</pre>`
            : ''
        }
      </div>
    `;
  };

  const promptRowsHtml = useSourceGroupedView
    ? srcGroupModel.entries
        .map((entry) => {
          if (entry.kind === 'item') {
            return renderSingleSourcePromptRow(entry.item);
          }
          const selectableItems = entry.items.filter((x) => !x.isPureMarker);
          const checkedInGroup = selectableItems.filter((x) =>
            state.selectedPresetItemIds.has(x.identifier)
          ).length;
          const enabledInGroup = selectableItems.filter((x) => x.enabled).length;
          const allChecked =
            selectableItems.length > 0 && checkedInGroup === selectableItems.length;
          const isOpen =
            isSearchingSource || state.expandedPresetSourceGroupKeys.has(entry.groupKey);

          return `
            <div class="st-ps-group-card ${isOpen ? 'is-open' : ''} ${checkedInGroup > 0 ? 'has-checked' : ''}" data-source-group-key="${escapeAttr(entry.groupKey)}">
              <div class="st-ps-group-head" data-action="toggle-source-preset-group" data-group-key="${escapeAttr(entry.groupKey)}">
                <input type="checkbox"
                       class="st-ps-cb"
                       ${allChecked ? 'checked' : ''}
                       ${selectableItems.length === 0 ? 'disabled' : ''}
                       data-action="toggle-check-source-group"
                       data-group-key="${escapeAttr(entry.groupKey)}"
                       title="整组全选 / 取消全选" />
                <i class="fa-solid ${isOpen ? 'fa-chevron-down' : 'fa-chevron-right'} st-ps-group-caret"></i>
                <span class="st-ps-group-title" title="${escapeAttr(entry.groupName)}">${escapeHtml(entry.groupName)}</span>
                <span class="st-ps-meta-tag">${selectableItems.length}条·开${enabledInGroup}</span>
                ${checkedInGroup > 0 ? `<span class="st-ps-staged-tag">已选${checkedInGroup}</span>` : ''}
                ${
                  selectableItems.length > 0
                    ? `<button type="button"
                              class="st-ps-icon-act is-insert"
                              data-action="quick-insert-source-group"
                              data-group-key="${escapeAttr(entry.groupKey)}"
                              title="整组放进 B（共 ${selectableItems.length} 条）">
                        <i class="fa-solid fa-plus"></i>
                      </button>`
                    : ''
                }
              </div>
              ${
                isOpen
                  ? `<div class="st-ps-group-body">
                      ${entry.items.map(renderSingleSourcePromptRow).join('')}
                    </div>`
                  : ''
              }
            </div>
          `;
        })
        .join('')
    : visibleItems.map(renderSingleSourcePromptRow).join('');

  const regexSectionHtml =
    toPresetTarget && visibleRegexItems.length > 0
      ? `
        <div class="st-ps-section-divider">
          <span>预设绑定正则 (${visibleRegexItems.length})</span>
          <button type="button" class="st-ps-text-act" data-action="select-all-visible-preset-regex">全选正则</button>
        </div>
        ${visibleRegexItems
          .map((rx) => {
            const isRxChecked = state.selectedPresetRegexIds.has(rx.id);
            const isRxExpanded = state.expandedPresetRegexPreviewIds.has(rx.id);
            return `
              <div class="st-ps-row ${isRxChecked ? 'is-checked' : ''}" data-preset-regex-id="${escapeAttr(rx.id)}">
                <div class="st-ps-row-head" data-action="toggle-preset-regex" data-regex-id="${escapeAttr(rx.id)}">
                  <input type="checkbox" class="st-ps-cb" ${isRxChecked ? 'checked' : ''} tabindex="-1" />
                  <div class="st-ps-row-main">
                    <div class="st-ps-row-title-line">
                      <span class="st-ps-row-title" title="${escapeAttr(rx.scriptName)}">${escapeHtml(rx.scriptName)}</span>
                    </div>
                    <div class="st-ps-row-meta-line">
                      <span class="st-ps-rx-tag">正则</span>
                      <span class="st-ps-meta-tag">${escapeHtml(rx.scopeLabel)}</span>
                      ${!rx.enabled ? '<span class="st-ps-meta-tag is-dim">未启用</span>' : ''}
                    </div>
                  </div>
                  <div class="st-ps-row-btns">
                    <button type="button" class="st-ps-icon-act" data-action="toggle-preset-regex-preview" data-regex-id="${escapeAttr(rx.id)}" title="${isRxExpanded ? '收起正则详情' : '查看查找与替换表达式'}">
                      <i class="fa-solid ${isRxExpanded ? 'fa-chevron-up' : 'fa-chevron-down'}"></i>
                    </button>
                    <button type="button" class="st-ps-icon-act is-insert" data-action="quick-insert-preset-regex" data-regex-id="${escapeAttr(rx.id)}" title="直接把此条预设正则缝进 B">
                      <i class="fa-solid fa-plus"></i>
                    </button>
                  </div>
                </div>
                ${
                  isRxExpanded
                    ? `<div class="st-ps-detail-box">
                        <div class="st-ps-detail-keys">查找正则：<code>${escapeHtml(rx.findRegex || '（空）')}</code></div>
                        <pre class="st-ps-code-box">替换为：${escapeHtml(rx.replaceString || '（空 / 隐藏匹配内容）')}</pre>
                      </div>`
                    : ''
                }
              </div>
            `;
          })
          .join('')}
      `
      : '';

  const scriptSectionHtml =
    toPresetTarget && visibleScriptItems.length > 0
      ? `
        <div class="st-ps-section-divider">
          <span>预设绑定脚本 (${visibleScriptItems.length})</span>
          <button type="button" class="st-ps-text-act" data-action="select-all-visible-preset-script">全选脚本</button>
        </div>
        ${visibleScriptItems
          .map((sc) => {
            const isScChecked = state.selectedPresetScriptIds.has(sc.id);
            const isScExpanded = state.expandedPresetScriptPreviewIds.has(sc.id);
            return `
              <div class="st-ps-row ${isScChecked ? 'is-checked' : ''}" data-preset-script-id="${escapeAttr(sc.id)}">
                <div class="st-ps-row-head" data-action="toggle-preset-script" data-script-id="${escapeAttr(sc.id)}">
                  <input type="checkbox" class="st-ps-cb" ${isScChecked ? 'checked' : ''} tabindex="-1" />
                  <div class="st-ps-row-main">
                    <div class="st-ps-row-title-line">
                      <span class="st-ps-row-title" title="${escapeAttr(sc.name)}">${escapeHtml(sc.name)}</span>
                    </div>
                    <div class="st-ps-row-meta-line">
                      <span class="st-ps-script-tag">${sc.isFolder ? '脚本夹' : '脚本'}</span>
                      <span class="st-ps-meta-tag" title="${escapeAttr(sc.buttonNames.join(' / '))}">${escapeHtml(sc.scopeLabel)}</span>
                      ${!sc.enabled ? '<span class="st-ps-meta-tag is-dim">未启用</span>' : ''}
                      <span class="st-ps-char-count">${sc.lineCount}行</span>
                    </div>
                  </div>
                  <div class="st-ps-row-btns">
                    <button type="button" class="st-ps-icon-act" data-action="toggle-preset-script-preview" data-script-id="${escapeAttr(sc.id)}" title="${isScExpanded ? '收起脚本代码' : '预览脚本源码与按钮'}">
                      <i class="fa-solid ${isScExpanded ? 'fa-chevron-up' : 'fa-chevron-down'}"></i>
                    </button>
                    <button type="button" class="st-ps-icon-act is-insert" data-action="quick-insert-preset-script" data-script-id="${escapeAttr(sc.id)}" title="直接把此条预设脚本缝进 B">
                      <i class="fa-solid fa-plus"></i>
                    </button>
                  </div>
                </div>
                ${
                  isScExpanded
                    ? `<div class="st-ps-detail-box">
                        ${sc.buttonNames.length ? `<div class="st-ps-detail-keys">快捷按钮：<code>${escapeHtml(sc.buttonNames.join(' · '))}</code></div>` : ''}
                        ${sc.info ? `<div class="st-ps-detail-keys">说明：${escapeHtml(sc.info)}</div>` : ''}
                        <pre class="st-ps-code-box">${escapeHtml(sc.content || '（空脚本）')}</pre>
                      </div>`
                    : ''
                }
              </div>
            `;
          })
          .join('')}
      `
      : '';

  const hasAnyVisible =
    visibleItems.length > 0 ||
    (toPresetTarget && (visibleRegexItems.length > 0 || visibleScriptItems.length > 0));

  const listHtml = !hasAnyVisible
    ? `<div class="st-ps-empty">
        ${
          state.presetSourceType === 'external' && extPresets.length === 0
            ? '点击「从A」或「+ 本地 JSON」可免导入打开预设 JSON、独立正则 JSON 或酒馆助手脚本 JSON'
            : state.presetSourceFilter === 'regex_only'
              ? '当前源预设未内嵌预设正则（可点「+ 本地 JSON」打开独立正则 JSON 文件直接缝入）'
              : state.presetSourceFilter === 'script_only'
                ? '当前源预设未内嵌酒馆助手脚本（可点「+ 本地 JSON」打开独立脚本 JSON 文件直接缝入）'
                : '没有匹配的条目（若写在 Main 或底部指令槽，将筛选切到「含内置非空」）'
        }
      </div>`
    : `${promptRowsHtml}${regexSectionHtml}${scriptSectionHtml}`;

  const showComponentTabs =
    (toPresetTarget && (allSourceRegexes.length > 0 || allSourceScripts.length > 0)) ||
    srcGroupModel.hasGroups;

  const allSourceGroupsExpanded =
    useSourceGroupedView &&
    srcGroupModel.entries
      .filter((e) => e.kind === 'group')
      .every((e) => state.expandedPresetSourceGroupKeys.has(e.groupKey));

  return `
    <div class="st-ps-pane">
      <div class="st-ps-pane-top">
        <div class="st-ps-bar-row st-ps-nowrap-row st-ps-desktop-only-row">
          <span class="st-ps-pair-tag">从 A</span>
          ${renderPickerTriggerHtml('source')}
          <button type="button" class="menu_button interactable st-ps-compact-btn" data-action="open-external-json" data-expect="preset">
            <i class="fa-solid fa-folder-open"></i>
            <span>+ 本地 JSON</span>
          </button>
        </div>

        <div class="st-ps-bar-row st-ps-nowrap-row">
          <input type="search" class="text_pole st-ps-search" placeholder="搜索 A 的条目、正则或脚本…" value="${escapeAttr(state.presetSourceSearch)}" data-input="preset-source-search" />
          <select class="text_pole st-ps-ed-select" data-change="preset-filter-select" title="筛选提示词、正则与脚本">
            <option value="custom" ${state.presetSourceFilter === 'custom' ? 'selected' : ''}>自定义+组件</option>
            ${
              toPresetTarget
                ? `<option value="prompt_only" ${state.presetSourceFilter === 'prompt_only' ? 'selected' : ''}>只看提示词</option>
                   <option value="regex_only" ${state.presetSourceFilter === 'regex_only' ? 'selected' : ''}>只看正则 (${allSourceRegexes.length})</option>
                   <option value="script_only" ${state.presetSourceFilter === 'script_only' ? 'selected' : ''}>只看脚本 (${allSourceScripts.length})</option>`
                : ''
            }
            <option value="with_builtin" ${state.presetSourceFilter === 'with_builtin' ? 'selected' : ''}>含内置非空</option>
            <option value="enabled" ${state.presetSourceFilter === 'enabled' ? 'selected' : ''}>仅已启用</option>
            <option value="all" ${state.presetSourceFilter === 'all' ? 'selected' : ''}>全部条目</option>
          </select>
          <button type="button" class="st-ps-text-act" data-action="select-all-visible-preset">全选</button>
          ${
            totalCheckedCount > 0
              ? `<button type="button" class="st-ps-beam-btn is-primary" data-action="open-insert-pos-picker" title="把已选条目、预设正则与预设脚本放进 B">放进 B (${totalCheckedCount})</button>
                 <button type="button" class="st-ps-text-act" data-action="clear-selected-preset">清空</button>`
              : ''
          }
        </div>
        ${
          showComponentTabs
            ? `<div class="st-ps-bar-row st-ps-wrap-tabs-row">
                ${
                  toPresetTarget && (allSourceRegexes.length > 0 || allSourceScripts.length > 0)
                    ? `<button type="button" class="st-ps-picker-tab ${state.presetSourceFilter === 'custom' ? 'is-active' : ''}" data-action="set-preset-filter" data-filter="custom">
                        全部组件
                      </button>
                      <button type="button" class="st-ps-picker-tab ${state.presetSourceFilter === 'prompt_only' ? 'is-active' : ''}" data-action="set-preset-filter" data-filter="prompt_only">
                        只选提示词
                      </button>
                      ${
                        allSourceRegexes.length > 0
                          ? `<button type="button" class="st-ps-picker-tab ${state.presetSourceFilter === 'regex_only' ? 'is-active' : ''}" data-action="set-preset-filter" data-filter="regex_only">
                              只选正则 (${allSourceRegexes.length}${checkedRegexes.length ? ` · 选${checkedRegexes.length}` : ''})
                            </button>`
                          : ''
                      }
                      ${
                        allSourceScripts.length > 0
                          ? `<button type="button" class="st-ps-picker-tab ${state.presetSourceFilter === 'script_only' ? 'is-active' : ''}" data-action="set-preset-filter" data-filter="script_only">
                              只选脚本 (${allSourceScripts.length}${checkedScripts.length ? ` · 选${checkedScripts.length}` : ''})
                            </button>`
                          : ''
                      }`
                    : ''
                }
                ${
                  srcGroupModel.hasGroups && visibleItems.length > 0
                    ? `<span class="st-ps-subbar-spacer"></span>
                      <button type="button"
                              class="st-ps-picker-tab ${useSourceGroupedView ? 'is-active' : ''}"
                              data-action="toggle-source-group-mode"
                              title="切换分组折叠视图与平铺视图">
                        <i class="fa-solid fa-layer-group"></i>
                        <span>${useSourceGroupedView ? `分组(${srcGroupModel.groupCount})` : '平铺'}</span>
                      </button>
                      ${
                        useSourceGroupedView
                          ? `<button type="button"
                                    class="st-ps-text-act"
                                    data-action="${allSourceGroupsExpanded ? 'collapse-all-source-groups' : 'expand-all-source-groups'}">
                              ${allSourceGroupsExpanded ? '收起全部' : '展开全部'}
                            </button>`
                          : ''
                      }`
                    : ''
                }
              </div>`
            : ''
        }
      </div>

      <div class="st-ps-list" data-scroll-id="left-preset">
        ${listHtml}
      </div>
    </div>
  `;
}

function renderWorldbookSourcePaneHtml() {
  const extWbs = getExternalWorldbooks();
  const visibleItems = getFilteredWorldbookSourceItems();
  const checkedItems = getCheckedWorldbookEntriesInOrder();
  const toPresetTarget = isUsingPresetTarget();

  const targetData =
    !toPresetTarget && state.wbDraft
      ? state.wbDraft.data
      : { entries: {} };
  const collisionInfo = !toPresetTarget
    ? analyzeWorldbookCollisions(visibleItems, targetData)
    : { byUid: new Map() };

  const listHtml =
    visibleItems.length === 0
      ? `<div class="st-ps-empty">
          ${
            state.wbSourceType === 'external' && extWbs.length === 0
              ? '点击右上角「+ 本地 JSON」选择世界书或角色卡 JSON'
              : '没有匹配的世界书条目'
          }
        </div>`
      : visibleItems
          .map((item) => {
            const isChecked = state.selectedWbItemUids.has(item.uid);
            const isExpanded = state.expandedWbPreviewUids.has(item.uid);
            const col = collisionInfo.byUid.get(item.uid);
            const posText =
              item.position === 4
                ? `@D${item.depth}`
                : WB_POSITION_LABELS[item.position] || '角色前';

            return `
              <div class="st-ps-row ${isChecked ? 'is-checked' : ''}" data-wb-uid="${item.uid}">
                <div class="st-ps-row-head" data-action="toggle-wb-item" data-uid="${item.uid}">
                  <input type="checkbox" class="st-ps-cb" ${isChecked ? 'checked' : ''} tabindex="-1" />
                  <span class="st-ps-lamp ${item.constant ? 'is-const' : 'is-key'}" title="${item.constant ? '常驻 (Constant)' : '关键词触发'}"></span>
                  <div class="st-ps-row-main">
                    <div class="st-ps-row-title-line">
                      <span class="st-ps-row-title" title="${escapeAttr(item.title)}">${escapeHtml(item.title)}</span>
                    </div>
                    <div class="st-ps-row-meta-line">
                      <span class="st-ps-meta-tag">${escapeHtml(posText)}</span>
                      ${col?.sameTitle ? '<span class="st-ps-meta-tag is-warn">同名</span>' : ''}
                      ${col?.overlapKeys?.length ? `<span class="st-ps-meta-tag is-warn" title="重合词: ${escapeAttr(col.overlapKeys.join(', '))}">词重合</span>` : ''}
                      <span class="st-ps-char-count">${item.charCount}字</span>
                    </div>
                  </div>
                  <div class="st-ps-row-btns">
                    <button type="button" class="st-ps-icon-act" data-action="toggle-wb-preview" data-uid="${item.uid}" title="${isExpanded ? '收起' : '查看内容'}">
                      <i class="fa-solid ${isExpanded ? 'fa-chevron-up' : 'fa-chevron-down'}"></i>
                    </button>
                    <button type="button" class="st-ps-icon-act is-insert" data-action="quick-insert-wb-item" data-uid="${item.uid}" title="直接插入右侧当前位置">
                      <i class="fa-solid fa-plus"></i>
                    </button>
                  </div>
                </div>
                ${
                  isExpanded
                    ? `<div class="st-ps-detail-box">
                        ${item.keys.length ? `<div class="st-ps-detail-keys">触发词：${escapeHtml(item.keys.join(', '))}</div>` : ''}
                        <pre class="st-ps-code-box">${escapeHtml(item.content || '（空）')}</pre>
                      </div>`
                    : ''
                }
              </div>
            `;
          })
          .join('');

  return `
    <div class="st-ps-pane">
      <div class="st-ps-pane-top">
        <div class="st-ps-bar-row st-ps-nowrap-row st-ps-desktop-only-row">
          <span class="st-ps-pair-tag">从 A</span>
          ${renderPickerTriggerHtml('source')}
          <button type="button" class="menu_button interactable st-ps-compact-btn" data-action="open-external-json" data-expect="worldbook">
            <i class="fa-solid fa-folder-open"></i>
            <span>+ 本地 JSON</span>
          </button>
        </div>

        <div class="st-ps-bar-row st-ps-nowrap-row">
          <input type="search" class="text_pole st-ps-search" placeholder="搜索 A 的条目、触发词…" value="${escapeAttr(state.wbSourceSearch)}" data-input="wb-source-search" />
          <select class="text_pole st-ps-ed-select" data-change="wb-filter-select" title="筛选条目">
            <option value="all" ${state.wbSourceFilter === 'all' ? 'selected' : ''}>全部条目</option>
            <option value="constant" ${state.wbSourceFilter === 'constant' ? 'selected' : ''}>常驻蓝灯</option>
            <option value="keyword" ${state.wbSourceFilter === 'keyword' ? 'selected' : ''}>关键词绿灯</option>
            <option value="enabled" ${state.wbSourceFilter === 'enabled' ? 'selected' : ''}>仅已启用</option>
          </select>
          <button type="button" class="st-ps-text-act" data-action="select-all-visible-wb">全选</button>
          ${
            checkedItems.length > 0
              ? `<button type="button" class="st-ps-beam-btn is-primary" data-action="open-insert-pos-picker" title="点击选择放进 B 的哪个位置">放进 B (${checkedItems.length})</button>
                 <button type="button" class="st-ps-text-act" data-action="clear-selected-wb">清空</button>`
              : ''
          }
        </div>
      </div>

      <div class="st-ps-list" data-scroll-id="left-wb">
        ${listHtml}
      </div>
    </div>
  `;
}

function renderPresetTargetPaneHtml({ fromWorldbookConvert = false } = {}) {
  resetPresetDraftFromHost(false);
  const draft = state.presetDraft;
  const pendingLeftPromptCount = fromWorldbookConvert
    ? getCheckedWorldbookEntriesInOrder().length
    : getCheckedPresetModulesInOrder().length;
  const pendingLeftRegexCount = fromWorldbookConvert
    ? 0
    : getCheckedPresetRegexesInOrder().length;
  const pendingLeftScriptCount = fromWorldbookConvert
    ? 0
    : getCheckedPresetScriptsInOrder().length;
  const pendingLeftCount =
    pendingLeftPromptCount + pendingLeftRegexCount + pendingLeftScriptCount;

  const orderedItems = draft
    ? extractPresetInspectItems(draft.data).filter((x) => x.inOrder)
    : [];
  const targetRegexes = draft ? extractPresetRegexInspectItems(draft.data) : [];
  const targetScripts = draft ? extractPresetHelperScriptInspectItems(draft.data) : [];

  const tgtGroupModel = draft
    ? buildPresetGroupingModel(orderedItems, draft.data)
    : { hasGroups: false, groupCount: 0, entries: [] };
  const tgtIdentityKey = `${state.presetTargetName || ''}`;
  if (state.targetGroupsInitializedFor !== tgtIdentityKey) {
    state.targetGroupsInitializedFor = tgtIdentityKey;
    state.expandedPresetTargetGroupKeys.clear();
    if (tgtGroupModel.groupCount > 0 && tgtGroupModel.groupCount <= 3) {
      for (const e of tgtGroupModel.entries) {
        if (e.kind === 'group') state.expandedPresetTargetGroupKeys.add(e.groupKey);
      }
    }
  }
  const useTargetGroupedView =
    tgtGroupModel.hasGroups &&
    (state.presetTargetGroupMode === 'grouped' ||
      (state.presetTargetGroupMode === 'auto' && orderedItems.length >= 16));

  const batches = getPresetBatches(state.presetTargetName);
  const stagedGroups = getStagedPresetSourceGroups();
  const stagedCount = draft
    ? draft.stagedMeta.size +
      (draft.stagedRegexMeta?.size || 0) +
      (draft.stagedScriptMeta?.size || 0)
    : 0;
  const totalUnsewBadgeCount =
    stagedCount +
    batches.reduce(
      (acc, b) =>
        acc +
        (b.itemIds?.length || 0) +
        (b.regexIds?.length || 0) +
        (b.scriptIds?.length || 0),
      0
    );

  const savedBatchByItemId = new Map();
  const savedBatchByRegexId = new Map();
  const savedBatchByScriptId = new Map();
  for (const b of batches) {
    for (const id of b.itemIds || []) {
      if (!savedBatchByItemId.has(id)) {
        savedBatchByItemId.set(id, b);
      }
    }
    for (const rxId of b.regexIds || []) {
      if (!savedBatchByRegexId.has(rxId)) {
        savedBatchByRegexId.set(rxId, b);
      }
    }
    for (const scId of b.scriptIds || []) {
      if (!savedBatchByScriptId.has(scId)) {
        savedBatchByScriptId.set(scId, b);
      }
    }
  }

  const historyDrawerHtml = state.presetShowHistoryDrawer
    ? `<div class="st-ps-drawer-box">
        <div class="st-ps-drawer-head">
          <span>拆回管理（支持拆回本次新放入条目/正则/脚本与历史缝合批次）</span>
          <div style="display:inline-flex;align-items:center;gap:6px;">
            ${
              stagedCount > 0
                ? `<button type="button" class="st-ps-inline-unsew-btn" data-action="unstitch-all-staged-preset">全部拆回新插入 (${stagedCount})</button>`
                : ''
            }
            <button type="button" class="st-ps-icon-act" data-action="toggle-preset-history-drawer" title="收起">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>
        ${
          stagedGroups.length === 0 && batches.length === 0
            ? '<div class="st-ps-muted">当前预设暂无新放入条目或历史缝合批次（从 A 放入条目、正则或脚本后可在此一键拆回）</div>'
            : [
                ...stagedGroups.map(
                  (g) => `
              <div class="st-ps-history-item is-staged-batch">
                <div class="st-ps-history-meta">
                  <span class="st-ps-staged-tag">本次新放入</span>
                  <b>${escapeHtml(g.sourceName)}</b>
                  <span class="st-ps-meta-tag">${g.items.length}项</span>
                  <div class="st-ps-muted st-ps-ellipsis">${escapeHtml(g.items.map((x) => x.name).join(' / '))}</div>
                </div>
                <button type="button" class="menu_button interactable st-ps-compact-btn st-ps-btn-danger" data-action="unstitch-staged-preset-source" data-source-name="${escapeAttr(g.sourceName)}">拆回</button>
              </div>`
                ),
                ...batches.map(
                  (b) => `
              <div class="st-ps-history-item">
                <div class="st-ps-history-meta">
                  <span class="st-ps-meta-tag">已保存批次</span>
                  <b>${escapeHtml(b.sourceName)}</b>
                  <span class="st-ps-meta-tag">${(b.itemIds?.length || 0) + (b.regexIds?.length || 0) + (b.scriptIds?.length || 0)}项</span>
                  <span class="st-ps-muted">${escapeHtml(formatShortTime(b.stitchedAt))}</span>
                  <div class="st-ps-muted st-ps-ellipsis">${escapeHtml((b.itemNames || []).join(' / '))}</div>
                </div>
                <button type="button" class="menu_button interactable st-ps-compact-btn st-ps-btn-danger" data-action="unstitch-preset-batch" data-batch-id="${escapeAttr(b.batchId)}">拆回</button>
              </div>`
                ),
              ].join('')
        }
      </div>`
    : '';

  const renderAnchorLine = (label) => `
    <div class="st-ps-insert-line">
      <span class="st-ps-insert-badge">插入点：${escapeHtml(label)}</span>
      <div class="st-ps-insert-actions">
        ${
          state.presetAnchorTargetId === '__TOP__' || state.presetAnchorTargetId === '__BOTTOM__'
            ? ''
            : `<button type="button" class="st-ps-beam-btn" data-action="set-preset-anchor-pos" data-pos="${state.presetAnchorPos === 'before' ? 'after' : 'before'}">改插${state.presetAnchorPos === 'before' ? '后' : '前'}</button>`
        }
        ${
          pendingLeftCount > 0
            ? `<button type="button" class="st-ps-beam-btn is-primary" data-action="${fromWorldbookConvert ? 'stage-wb-into-preset' : 'stage-preset-into-preset'}">+ 插入已选 (${pendingLeftCount})</button>`
            : ''
        }
      </div>
    </div>
  `;

  let listRowsHtml = '';
  if (!draft) {
    listRowsHtml = '<div class="st-ps-empty">未找到目标预设</div>';
  } else {
    if (state.presetAnchorTargetId === '__TOP__') {
      listRowsHtml += renderAnchorLine('列表最顶部');
    }

    const itemOrderIndexMap = new Map(
      orderedItems.map((it, idx) => [it.identifier, idx])
    );

    const renderSingleTargetPromptRow = (item) => {
      const idx = itemOrderIndexMap.get(item.identifier) ?? 0;
      const isAnchor = state.presetAnchorTargetId === item.identifier;
      const isStaged = draft.stagedMeta.has(item.identifier);
      const isJustInserted = state.justInsertedPresetIds.has(item.identifier);
      const stagedInfo = draft.stagedMeta.get(item.identifier);
      const savedBatch = !isStaged ? savedBatchByItemId.get(item.identifier) : null;
      const isExpanded = state.expandedTargetPresetIds.has(item.identifier);
      const itemMacroInfo = !item.isPureMarker
        ? analyzeSinglePromptMacroUsage(item.content)
        : null;

      let chunk = '';
      if (isAnchor && state.presetAnchorPos === 'before') {
        chunk += renderAnchorLine(`在「${item.slotLabel || item.name}」之前`);
      }

      const isWiSlot =
        item.identifier === 'worldInfoBefore' || item.identifier === 'worldInfoAfter';

      chunk += `
        <div class="st-ps-row st-ps-target-row ${isAnchor ? 'is-anchor-target' : ''} ${isStaged ? 'is-staged' : ''} ${isJustInserted ? 'is-just-inserted' : ''} ${item.isPureMarker ? 'is-marker' : ''}"
             data-drag-kind="preset"
             data-target-preset-id="${escapeAttr(item.identifier)}">
          <div class="st-ps-row-head" data-action="select-preset-anchor-row" data-item-id="${escapeAttr(item.identifier)}">
            <span class="st-ps-drag-handle" title="按住上下拖动调整顺序"><i class="fa-solid fa-grip-vertical"></i></span>
            <input type="number" min="1" max="${orderedItems.length}" class="st-ps-idx-input" value="${idx + 1}" data-row-jump-kind="preset" data-item-id="${escapeAttr(item.identifier)}" title="当前第 ${idx + 1} 行，输入新行号回车直接移到该位置" />
            <input type="checkbox" class="st-ps-cb" ${item.enabled ? 'checked' : ''} data-action="toggle-target-preset-enable" data-item-id="${escapeAttr(item.identifier)}" title="启用/禁用此条目" />
            <div class="st-ps-row-main">
              <div class="st-ps-row-title-line">
                <span class="st-ps-row-title" title="${escapeAttr(item.slotLabel || item.name)}">${escapeHtml(item.slotLabel || item.name)}</span>
              </div>
              <div class="st-ps-row-meta-line">
                ${isWiSlot ? '<span class="st-ps-wi-slot-tag">世界书槽</span>' : item.isPureMarker ? '<span class="st-ps-meta-tag">系统槽</span>' : item.isBuiltin ? '<span class="st-ps-meta-tag">内置</span>' : `<span class="st-ps-meta-tag">${escapeHtml(item.role)}</span>`}
                ${!item.isPureMarker && item.injectionPosition === 1 ? `<span class="st-ps-meta-tag">@D${item.injectionDepth}</span>` : ''}
                ${itemMacroInfo?.isPureSetvarWrapper ? '<span class="st-ps-macro-tag" title="内容包裹在 {{setvar}} 中，可点右侧编辑一键剥壳直出">变量壳</span>' : ''}
                ${isStaged ? `<span class="st-ps-staged-tag" title="来自：${escapeAttr(stagedInfo?.sourceName || '')}">新插入</span>` : ''}
              </div>
            </div>
            ${
              isStaged
                ? `<button type="button" class="st-ps-inline-unsew-btn" data-action="delete-draft-preset-item" data-item-id="${escapeAttr(item.identifier)}" title="从 B 中拆回此条">拆回</button>`
                : savedBatch
                  ? `<button type="button" class="st-ps-inline-unsew-btn" data-action="unstitch-preset-batch" data-batch-id="${escapeAttr(savedBatch.batchId)}" title="来自「${escapeAttr(savedBatch.sourceName)}」，点击整批拆回">拆回</button>`
                  : ''
            }
            <div class="st-ps-row-btns">
              <button type="button" class="st-ps-icon-act" data-action="move-draft-preset-item" data-dir="up" data-item-id="${escapeAttr(item.identifier)}" title="上移"><i class="fa-solid fa-arrow-up"></i></button>
              <button type="button" class="st-ps-icon-act" data-action="move-draft-preset-item" data-dir="down" data-item-id="${escapeAttr(item.identifier)}" title="下移"><i class="fa-solid fa-arrow-down"></i></button>
              ${
                item.isPureMarker
                  ? ''
                  : `<button type="button" class="st-ps-icon-act" data-action="toggle-target-preset-expand" data-item-id="${escapeAttr(item.identifier)}" title="展开查看或微调"><i class="fa-solid ${isExpanded ? 'fa-chevron-up' : 'fa-pen-to-square'}"></i></button>`
              }
              ${
                item.isBuiltin || isStaged || savedBatch
                  ? ''
                  : `<button type="button" class="st-ps-icon-act is-del" data-action="delete-draft-preset-item" data-item-id="${escapeAttr(item.identifier)}" title="从当前底板移除"><i class="fa-solid fa-xmark"></i></button>`
              }
            </div>
          </div>
          ${
            isExpanded && !item.isPureMarker
              ? `<div class="st-ps-inline-editor">
                  <div class="st-ps-editor-row">
                    <input type="text" class="text_pole st-ps-ed-title" value="${escapeAttr(item.name)}" data-input="edit-draft-preset-name" data-item-id="${escapeAttr(item.identifier)}" ${item.isBuiltin ? 'disabled' : ''} />
                    <select class="text_pole st-ps-ed-select" data-change="edit-draft-preset-role" data-item-id="${escapeAttr(item.identifier)}" ${item.isBuiltin ? 'disabled' : ''}>
                      <option value="system" ${item.role === 'system' ? 'selected' : ''}>system</option>
                      <option value="user" ${item.role === 'user' ? 'selected' : ''}>user</option>
                      <option value="assistant" ${item.role === 'assistant' ? 'selected' : ''}>assistant</option>
                    </select>
                    <select class="text_pole st-ps-ed-select" data-change="edit-draft-preset-injpos" data-item-id="${escapeAttr(item.identifier)}" ${item.isBuiltin ? 'disabled' : ''}>
                      <option value="0" ${item.injectionPosition === 0 ? 'selected' : ''}>相对顺序</option>
                      <option value="1" ${item.injectionPosition === 1 ? 'selected' : ''}>@D 深度</option>
                    </select>
                    ${
                      item.injectionPosition === 1
                        ? `<input type="number" min="0" max="99" class="text_pole st-ps-ed-depth" value="${item.injectionDepth}" data-input="edit-draft-preset-depth" data-item-id="${escapeAttr(item.identifier)}" />`
                        : ''
                    }
                    ${
                      itemMacroInfo?.isPureSetvarWrapper
                        ? `<button type="button" class="st-ps-beam-btn is-primary" data-action="unwrap-draft-preset-setvar" data-item-id="${escapeAttr(item.identifier)}" title="剥去外层 {{setvar::...}} 壳，保留内部正文直接发送给 AI">剥去 setvar 变量壳</button>`
                        : ''
                    }
                  </div>
                  <textarea class="text_pole st-ps-ed-textarea" rows="4" data-input="edit-draft-preset-content" data-item-id="${escapeAttr(item.identifier)}">${escapeHtml(item.content)}</textarea>
                </div>`
              : ''
          }
        </div>
      `;

      if (isAnchor && state.presetAnchorPos === 'after') {
        chunk += renderAnchorLine(`在「${item.slotLabel || item.name}」之后`);
      }
      return chunk;
    };

    if (useTargetGroupedView) {
      listRowsHtml += tgtGroupModel.entries
        .map((entry) => {
          if (entry.kind === 'item') {
            return renderSingleTargetPromptRow(entry.item);
          }
          const containsAnchor = entry.items.some(
            (x) => x.identifier === state.presetAnchorTargetId
          );
          const containsJustInserted = entry.items.some((x) =>
            state.justInsertedPresetIds.has(x.identifier)
          );
          const stagedInGroup = entry.items.filter((x) =>
            draft.stagedMeta.has(x.identifier)
          ).length;
          const enabledInGroup = entry.items.filter(
            (x) => !x.isPureMarker && x.enabled
          ).length;
          const isOpen =
            containsAnchor ||
            containsJustInserted ||
            state.expandedPresetTargetGroupKeys.has(entry.groupKey);

          return `
            <div class="st-ps-group-card ${isOpen ? 'is-open' : ''} ${stagedInGroup > 0 ? 'has-checked' : ''}" data-target-group-key="${escapeAttr(entry.groupKey)}">
              <div class="st-ps-group-head" data-action="toggle-target-preset-group" data-group-key="${escapeAttr(entry.groupKey)}">
                <i class="fa-solid ${isOpen ? 'fa-chevron-down' : 'fa-chevron-right'} st-ps-group-caret"></i>
                <span class="st-ps-group-title" title="${escapeAttr(entry.groupName)}">${escapeHtml(entry.groupName)}</span>
                <span class="st-ps-meta-tag">${entry.items.length}条·开${enabledInGroup}</span>
                ${stagedInGroup > 0 ? `<span class="st-ps-staged-tag">新插入${stagedInGroup}</span>` : ''}
              </div>
              ${
                isOpen
                  ? `<div class="st-ps-group-body">
                      ${entry.items.map(renderSingleTargetPromptRow).join('')}
                    </div>`
                  : ''
              }
            </div>
          `;
        })
        .join('');
    } else {
      listRowsHtml += orderedItems.map(renderSingleTargetPromptRow).join('');
    }

    if (state.presetAnchorTargetId === '__BOTTOM__') {
      listRowsHtml += renderAnchorLine('列表最末尾');
    }

    if (targetRegexes.length > 0) {
      listRowsHtml += `
        <div class="st-ps-section-divider">
          <span>预设绑定正则 (${targetRegexes.length})</span>
        </div>
      `;
      targetRegexes.forEach((rx, rIdx) => {
        const isRxStaged = Boolean(draft.stagedRegexMeta?.has(rx.id));
        const isRxJustInserted = state.justInsertedRegexIds.has(rx.id);
        const rxStagedInfo = draft.stagedRegexMeta?.get(rx.id);
        const savedRxBatch = !isRxStaged ? savedBatchByRegexId.get(rx.id) : null;
        const isRxExpanded = state.expandedTargetRegexIds.has(rx.id);

        listRowsHtml += `
          <div class="st-ps-row st-ps-target-row ${isRxStaged ? 'is-staged' : ''} ${isRxJustInserted ? 'is-just-inserted' : ''}"
               data-target-regex-id="${escapeAttr(rx.id)}">
            <div class="st-ps-row-head" data-action="toggle-target-regex-expand" data-regex-id="${escapeAttr(rx.id)}">
              <span class="st-ps-idx">R${rIdx + 1}</span>
              <input type="checkbox" class="st-ps-cb" ${rx.enabled ? 'checked' : ''} data-action="toggle-target-regex-enable" data-regex-id="${escapeAttr(rx.id)}" title="启用/禁用此条预设正则" />
              <div class="st-ps-row-main">
                <div class="st-ps-row-title-line">
                  <span class="st-ps-row-title" title="${escapeAttr(rx.scriptName)}">${escapeHtml(rx.scriptName)}</span>
                </div>
                <div class="st-ps-row-meta-line">
                  <span class="st-ps-rx-tag">正则</span>
                  <span class="st-ps-meta-tag">${escapeHtml(rx.scopeLabel)}</span>
                  ${isRxStaged ? `<span class="st-ps-staged-tag" title="来自：${escapeAttr(rxStagedInfo?.sourceName || '')}">新插入</span>` : ''}
                </div>
              </div>
              ${
                isRxStaged
                  ? `<button type="button" class="st-ps-inline-unsew-btn" data-action="delete-draft-preset-regex" data-regex-id="${escapeAttr(rx.id)}" title="从 B 中拆回此条正则">拆回</button>`
                  : savedRxBatch
                    ? `<button type="button" class="st-ps-inline-unsew-btn" data-action="unstitch-preset-batch" data-batch-id="${escapeAttr(savedRxBatch.batchId)}" title="来自「${escapeAttr(savedRxBatch.sourceName)}」，点击整批拆回">拆回</button>`
                    : ''
              }
              <div class="st-ps-row-btns">
                <button type="button" class="st-ps-icon-act" data-action="move-draft-preset-regex" data-dir="up" data-regex-id="${escapeAttr(rx.id)}" title="上移"><i class="fa-solid fa-arrow-up"></i></button>
                <button type="button" class="st-ps-icon-act" data-action="move-draft-preset-regex" data-dir="down" data-regex-id="${escapeAttr(rx.id)}" title="下移"><i class="fa-solid fa-arrow-down"></i></button>
                <button type="button" class="st-ps-icon-act" data-action="toggle-target-regex-expand" data-regex-id="${escapeAttr(rx.id)}" title="展开微调正则"><i class="fa-solid ${isRxExpanded ? 'fa-chevron-up' : 'fa-pen-to-square'}"></i></button>
                ${
                  isRxStaged || savedRxBatch
                    ? ''
                    : `<button type="button" class="st-ps-icon-act is-del" data-action="delete-draft-preset-regex" data-regex-id="${escapeAttr(rx.id)}" title="移除此条预设正则"><i class="fa-solid fa-xmark"></i></button>`
                }
              </div>
            </div>
            ${
              isRxExpanded
                ? `<div class="st-ps-inline-editor">
                    <div class="st-ps-editor-row">
                      <input type="text" class="text_pole st-ps-ed-title" placeholder="正则名称" value="${escapeAttr(rx.scriptName)}" data-input="edit-draft-regex-name" data-regex-id="${escapeAttr(rx.id)}" />
                      <input type="text" class="text_pole st-ps-ed-title" placeholder="查找正则 (如 /<thinking>[\\s\\S]*?<\\/thinking>/g)" value="${escapeAttr(rx.findRegex)}" data-input="edit-draft-regex-find" data-regex-id="${escapeAttr(rx.id)}" />
                    </div>
                    <textarea class="text_pole st-ps-ed-textarea" rows="3" placeholder="替换为（留空表示隐藏/删除匹配内容）" data-input="edit-draft-regex-replace" data-regex-id="${escapeAttr(rx.id)}">${escapeHtml(rx.replaceString)}</textarea>
                  </div>`
                : ''
            }
          </div>
        `;
      });
    }

    if (targetScripts.length > 0) {
      listRowsHtml += `
        <div class="st-ps-section-divider">
          <span>预设绑定脚本 (${targetScripts.length})</span>
        </div>
      `;
      targetScripts.forEach((sc, sIdx) => {
        const isScStaged = Boolean(draft.stagedScriptMeta?.has(sc.id));
        const isScJustInserted = state.justInsertedScriptIds.has(sc.id);
        const scStagedInfo = draft.stagedScriptMeta?.get(sc.id);
        const savedScBatch = !isScStaged ? savedBatchByScriptId.get(sc.id) : null;
        const isScExpanded = state.expandedTargetScriptIds.has(sc.id);

        listRowsHtml += `
          <div class="st-ps-row st-ps-target-row ${isScStaged ? 'is-staged' : ''} ${isScJustInserted ? 'is-just-inserted' : ''}"
               data-target-script-id="${escapeAttr(sc.id)}">
            <div class="st-ps-row-head" data-action="toggle-target-script-expand" data-script-id="${escapeAttr(sc.id)}">
              <span class="st-ps-idx">S${sIdx + 1}</span>
              <input type="checkbox" class="st-ps-cb" ${sc.enabled ? 'checked' : ''} data-action="toggle-target-script-enable" data-script-id="${escapeAttr(sc.id)}" title="启用/禁用此条预设脚本" />
              <div class="st-ps-row-main">
                <div class="st-ps-row-title-line">
                  <span class="st-ps-row-title" title="${escapeAttr(sc.name)}">${escapeHtml(sc.name)}</span>
                </div>
                <div class="st-ps-row-meta-line">
                  <span class="st-ps-script-tag">${sc.isFolder ? '脚本夹' : '脚本'}</span>
                  <span class="st-ps-meta-tag">${escapeHtml(sc.scopeLabel)}</span>
                  <span class="st-ps-char-count">${sc.lineCount}行</span>
                  ${isScStaged ? `<span class="st-ps-staged-tag" title="来自：${escapeAttr(scStagedInfo?.sourceName || '')}">新插入</span>` : ''}
                </div>
              </div>
              ${
                isScStaged
                  ? `<button type="button" class="st-ps-inline-unsew-btn" data-action="delete-draft-preset-script" data-script-id="${escapeAttr(sc.id)}" title="从 B 中拆回此条脚本">拆回</button>`
                  : savedScBatch
                    ? `<button type="button" class="st-ps-inline-unsew-btn" data-action="unstitch-preset-batch" data-batch-id="${escapeAttr(savedScBatch.batchId)}" title="来自「${escapeAttr(savedScBatch.sourceName)}」，点击整批拆回">拆回</button>`
                    : ''
              }
              <div class="st-ps-row-btns">
                <button type="button" class="st-ps-icon-act" data-action="move-draft-preset-script" data-dir="up" data-script-id="${escapeAttr(sc.id)}" title="上移"><i class="fa-solid fa-arrow-up"></i></button>
                <button type="button" class="st-ps-icon-act" data-action="move-draft-preset-script" data-dir="down" data-script-id="${escapeAttr(sc.id)}" title="下移"><i class="fa-solid fa-arrow-down"></i></button>
                <button type="button" class="st-ps-icon-act" data-action="toggle-target-script-expand" data-script-id="${escapeAttr(sc.id)}" title="展开查看或微调脚本"><i class="fa-solid ${isScExpanded ? 'fa-chevron-up' : 'fa-pen-to-square'}"></i></button>
                ${
                  isScStaged || savedScBatch
                    ? ''
                    : `<button type="button" class="st-ps-icon-act is-del" data-action="delete-draft-preset-script" data-script-id="${escapeAttr(sc.id)}" title="移除此条预设脚本"><i class="fa-solid fa-xmark"></i></button>`
                }
              </div>
            </div>
            ${
              isScExpanded
                ? `<div class="st-ps-inline-editor">
                    <div class="st-ps-editor-row">
                      <input type="text" class="text_pole st-ps-ed-title" placeholder="脚本名称" value="${escapeAttr(sc.name)}" data-input="edit-draft-script-name" data-script-id="${escapeAttr(sc.id)}" />
                    </div>
                    ${sc.buttonNames.length ? `<div class="st-ps-detail-keys">快捷按钮：<code>${escapeHtml(sc.buttonNames.join(' · '))}</code></div>` : ''}
                    ${
                      sc.isFolder
                        ? `<div class="st-ps-detail-keys">脚本文件夹（共包含 ${sc.childCount} 个子脚本）</div>`
                        : `<textarea class="text_pole st-ps-ed-textarea" rows="5" placeholder="酒馆助手脚本源码" data-input="edit-draft-script-content" data-script-id="${escapeAttr(sc.id)}">${escapeHtml(sc.content)}</textarea>`
                    }
                  </div>`
                : ''
            }
          </div>
        `;
      });
    }
  }

  const canSave = Boolean(draft && (draft.dirty || pendingLeftCount > 0));

  return `
    <div class="st-ps-pane">
      <div class="st-ps-pane-top">
        <div class="st-ps-bar-row st-ps-nowrap-row">
          <span class="st-ps-pair-tag is-target st-ps-desktop-only-inline">放进 B</span>
          <div class="st-ps-desktop-only-inline" style="flex:1;min-width:0;display:flex;">
            ${renderPickerTriggerHtml('target')}
          </div>
          <span class="st-ps-mobile-target-hint">目标 B：<b>${escapeHtml(state.presetTargetName || '未选')}</b></span>
          ${
            tgtGroupModel.hasGroups
              ? `<button type="button" class="menu_button interactable st-ps-compact-btn ${useTargetGroupedView ? 'is-active' : ''}" data-action="toggle-target-group-mode" title="切换 B 的分组折叠视图与平铺视图">
                  <i class="fa-solid fa-layer-group"></i>
                  <span>${useTargetGroupedView ? `组(${tgtGroupModel.groupCount})` : '平铺'}</span>
                </button>`
              : ''
          }
          <button type="button" class="menu_button interactable st-ps-compact-btn ${state.presetShowHistoryDrawer ? 'is-active' : ''}" data-action="toggle-preset-history-drawer" title="拆回新放入条目或历史批次">
            <i class="fa-solid fa-clock-rotate-left"></i>
            <span>拆回${totalUnsewBadgeCount ? `(${totalUnsewBadgeCount})` : ''}</span>
          </button>
          ${
            draft?.dirty
              ? `<button type="button" class="menu_button interactable st-ps-compact-btn" data-action="reset-preset-draft" title="放弃未保存改动">重置</button>`
              : ''
          }
          <button type="button" class="menu_button interactable st-ps-compact-btn" data-action="backup-base-preset" title="导出原预设 JSON 备份">备份</button>
        </div>

        ${historyDrawerHtml}

        ${
          fromWorldbookConvert
            ? `<div class="st-ps-bar-row st-ps-nowrap-row">
                <select class="text_pole st-ps-select" data-change="conv-to-preset-pos-mode">
                  <option value="auto" ${state.convToPresetPositionMode === 'auto' ? 'selected' : ''}>保持原世界书 @D 深度，其余相对顺序</option>
                  <option value="relative" ${state.convToPresetPositionMode === 'relative' ? 'selected' : ''}>全部转为相对顺序</option>
                  <option value="depth" ${state.convToPresetPositionMode === 'depth' ? 'selected' : ''}>全部转为 @D 深度</option>
                </select>
                ${
                  state.convToPresetPositionMode === 'depth'
                    ? `<input type="number" min="0" max="99" class="text_pole st-ps-ed-depth" value="${state.convToPresetDepth}" data-input="conv-to-preset-depth" title="@D 深度" />`
                    : ''
                }
              </div>`
            : ''
        }
      </div>

      <div class="st-ps-list" data-scroll-id="right-preset">
        ${listRowsHtml}
      </div>

      <div class="st-ps-footer">
        <div class="st-ps-footer-single">
          <input type="text"
                 class="text_pole st-ps-save-input"
                 value="${escapeAttr(state.presetNewName)}"
                 placeholder="另存新预设名称…"
                 title="点「另存」时使用的新预设名称；点「保存」则直接存入当前目标 B"
                 data-input="preset-new-name" />
          <button type="button"
                  class="menu_button interactable st-ps-compact-btn"
                  data-action="${fromWorldbookConvert ? 'download-wb-to-preset' : 'download-stitched-preset'}"
                  ${!draft ? 'disabled' : ''}
                  title="仅导出 JSON 文件">导出</button>
          <button type="button"
                  class="menu_button interactable st-ps-compact-btn st-ps-saveas-btn"
                  data-action="${fromWorldbookConvert ? 'execute-wb-to-preset' : 'execute-preset-stitch'}"
                  data-save-mode="save_as"
                  ${!canSave ? 'disabled' : ''}
                  title="按左侧输入框名称另存为新预设（不改动原预设 B）">另存</button>
          <button type="button"
                  class="menu_button interactable st-ps-btn-accent st-ps-save-btn"
                  data-action="${fromWorldbookConvert ? 'execute-wb-to-preset' : 'execute-preset-stitch'}"
                  data-save-mode="overwrite"
                  ${!canSave ? 'disabled' : ''}
                  title="直接保存到当前目标预设 B（${escapeAttr(state.presetTargetName)}）">
            <span>保存</span>
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderWorldbookTargetPaneHtml({ fromPresetConvert = false } = {}) {
  resetWbDraftFromHost(false);
  const draft = state.wbDraft;
  const isBlankBase = state.wbTargetName === '__NEW_BLANK__';
  const pendingLeftItems = fromPresetConvert
    ? convertPresetModulesToWorldbookEntries(getCheckedPresetModulesInOrder(), {
        triggerMode: state.convToWbTriggerMode,
        defaultKeyword: state.convToWbDefaultKey,
        positionMode: state.convToWbPositionMode,
        customDepth: state.convToWbDepth,
      })
    : getCheckedWorldbookEntriesInOrder();
  const pendingLeftCount = pendingLeftItems.length;

  const orderedItems = draft
    ? extractWorldbookInspectItems(draft.data, draft.uidOrder)
    : [];

  const anchorOptions = [
    `<option value="__TOP__" ${state.wbAnchorTargetUid === '__TOP__' ? 'selected' : ''}>[列表最顶部]</option>`,
    ...orderedItems.map(
      (item, idx) =>
        `<option value="${item.uid}" ${Number(state.wbAnchorTargetUid) === item.uid ? 'selected' : ''}>${idx + 1}. ${escapeHtml(item.title)}</option>`
    ),
    `<option value="__BOTTOM__" ${state.wbAnchorTargetUid === '__BOTTOM__' ? 'selected' : ''}>[列表最末尾]</option>`,
  ].join('');

  const collisions = draft
    ? analyzeWorldbookCollisions(pendingLeftItems, draft.data)
    : { sameTitleCount: 0, overlappingKeyCount: 0 };

  const batches = getWorldbookBatches(state.wbTargetName);
  const stagedGroups = getStagedWbSourceGroups();
  const stagedCount = draft ? draft.stagedMeta.size : 0;
  const totalUnsewBadgeCount = stagedCount + batches.reduce((acc, b) => acc + (b.uids?.length || 0), 0);

  const savedBatchByUid = new Map();
  for (const b of batches) {
    for (const u of b.uids || []) {
      const nu = Number(u);
      if (Number.isInteger(nu) && !savedBatchByUid.has(nu)) {
        savedBatchByUid.set(nu, b);
      }
    }
  }

  const historyDrawerHtml = state.wbShowHistoryDrawer
    ? `<div class="st-ps-drawer-box">
        <div class="st-ps-drawer-head">
          <span>拆回管理（支持拆回本次新放入条目与历史缝合批次）</span>
          <div style="display:inline-flex;align-items:center;gap:6px;">
            ${
              stagedCount > 0
                ? `<button type="button" class="st-ps-inline-unsew-btn" data-action="unstitch-all-staged-wb">全部拆回新插入 (${stagedCount})</button>`
                : ''
            }
            <button type="button" class="st-ps-icon-act" data-action="toggle-wb-history-drawer" title="收起">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>
        ${
          stagedGroups.length === 0 && (isBlankBase || batches.length === 0)
            ? '<div class="st-ps-muted">当前世界书暂无新放入条目或历史缝合批次（从 A 放入条目后可在此一键拆回）</div>'
            : [
                ...stagedGroups.map(
                  (g) => `
              <div class="st-ps-history-item is-staged-batch">
                <div class="st-ps-history-meta">
                  <span class="st-ps-staged-tag">本次新放入</span>
                  <b>${escapeHtml(g.sourceName)}</b>
                  <span class="st-ps-meta-tag">${g.uids.length}条</span>
                  <div class="st-ps-muted st-ps-ellipsis">${escapeHtml(g.items.map((x) => x.name).join(' / '))}</div>
                </div>
                <button type="button" class="menu_button interactable st-ps-compact-btn st-ps-btn-danger" data-action="unstitch-staged-wb-source" data-source-name="${escapeAttr(g.sourceName)}">拆回</button>
              </div>`
                ),
                ...batches.map(
                  (b) => `
              <div class="st-ps-history-item">
                <div class="st-ps-history-meta">
                  <span class="st-ps-meta-tag">已保存批次</span>
                  <b>${escapeHtml(b.sourceName)}</b>
                  <span class="st-ps-meta-tag">${(b.uids || []).length}条</span>
                  <span class="st-ps-muted">${escapeHtml(formatShortTime(b.stitchedAt))}</span>
                  <div class="st-ps-muted st-ps-ellipsis">${escapeHtml((b.itemNames || []).join(' / '))}</div>
                </div>
                <button type="button" class="menu_button interactable st-ps-compact-btn st-ps-btn-danger" data-action="unstitch-wb-batch" data-batch-id="${escapeAttr(b.batchId)}">拆回</button>
              </div>`
                ),
              ].join('')
        }
      </div>`
    : '';

  const renderAnchorLine = (label) => `
    <div class="st-ps-insert-line">
      <span class="st-ps-insert-badge">插入点：${escapeHtml(label)}</span>
      <div class="st-ps-insert-actions">
        ${
          state.wbAnchorTargetUid === '__TOP__' || state.wbAnchorTargetUid === '__BOTTOM__'
            ? ''
            : `<button type="button" class="st-ps-beam-btn" data-action="set-wb-anchor-pos" data-pos="${state.wbAnchorPos === 'before' ? 'after' : 'before'}">改插${state.wbAnchorPos === 'before' ? '后' : '前'}</button>`
        }
        ${
          pendingLeftCount > 0
            ? `<button type="button" class="st-ps-beam-btn is-primary" data-action="${fromPresetConvert ? 'stage-preset-into-wb' : 'stage-wb-into-wb'}">+ 插入已选 (${pendingLeftCount})</button>`
            : ''
        }
      </div>
    </div>
  `;

  let listRowsHtml = '';
  if (!draft) {
    listRowsHtml = '<div class="st-ps-empty">未初始化目标世界书</div>';
  } else if (orderedItems.length === 0) {
    listRowsHtml = `
      ${renderAnchorLine('空白世界书起始处')}
      <div class="st-ps-empty">当前底板为空，勾选左侧条目后点击「插入此处」或直接点击底部「另存世界书」</div>
    `;
  } else {
    if (state.wbAnchorTargetUid === '__TOP__') {
      listRowsHtml += renderAnchorLine('列表最顶部');
    }
    orderedItems.forEach((item, idx) => {
      const isAnchor =
        state.wbAnchorTargetUid !== '__TOP__' &&
        state.wbAnchorTargetUid !== '__BOTTOM__' &&
        Number(state.wbAnchorTargetUid) === item.uid;
      const isStaged = draft.stagedMeta.has(item.uid);
      const isJustInserted = state.justInsertedWbUids.has(item.uid);
      const stagedInfo = draft.stagedMeta.get(item.uid);
      const savedBatch = !isStaged ? savedBatchByUid.get(item.uid) : null;
      const isExpanded = state.expandedTargetWbUids.has(item.uid);
      const posText =
        item.position === 4
          ? `@D${item.depth}`
          : item.position === 7 && item.outletName
            ? `➡️ ${item.outletName}`
            : WB_POSITION_LABELS[item.position] || '角色前';

      if (isAnchor && state.wbAnchorPos === 'before') {
        listRowsHtml += renderAnchorLine(`在「${item.title}」之前`);
      }

      listRowsHtml += `
        <div class="st-ps-row st-ps-target-row ${isAnchor ? 'is-anchor-target' : ''} ${isStaged ? 'is-staged' : ''} ${isJustInserted ? 'is-just-inserted' : ''}"
             data-drag-kind="wb"
             data-target-wb-uid="${item.uid}">
          <div class="st-ps-row-head" data-action="select-wb-anchor-row" data-uid="${item.uid}">
            <span class="st-ps-drag-handle" title="按住上下拖动调整条目顺序"><i class="fa-solid fa-grip-vertical"></i></span>
            <input type="number" min="1" max="${orderedItems.length}" class="st-ps-idx-input" value="${idx + 1}" data-row-jump-kind="wb" data-uid="${item.uid}" title="当前第 ${idx + 1} 行，输入新行号回车直接移到该位置" />
            <input type="checkbox" class="st-ps-cb" ${item.enabled ? 'checked' : ''} data-action="toggle-target-wb-enable" data-uid="${item.uid}" title="启用/禁用" />
            <span class="st-ps-lamp ${item.constant ? 'is-const' : 'is-key'} interactable" data-action="toggle-target-wb-lamp" data-uid="${item.uid}" title="点击切换 常驻 / 关键词"></span>
            <div class="st-ps-row-main">
              <div class="st-ps-row-title-line">
                <span class="st-ps-row-title" title="${escapeAttr(item.title)}">${escapeHtml(item.title)}</span>
              </div>
              <div class="st-ps-row-meta-line">
                <span class="st-ps-meta-tag">${escapeHtml(posText)}</span>
                <label class="st-ps-order-chip" title="酒馆世界书 Order 顺序权重（默认越小越先发给 AI，直接输入数字回车即生效）">
                  <span>Order</span>
                  <input type="number" class="st-ps-order-input" value="${item.order}" data-order-uid="${item.uid}" />
                </label>
                ${isStaged ? `<span class="st-ps-staged-tag" title="来自：${escapeAttr(stagedInfo?.sourceName || '')}">新插入</span>` : ''}
              </div>
            </div>
            ${
              isStaged
                ? `<button type="button" class="st-ps-inline-unsew-btn" data-action="delete-draft-wb-item" data-uid="${item.uid}" title="从 B 中拆回此条">拆回</button>`
                : savedBatch
                  ? `<button type="button" class="st-ps-inline-unsew-btn" data-action="unstitch-wb-batch" data-batch-id="${escapeAttr(savedBatch.batchId)}" title="来自「${escapeAttr(savedBatch.sourceName)}」，点击整批拆回">拆回</button>`
                  : ''
            }
            <div class="st-ps-row-btns">
              <button type="button" class="st-ps-icon-act" data-action="move-draft-wb-item" data-dir="up" data-uid="${item.uid}" title="上移"><i class="fa-solid fa-arrow-up"></i></button>
              <button type="button" class="st-ps-icon-act" data-action="move-draft-wb-item" data-dir="down" data-uid="${item.uid}" title="下移"><i class="fa-solid fa-arrow-down"></i></button>
              <button type="button" class="st-ps-icon-act" data-action="toggle-target-wb-expand" data-uid="${item.uid}" title="展开查看或微调"><i class="fa-solid ${isExpanded ? 'fa-chevron-up' : 'fa-pen-to-square'}"></i></button>
              ${
                isStaged || savedBatch
                  ? ''
                  : `<button type="button" class="st-ps-icon-act is-del" data-action="delete-draft-wb-item" data-uid="${item.uid}" title="删除此条"><i class="fa-solid fa-xmark"></i></button>`
              }
            </div>
          </div>
          ${
            isExpanded
              ? `<div class="st-ps-inline-editor">
                  <div class="st-ps-editor-row">
                    <input type="text" class="text_pole st-ps-ed-title" placeholder="条目标题" value="${escapeAttr(item.comment)}" data-input="edit-draft-wb-comment" data-uid="${item.uid}" />
                    <input type="text" class="text_pole st-ps-ed-title" placeholder="触发关键词（逗号分隔）" value="${escapeAttr(item.keys.join(', '))}" data-input="edit-draft-wb-keys" data-uid="${item.uid}" />
                    <select class="text_pole st-ps-ed-select" data-change="edit-draft-wb-pos" data-uid="${item.uid}">
                      <option value="0" ${item.position === 0 ? 'selected' : ''}>角色前</option>
                      <option value="1" ${item.position === 1 ? 'selected' : ''}>角色后</option>
                      <option value="2" ${item.position === 2 ? 'selected' : ''}>注释前</option>
                      <option value="3" ${item.position === 3 ? 'selected' : ''}>注释后</option>
                      <option value="4" ${item.position === 4 ? 'selected' : ''}>@D 深度</option>
                      <option value="5" ${item.position === 5 ? 'selected' : ''}>示例前</option>
                      <option value="6" ${item.position === 6 ? 'selected' : ''}>示例后</option>
                      <option value="7" ${item.position === 7 ? 'selected' : ''}>➡️ 锚点 (Outlet)</option>
                    </select>
                    ${
                      item.position === 4
                        ? `<input type="number" min="0" max="99" class="text_pole st-ps-ed-depth" value="${item.depth}" data-input="edit-draft-wb-depth" data-uid="${item.uid}" />`
                        : item.position === 7
                          ? `<input type="text" class="text_pole st-ps-ed-title" placeholder="锚点名 (对应 {{outlet::名}})" value="${escapeAttr(item.outletName || '')}" data-input="edit-draft-wb-outlet" data-uid="${item.uid}" />`
                          : ''
                    }
                  </div>
                  <textarea class="text_pole st-ps-ed-textarea" rows="4" data-input="edit-draft-wb-content" data-uid="${item.uid}">${escapeHtml(item.content)}</textarea>
                </div>`
              : ''
          }
        </div>
      `;

      if (isAnchor && state.wbAnchorPos === 'after') {
        listRowsHtml += renderAnchorLine(`在「${item.title}」之后`);
      }
    });

    if (state.wbAnchorTargetUid === '__BOTTOM__') {
      listRowsHtml += renderAnchorLine('列表最末尾');
    }
  }

  const canSave = Boolean(draft && (draft.dirty || pendingLeftCount > 0));

  return `
    <div class="st-ps-pane">
      <div class="st-ps-pane-top">
        <div class="st-ps-bar-row st-ps-nowrap-row">
          <span class="st-ps-pair-tag is-target st-ps-desktop-only-inline">放进 B</span>
          <div class="st-ps-desktop-only-inline" style="flex:1;min-width:0;display:flex;">
            ${renderPickerTriggerHtml('target')}
          </div>
          <span class="st-ps-mobile-target-hint">目标 B：<b>${escapeHtml(isBlankBase ? '新建空白世界书' : state.wbTargetName)}</b></span>
          <button type="button" class="menu_button interactable st-ps-compact-btn ${state.wbShowHistoryDrawer ? 'is-active' : ''}" data-action="toggle-wb-history-drawer" title="拆回新放入条目或历史批次">
            <i class="fa-solid fa-clock-rotate-left"></i>
            <span>拆回${totalUnsewBadgeCount ? `(${totalUnsewBadgeCount})` : ''}</span>
          </button>
          ${
            draft?.dirty
              ? `<button type="button" class="menu_button interactable st-ps-compact-btn" data-action="reset-wb-draft">重置</button>`
              : ''
          }
          ${
            isBlankBase
              ? ''
              : `<button type="button" class="menu_button interactable st-ps-compact-btn" data-action="backup-base-wb">备份</button>`
          }
        </div>

        ${historyDrawerHtml}

        ${
          fromPresetConvert
            ? `<div class="st-ps-bar-row st-ps-nowrap-row">
                <select class="text_pole st-ps-ed-select" data-change="conv-to-wb-trigger">
                  <option value="constant" ${state.convToWbTriggerMode === 'constant' ? 'selected' : ''}>转为常驻</option>
                  <option value="keyword" ${state.convToWbTriggerMode === 'keyword' ? 'selected' : ''}>转为关键词</option>
                </select>
                ${
                  state.convToWbTriggerMode === 'keyword'
                    ? `<input type="text" class="text_pole st-ps-search" placeholder="触发词（留空用标题）" value="${escapeAttr(state.convToWbDefaultKey)}" data-input="conv-to-wb-key" />`
                    : ''
                }
                <select class="text_pole st-ps-select" data-change="conv-to-wb-pos">
                  <option value="auto" ${state.convToWbPositionMode === 'auto' ? 'selected' : ''}>保留 @D 深度，其余角色后</option>
                  <option value="0" ${state.convToWbPositionMode === '0' ? 'selected' : ''}>统一设为角色前</option>
                  <option value="1" ${state.convToWbPositionMode === '1' ? 'selected' : ''}>统一设为角色后</option>
                  <option value="4" ${state.convToWbPositionMode === '4' ? 'selected' : ''}>统一设为 @D 深度</option>
                </select>
                ${
                  state.convToWbPositionMode === '4'
                    ? `<input type="number" min="0" max="99" class="text_pole st-ps-ed-depth" value="${state.convToWbDepth}" data-input="conv-to-wb-depth" />`
                    : ''
                }
              </div>`
            : collisions.sameTitleCount || collisions.overlappingKeyCount
              ? `<div class="st-ps-bar-row st-ps-nowrap-row">
                  <span class="st-ps-collision-inline">撞车：${collisions.sameTitleCount} 同名 / ${collisions.overlappingKeyCount} 词重合</span>
                  <select class="text_pole st-ps-select" data-change="wb-conflict-strategy">
                    <option value="coexist" ${state.wbConflictStrategy === 'coexist' ? 'selected' : ''}>同名共存（自动新 UID）</option>
                    <option value="skip_same_title" ${state.wbConflictStrategy === 'skip_same_title' ? 'selected' : ''}>跳过同名条目</option>
                    <option value="overwrite_same_title" ${state.wbConflictStrategy === 'overwrite_same_title' ? 'selected' : ''}>覆盖同名条目</option>
                  </select>
                </div>`
              : ''
        }
        ${
          orderedItems.length > 0
            ? `<div class="st-ps-bar-row st-ps-wrap-tabs-row">
                <label class="st-ps-inline-opt-label" title="拖动或输入 #行号 移动时，自动按 10, 20, 30… 重算 Order；关闭则仅改酒馆「自定义」排序 displayIndex">
                  <input type="checkbox" class="st-ps-cb" ${state.wbAutoSyncOrderOnMove ? 'checked' : ''} data-change="toggle-wb-auto-sync-order" />
                  <span>移位同步Order</span>
                </label>
                <button type="button" class="st-ps-picker-tab ${state.wbOrderSortDir === 'asc' ? 'is-active' : ''}" data-action="sort-wb-by-order" data-dir="asc" title="按 Order 从小到大排（AI 从上到下阅读顺序）">Order ↗</button>
                <button type="button" class="st-ps-picker-tab ${state.wbOrderSortDir === 'desc' ? 'is-active' : ''}" data-action="sort-wb-by-order" data-dir="desc" title="按 Order 从大到小排">Order ↘</button>
                <button type="button" class="st-ps-text-act" data-action="renumber-wb-orders" title="按当前行序重新编号为 10, 20, 30…">顺排Order</button>
              </div>`
            : ''
        }
      </div>

      <div class="st-ps-list" data-scroll-id="right-wb">
        ${listRowsHtml}
      </div>

      <div class="st-ps-footer">
        <div class="st-ps-footer-single">
          <input type="text"
                 class="text_pole st-ps-save-input"
                 value="${escapeAttr(state.wbNewName)}"
                 placeholder="${isBlankBase ? '输入新建世界书名…' : '另存新世界书名…'}"
                 title="${isBlankBase ? '新建世界书名称' : '点「另存」时使用的新世界书名称；点「保存」则直接存入当前目标 B'}"
                 data-input="wb-new-name" />
          <button type="button"
                  class="menu_button interactable st-ps-compact-btn"
                  data-action="${fromPresetConvert ? 'download-preset-to-wb' : 'download-stitched-wb'}"
                  ${!draft ? 'disabled' : ''}>导出</button>
          ${
            isBlankBase
              ? ''
              : `<button type="button"
                        class="menu_button interactable st-ps-compact-btn st-ps-saveas-btn"
                        data-action="${fromPresetConvert ? 'execute-preset-to-wb' : 'execute-wb-stitch'}"
                        data-save-mode="save_as"
                        ${!canSave ? 'disabled' : ''}
                        title="按左侧输入框名称另存为新世界书（不改动原世界书 B）">另存</button>`
          }
          <button type="button"
                  class="menu_button interactable st-ps-btn-accent st-ps-save-btn"
                  data-action="${fromPresetConvert ? 'execute-preset-to-wb' : 'execute-wb-stitch'}"
                  data-save-mode="${isBlankBase ? 'save_as' : 'overwrite'}"
                  ${!canSave ? 'disabled' : ''}
                  title="${isBlankBase ? '保存新建世界书' : `直接保存到当前目标世界书 B（${escapeAttr(state.wbTargetName)}）`}">
            <span>${isBlankBase ? '保存新世界书' : '保存'}</span>
          </button>
        </div>
      </div>
    </div>
  `;
}

function getFilteredManagePresetItems(orderedItems) {
  const qRaw = state.manageSearch.trim();
  const q = qRaw.toLowerCase();
  const numMatch = qRaw.match(/^#?(\d+)$/);
  const exactRowIdx = numMatch ? Number(numMatch[1]) - 1 : -1;

  return orderedItems.filter((item, idx) => {
    if (state.managePresetFilter === 'custom_only' && item.isBuiltin) return false;
    if (state.managePresetFilter === 'enabled_only' && !item.enabled) return false;
    if (q) {
      if (exactRowIdx >= 0 && idx === exactRowIdx) return true;
      const hay = `${item.slotLabel || ''}\n${item.name}\n${item.identifier}\n${item.content}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function getFilteredManageWbItems(orderedItems) {
  const qRaw = state.manageSearch.trim();
  const q = qRaw.toLowerCase();
  const numMatch = qRaw.match(/^#?(\d+)$/);
  const exactRowIdx = numMatch ? Number(numMatch[1]) - 1 : -1;

  return orderedItems.filter((item, idx) => {
    if (state.manageWbFilter === 'constant' && !item.constant) return false;
    if (state.manageWbFilter === 'keyword' && item.constant) return false;
    if (state.manageWbFilter === 'enabled' && !item.enabled) return false;
    if (q) {
      if (exactRowIdx >= 0 && idx === exactRowIdx) return true;
      const hay = `${item.title}\n${item.keys.join(' ')}\n${item.content}\norder:${item.order}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderStandaloneManagePaneHtml() {
  const isPreset = state.manageDomain === 'preset';

  if (isPreset) {
    resetPresetDraftFromHost(false);
    const draft = state.presetDraft;
    const orderedItems = draft
      ? extractPresetInspectItems(draft.data).filter((x) => x.inOrder)
      : [];
    const visibleItems = getFilteredManagePresetItems(orderedItems);
    const targetRegexes = draft ? extractPresetRegexInspectItems(draft.data) : [];
    const targetScripts = draft ? extractPresetHelperScriptInspectItems(draft.data) : [];

    const itemOrderIndexMap = new Map(
      orderedItems.map((it, idx) => [it.identifier, idx])
    );

    const tgtGroupModel = draft
      ? buildPresetGroupingModel(visibleItems, draft.data)
      : { hasGroups: false, groupCount: 0, entries: [] };
    const tgtIdentityKey = `manage::${state.presetTargetName || ''}`;
    if (state.targetGroupsInitializedFor !== tgtIdentityKey) {
      state.targetGroupsInitializedFor = tgtIdentityKey;
      state.expandedPresetTargetGroupKeys.clear();
      if (tgtGroupModel.groupCount > 0 && tgtGroupModel.groupCount <= 4) {
        for (const e of tgtGroupModel.entries) {
          if (e.kind === 'group') state.expandedPresetTargetGroupKeys.add(e.groupKey);
        }
      }
    }
    const isSearching = state.manageSearch.trim().length > 0;
    const useGrouped =
      !isSearching &&
      tgtGroupModel.hasGroups &&
      (state.presetTargetGroupMode === 'grouped' ||
        (state.presetTargetGroupMode === 'auto' && visibleItems.length >= 16));
    const allGroupsExpanded =
      useGrouped &&
      tgtGroupModel.entries
        .filter((e) => e.kind === 'group')
        .every((e) => state.expandedPresetTargetGroupKeys.has(e.groupKey));

    const validOrderIdSet = new Set(orderedItems.map((x) => x.identifier));
    for (const sid of [...state.manageSelectedPresetIds]) {
      if (!validOrderIdSet.has(sid)) state.manageSelectedPresetIds.delete(sid);
    }
    const selectedCount = state.manageSelectedPresetIds.size;

    const batches = getPresetBatches(state.presetTargetName);
    const stagedGroups = getStagedPresetSourceGroups();
    const stagedCount = draft
      ? draft.stagedMeta.size +
        (draft.stagedRegexMeta?.size || 0) +
        (draft.stagedScriptMeta?.size || 0)
      : 0;
    const totalUnsewBadgeCount =
      stagedCount +
      batches.reduce(
        (acc, b) =>
          acc +
          (b.itemIds?.length || 0) +
          (b.regexIds?.length || 0) +
          (b.scriptIds?.length || 0),
        0
      );

    const savedBatchByItemId = new Map();
    const savedBatchByRegexId = new Map();
    const savedBatchByScriptId = new Map();
    for (const b of batches) {
      for (const id of b.itemIds || []) {
        if (!savedBatchByItemId.has(id)) savedBatchByItemId.set(id, b);
      }
      for (const rxId of b.regexIds || []) {
        if (!savedBatchByRegexId.has(rxId)) savedBatchByRegexId.set(rxId, b);
      }
      for (const scId of b.scriptIds || []) {
        if (!savedBatchByScriptId.has(scId)) savedBatchByScriptId.set(scId, b);
      }
    }

    const historyDrawerHtml = state.presetShowHistoryDrawer
      ? `<div class="st-ps-drawer-box">
          <div class="st-ps-drawer-head">
            <span>拆回管理（支持拆回历史缝合批次）</span>
            <button type="button" class="st-ps-icon-act" data-action="toggle-preset-history-drawer" title="收起">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
          ${
            stagedGroups.length === 0 && batches.length === 0
              ? '<div class="st-ps-muted">当前预设暂无缝合拆回批次</div>'
              : [
                  ...stagedGroups.map(
                    (g) => `
                <div class="st-ps-history-item is-staged-batch">
                  <div class="st-ps-history-meta">
                    <span class="st-ps-staged-tag">未保存新放入</span>
                    <b>${escapeHtml(g.sourceName)}</b>
                    <span class="st-ps-meta-tag">${g.items.length}项</span>
                    <div class="st-ps-muted st-ps-ellipsis">${escapeHtml(g.items.map((x) => x.name).join(' / '))}</div>
                  </div>
                  <button type="button" class="menu_button interactable st-ps-compact-btn st-ps-btn-danger" data-action="unstitch-staged-preset-source" data-source-name="${escapeAttr(g.sourceName)}">拆回</button>
                </div>`
                  ),
                  ...batches.map(
                    (b) => `
                <div class="st-ps-history-item">
                  <div class="st-ps-history-meta">
                    <span class="st-ps-meta-tag">已保存批次</span>
                    <b>${escapeHtml(b.sourceName)}</b>
                    <span class="st-ps-meta-tag">${(b.itemIds?.length || 0) + (b.regexIds?.length || 0) + (b.scriptIds?.length || 0)}项</span>
                    <span class="st-ps-muted">${escapeHtml(formatShortTime(b.stitchedAt))}</span>
                    <div class="st-ps-muted st-ps-ellipsis">${escapeHtml((b.itemNames || []).join(' / '))}</div>
                  </div>
                  <button type="button" class="menu_button interactable st-ps-compact-btn st-ps-btn-danger" data-action="unstitch-preset-batch" data-batch-id="${escapeAttr(b.batchId)}">拆回</button>
                </div>`
                  ),
                ].join('')
          }
        </div>`
      : '';

    const batchBarHtml =
      selectedCount > 0
        ? `<div class="st-ps-batch-move-bar">
            <span class="st-ps-staged-tag">已选 ${selectedCount} 项</span>
            <span class="st-ps-muted">批量移到第</span>
            <input type="number" min="1" max="${orderedItems.length}" class="st-ps-idx-input is-batch" value="${escapeAttr(state.manageBatchTargetRow)}" data-input="manage-batch-target-row" />
            <span class="st-ps-muted">行</span>
            <button type="button" class="st-ps-beam-btn is-primary" data-action="execute-manage-batch-move">跳转</button>
            <button type="button" class="st-ps-beam-btn" data-action="execute-manage-batch-edge" data-edge="top">置顶</button>
            <button type="button" class="st-ps-beam-btn" data-action="execute-manage-batch-edge" data-edge="bottom">置底</button>
            <button type="button" class="st-ps-beam-btn" data-action="execute-manage-batch-enable" data-enable="1">全启用</button>
            <button type="button" class="st-ps-beam-btn" data-action="execute-manage-batch-enable" data-enable="0">全停用</button>
            <button type="button" class="st-ps-text-act" data-action="clear-manage-selection">取消</button>
          </div>`
        : '';

    const renderManagePresetRow = (item) => {
      const idx = itemOrderIndexMap.get(item.identifier) ?? 0;
      const isSelected = state.manageSelectedPresetIds.has(item.identifier);
      const isStaged = draft.stagedMeta.has(item.identifier);
      const isJustInserted = state.justInsertedPresetIds.has(item.identifier);
      const savedBatch = !isStaged ? savedBatchByItemId.get(item.identifier) : null;
      const isExpanded = state.expandedTargetPresetIds.has(item.identifier);
      const isWiSlot =
        item.identifier === 'worldInfoBefore' || item.identifier === 'worldInfoAfter';
      const itemMacroInfo = !item.isPureMarker
        ? analyzeSinglePromptMacroUsage(item.content)
        : null;

      return `
        <div class="st-ps-row st-ps-manage-row ${isSelected ? 'is-checked' : ''} ${isStaged ? 'is-staged' : ''} ${isJustInserted ? 'is-just-inserted' : ''} ${item.isPureMarker ? 'is-marker' : ''}"
             data-drag-kind="preset"
             data-target-preset-id="${escapeAttr(item.identifier)}">
          <div class="st-ps-row-head" data-action="toggle-manage-preset-select" data-item-id="${escapeAttr(item.identifier)}">
            <input type="checkbox" class="st-ps-cb st-ps-manage-cb" ${isSelected ? 'checked' : ''} tabindex="-1" title="勾选后可多条一起移动或开关（支持 Shift 连选）" />
            <span class="st-ps-drag-handle" title="按住直接拖动排序（多选时整组一起拖动）"><i class="fa-solid fa-grip-vertical"></i></span>
            <input type="number" min="1" max="${orderedItems.length}" class="st-ps-idx-input" value="${idx + 1}" data-row-jump-kind="preset" data-item-id="${escapeAttr(item.identifier)}" title="当前第 ${idx + 1} 行，输入目标行号回车即可秒跳" />
            <button type="button" class="st-ps-enable-pill ${item.enabled ? 'is-on' : 'is-off'}" data-action="toggle-target-preset-enable" data-item-id="${escapeAttr(item.identifier)}" title="点击切换启用 / 停用">${item.enabled ? '已开' : '停用'}</button>
            <div class="st-ps-row-main">
              <div class="st-ps-row-title-line">
                <span class="st-ps-row-title" title="${escapeAttr(item.slotLabel || item.name)}">${escapeHtml(item.slotLabel || item.name)}</span>
              </div>
              <div class="st-ps-row-meta-line">
                ${isWiSlot ? '<span class="st-ps-wi-slot-tag">世界书槽</span>' : item.isPureMarker ? '<span class="st-ps-meta-tag">系统槽</span>' : item.isBuiltin ? '<span class="st-ps-meta-tag">内置</span>' : `<span class="st-ps-meta-tag">${escapeHtml(item.role)}</span>`}
                ${!item.isPureMarker && item.injectionPosition === 1 ? `<span class="st-ps-meta-tag">@D${item.injectionDepth}</span>` : ''}
                ${itemMacroInfo?.isPureSetvarWrapper ? '<span class="st-ps-macro-tag">变量壳</span>' : ''}
                ${!item.isPureMarker ? `<span class="st-ps-char-count">${item.charCount}字</span>` : ''}
              </div>
            </div>
            ${
              isStaged
                ? `<button type="button" class="st-ps-inline-unsew-btn" data-action="delete-draft-preset-item" data-item-id="${escapeAttr(item.identifier)}">拆回</button>`
                : savedBatch
                  ? `<button type="button" class="st-ps-inline-unsew-btn" data-action="unstitch-preset-batch" data-batch-id="${escapeAttr(savedBatch.batchId)}">拆回</button>`
                  : ''
            }
            <div class="st-ps-row-btns is-always">
              <button type="button" class="st-ps-icon-act st-ps-desktop-only-inline" data-action="move-preset-item-edge" data-edge="top" data-item-id="${escapeAttr(item.identifier)}" title="移到最顶部"><i class="fa-solid fa-angles-up"></i></button>
              <button type="button" class="st-ps-icon-act" data-action="move-draft-preset-item" data-dir="up" data-item-id="${escapeAttr(item.identifier)}" title="上移一行"><i class="fa-solid fa-arrow-up"></i></button>
              <button type="button" class="st-ps-icon-act" data-action="move-draft-preset-item" data-dir="down" data-item-id="${escapeAttr(item.identifier)}" title="下移一行"><i class="fa-solid fa-arrow-down"></i></button>
              <button type="button" class="st-ps-icon-act st-ps-desktop-only-inline" data-action="move-preset-item-edge" data-edge="bottom" data-item-id="${escapeAttr(item.identifier)}" title="移到最末尾"><i class="fa-solid fa-angles-down"></i></button>
              ${
                item.isPureMarker
                  ? ''
                  : `<button type="button" class="st-ps-icon-act" data-action="toggle-target-preset-expand" data-item-id="${escapeAttr(item.identifier)}" title="展开编辑"><i class="fa-solid ${isExpanded ? 'fa-chevron-up' : 'fa-pen-to-square'}"></i></button>`
              }
              ${
                item.isBuiltin || isStaged || savedBatch
                  ? ''
                  : `<button type="button" class="st-ps-icon-act is-del" data-action="delete-draft-preset-item" data-item-id="${escapeAttr(item.identifier)}" title="删除此条目"><i class="fa-solid fa-xmark"></i></button>`
              }
            </div>
          </div>
          ${
            isExpanded && !item.isPureMarker
              ? `<div class="st-ps-inline-editor">
                  <div class="st-ps-editor-row">
                    <input type="text" class="text_pole st-ps-ed-title" value="${escapeAttr(item.name)}" data-input="edit-draft-preset-name" data-item-id="${escapeAttr(item.identifier)}" ${item.isBuiltin ? 'disabled' : ''} />
                    <select class="text_pole st-ps-ed-select" data-change="edit-draft-preset-role" data-item-id="${escapeAttr(item.identifier)}" ${item.isBuiltin ? 'disabled' : ''}>
                      <option value="system" ${item.role === 'system' ? 'selected' : ''}>system</option>
                      <option value="user" ${item.role === 'user' ? 'selected' : ''}>user</option>
                      <option value="assistant" ${item.role === 'assistant' ? 'selected' : ''}>assistant</option>
                    </select>
                    <select class="text_pole st-ps-ed-select" data-change="edit-draft-preset-injpos" data-item-id="${escapeAttr(item.identifier)}" ${item.isBuiltin ? 'disabled' : ''}>
                      <option value="0" ${item.injectionPosition === 0 ? 'selected' : ''}>相对顺序</option>
                      <option value="1" ${item.injectionPosition === 1 ? 'selected' : ''}>@D 深度</option>
                    </select>
                    ${
                      item.injectionPosition === 1
                        ? `<input type="number" min="0" max="99" class="text_pole st-ps-ed-depth" value="${item.injectionDepth}" data-input="edit-draft-preset-depth" data-item-id="${escapeAttr(item.identifier)}" />`
                        : ''
                    }
                    ${
                      itemMacroInfo?.isPureSetvarWrapper
                        ? `<button type="button" class="st-ps-beam-btn is-primary" data-action="unwrap-draft-preset-setvar" data-item-id="${escapeAttr(item.identifier)}">剥去 setvar 变量壳</button>`
                        : ''
                    }
                  </div>
                  <textarea class="text_pole st-ps-ed-textarea" rows="5" data-input="edit-draft-preset-content" data-item-id="${escapeAttr(item.identifier)}">${escapeHtml(item.content)}</textarea>
                </div>`
              : ''
          }
        </div>
      `;
    };

    let listHtml = '';
    if (!draft) {
      listHtml = '<div class="st-ps-empty">未找到当前预设</div>';
    } else if (visibleItems.length === 0) {
      listHtml = '<div class="st-ps-empty">没有匹配的预设条目</div>';
    } else if (useGrouped) {
      listHtml = tgtGroupModel.entries
        .map((entry) => {
          if (entry.kind === 'item') return renderManagePresetRow(entry.item);
          const selInGrp = entry.items.filter((x) =>
            state.manageSelectedPresetIds.has(x.identifier)
          ).length;
          const allGrpSel =
            entry.items.length > 0 && selInGrp === entry.items.length;
          const enabledInGrp = entry.items.filter(
            (x) => !x.isPureMarker && x.enabled
          ).length;
          const containsJustMoved = entry.items.some((x) =>
            state.justInsertedPresetIds.has(x.identifier)
          );
          const isOpen =
            containsJustMoved ||
            state.expandedPresetTargetGroupKeys.has(entry.groupKey);
          const firstRowNum =
            (itemOrderIndexMap.get(entry.items[0]?.identifier) ?? 0) + 1;
          const lastRowNum =
            (itemOrderIndexMap.get(
              entry.items[entry.items.length - 1]?.identifier
            ) ?? 0) + 1;

          return `
            <div class="st-ps-group-card ${isOpen ? 'is-open' : ''} ${selInGrp > 0 ? 'has-checked' : ''}">
              <div class="st-ps-group-head" data-action="toggle-target-preset-group" data-group-key="${escapeAttr(entry.groupKey)}">
                <input type="checkbox"
                       class="st-ps-cb st-ps-manage-cb"
                       ${allGrpSel ? 'checked' : ''}
                       data-action="toggle-manage-check-preset-group"
                       data-group-key="${escapeAttr(entry.groupKey)}"
                       title="整组全选（勾选后可整组一起拖动或跳行）" />
                <i class="fa-solid ${isOpen ? 'fa-chevron-down' : 'fa-chevron-right'} st-ps-group-caret"></i>
                <span class="st-ps-group-title">${escapeHtml(entry.groupName)}</span>
                <span class="st-ps-meta-tag">#${firstRowNum}~${lastRowNum}</span>
                <span class="st-ps-meta-tag">${entry.items.length}条·开${enabledInGrp}</span>
                ${selInGrp > 0 ? `<span class="st-ps-staged-tag">已选${selInGrp}</span>` : ''}
              </div>
              ${
                isOpen
                  ? `<div class="st-ps-group-body">${entry.items.map(renderManagePresetRow).join('')}</div>`
                  : ''
              }
            </div>
          `;
        })
        .join('');
    } else {
      listHtml = visibleItems.map(renderManagePresetRow).join('');
    }

    if (draft && targetRegexes.length > 0 && !isSearching) {
      listHtml += `
        <div class="st-ps-section-divider">
          <span>预设绑定正则 (${targetRegexes.length})</span>
        </div>
        ${targetRegexes
          .map((rx, rIdx) => {
            const isRxExpanded = state.expandedTargetRegexIds.has(rx.id);
            const savedRxBatch = savedBatchByRegexId.get(rx.id);
            return `
              <div class="st-ps-row st-ps-manage-row" data-target-regex-id="${escapeAttr(rx.id)}">
                <div class="st-ps-row-head" data-action="toggle-target-regex-expand" data-regex-id="${escapeAttr(rx.id)}">
                  <span class="st-ps-idx">R${rIdx + 1}</span>
                  <button type="button" class="st-ps-enable-pill ${rx.enabled ? 'is-on' : 'is-off'}" data-action="toggle-target-regex-enable" data-regex-id="${escapeAttr(rx.id)}">${rx.enabled ? '已开' : '停用'}</button>
                  <div class="st-ps-row-main">
                    <div class="st-ps-row-title-line"><span class="st-ps-row-title">${escapeHtml(rx.scriptName)}</span></div>
                    <div class="st-ps-row-meta-line"><span class="st-ps-rx-tag">正则</span><span class="st-ps-meta-tag">${escapeHtml(rx.scopeLabel)}</span></div>
                  </div>
                  ${savedRxBatch ? `<button type="button" class="st-ps-inline-unsew-btn" data-action="unstitch-preset-batch" data-batch-id="${escapeAttr(savedRxBatch.batchId)}">拆回</button>` : ''}
                  <div class="st-ps-row-btns is-always">
                    <button type="button" class="st-ps-icon-act" data-action="move-draft-preset-regex" data-dir="up" data-regex-id="${escapeAttr(rx.id)}"><i class="fa-solid fa-arrow-up"></i></button>
                    <button type="button" class="st-ps-icon-act" data-action="move-draft-preset-regex" data-dir="down" data-regex-id="${escapeAttr(rx.id)}"><i class="fa-solid fa-arrow-down"></i></button>
                    <button type="button" class="st-ps-icon-act" data-action="toggle-target-regex-expand" data-regex-id="${escapeAttr(rx.id)}"><i class="fa-solid ${isRxExpanded ? 'fa-chevron-up' : 'fa-pen-to-square'}"></i></button>
                  </div>
                </div>
                ${
                  isRxExpanded
                    ? `<div class="st-ps-inline-editor">
                        <div class="st-ps-editor-row">
                          <input type="text" class="text_pole st-ps-ed-title" value="${escapeAttr(rx.scriptName)}" data-input="edit-draft-regex-name" data-regex-id="${escapeAttr(rx.id)}" />
                          <input type="text" class="text_pole st-ps-ed-title" value="${escapeAttr(rx.findRegex)}" data-input="edit-draft-regex-find" data-regex-id="${escapeAttr(rx.id)}" />
                        </div>
                        <textarea class="text_pole st-ps-ed-textarea" rows="3" data-input="edit-draft-regex-replace" data-regex-id="${escapeAttr(rx.id)}">${escapeHtml(rx.replaceString)}</textarea>
                      </div>`
                    : ''
                }
              </div>`;
          })
          .join('')}
      `;
    }

    if (draft && targetScripts.length > 0 && !isSearching) {
      listHtml += `
        <div class="st-ps-section-divider">
          <span>预设绑定脚本 (${targetScripts.length})</span>
        </div>
        ${targetScripts
          .map((sc, sIdx) => {
            const isScExpanded = state.expandedTargetScriptIds.has(sc.id);
            const savedScBatch = savedBatchByScriptId.get(sc.id);
            return `
              <div class="st-ps-row st-ps-manage-row" data-target-script-id="${escapeAttr(sc.id)}">
                <div class="st-ps-row-head" data-action="toggle-target-script-expand" data-script-id="${escapeAttr(sc.id)}">
                  <span class="st-ps-idx">S${sIdx + 1}</span>
                  <button type="button" class="st-ps-enable-pill ${sc.enabled ? 'is-on' : 'is-off'}" data-action="toggle-target-script-enable" data-script-id="${escapeAttr(sc.id)}">${sc.enabled ? '已开' : '停用'}</button>
                  <div class="st-ps-row-main">
                    <div class="st-ps-row-title-line"><span class="st-ps-row-title">${escapeHtml(sc.name)}</span></div>
                    <div class="st-ps-row-meta-line"><span class="st-ps-script-tag">${sc.isFolder ? '脚本夹' : '脚本'}</span><span class="st-ps-meta-tag">${escapeHtml(sc.scopeLabel)}</span><span class="st-ps-char-count">${sc.lineCount}行</span></div>
                  </div>
                  ${savedScBatch ? `<button type="button" class="st-ps-inline-unsew-btn" data-action="unstitch-preset-batch" data-batch-id="${escapeAttr(savedScBatch.batchId)}">拆回</button>` : ''}
                  <div class="st-ps-row-btns is-always">
                    <button type="button" class="st-ps-icon-act" data-action="move-draft-preset-script" data-dir="up" data-script-id="${escapeAttr(sc.id)}"><i class="fa-solid fa-arrow-up"></i></button>
                    <button type="button" class="st-ps-icon-act" data-action="move-draft-preset-script" data-dir="down" data-script-id="${escapeAttr(sc.id)}"><i class="fa-solid fa-arrow-down"></i></button>
                    <button type="button" class="st-ps-icon-act" data-action="toggle-target-script-expand" data-script-id="${escapeAttr(sc.id)}"><i class="fa-solid ${isScExpanded ? 'fa-chevron-up' : 'fa-pen-to-square'}"></i></button>
                  </div>
                </div>
                ${
                  isScExpanded
                    ? `<div class="st-ps-inline-editor">
                        <div class="st-ps-editor-row">
                          <input type="text" class="text_pole st-ps-ed-title" value="${escapeAttr(sc.name)}" data-input="edit-draft-script-name" data-script-id="${escapeAttr(sc.id)}" />
                        </div>
                        ${sc.isFolder ? `<div class="st-ps-detail-keys">脚本文件夹（共 ${sc.childCount} 项）</div>` : `<textarea class="text_pole st-ps-ed-textarea" rows="5" data-input="edit-draft-script-content" data-script-id="${escapeAttr(sc.id)}">${escapeHtml(sc.content)}</textarea>`}
                      </div>`
                    : ''
                }
              </div>`;
          })
          .join('')}
      `;
    }

    const canSave = Boolean(draft && draft.dirty);

    return `
      <div class="st-ps-pane st-ps-manage-pane">
        <div class="st-ps-pane-top">
          <div class="st-ps-bar-row st-ps-nowrap-row">
            <div class="st-ps-domain-seg">
              <button type="button" class="st-ps-domain-btn is-active" data-action="set-manage-domain" data-domain="preset">管理预设</button>
              <button type="button" class="st-ps-domain-btn" data-action="set-manage-domain" data-domain="worldbook">管理世界书</button>
            </div>
            <div style="flex:1;min-width:0;display:flex;">
              ${renderPickerTriggerHtml('target')}
            </div>
            ${
              totalUnsewBadgeCount > 0
                ? `<button type="button" class="menu_button interactable st-ps-compact-btn ${state.presetShowHistoryDrawer ? 'is-active' : ''}" data-action="toggle-preset-history-drawer">
                    <i class="fa-solid fa-clock-rotate-left"></i>
                    <span>拆回(${totalUnsewBadgeCount})</span>
                  </button>`
                : ''
            }
            ${
              draft?.dirty
                ? `<button type="button" class="menu_button interactable st-ps-compact-btn" data-action="reset-preset-draft">重置</button>`
                : ''
            }
            <button type="button" class="menu_button interactable st-ps-compact-btn" data-action="backup-base-preset">备份</button>
          </div>

          ${historyDrawerHtml}

          <div class="st-ps-bar-row">
            <input type="search" class="text_pole st-ps-search" placeholder="搜索预设条目名称、内容或输入 #行号…" value="${escapeAttr(state.manageSearch)}" data-input="manage-search" />
            <select class="text_pole st-ps-ed-select" data-change="manage-preset-filter">
              <option value="all_ordered" ${state.managePresetFilter === 'all_ordered' ? 'selected' : ''}>全部顺序槽 (${orderedItems.length})</option>
              <option value="custom_only" ${state.managePresetFilter === 'custom_only' ? 'selected' : ''}>只看自定义条目</option>
              <option value="enabled_only" ${state.managePresetFilter === 'enabled_only' ? 'selected' : ''}>仅看已启用</option>
            </select>
          </div>

          <div class="st-ps-subbar st-ps-wrap-tabs-row">
            ${
              tgtGroupModel.hasGroups && !isSearching
                ? `<button type="button" class="st-ps-picker-tab ${useGrouped ? 'is-active' : ''}" data-action="toggle-target-group-mode">
                    <i class="fa-solid fa-layer-group"></i>
                    <span>${useGrouped ? `分组(${tgtGroupModel.groupCount})` : '平铺'}</span>
                  </button>
                  ${
                    useGrouped
                      ? `<button type="button" class="st-ps-text-act" data-action="${allGroupsExpanded ? 'collapse-all-target-groups' : 'expand-all-target-groups'}">${allGroupsExpanded ? '收起全部' : '展开全部'}</button>`
                      : ''
                  }`
                : ''
            }
            <span class="st-ps-subbar-spacer"></span>
            <button type="button" class="st-ps-text-act" data-action="manage-select-all-visible">全选</button>
          </div>

          ${batchBarHtml}
        </div>

        <div class="st-ps-list" data-scroll-id="manage-list">
          ${listHtml}
        </div>

        <div class="st-ps-footer">
          <div class="st-ps-footer-single">
            <span class="st-ps-muted st-ps-desktop-only-inline">提示：按住 ⠿ 可直接拖动排序，点左侧行号可直接输入目标第几行回车秒跳</span>
            <input type="text" class="text_pole st-ps-save-input" value="${escapeAttr(state.presetNewName)}" placeholder="另存新预设名称…" data-input="preset-new-name" />
            <button type="button" class="menu_button interactable st-ps-compact-btn" data-action="download-stitched-preset" ${!draft ? 'disabled' : ''}>导出</button>
            <button type="button" class="menu_button interactable st-ps-compact-btn st-ps-saveas-btn" data-action="execute-preset-stitch" data-save-mode="save_as" ${!canSave ? 'disabled' : ''}>另存</button>
            <button type="button" class="menu_button interactable st-ps-btn-accent st-ps-save-btn" data-action="execute-preset-stitch" data-save-mode="overwrite" ${!canSave ? 'disabled' : ''}>
              <span>保存预设</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  // 世界书单独排序管理
  resetWbDraftFromHost(false);
  const draft = state.wbDraft;
  const isBlankBase = state.wbTargetName === '__NEW_BLANK__';
  const orderedItems = draft
    ? extractWorldbookInspectItems(draft.data, draft.uidOrder)
    : [];
  const visibleItems = getFilteredManageWbItems(orderedItems);
  const uidIndexMap = new Map(orderedItems.map((it, idx) => [it.uid, idx]));

  const validUidSet = new Set(orderedItems.map((x) => x.uid));
  for (const su of [...state.manageSelectedWbUids]) {
    if (!validUidSet.has(su)) state.manageSelectedWbUids.delete(su);
  }
  const selectedCount = state.manageSelectedWbUids.size;

  const batches = getWorldbookBatches(state.wbTargetName);
  const stagedGroups = getStagedWbSourceGroups();
  const stagedCount = draft ? draft.stagedMeta.size : 0;
  const totalUnsewBadgeCount =
    stagedCount + batches.reduce((acc, b) => acc + (b.uids?.length || 0), 0);
  const savedBatchByUid = new Map();
  for (const b of batches) {
    for (const u of b.uids || []) {
      const nu = Number(u);
      if (Number.isInteger(nu) && !savedBatchByUid.has(nu)) savedBatchByUid.set(nu, b);
    }
  }

  const historyDrawerHtml = state.wbShowHistoryDrawer
    ? `<div class="st-ps-drawer-box">
        <div class="st-ps-drawer-head">
          <span>拆回管理（支持拆回历史缝合批次）</span>
          <button type="button" class="st-ps-icon-act" data-action="toggle-wb-history-drawer"><i class="fa-solid fa-xmark"></i></button>
        </div>
        ${
          stagedGroups.length === 0 && batches.length === 0
            ? '<div class="st-ps-muted">当前世界书暂无缝合拆回批次</div>'
            : batches
                .map(
                  (b) => `
              <div class="st-ps-history-item">
                <div class="st-ps-history-meta">
                  <span class="st-ps-meta-tag">已保存批次</span>
                  <b>${escapeHtml(b.sourceName)}</b>
                  <span class="st-ps-meta-tag">${(b.uids || []).length}条</span>
                  <div class="st-ps-muted st-ps-ellipsis">${escapeHtml((b.itemNames || []).join(' / '))}</div>
                </div>
                <button type="button" class="menu_button interactable st-ps-compact-btn st-ps-btn-danger" data-action="unstitch-wb-batch" data-batch-id="${escapeAttr(b.batchId)}">拆回</button>
              </div>`
                )
                .join('')
        }
      </div>`
    : '';

  const batchBarHtml =
    selectedCount > 0
      ? `<div class="st-ps-batch-move-bar">
          <span class="st-ps-staged-tag">已选 ${selectedCount} 条</span>
          <span class="st-ps-muted">批量移到第</span>
          <input type="number" min="1" max="${orderedItems.length}" class="st-ps-idx-input is-batch" value="${escapeAttr(state.manageBatchTargetRow)}" data-input="manage-batch-target-row" />
          <span class="st-ps-muted">行</span>
          <button type="button" class="st-ps-beam-btn is-primary" data-action="execute-manage-batch-move">跳转</button>
          <button type="button" class="st-ps-beam-btn" data-action="execute-manage-batch-edge" data-edge="top">置顶</button>
          <button type="button" class="st-ps-beam-btn" data-action="execute-manage-batch-edge" data-edge="bottom">置底</button>
          <button type="button" class="st-ps-beam-btn" data-action="execute-manage-batch-enable" data-enable="1">全启用</button>
          <button type="button" class="st-ps-beam-btn" data-action="execute-manage-batch-enable" data-enable="0">全停用</button>
          <button type="button" class="st-ps-text-act" data-action="clear-manage-selection">取消</button>
        </div>`
      : '';

  const listHtml = !draft || orderedItems.length === 0
    ? '<div class="st-ps-empty">当前世界书暂无条目，可在上方切换其它世界书</div>'
    : visibleItems.length === 0
      ? '<div class="st-ps-empty">没有匹配的世界书条目</div>'
      : visibleItems
          .map((item) => {
            const idx = uidIndexMap.get(item.uid) ?? 0;
            const isSelected = state.manageSelectedWbUids.has(item.uid);
            const isStaged = draft.stagedMeta.has(item.uid);
            const isJustInserted = state.justInsertedWbUids.has(item.uid);
            const savedBatch = !isStaged ? savedBatchByUid.get(item.uid) : null;
            const isExpanded = state.expandedTargetWbUids.has(item.uid);
            const posText =
              item.position === 4
                ? `@D${item.depth}`
                : item.position === 7 && item.outletName
                  ? `➡️ ${item.outletName}`
                  : WB_POSITION_LABELS[item.position] || '角色前';

            return `
              <div class="st-ps-row st-ps-manage-row ${isSelected ? 'is-checked' : ''} ${isStaged ? 'is-staged' : ''} ${isJustInserted ? 'is-just-inserted' : ''}"
                   data-drag-kind="wb"
                   data-target-wb-uid="${item.uid}">
                <div class="st-ps-row-head" data-action="toggle-manage-wb-select" data-uid="${item.uid}">
                  <input type="checkbox" class="st-ps-cb st-ps-manage-cb" ${isSelected ? 'checked' : ''} tabindex="-1" title="勾选后可多条一起拖动或跳行（支持 Shift 连选）" />
                  <span class="st-ps-drag-handle" title="按住直接拖动排序（多选时整组一起拖动）"><i class="fa-solid fa-grip-vertical"></i></span>
                  <input type="number" min="1" max="${orderedItems.length}" class="st-ps-idx-input" value="${idx + 1}" data-row-jump-kind="wb" data-uid="${item.uid}" title="当前第 ${idx + 1} 行，输入目标行号回车即可秒跳" />
                  <button type="button" class="st-ps-enable-pill ${item.enabled ? 'is-on' : 'is-off'}" data-action="toggle-target-wb-enable" data-uid="${item.uid}" title="点击切换启用 / 停用">${item.enabled ? '已开' : '停用'}</button>
                  <span class="st-ps-lamp ${item.constant ? 'is-const' : 'is-key'} interactable" data-action="toggle-target-wb-lamp" data-uid="${item.uid}" title="点击切换常驻蓝灯 / 关键词绿灯"></span>
                  <div class="st-ps-row-main">
                    <div class="st-ps-row-title-line">
                      <span class="st-ps-row-title" title="${escapeAttr(item.title)}">${escapeHtml(item.title)}</span>
                    </div>
                    <div class="st-ps-row-meta-line">
                      <span class="st-ps-meta-tag">${escapeHtml(posText)}</span>
                      <label class="st-ps-order-chip" title="酒馆原生 Order 权重数字（默认越小越先发给 AI，直接输入回车自动归位）">
                        <span>Order</span>
                        <input type="number" class="st-ps-order-input" value="${item.order}" data-order-uid="${item.uid}" />
                      </label>
                      ${item.keys.length ? `<span class="st-ps-meta-tag is-dim st-ps-ellipsis" style="max-width:180px;" title="触发词：${escapeAttr(item.keys.join(', '))}">${escapeHtml(item.keys.slice(0, 3).join(', '))}</span>` : ''}
                      <span class="st-ps-char-count">${item.charCount}字</span>
                    </div>
                  </div>
                  ${
                    savedBatch
                      ? `<button type="button" class="st-ps-inline-unsew-btn" data-action="unstitch-wb-batch" data-batch-id="${escapeAttr(savedBatch.batchId)}">拆回</button>`
                      : ''
                  }
                  <div class="st-ps-row-btns is-always">
                    <button type="button" class="st-ps-icon-act st-ps-desktop-only-inline" data-action="move-wb-item-edge" data-edge="top" data-uid="${item.uid}" title="移到最顶部"><i class="fa-solid fa-angles-up"></i></button>
                    <button type="button" class="st-ps-icon-act" data-action="move-draft-wb-item" data-dir="up" data-uid="${item.uid}" title="上移一行"><i class="fa-solid fa-arrow-up"></i></button>
                    <button type="button" class="st-ps-icon-act" data-action="move-draft-wb-item" data-dir="down" data-uid="${item.uid}" title="下移一行"><i class="fa-solid fa-arrow-down"></i></button>
                    <button type="button" class="st-ps-icon-act st-ps-desktop-only-inline" data-action="move-wb-item-edge" data-edge="bottom" data-uid="${item.uid}" title="移到最末尾"><i class="fa-solid fa-angles-down"></i></button>
                    <button type="button" class="st-ps-icon-act" data-action="toggle-target-wb-expand" data-uid="${item.uid}" title="展开编辑"><i class="fa-solid ${isExpanded ? 'fa-chevron-up' : 'fa-pen-to-square'}"></i></button>
                    <button type="button" class="st-ps-icon-act is-del" data-action="delete-draft-wb-item" data-uid="${item.uid}" title="删除此条"><i class="fa-solid fa-xmark"></i></button>
                  </div>
                </div>
                ${
                  isExpanded
                    ? `<div class="st-ps-inline-editor">
                        <div class="st-ps-editor-row">
                          <input type="text" class="text_pole st-ps-ed-title" placeholder="条目标题" value="${escapeAttr(item.comment)}" data-input="edit-draft-wb-comment" data-uid="${item.uid}" />
                          <input type="text" class="text_pole st-ps-ed-title" placeholder="触发关键词（逗号分隔）" value="${escapeAttr(item.keys.join(', '))}" data-input="edit-draft-wb-keys" data-uid="${item.uid}" />
                          <select class="text_pole st-ps-ed-select" data-change="edit-draft-wb-pos" data-uid="${item.uid}">
                            <option value="0" ${item.position === 0 ? 'selected' : ''}>角色前</option>
                            <option value="1" ${item.position === 1 ? 'selected' : ''}>角色后</option>
                            <option value="2" ${item.position === 2 ? 'selected' : ''}>注释前</option>
                            <option value="3" ${item.position === 3 ? 'selected' : ''}>注释后</option>
                            <option value="4" ${item.position === 4 ? 'selected' : ''}>@D 深度</option>
                            <option value="5" ${item.position === 5 ? 'selected' : ''}>示例前</option>
                            <option value="6" ${item.position === 6 ? 'selected' : ''}>示例后</option>
                            <option value="7" ${item.position === 7 ? 'selected' : ''}>➡️ 锚点 (Outlet)</option>
                          </select>
                          ${
                            item.position === 4
                              ? `<input type="number" min="0" max="99" class="text_pole st-ps-ed-depth" value="${item.depth}" data-input="edit-draft-wb-depth" data-uid="${item.uid}" />`
                              : item.position === 7
                                ? `<input type="text" class="text_pole st-ps-ed-title" placeholder="锚点名 (对应 {{outlet::名}})" value="${escapeAttr(item.outletName || '')}" data-input="edit-draft-wb-outlet" data-uid="${item.uid}" />`
                                : ''
                          }
                        </div>
                        <textarea class="text_pole st-ps-ed-textarea" rows="5" data-input="edit-draft-wb-content" data-uid="${item.uid}">${escapeHtml(item.content)}</textarea>
                      </div>`
                    : ''
                }
              </div>
            `;
          })
          .join('');

  const canSave = Boolean(draft && draft.dirty);

  return `
    <div class="st-ps-pane st-ps-manage-pane">
      <div class="st-ps-pane-top">
        <div class="st-ps-bar-row st-ps-nowrap-row">
          <div class="st-ps-domain-seg">
            <button type="button" class="st-ps-domain-btn" data-action="set-manage-domain" data-domain="preset">管理预设</button>
            <button type="button" class="st-ps-domain-btn is-active" data-action="set-manage-domain" data-domain="worldbook">管理世界书</button>
          </div>
          <div style="flex:1;min-width:0;display:flex;">
            ${renderPickerTriggerHtml('target')}
          </div>
          ${
            totalUnsewBadgeCount > 0
              ? `<button type="button" class="menu_button interactable st-ps-compact-btn ${state.wbShowHistoryDrawer ? 'is-active' : ''}" data-action="toggle-wb-history-drawer">
                  <i class="fa-solid fa-clock-rotate-left"></i>
                  <span>拆回(${totalUnsewBadgeCount})</span>
                </button>`
              : ''
          }
          ${
            draft?.dirty
              ? `<button type="button" class="menu_button interactable st-ps-compact-btn" data-action="reset-wb-draft">重置</button>`
              : ''
          }
          ${
            isBlankBase
              ? ''
              : `<button type="button" class="menu_button interactable st-ps-compact-btn" data-action="backup-base-wb">备份</button>`
          }
        </div>

        ${historyDrawerHtml}

        <div class="st-ps-bar-row">
          <input type="search" class="text_pole st-ps-search" placeholder="搜索世界书标题、触发词、内容或 #行号…" value="${escapeAttr(state.manageSearch)}" data-input="manage-search" />
          <select class="text_pole st-ps-ed-select" data-change="manage-wb-filter">
            <option value="all" ${state.manageWbFilter === 'all' ? 'selected' : ''}>全部条目 (${orderedItems.length})</option>
            <option value="constant" ${state.manageWbFilter === 'constant' ? 'selected' : ''}>常驻蓝灯</option>
            <option value="keyword" ${state.manageWbFilter === 'keyword' ? 'selected' : ''}>关键词绿灯</option>
            <option value="enabled" ${state.manageWbFilter === 'enabled' ? 'selected' : ''}>仅已启用</option>
          </select>
        </div>

        <div class="st-ps-subbar st-ps-wrap-tabs-row">
          <label class="st-ps-inline-opt-label" title="拖动或输入 #行号 调位置时，自动按 10, 20, 30… 重算 Order；关闭后调行号仅改酒馆「自定义」排序 displayIndex">
            <input type="checkbox" class="st-ps-cb" ${state.wbAutoSyncOrderOnMove ? 'checked' : ''} data-change="toggle-wb-auto-sync-order" />
            <span>移位同步Order</span>
          </label>
          <button type="button" class="st-ps-picker-tab ${state.wbOrderSortDir === 'asc' ? 'is-active' : ''}" data-action="sort-wb-by-order" data-dir="asc" title="按 Order 从小到大排（AI 从上到下真实阅读顺序）">Order ↗</button>
          <button type="button" class="st-ps-picker-tab ${state.wbOrderSortDir === 'desc' ? 'is-active' : ''}" data-action="sort-wb-by-order" data-dir="desc" title="按 Order 从大到小排">Order ↘</button>
          <button type="button" class="st-ps-text-act" data-action="renumber-wb-orders" title="将当前从上到下顺序重新编号为 10, 20, 30…">一键顺排Order</button>
          <span class="st-ps-subbar-spacer"></span>
          <button type="button" class="st-ps-text-act" data-action="manage-select-all-visible">全选</button>
        </div>

        ${batchBarHtml}
      </div>

      <div class="st-ps-list" data-scroll-id="manage-list">
        ${listHtml}
      </div>

      <div class="st-ps-footer">
        <div class="st-ps-footer-single">
          <span class="st-ps-muted st-ps-desktop-only-inline">提示：保存自动同步酒馆「自定义排序」与实际 Order 顺序，不分页可整本自由拖拽或输行号秒跳</span>
          <input type="text" class="text_pole st-ps-save-input" value="${escapeAttr(state.wbNewName)}" placeholder="${isBlankBase ? '新建世界书名…' : '另存新世界书名…'}" data-input="wb-new-name" />
          <button type="button" class="menu_button interactable st-ps-compact-btn" data-action="download-stitched-wb" ${!draft ? 'disabled' : ''}>导出</button>
          ${
            isBlankBase
              ? ''
              : `<button type="button" class="menu_button interactable st-ps-compact-btn st-ps-saveas-btn" data-action="execute-wb-stitch" data-save-mode="save_as" ${!canSave ? 'disabled' : ''}>另存</button>`
          }
          <button type="button" class="menu_button interactable st-ps-btn-accent st-ps-save-btn" data-action="execute-wb-stitch" data-save-mode="${isBlankBase ? 'save_as' : 'overwrite'}" ${!canSave ? 'disabled' : ''}>
            <span>${isBlankBase ? '保存新世界书' : '保存世界书'}</span>
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderWorkbenchModal() {
  const modal = document.getElementById('st_ps_workbench_modal');
  if (!modal) return;

  const savedScrolls = new Map();
  modal.querySelectorAll('[data-scroll-id]').forEach((el) => {
    savedScrolls.set(el.getAttribute('data-scroll-id'), el.scrollTop);
  });

  syncDefaultSelections();

  const isManageView = state.workspaceView === 'manage';

  const activeSelectedCount = isUsingPresetSource()
    ? getCheckedPresetModulesInOrder().length +
      (isUsingPresetTarget()
        ? getCheckedPresetRegexesInOrder().length +
          getCheckedPresetScriptsInOrder().length
        : 0)
    : getCheckedWorldbookEntriesInOrder().length;

  let leftHtml = '';
  let rightHtml = '';
  let manageHtml = '';

  if (isManageView) {
    manageHtml = renderStandaloneManagePaneHtml();
  } else if (state.mode === 'preset') {
    leftHtml = renderPresetSourcePaneHtml();
    rightHtml = renderPresetTargetPaneHtml({ fromWorldbookConvert: false });
  } else if (state.mode === 'worldbook') {
    leftHtml = renderWorldbookSourcePaneHtml();
    rightHtml = renderWorldbookTargetPaneHtml({ fromPresetConvert: false });
  } else if (state.convertDir === 'preset_to_wb') {
    leftHtml = renderPresetSourcePaneHtml();
    rightHtml = renderWorldbookTargetPaneHtml({ fromPresetConvert: true });
  } else {
    leftHtml = renderWorldbookSourcePaneHtml();
    rightHtml = renderPresetTargetPaneHtml({ fromWorldbookConvert: true });
  }

  const updateBannerHtml =
    state.updateAvailable && !state.updateDismissedThisSession
      ? `
      <div class="st-ps-update-bar">
        <span>检测到新版本可用，支持一键更新并刷新缓存</span>
        <div class="st-ps-update-acts">
          <button type="button" class="menu_button interactable st-ps-compact-btn st-ps-btn-accent" data-action="perform-self-update" ${state.isUpdatingExtension ? 'disabled' : ''}>
            ${state.isUpdatingExtension ? '正在更新…' : '立即更新'}
          </button>
          <button type="button" class="st-ps-link-btn" data-action="dismiss-update-banner">忽略</button>
        </div>
      </div>`
      : '';

  const draftDirtyCount = isUsingPresetTarget()
    ? (state.presetDraft?.stagedMeta?.size || 0) +
      (state.presetDraft?.stagedRegexMeta?.size || 0) +
      (state.presetDraft?.stagedScriptMeta?.size || 0)
    : state.wbDraft?.stagedMeta?.size || 0;

  const usingPresetSrc = isUsingPresetSource();
  const usingPresetTgt = isUsingPresetTarget();
  const autoFlowLabel = isManageView
    ? state.manageDomain === 'preset'
      ? '单独管理预设'
      : '单独管理世界书'
    : `${usingPresetSrc ? '预设' : '世界书'} → ${usingPresetTgt ? '预设' : '世界书'}`;

  modal.innerHTML = `
    <div class="st-ps-backdrop" data-action="backdrop-close">
      <div class="st-ps-window" role="dialog" aria-modal="true" aria-label="预设与世界书缝合管理">
        <div class="st-ps-header">
          <div class="st-ps-title">
            <i class="fa-solid fa-scissors"></i>
            <span>预设与世界书缝合管理</span>
            <span class="st-ps-ver">v${CURRENT_EXT_VERSION}</span>
            <span class="st-ps-auto-mode-badge">${escapeHtml(autoFlowLabel)}</span>
          </div>

          <div class="st-ps-header-center">
            <div class="st-ps-nav">
              <button type="button" class="st-ps-nav-btn ${!isManageView ? 'is-active' : ''}" data-action="set-workspace-view" data-view="stitch">双栏缝合</button>
              <button type="button" class="st-ps-nav-btn ${isManageView ? 'is-active' : ''}" data-action="set-workspace-view" data-view="manage">单独排序管理</button>
            </div>
          </div>

          <div class="st-ps-header-right">
            <button type="button" class="menu_button interactable st-ps-head-refresh-btn" data-action="refresh-host-lists" title="从酒馆重新同步最新预设与世界书条目">
              <i class="fa-solid fa-rotate"></i>
              <span>刷新</span>
            </button>
            <button type="button" class="menu_button interactable st-ps-head-icon" data-action="close-workbench" title="关闭">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>

        ${updateBannerHtml}

        ${
          isManageView
            ? `<div class="st-ps-manage-wrap">${manageHtml}</div>`
            : `
              <div class="st-ps-mobile-stitch-subhead">
                <div class="st-ps-mobile-pair-bar">
                  ${renderPickerTriggerHtml('source', { compactMobile: true })}
                  <span class="st-ps-pair-arrow">→</span>
                  ${renderPickerTriggerHtml('target', { compactMobile: true })}
                </div>
              </div>
              <div class="st-ps-mobile-tabs">
                <button type="button" class="st-ps-mob-tab ${state.mobilePane === 'left' ? 'is-active' : ''}" data-action="set-mobile-pane" data-pane="left">
                  ① 挑 A 的条目${activeSelectedCount ? ` (已选 ${activeSelectedCount})` : ''}
                </button>
                <button type="button" class="st-ps-mob-tab ${state.mobilePane === 'right' ? 'is-active' : ''}" data-action="set-mobile-pane" data-pane="right">
                  ② 排 B 的位置与保存${draftDirtyCount ? ` (+${draftDirtyCount})` : ''}
                </button>
              </div>
              <div class="st-ps-body" data-mobile-pane="${escapeAttr(state.mobilePane)}">
                <div class="st-ps-col st-ps-col-left">${leftHtml}</div>
                <div class="st-ps-col st-ps-col-right">${rightHtml}</div>
              </div>
            `
        }

        ${renderResourcePickerPopoverHtml()}
        ${renderInsertPositionPickerPopoverHtml()}

        <input id="st_ps_hidden_file_input" type="file" accept=".json,.png,application/json,image/png" multiple hidden />
      </div>
    </div>
  `;

  modal.querySelectorAll('[data-scroll-id]').forEach((el) => {
    const key = el.getAttribute('data-scroll-id');
    if (savedScrolls.has(key)) {
      el.scrollTop = savedScrolls.get(key);
    }
  });

  if (state.pendingScrollToInserted) {
    state.pendingScrollToInserted = false;
    const listSelector = isManageView
      ? '[data-scroll-id="manage-list"]'
      : isUsingPresetTarget()
        ? '[data-scroll-id="right-preset"]'
        : '[data-scroll-id="right-wb"]';
    const rightList = modal.querySelector(listSelector);
    const firstInsertedRow = rightList?.querySelector('.is-just-inserted');
    if (rightList && firstInsertedRow) {
      const listRect = rightList.getBoundingClientRect();
      const rowRect = firstInsertedRow.getBoundingClientRect();
      const deltaTop =
        rowRect.top -
        listRect.top -
        Math.max(24, (listRect.height - rowRect.height) / 2);
      rightList.scrollTop = Math.max(0, rightList.scrollTop + deltaTop);
    }
  }
}

/* ============================================================================
 * 业务动作执行：分步插入草稿、一次性保存、一键按来源拆回
 * ========================================================================== */

async function openWorkbenchModal(initialMode = null) {
  if (initialMode === 'manage' || initialMode === 'manage_preset') {
    state.workspaceView = 'manage';
    state.manageDomain = 'preset';
  } else if (initialMode === 'manage_wb') {
    state.workspaceView = 'manage';
    state.manageDomain = 'worldbook';
  } else if (initialMode && ['preset', 'worldbook', 'convert'].includes(initialMode)) {
    state.workspaceView = 'stitch';
    state.mode = initialMode;
  } else if (!state.modalOpen) {
    const savedView = getSettings().lastWorkspaceView;
    if (savedView === 'manage' || savedView === 'stitch') {
      state.workspaceView = savedView;
    }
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

  // 打开工作台时：若有真实 PresetManager，清空旧会话预设缓存并优先同步酒馆当前实时状态，确保绝不读回刚导入时的旧配置
  if (getOpenAiPresetManager()) {
    state.loadedHostPresets.clear();
  }
  syncLiveActivePresetFromHostPanel();
  syncDefaultSelections();
  if (!state.presetDraft?.dirty) {
    resetPresetDraftFromHost(true);
  } else {
    reconcilePresetDraftWithLiveHost();
  }
  renderWorkbenchModal();

  await ensureActiveResourcesHydrated({ forceRefreshWorldbooks: true });
  if (!state.presetDraft?.dirty) {
    resetPresetDraftFromHost(true);
  } else {
    reconcilePresetDraftWithLiveHost();
  }
  if (!state.wbDraft?.dirty) {
    resetWbDraftFromHost(true);
  } else {
    reconcileWbDraftWithLiveHost();
  }
  renderWorkbenchModal();
}

function cleanupPointerDragState() {
  if (!state.pointerDrag) return;
  if (state.pointerDrag.rafId) {
    cancelAnimationFrame(state.pointerDrag.rafId);
  }
  state.pointerDrag.ghostEl?.remove?.();
  state.pointerDrag = null;
}

function closeWorkbenchModal() {
  cleanupPointerDragState();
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
      const isPng =
        String(file.name || '').toLowerCase().endsWith('.png') ||
        String(file.type || '').toLowerCase() === 'image/png';
      const text = isPng
        ? extractJsonTextFromPngBuffer(await file.arrayBuffer())
        : await file.text();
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

  const curTgtDomain = isUsingPresetTarget() ? 'preset' : 'worldbook';
  if (loadedPresetId && (expectedKind === 'preset' || !loadedWbId)) {
    state.presetSourceType = 'external';
    state.presetSourceKey = loadedPresetId;
    state.presetSourceFilter = 'custom';
    state.selectedPresetItemIds.clear();
    state.selectedPresetRegexIds.clear();
    state.selectedPresetScriptIds.clear();
    applySourceTargetDomainPair('preset', curTgtDomain);
  } else if (loadedWbId) {
    state.wbSourceType = 'external';
    state.wbSourceKey = loadedWbId;
    state.selectedWbItemUids.clear();
    applySourceTargetDomainPair('worldbook', curTgtDomain);
  }

  await ensureActiveResourcesHydrated();
  renderWorkbenchModal();
}

function preparePresetModulesWithMacroMode(rawModules, srcData, targetData, macroMode = 'unwrap') {
  if (!Array.isArray(rawModules) || rawModules.length === 0 || !srcData) {
    return { finalModules: rawModules || [], unwrappedCount: 0, bundledChainCount: 0 };
  }
  const allSourcePromptItems = extractPresetInspectItems(srcData);
  const macroDiag = findMacroChainDiagnosisForInsert(
    rawModules,
    allSourcePromptItems,
    targetData
  );
  if (macroDiag.isolatedWrapperItems.length === 0) {
    return { finalModules: rawModules, unwrappedCount: 0, bundledChainCount: 0 };
  }

  if (macroMode === 'unwrap') {
    const isolatedIds = new Set(
      macroDiag.isolatedWrapperItems.map((x) => x.item?.identifier || x.identifier)
    );
    let unwrappedCount = 0;
    const finalModules = rawModules.map((m) => {
      if (!isolatedIds.has(m.identifier)) return m;
      unwrappedCount += 1;
      return {
        ...m,
        content: unwrapSetvarContent(m.content),
      };
    });
    return { finalModules, unwrappedCount, bundledChainCount: 0 };
  }

  if (macroMode === 'bundle_chain' && macroDiag.companionChainItems.length > 0) {
    const wantedIds = new Set(rawModules.map((m) => m.identifier));
    for (const c of macroDiag.companionChainItems) {
      wantedIds.add(c.identifier);
    }
    const orderedCombined = allSourcePromptItems.filter(
      (it) => !it.isPureMarker && wantedIds.has(it.identifier)
    );
    return {
      finalModules: orderedCombined.length > 0 ? orderedCombined : rawModules,
      unwrappedCount: 0,
      bundledChainCount: macroDiag.companionChainItems.length,
    };
  }

  return { finalModules: rawModules, unwrappedCount: 0, bundledChainCount: 0 };
}

function stageCheckedItemsIntoTargetPreset({ fromWorldbook = false } = {}) {
  resetPresetDraftFromHost(false);
  const srcData = !fromWorldbook ? getActivePresetSourceData() : null;
  const rawModules = fromWorldbook
    ? convertWorldbookEntriesToPresetModules(getCheckedWorldbookEntriesInOrder(), {
        positionMode: state.convToPresetPositionMode,
        customDepth: state.convToPresetDepth,
      })
    : getCheckedPresetModulesInOrder();

  const { finalModules: modules } = !fromWorldbook
    ? preparePresetModulesWithMacroMode(
        rawModules,
        srcData,
        state.presetDraft?.data,
        state.insertPickerMacroMode || 'unwrap'
      )
    : { finalModules: rawModules };

  const checkedRegexes = fromWorldbook ? [] : getCheckedPresetRegexesInOrder();
  const checkedScripts = fromWorldbook ? [] : getCheckedPresetScriptsInOrder();
  if (
    modules.length === 0 &&
    checkedRegexes.length === 0 &&
    checkedScripts.length === 0
  ) {
    return 0;
  }

  const sourceTitle = fromWorldbook
    ? getActiveWorldbookSourceTitle() || '世界书互转'
    : getActivePresetSourceTitle() || '外部预设';

  const created =
    modules.length > 0
      ? insertModulesIntoPresetDraft(modules, {
          sourceName: sourceTitle,
          sourceKind: fromWorldbook ? 'worldbook_convert' : 'preset',
          groupNameMap: !fromWorldbook
            ? resolvePromptGroupNameMapForPreset(srcData)
            : null,
          syncPromptGroups: Boolean(
            !fromWorldbook && state.insertPickerSyncPromptGroups
          ),
        })
      : [];

  const createdRx =
    checkedRegexes.length > 0
      ? insertRegexScriptsIntoPresetDraft(checkedRegexes, {
          sourceName: sourceTitle,
          sourceKind: 'preset_regex',
        })
      : [];

  const createdSc =
    checkedScripts.length > 0
      ? insertHelperScriptsIntoPresetDraft(checkedScripts, {
          sourceName: sourceTitle,
          sourceKind: 'preset_script',
          sourceVariables: extractPresetHelperVariablesObject(srcData),
          syncVariables: state.insertPickerSyncScriptVars,
        })
      : [];

  state.justInsertedPresetIds = new Set(created);
  state.justInsertedRegexIds = new Set(createdRx);
  state.justInsertedScriptIds = new Set(createdSc);
  state.pendingScrollToInserted =
    created.length + createdRx.length + createdSc.length > 0;
  state.mobilePane = 'right';

  if (fromWorldbook) state.selectedWbItemUids.clear();
  else {
    state.selectedPresetItemIds.clear();
    state.selectedPresetRegexIds.clear();
    state.selectedPresetScriptIds.clear();
  }

  return created.length + createdRx.length + createdSc.length;
}

function stageCheckedItemsIntoTargetWb({ fromPreset = false } = {}) {
  const entries = fromPreset
    ? convertPresetModulesToWorldbookEntries(getCheckedPresetModulesInOrder(), {
        triggerMode: state.convToWbTriggerMode,
        defaultKeyword: state.convToWbDefaultKey,
        positionMode: state.convToWbPositionMode,
        customDepth: state.convToWbDepth,
      })
    : getCheckedWorldbookEntriesInOrder();

  if (entries.length === 0) return { count: 0, skippedCount: 0, overwrittenCount: 0 };

  const sourceTitle = fromPreset
    ? `${getActivePresetSourceTitle() || '预设'} (预设转入)`
    : getActiveWorldbookSourceTitle() || '外部世界书';

  const res = insertEntriesIntoWbDraft(entries, {
    sourceName: sourceTitle,
    sourceKind: fromPreset ? 'preset_convert' : 'worldbook',
  });

  state.justInsertedWbUids = new Set(res.createdUids);
  state.pendingScrollToInserted = res.createdUids.length > 0;
  state.mobilePane = 'right';

  if (fromPreset) state.selectedPresetItemIds.clear();
  else state.selectedWbItemUids.clear();

  return {
    count: res.createdUids.length,
    skippedCount: res.skippedCount,
    overwrittenCount: res.overwrittenCount,
  };
}

function openOrExecuteInsertPositionPicker(pendingSpec) {
  state.insertPickerPending = pendingSpec;
  const pendingItems = getPendingItemsForInsertPicker();
  const isCheckedPresetFlow =
    isUsingPresetSource() && isUsingPresetTarget() && pendingSpec?.mode === 'checked';
  const checkedRegexes = isCheckedPresetFlow
    ? getCheckedPresetRegexesInOrder()
    : [];
  const checkedScripts = isCheckedPresetFlow
    ? getCheckedPresetScriptsInOrder()
    : [];

  // 若用户仅勾选了预设正则或预设脚本（未勾选提示词条目），无需询问提示词插入顺序，直接缝入 B 对应分区并自动定位
  if (
    pendingItems.length === 0 &&
    (checkedRegexes.length > 0 || checkedScripts.length > 0)
  ) {
    state.insertPickerPending = null;
    const srcData = getActivePresetSourceData();
    const sourceTitle = getActivePresetSourceTitle() || '外部预设';
    const createdRx =
      checkedRegexes.length > 0
        ? insertRegexScriptsIntoPresetDraft(checkedRegexes, {
            sourceName: sourceTitle,
            sourceKind: 'preset_regex',
          })
        : [];
    const createdSc =
      checkedScripts.length > 0
        ? insertHelperScriptsIntoPresetDraft(checkedScripts, {
            sourceName: sourceTitle,
            sourceKind: 'preset_script',
            sourceVariables: extractPresetHelperVariablesObject(srcData),
            syncVariables: state.insertPickerSyncScriptVars,
          })
        : [];
    state.selectedPresetRegexIds.clear();
    state.selectedPresetScriptIds.clear();
    state.justInsertedPresetIds.clear();
    state.justInsertedRegexIds = new Set(createdRx);
    state.justInsertedScriptIds = new Set(createdSc);
    state.mobilePane = 'right';
    state.pendingScrollToInserted = createdRx.length + createdSc.length > 0;
    renderWorkbenchModal();
    const parts = [];
    if (createdRx.length > 0) parts.push(`${createdRx.length} 条预设正则`);
    if (createdSc.length > 0) parts.push(`${createdSc.length} 条预设脚本`);
    if (parts.length > 0) {
      notifyToast('success', `已将 ${parts.join('、')} 放进 B`);
    }
    return;
  }

  if (pendingItems.length === 0) {
    state.insertPickerPending = null;
    notifyToast('warning', '请先勾选要放进 B 的条目、预设正则或预设脚本');
    return;
  }

  // 若目标 B 是空白世界书（当前没有任何条目可选前后），直接放进去并跳到 B
  if (!isUsingPresetTarget()) {
    resetWbDraftFromHost(false);
    const ordered = state.wbDraft
      ? extractWorldbookInspectItems(state.wbDraft.data, state.wbDraft.uidOrder)
      : [];
    if (ordered.length === 0) {
      executeInsertAtPickedPosition('__BOTTOM__', 'after');
      return;
    }
  }

  state.insertPickerOpen = true;
  state.insertPickerSearch = '';
  state.insertPickerMacroMode = 'unwrap';
  const initialCompanions = getPendingCompanionRegexesForInsertPicker(pendingItems);
  state.insertPickerSelectedRegexIds = new Set(initialCompanions.map((r) => r.id));
  state.insertPickerSelectedScriptIds = new Set(
    isUsingPresetSource() && isUsingPresetTarget()
      ? getCheckedPresetScriptsInOrder().map((s) => s.id)
      : []
  );
  renderWorkbenchModal();
  const modal = document.getElementById('st_ps_workbench_modal');
  const searchInput = modal?.querySelector('[data-input="insert-pos-picker-search"]');
  searchInput?.focus();
}

function executeInsertAtPickedPosition(targetVal, posVal) {
  const pendingItems = getPendingItemsForInsertPicker();
  if (pendingItems.length === 0) {
    state.insertPickerOpen = false;
    state.insertPickerPending = null;
    renderWorkbenchModal();
    return;
  }

  const usingPresetSrc = isUsingPresetSource();
  const usingPresetTgt = isUsingPresetTarget();
  const pendingMode = state.insertPickerPending?.mode || 'checked';
  let posDesc = '';
  let insertedCount = 0;
  let insertedRegexCount = 0;
  let insertedScriptCount = 0;
  let unwrappedMacroCount = 0;

  if (usingPresetTgt) {
    resetPresetDraftFromHost(false);
    const srcData = usingPresetSrc ? getActivePresetSourceData() : null;
    const orderedBefore = state.presetDraft
      ? extractPresetInspectItems(state.presetDraft.data).filter((x) => x.inOrder)
      : [];
    const anchorItem = orderedBefore.find((x) => x.identifier === targetVal);
    if (targetVal === '__TOP__') posDesc = '列表最顶部';
    else if (targetVal === '__BOTTOM__') posDesc = '列表最末尾';
    else {
      const title = anchorItem ? anchorItem.slotLabel || anchorItem.name : targetVal;
      posDesc = `在「${title}」${posVal === 'before' ? '之前' : '之后'}`;
    }

    state.presetAnchorTargetId = targetVal || 'chatHistory';
    state.presetAnchorPos = posVal === 'after' ? 'after' : 'before';

    let modules = [];
    if (usingPresetSrc) {
      const prep = preparePresetModulesWithMacroMode(
        pendingItems,
        srcData,
        state.presetDraft?.data,
        state.insertPickerMacroMode || 'unwrap'
      );
      modules = prep.finalModules;
      unwrappedMacroCount = prep.unwrappedCount;
    } else {
      modules = convertWorldbookEntriesToPresetModules(pendingItems, {
        positionMode: state.convToPresetPositionMode,
        customDepth: state.convToPresetDepth,
      });
    }

    const sourceTitle = usingPresetSrc
      ? getActivePresetSourceTitle() || '外部预设'
      : getActiveWorldbookSourceTitle() || '世界书互转';

    const createdIds = insertModulesIntoPresetDraft(modules, {
      sourceName: sourceTitle,
      sourceKind: usingPresetSrc ? 'preset' : 'worldbook_convert',
      groupNameMap: usingPresetSrc ? resolvePromptGroupNameMapForPreset(srcData) : null,
      syncPromptGroups: Boolean(usingPresetSrc && state.insertPickerSyncPromptGroups),
    });
    insertedCount = createdIds.length;
    state.justInsertedPresetIds = new Set(createdIds);

    // 按用户在弹窗中具体勾选的预设正则列表逐条缝入目标预设 B
    const allSourceRegexes = usingPresetSrc
      ? extractPresetRegexInspectItems(srcData)
      : [];
    const chosenRegexes = allSourceRegexes.filter((r) =>
      state.insertPickerSelectedRegexIds.has(r.id)
    );
    if (chosenRegexes.length > 0) {
      const createdRxIds = insertRegexScriptsIntoPresetDraft(chosenRegexes, {
        sourceName: sourceTitle,
        sourceKind: 'preset_regex',
      });
      insertedRegexCount = createdRxIds.length;
      state.justInsertedRegexIds = new Set(createdRxIds);
    } else {
      state.justInsertedRegexIds.clear();
    }

    // 按用户在弹窗中勾选的预设绑定脚本缝入目标预设 B
    const allSourceScripts = usingPresetSrc
      ? extractPresetHelperScriptInspectItems(srcData)
      : [];
    const chosenScripts = allSourceScripts.filter((s) =>
      state.insertPickerSelectedScriptIds.has(s.id)
    );
    if (chosenScripts.length > 0) {
      const createdScIds = insertHelperScriptsIntoPresetDraft(chosenScripts, {
        sourceName: sourceTitle,
        sourceKind: 'preset_script',
        sourceVariables: extractPresetHelperVariablesObject(srcData),
        syncVariables: state.insertPickerSyncScriptVars,
      });
      insertedScriptCount = createdScIds.length;
      state.justInsertedScriptIds = new Set(createdScIds);
    } else {
      state.justInsertedScriptIds.clear();
    }
  } else {
    resetWbDraftFromHost(false);
    const orderedBefore = state.wbDraft
      ? extractWorldbookInspectItems(state.wbDraft.data, state.wbDraft.uidOrder)
      : [];
    if (orderedBefore.length === 0) {
      posDesc = '空白世界书起始处';
      state.wbAnchorTargetUid = '__BOTTOM__';
      state.wbAnchorPos = 'after';
    } else if (targetVal === '__TOP__') {
      posDesc = '列表最顶部';
      state.wbAnchorTargetUid = '__TOP__';
      state.wbAnchorPos = 'before';
    } else if (targetVal === '__BOTTOM__') {
      posDesc = '列表最末尾';
      state.wbAnchorTargetUid = '__BOTTOM__';
      state.wbAnchorPos = 'after';
    } else {
      const numUid = Number(targetVal);
      const anchorItem = orderedBefore.find((x) => x.uid === numUid);
      const title = anchorItem ? anchorItem.title : `#${targetVal}`;
      posDesc = `在「${title}」${posVal === 'before' ? '之前' : '之后'}`;
      state.wbAnchorTargetUid = Number.isInteger(numUid) ? numUid : '__BOTTOM__';
      state.wbAnchorPos = posVal === 'before' ? 'before' : 'after';
    }

    const srcData = usingPresetSrc ? getActivePresetSourceData() : null;
    const preparedItems = usingPresetSrc
      ? preparePresetModulesWithMacroMode(pendingItems, srcData, null, 'unwrap')
          .finalModules
      : pendingItems;

    const entries = !usingPresetSrc
      ? preparedItems
      : convertPresetModulesToWorldbookEntries(preparedItems, {
          triggerMode: state.convToWbTriggerMode,
          defaultKeyword: state.convToWbDefaultKey,
          positionMode: state.convToWbPositionMode,
          customDepth: state.convToWbDepth,
        });
    const sourceTitle = !usingPresetSrc
      ? getActiveWorldbookSourceTitle() || '外部世界书'
      : `${getActivePresetSourceTitle() || '预设'} (预设转入)`;

    const res = insertEntriesIntoWbDraft(entries, {
      sourceName: sourceTitle,
      sourceKind: !usingPresetSrc ? 'worldbook' : 'preset_convert',
    });
    insertedCount = res.createdUids.length;
    state.justInsertedWbUids = new Set(res.createdUids);
  }

  if (pendingMode === 'checked') {
    if (usingPresetSrc) {
      state.selectedPresetItemIds.clear();
      for (const rxId of state.insertPickerSelectedRegexIds) {
        state.selectedPresetRegexIds.delete(rxId);
      }
      for (const scId of state.insertPickerSelectedScriptIds) {
        state.selectedPresetScriptIds.delete(scId);
      }
    } else {
      state.selectedWbItemUids.clear();
    }
  } else if (pendingMode === 'single') {
    if (usingPresetSrc && state.insertPickerPending?.itemId) {
      state.selectedPresetItemIds.delete(state.insertPickerPending.itemId);
    } else if (!usingPresetSrc && Number.isInteger(state.insertPickerPending?.uid)) {
      state.selectedWbItemUids.delete(state.insertPickerPending.uid);
    }
  } else if (pendingMode === 'group' && Array.isArray(state.insertPickerPending?.itemIds)) {
    for (const gid of state.insertPickerPending.itemIds) {
      state.selectedPresetItemIds.delete(gid);
    }
  }

  state.insertPickerOpen = false;
  state.insertPickerPending = null;
  state.mobilePane = 'right';
  state.pendingScrollToInserted =
    insertedCount + insertedRegexCount + insertedScriptCount > 0;
  renderWorkbenchModal();

  if (insertedCount > 0 || insertedRegexCount > 0 || insertedScriptCount > 0) {
    const extraParts = [];
    if (unwrappedMacroCount > 0) extraParts.push(`已自动剥壳 ${unwrappedMacroCount} 条`);
    if (insertedRegexCount > 0) extraParts.push(`含 ${insertedRegexCount} 条预设正则`);
    if (insertedScriptCount > 0) extraParts.push(`含 ${insertedScriptCount} 条预设脚本`);
    const extraSuffix = extraParts.length > 0 ? `，${extraParts.join('、')}` : '';
    notifyToast('success', `已放进 B：${posDesc}（共 ${insertedCount} 项${extraSuffix}）`);
  }
}

function mergeStitchedDraftOntoLatestBase(latestBase, draft) {
  if (!latestBase) {
    return ensureValidOpenAiPresetStructure(deepClone(draft.data));
  }
  const merged = ensureValidOpenAiPresetStructure(deepClone(latestBase));

  // 1) 三路合并 prompts：未在缝合台中修改过的原条目一律保留宿主最新正文（含用户在酒馆面板刚改过并保存的人称/文风正文）
  const snapPromptsMap = new Map(
    (draft.baseSnapshot?.prompts || []).map((p) => [String(p?.identifier || ''), p])
  );
  const livePromptsMap = new Map(
    (merged.prompts || []).map((p) => [String(p?.identifier || ''), p])
  );
  const draftPromptIds = new Set();

  const finalPrompts = (draft.data?.prompts || []).map((dp) => {
    const id = String(dp?.identifier || '');
    if (id) draftPromptIds.add(id);
    if (draft.stagedMeta?.has(id)) return deepClone(dp);
    const snapP = snapPromptsMap.get(id);
    const liveP = livePromptsMap.get(id);
    if (snapP && liveP && JSON.stringify(dp) === JSON.stringify(snapP)) {
      return deepClone(liveP);
    }
    return deepClone(dp);
  });
  for (const [id, liveP] of livePromptsMap.entries()) {
    if (id && !draftPromptIds.has(id) && !snapPromptsMap.has(id)) {
      finalPrompts.push(deepClone(liveP));
    }
  }
  merged.prompts = finalPrompts;

  // 2) 三路合并 prompt_order（核心：保护用户在酒馆里已打开/关闭的所有条目开关，如第二人称→第三人称切换！）
  const snapPrimary = getPrimaryOrderListFromPreset(draft.baseSnapshot) || [];
  const draftPrimary = getPrimaryOrderListFromPreset(draft.data) || [];
  const livePrimary = getPrimaryOrderListFromPreset(merged) || [];

  const snapEnabledMap = new Map(
    snapPrimary.map((o) => [String(o?.identifier || ''), Boolean(o?.enabled)])
  );
  const draftEnabledMap = new Map(
    draftPrimary.map((o) => [String(o?.identifier || ''), Boolean(o?.enabled)])
  );
  const liveEnabledMap = new Map(
    livePrimary.map((o) => [String(o?.identifier || ''), Boolean(o?.enabled)])
  );

  const resolveItemEnabled = (id, fallbackEnabled) => {
    if (!id) return Boolean(fallbackEnabled);
    if (draft.stagedMeta?.has(id)) {
      return draftEnabledMap.has(id) ? draftEnabledMap.get(id) : Boolean(fallbackEnabled);
    }
    const hasSnap = snapEnabledMap.has(id);
    const hasDraft = draftEnabledMap.has(id);
    // 只有当用户在缝合台内主动拨动过该条目开关（draft !== snap）时才采用 draft 值；否则一律保留宿主最新 live 开关！
    if (hasSnap && hasDraft && draftEnabledMap.get(id) !== snapEnabledMap.get(id)) {
      return draftEnabledMap.get(id);
    }
    if (liveEnabledMap.has(id)) {
      return liveEnabledMap.get(id);
    }
    return hasDraft ? draftEnabledMap.get(id) : Boolean(fallbackEnabled);
  };

  const baseOrderBuckets = deepClone(draft.data?.prompt_order || merged.prompt_order || []);
  for (const bucket of baseOrderBuckets) {
    if (!Array.isArray(bucket?.order)) continue;
    bucket.order = bucket.order.map((item) => {
      const id = String(item?.identifier || '');
      return {
        ...item,
        enabled: resolveItemEnabled(id, item?.enabled),
      };
    });
  }
  merged.prompt_order = baseOrderBuckets;

  // 3) 三路合并 extensions.regex_scripts（保留用户在酒馆正则面板开关过的预设绑定正则状态）
  const snapRxMap = new Map(
    (draft.baseSnapshot?.extensions?.regex_scripts || []).map((r) => [String(r?.id || ''), r])
  );
  const liveRxMap = new Map(
    (merged.extensions?.regex_scripts || []).map((r) => [String(r?.id || ''), r])
  );
  const draftRxList = draft.data?.extensions?.regex_scripts;
  let finalRxList = [];
  if (Array.isArray(draftRxList)) {
    const seenRxIds = new Set();
    finalRxList = draftRxList.map((dr) => {
      const rxId = String(dr?.id || '');
      if (rxId) seenRxIds.add(rxId);
      if (draft.stagedRegexMeta?.has(rxId)) return deepClone(dr);
      const snapR = snapRxMap.get(rxId);
      const liveR = liveRxMap.get(rxId);
      if (snapR && liveR && JSON.stringify(dr) === JSON.stringify(snapR)) {
        return deepClone(liveR);
      }
      return deepClone(dr);
    });
    for (const [rxId, liveR] of liveRxMap.entries()) {
      if (rxId && !seenRxIds.has(rxId) && !snapRxMap.has(rxId)) {
        finalRxList.push(deepClone(liveR));
      }
    }
  } else {
    finalRxList = deepClone(merged.extensions?.regex_scripts || []);
  }

  const nextExtensions = {
    ...(merged.extensions || {}),
    ...(draft.data?.extensions || {}),
    regex_scripts: finalRxList,
  };

  // 4) 三路合并 extensions.tavern_helper（保留预设切换器脚本写入的最新 preset variables 与脚本开关）
  if (draft.data?.extensions && !Object.hasOwn(draft.data.extensions, 'tavern_helper')) {
    if (draft.baseSnapshot?.extensions && Object.hasOwn(draft.baseSnapshot.extensions, 'tavern_helper')) {
      delete nextExtensions.tavern_helper;
    } else if (merged.extensions?.tavern_helper !== undefined) {
      nextExtensions.tavern_helper = deepClone(merged.extensions.tavern_helper);
    } else {
      delete nextExtensions.tavern_helper;
    }
  } else if (draft.data?.extensions?.tavern_helper !== undefined) {
    const snapTh = extractRawTavernHelperContainer(draft.baseSnapshot);
    const draftTh = extractRawTavernHelperContainer(draft.data);
    const liveTh = extractRawTavernHelperContainer(merged);

    const snapScMap = new Map((snapTh.scripts || []).map((s) => [String(s?.id || ''), s]));
    const liveScMap = new Map((liveTh.scripts || []).map((s) => [String(s?.id || ''), s]));
    const seenScIds = new Set();
    const mergedScripts = (draftTh.scripts || []).map((ds) => {
      const scId = String(ds?.id || '');
      if (scId) seenScIds.add(scId);
      if (draft.stagedScriptMeta?.has(scId)) return deepClone(ds);
      const snapS = snapScMap.get(scId);
      const liveS = liveScMap.get(scId);
      if (snapS && liveS && JSON.stringify(ds) === JSON.stringify(snapS)) {
        return deepClone(liveS);
      }
      return deepClone(ds);
    });
    for (const [scId, liveS] of liveScMap.entries()) {
      if (scId && !seenScIds.has(scId) && !snapScMap.has(scId)) {
        mergedScripts.push(deepClone(liveS));
      }
    }

    const mergedVars = {
      ...deepClone(draftTh.variables || {}),
      ...deepClone(liveTh.variables || {}),
    };
    for (const [vk, dv] of Object.entries(draftTh.variables || {})) {
      const sv = snapTh.variables?.[vk];
      if (sv === undefined || JSON.stringify(dv) !== JSON.stringify(sv)) {
        mergedVars[vk] = deepClone(dv);
      }
    }

    writeBackTavernHelperContainer(nextExtensions, {
      scripts: mergedScripts,
      variables: mergedVars,
      baseContainer: liveTh.present ? liveTh : draftTh,
    });
  }

  if (draft.data?.extensions && !Object.hasOwn(draft.data.extensions, 'baibaiToolkit')) {
    if (draft.baseSnapshot?.extensions && Object.hasOwn(draft.baseSnapshot.extensions, 'baibaiToolkit')) {
      delete nextExtensions.baibaiToolkit;
    }
  } else if (draft.data?.extensions?.baibaiToolkit !== undefined) {
    nextExtensions.baibaiToolkit = deepClone(draft.data.extensions.baibaiToolkit);
  }

  merged.extensions = nextExtensions;
  return ensureValidOpenAiPresetStructure(merged);
}

async function resolveFreshBasePresetBeforeSave(basePresetName, draft) {
  const cleanTarget = String(basePresetName || '').trim();
  if (!cleanTarget) return null;

  syncLiveActivePresetFromHostPanel();

  const livePanelPreset = readLivePanelOpenAiPresetIfActive(cleanTarget);
  if (livePanelPreset) {
    return deepClone(livePanelPreset);
  }

  const hydratedFresh = await hydrateHostOpenAiPresetIfNeeded(cleanTarget, {
    forceBackendRefresh: true,
  });
  if (hydratedFresh) {
    return deepClone(hydratedFresh);
  }

  return (
    readHostOpenAiPreset(cleanTarget) ||
    (draft?.baseSnapshot ? deepClone(draft.baseSnapshot) : null)
  );
}

async function commitPresetDraftSave({
  fromWorldbook = false,
  downloadOnly = false,
  explicitSaveMode = '',
} = {}) {
  resetPresetDraftFromHost(false);
  if (!state.presetDraft) {
    notifyToast('error', '未找到可用的目标预设底板');
    return;
  }

  // 双栏缝合模式下：若用户左侧勾了条目但没先点「插入此处」，直接按当前锚点自动插入再保存；单独管理模式下仅保存当前管理改动
  const autoInserted =
    state.workspaceView === 'manage'
      ? 0
      : stageCheckedItemsIntoTargetPreset({ fromWorldbook });
  if (!downloadOnly && !state.presetDraft.dirty && autoInserted === 0) {
    notifyToast(
      'warning',
      state.workspaceView === 'manage'
        ? '当前预设暂无改动，请先调整顺序、开关或内容后再保存'
        : '请先从左侧勾选或插入条目，或在右侧调整顺序后再保存'
    );
    return;
  }

  const saveMode = explicitSaveMode || state.presetSaveMode || 'overwrite';
  const prevBaseName = state.presetTargetName;
  const desiredName =
    saveMode === 'save_as'
      ? sanitizeFileStem(state.presetNewName, `${prevBaseName}_缝合`)
      : prevBaseName;

  if (downloadOnly) {
    const liveBase =
      (await resolveFreshBasePresetBeforeSave(prevBaseName, state.presetDraft)) ||
      state.presetDraft.baseSnapshot;
    const exportPayload = mergeStitchedDraftOntoLatestBase(liveBase, state.presetDraft);
    downloadJsonFile(`${desiredName}.json`, exportPayload);
    renderWorkbenchModal();
    return;
  }

  try {
    // 1) 获取目标原预设 B 的最新实时状态（包含已开/已关的人称与文风条目开关、已改动的提示词与采样滑块）
    const latestBase = await resolveFreshBasePresetBeforeSave(
      prevBaseName,
      state.presetDraft
    );

    // 若选择「另存为新预设」，先静默把原预设 B 的实时面板改动落盘（不触发多余 UI change 竞态）
    if (
      saveMode === 'save_as' &&
      latestBase &&
      prevBaseName &&
      prevBaseName.toLowerCase() !== desiredName.toLowerCase()
    ) {
      await saveHostOpenAiPreset(prevBaseName, latestBase, {
        switchActive: false,
        silentDiskAndMemoryOnly: true,
      });
    }

    // 2) 三路合并缝合项与原预设最新开关/正文/变量后，执行单次干净保存
    const finalPayload = mergeStitchedDraftOntoLatestBase(
      latestBase,
      state.presetDraft
    );

    const savedName = await saveHostOpenAiPreset(desiredName, finalPayload, {
      switchActive: state.presetSwitchActiveAfterSave,
    });

    if (
      state.presetDraft.stagedMeta.size > 0 ||
      (state.presetDraft.stagedRegexMeta && state.presetDraft.stagedRegexMeta.size > 0) ||
      (state.presetDraft.stagedScriptMeta && state.presetDraft.stagedScriptMeta.size > 0)
    ) {
      commitStagedPresetLedgerBatches({
        basePresetName: prevBaseName,
        savedPresetName: savedName,
        stagedMeta: state.presetDraft.stagedMeta,
        stagedRegexMeta: state.presetDraft.stagedRegexMeta,
        stagedScriptMeta: state.presetDraft.stagedScriptMeta,
        finalPresetData: finalPayload,
      });
    }

    state.presetTargetName = savedName;
    state.presetNewNameDirty = false;
    state.justInsertedPresetIds.clear();
    state.justInsertedRegexIds.clear();
    state.justInsertedScriptIds.clear();
    resetPresetDraftFromHost(true);
    notifyToast(
      'success',
      saveMode === 'save_as'
        ? `已保留原预设「${prevBaseName}」全部设置，并另存为「${savedName}」`
        : `已保存「${savedName}」（原有条目开关与预设设置均完整保留）`
    );
    renderWorkbenchModal();
  } catch (err) {
    notifyToast('error', `保存预设失败：${err?.message || err}`);
  }
}

async function commitWbDraftSave({
  fromPreset = false,
  downloadOnly = false,
  explicitSaveMode = '',
} = {}) {
  resetWbDraftFromHost(false);
  if (!state.wbDraft) return;

  const autoRes =
    state.workspaceView === 'manage'
      ? { count: 0 }
      : stageCheckedItemsIntoTargetWb({ fromPreset });
  if (!downloadOnly && !state.wbDraft.dirty && autoRes.count === 0) {
    notifyToast(
      'warning',
      state.workspaceView === 'manage'
        ? '当前世界书暂无改动，请先调整顺序、Order 权重或内容后再保存'
        : '请先从左侧勾选或插入条目，或在右侧调整后再保存'
    );
    return;
  }

  const isBlankBase = state.wbTargetName === '__NEW_BLANK__';
  const saveMode = explicitSaveMode || state.wbSaveMode || 'overwrite';
  const saveAs = isBlankBase || saveMode === 'save_as';
  const desiredName = saveAs
    ? sanitizeFileStem(state.wbNewName, '缝合世界书')
    : state.wbTargetName;

  // 保存前先拉取宿主该世界书的最新条目并与当前草稿三路对齐，防止把用户在酒馆/TRT 原生世界书页面刚加的新条目覆盖丢失
  if (!isBlankBase && state.wbTargetName) {
    try {
      await readHostWorldbook(state.wbTargetName, { forceRefresh: true });
      reconcileWbDraftWithLiveHost();
    } catch (_e) {}
  }

  syncWbDraftDisplayIndexFromUidOrder();
  const finalWorld = ensureValidWorldbookObject(deepClone(state.wbDraft.data));

  if (downloadOnly) {
    downloadJsonFile(`${desiredName}.json`, finalWorld);
    renderWorkbenchModal();
    return;
  }

  try {
    const prevBase = state.wbTargetName;
    if (state.wbDraft.stagedMeta.size > 0) {
      commitStagedWbLedgerBatches({
        baseBookName: prevBase,
        savedBookName: desiredName,
        stagedMeta: state.wbDraft.stagedMeta,
        finalWorldData: finalWorld,
      });
    }
    const savedBookName = await saveHostWorldbook(desiredName, finalWorld);

    state.wbTargetName = savedBookName;
    state.wbNewNameDirty = false;
    state.justInsertedWbUids.clear();
    resetWbDraftFromHost(true);
    notifyToast(
      'success',
      saveAs
        ? `已另存为新世界书「${savedBookName}」`
        : `已保存到世界书「${savedBookName}」（可随时在上方点「拆回」撤回）`
    );
    renderWorkbenchModal();
  } catch (err) {
    notifyToast('error', `保存世界书失败：${err?.message || err}`);
  }
}

async function handleUnstitchPresetBatch(batchId) {
  const targetName = state.presetTargetName;
  const batches = getPresetBatches(targetName);
  const batch = batches.find((b) => b.batchId === batchId);
  if (!batch) return;

  const curPreset = readHostOpenAiPreset(targetName) || state.presetDraft?.data;
  if (!curPreset) return;

  const { nextPreset, removedCount } = unstitchBatchFromPresetData(
    curPreset,
    batch.itemIds,
    batch.regexIds || [],
    batch.scriptIds || [],
    batch.addedVarKeys || []
  );
  try {
    const isActive = getActiveOpenAiPresetName() === targetName;
    await saveHostOpenAiPreset(targetName, nextPreset, { switchActive: isActive });
    state.loadedHostPresets.set(targetName, deepClone(nextPreset));
    removePresetBatchRecord(targetName, batchId);

    // 同步从当前草稿移除该批次条目、预设正则与预设脚本，同时保留当前未保存的其它新插入条目
    if (state.presetDraft && state.presetDraft.baseName === targetName) {
      for (const id of batch.itemIds || []) {
        deletePresetDraftEntry(id);
        state.justInsertedPresetIds.delete(id);
      }
      for (const rxId of batch.regexIds || []) {
        deletePresetDraftRegex(rxId);
        state.justInsertedRegexIds.delete(rxId);
      }
      for (const scId of batch.scriptIds || []) {
        deletePresetDraftScript(scId);
        state.justInsertedScriptIds.delete(scId);
      }
      state.presetDraft.dirty =
        state.presetDraft.stagedMeta.size > 0 ||
        (state.presetDraft.stagedRegexMeta?.size || 0) > 0 ||
        (state.presetDraft.stagedScriptMeta?.size || 0) > 0;
    } else {
      resetPresetDraftFromHost(true);
    }

    const totalBatchItems =
      (batch.itemIds?.length || 0) +
      (batch.regexIds?.length || 0) +
      (batch.scriptIds?.length || 0);
    notifyToast('success', `已从「${targetName}」拆回 ${removedCount || totalBatchItems} 项`);
    renderWorkbenchModal();
  } catch (err) {
    notifyToast('error', `拆回失败：${err?.message || err}`);
  }
}

async function handleUnstitchWorldbookBatch(batchId) {
  const bookName = state.wbTargetName;
  if (!bookName || bookName === '__NEW_BLANK__') return;
  const batches = getWorldbookBatches(bookName);
  const batch = batches.find((b) => b.batchId === batchId);
  if (!batch) return;

  try {
    const curWorld =
      (await readHostWorldbook(bookName, { forceRefresh: false })) || state.wbDraft?.data;
    const { nextWorld, removedCount } = unstitchBatchFromWorldbookData(
      curWorld,
      batch.uids,
      batchId
    );
    await saveHostWorldbook(bookName, nextWorld);
    state.loadedHostWorldbooks.set(bookName, deepClone(nextWorld));
    removeWorldbookBatchRecord(bookName, batchId);

    if (state.wbDraft && state.wbDraft.baseName === bookName) {
      for (const u of batch.uids || []) {
        deleteWbDraftEntry(u);
        state.justInsertedWbUids.delete(Number(u));
      }
      state.wbDraft.dirty = state.wbDraft.stagedMeta.size > 0;
    } else {
      resetWbDraftFromHost(true);
    }

    notifyToast('success', `已从「${bookName}」拆回 ${removedCount || batch.uids.length} 条设定`);
    renderWorkbenchModal();
  } catch (err) {
    notifyToast('error', `拆回失败：${err?.message || err}`);
  }
}

/* ============================================================================
 * 事件委托绑定（含点击行选锚点、单条秒插、HTML5 拖拽排序、行内微调）
 * ========================================================================== */

function commitRowJumpFromInput(inputEl) {
  if (!inputEl) return;
  const kind = inputEl.getAttribute('data-row-jump-kind');
  const rawVal = String(inputEl.value ?? '').trim();
  const parsed = Number(rawVal);
  if (!rawVal || !Number.isFinite(parsed)) {
    renderWorkbenchModal();
    return;
  }
  const desiredRow = Math.max(1, Math.trunc(parsed));

  if (kind === 'preset') {
    const id = inputEl.getAttribute('data-item-id');
    if (!id || !state.presetDraft) return;
    const beforeList = extractPresetInspectItems(state.presetDraft.data).filter(
      (x) => x.inOrder
    );
    const curIdx = beforeList.findIndex((x) => x.identifier === id);
    const clampedTarget = Math.min(Math.max(1, beforeList.length), desiredRow);
    if (curIdx < 0 || curIdx + 1 === clampedTarget) {
      inputEl.value = String(curIdx >= 0 ? curIdx + 1 : 1);
      return;
    }
    movePresetDraftItemsToRow([id], clampedTarget);
    state.justInsertedPresetIds = new Set([id]);
    state.pendingScrollToInserted = true;
    renderWorkbenchModal();
    notifyToast('success', `已移至第 ${clampedTarget} 行`);
    return;
  }

  if (kind === 'wb') {
    const uid = Number(inputEl.getAttribute('data-uid'));
    if (!Number.isInteger(uid) || !state.wbDraft) return;
    const total = state.wbDraft.uidOrder.length;
    const curIdx = state.wbDraft.uidOrder.indexOf(uid);
    const clampedTarget = Math.min(Math.max(1, total), desiredRow);
    if (curIdx < 0 || curIdx + 1 === clampedTarget) {
      inputEl.value = String(curIdx >= 0 ? curIdx + 1 : 1);
      return;
    }
    moveWbDraftItemsToRow([uid], clampedTarget);
    state.justInsertedWbUids = new Set([uid]);
    state.pendingScrollToInserted = true;
    renderWorkbenchModal();
    notifyToast('success', `已移至第 ${clampedTarget} 行`);
  }
}

function commitWbOrderFromInput(inputEl) {
  if (!inputEl || !state.wbDraft) return;
  const uid = Number(inputEl.getAttribute('data-order-uid'));
  if (!Number.isInteger(uid)) return;
  const entry = state.wbDraft.data?.entries?.[String(uid)];
  if (!entry) return;
  const rawVal = String(inputEl.value ?? '').trim();
  const parsed = Number(rawVal);
  if (!rawVal || !Number.isFinite(parsed)) {
    inputEl.value = String(entry.order ?? 100);
    return;
  }
  const nextOrder = Math.trunc(parsed);
  if (Number(entry.order) === nextOrder) {
    inputEl.value = String(nextOrder);
    return;
  }
  updateSingleWbDraftEntryOrder(uid, nextOrder, { resortList: true });
  state.justInsertedWbUids = new Set([uid]);
  state.pendingScrollToInserted = true;
  renderWorkbenchModal();
  notifyToast('info', `已将 Order 设为 ${nextOrder} 并自动按顺序归位`);
}

function executeManageBatchMoveToRow(targetRowNum) {
  if (state.manageDomain === 'preset') {
    resetPresetDraftFromHost(false);
    if (!state.presetDraft || state.manageSelectedPresetIds.size === 0) return;
    const ordered = extractPresetInspectItems(state.presetDraft.data).filter(
      (x) => x.inOrder
    );
    const selectedInOrder = ordered
      .filter((x) => state.manageSelectedPresetIds.has(x.identifier))
      .map((x) => x.identifier);
    if (selectedInOrder.length === 0) return;
    const moved = movePresetDraftItemsToRow(selectedInOrder, targetRowNum);
    state.justInsertedPresetIds = new Set(moved);
    state.pendingScrollToInserted = moved.length > 0;
    renderWorkbenchModal();
    const afterList = extractPresetInspectItems(state.presetDraft.data).filter(
      (x) => x.inOrder
    );
    const landRow = afterList.findIndex((x) => x.identifier === moved[0]) + 1;
    notifyToast('success', `已将 ${moved.length} 项批量移至第 ${landRow} 行起`);
    return;
  }

  resetWbDraftFromHost(false);
  if (!state.wbDraft || state.manageSelectedWbUids.size === 0) return;
  const selectedUids = state.wbDraft.uidOrder.filter((u) =>
    state.manageSelectedWbUids.has(u)
  );
  if (selectedUids.length === 0) return;
  const moved = moveWbDraftItemsToRow(selectedUids, targetRowNum);
  state.justInsertedWbUids = new Set(moved);
  state.pendingScrollToInserted = moved.length > 0;
  renderWorkbenchModal();
  const landRow = state.wbDraft.uidOrder.indexOf(moved[0]) + 1;
  notifyToast('success', `已将 ${moved.length} 条世界书批量移至第 ${landRow} 行起`);
}

function bindUniversalPointerDragEvents(modal) {
  const clearVisualDropClasses = () => {
    modal
      .querySelectorAll('.is-drop-before, .is-drop-after, .is-dragging')
      .forEach((el) =>
        el.classList.remove('is-drop-before', 'is-drop-after', 'is-dragging')
      );
  };

  const positionGhostAt = (ghostEl, clientX, clientY) => {
    if (!ghostEl) return;
    const mRect = modal.getBoundingClientRect();
    const gx = Math.round(clientX - mRect.left + 14);
    const gy = Math.round(clientY - mRect.top - 14);
    ghostEl.style.transform = `translate3d(${gx}px, ${gy}px, 0)`;
  };

  const updateDropTargetAtPoint = (clientX, clientY) => {
    const pd = state.pointerDrag;
    if (!pd) return;
    positionGhostAt(pd.ghostEl, clientX, clientY);

    modal
      .querySelectorAll('.is-drop-before, .is-drop-after')
      .forEach((el) => el.classList.remove('is-drop-before', 'is-drop-after'));
    pd.dropTargetId = null;

    const hitEl = document.elementFromPoint(clientX, clientY);
    if (!hitEl) return;
    const candRow = hitEl.closest(`[data-drag-kind="${pd.kind}"]`);
    if (!candRow || (pd.scrollEl && !pd.scrollEl.contains(candRow))) return;

    const candId =
      pd.kind === 'preset'
        ? candRow.getAttribute('data-target-preset-id')
        : Number(candRow.getAttribute('data-target-wb-uid'));
    if (pd.movingSet.has(candId)) return;

    const rect = candRow.getBoundingClientRect();
    const isAfter = clientY > rect.top + rect.height / 2;
    candRow.classList.toggle('is-drop-before', !isAfter);
    candRow.classList.toggle('is-drop-after', isAfter);
    pd.dropTargetId = candId;
    pd.dropPos = isAfter ? 'after' : 'before';
  };

  modal.addEventListener('pointerdown', (ev) => {
    const handle = ev.target.closest('.st-ps-drag-handle');
    if (!handle) return;
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;

    const row = handle.closest('[data-drag-kind]');
    if (!row) return;
    const kind = row.getAttribute('data-drag-kind');
    const primaryId =
      kind === 'preset'
        ? row.getAttribute('data-target-preset-id')
        : Number(row.getAttribute('data-target-wb-uid'));
    if (primaryId === null || primaryId === '' || Number.isNaN(primaryId)) return;

    ev.preventDefault();
    ev.stopPropagation();
    cleanupPointerDragState();

    let movingIds = [primaryId];
    if (state.workspaceView === 'manage') {
      if (
        kind === 'preset' &&
        state.manageSelectedPresetIds.has(primaryId) &&
        state.manageSelectedPresetIds.size > 1
      ) {
        const ordered = extractPresetInspectItems(state.presetDraft?.data).filter(
          (x) => x.inOrder
        );
        movingIds = ordered
          .filter((x) => state.manageSelectedPresetIds.has(x.identifier))
          .map((x) => x.identifier);
      } else if (
        kind === 'wb' &&
        state.manageSelectedWbUids.has(primaryId) &&
        state.manageSelectedWbUids.size > 1
      ) {
        movingIds = (state.wbDraft?.uidOrder || []).filter((u) =>
          state.manageSelectedWbUids.has(u)
        );
      }
    }

    const movingSet = new Set(movingIds);
    const scrollEl = row.closest('.st-ps-list');
    const titleText =
      row.querySelector('.st-ps-row-title')?.textContent?.trim() || String(primaryId);

    const ghostEl = document.createElement('div');
    ghostEl.className = 'st-ps-drag-ghost';
    ghostEl.textContent =
      movingIds.length > 1
        ? `拖动已选 ${movingIds.length} 项`
        : `拖动：${titleText.slice(0, 26)}`;
    positionGhostAt(ghostEl, ev.clientX, ev.clientY);
    modal.appendChild(ghostEl);

    modal.querySelectorAll(`[data-drag-kind="${kind}"]`).forEach((rEl) => {
      const rid =
        kind === 'preset'
          ? rEl.getAttribute('data-target-preset-id')
          : Number(rEl.getAttribute('data-target-wb-uid'));
      if (movingSet.has(rid)) rEl.classList.add('is-dragging');
    });

    try {
      handle.setPointerCapture(ev.pointerId);
    } catch (_e) {}

    const pd = {
      kind,
      movingIds,
      movingSet,
      scrollEl,
      ghostEl,
      pointerId: ev.pointerId,
      clientX: ev.clientX,
      clientY: ev.clientY,
      dropTargetId: null,
      dropPos: 'before',
      rafId: 0,
    };
    state.pointerDrag = pd;

    const autoScrollStep = () => {
      if (state.pointerDrag !== pd) return;
      if (pd.scrollEl) {
        const sRect = pd.scrollEl.getBoundingClientRect();
        const edgeZone = 48;
        if (pd.clientY < sRect.top + edgeZone) {
          const ratio = Math.min(1, (sRect.top + edgeZone - pd.clientY) / edgeZone);
          pd.scrollEl.scrollTop -= Math.ceil(3 + ratio * 11);
          updateDropTargetAtPoint(pd.clientX, pd.clientY);
        } else if (pd.clientY > sRect.bottom - edgeZone) {
          const ratio = Math.min(1, (pd.clientY - (sRect.bottom - edgeZone)) / edgeZone);
          pd.scrollEl.scrollTop += Math.ceil(3 + ratio * 11);
          updateDropTargetAtPoint(pd.clientX, pd.clientY);
        }
      }
      pd.rafId = requestAnimationFrame(autoScrollStep);
    };
    pd.rafId = requestAnimationFrame(autoScrollStep);
  });

  modal.addEventListener('pointermove', (ev) => {
    const pd = state.pointerDrag;
    if (!pd || ev.pointerId !== pd.pointerId) return;
    ev.preventDefault();
    pd.clientX = ev.clientX;
    pd.clientY = ev.clientY;
    updateDropTargetAtPoint(ev.clientX, ev.clientY);
  });

  const finishPointerDrag = (ev, commitDrop) => {
    const pd = state.pointerDrag;
    if (!pd || ev.pointerId !== pd.pointerId) return;
    const { kind, movingIds, dropTargetId, dropPos } = pd;
    cleanupPointerDragState();
    clearVisualDropClasses();

    if (commitDrop && dropTargetId !== null && dropTargetId !== undefined) {
      if (kind === 'preset') {
        const moved = reorderPresetDraftItemsRelative(movingIds, dropTargetId, dropPos);
        if (moved.length > 0) {
          state.justInsertedPresetIds = new Set(moved);
          renderWorkbenchModal();
        }
      } else {
        const moved = reorderWbDraftItemsRelative(movingIds, dropTargetId, dropPos);
        if (moved.length > 0) {
          state.justInsertedWbUids = new Set(moved);
          renderWorkbenchModal();
        }
      }
    }
  };

  modal.addEventListener('pointerup', (ev) => finishPointerDrag(ev, true));
  modal.addEventListener('pointercancel', (ev) => finishPointerDrag(ev, false));
}

function bindModalDelegatedEvents(modal) {
  bindUniversalPointerDragEvents(modal);

  modal.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter') return;
    const target = ev.target;
    if (target.hasAttribute?.('data-row-jump-kind')) {
      ev.preventDefault();
      ev.stopPropagation();
      commitRowJumpFromInput(target);
      if (target.isConnected) target.blur();
      return;
    }
    if (target.hasAttribute?.('data-order-uid')) {
      ev.preventDefault();
      ev.stopPropagation();
      commitWbOrderFromInput(target);
      if (target.isConnected) target.blur();
      return;
    }
    if (target.getAttribute?.('data-input') === 'manage-batch-target-row') {
      ev.preventDefault();
      ev.stopPropagation();
      executeManageBatchMoveToRow(Number(target.value) || 1);
    }
  });

  modal.addEventListener('focusin', (ev) => {
    const target = ev.target;
    if (
      target.classList?.contains('st-ps-idx-input') ||
      target.classList?.contains('st-ps-order-input')
    ) {
      try {
        target.select();
      } catch (_e) {}
    }
  });

  modal.addEventListener('click', async (ev) => {
    if (
      ev.target.closest(
        '.st-ps-idx-input, .st-ps-order-input, .st-ps-order-chip, .st-ps-drag-handle'
      )
    ) {
      ev.stopPropagation();
      return;
    }
    const actionEl = ev.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.getAttribute('data-action');
    if (!action) return;

    if (action === 'set-workspace-view') {
      const nextView =
        actionEl.getAttribute('data-view') === 'manage' ? 'manage' : 'stitch';
      if (state.workspaceView !== nextView) {
        if (nextView === 'manage') {
          state.manageDomain =
            state.mode === 'worldbook' ||
            (state.mode === 'convert' && state.convertDir === 'preset_to_wb')
              ? 'worldbook'
              : 'preset';
        }
        state.workspaceView = nextView;
        const settings = getSettings();
        settings.lastWorkspaceView = nextView;
        saveSettings();
        await ensureActiveResourcesHydrated({ forceRefreshWorldbooks: true });
        if (!state.presetDraft?.dirty) resetPresetDraftFromHost(true);
        else reconcilePresetDraftWithLiveHost();
        if (!state.wbDraft?.dirty) resetWbDraftFromHost(true);
        else reconcileWbDraftWithLiveHost();
        renderWorkbenchModal();
      }
      return;
    }
    if (action === 'set-manage-domain') {
      const dom =
        actionEl.getAttribute('data-domain') === 'worldbook' ? 'worldbook' : 'preset';
      if (state.manageDomain !== dom) {
        state.manageDomain = dom;
        await ensureActiveResourcesHydrated({ forceRefreshWorldbooks: true });
        if (dom === 'preset') {
          if (!state.presetDraft?.dirty) resetPresetDraftFromHost(true);
          else reconcilePresetDraftWithLiveHost();
        } else {
          if (!state.wbDraft?.dirty) resetWbDraftFromHost(true);
          else reconcileWbDraftWithLiveHost();
        }
        renderWorkbenchModal();
      }
      return;
    }
    if (action === 'expand-all-target-groups') {
      resetPresetDraftFromHost(false);
      const ordered = state.presetDraft
        ? extractPresetInspectItems(state.presetDraft.data).filter((x) => x.inOrder)
        : [];
      const model = buildPresetGroupingModel(ordered, state.presetDraft?.data);
      for (const e of model.entries) {
        if (e.kind === 'group') state.expandedPresetTargetGroupKeys.add(e.groupKey);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'collapse-all-target-groups') {
      state.expandedPresetTargetGroupKeys.clear();
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-manage-preset-select') {
      if (
        ev.target.closest(
          '.st-ps-row-btns, .st-ps-enable-pill, .st-ps-inline-unsew-btn'
        )
      ) {
        return;
      }
      const id = actionEl.getAttribute('data-item-id');
      if (!id || !state.presetDraft) return;
      const ordered = extractPresetInspectItems(state.presetDraft.data).filter(
        (x) => x.inOrder
      );
      const visible = getFilteredManagePresetItems(ordered);
      const willSel = !state.manageSelectedPresetIds.has(id);

      if (ev.shiftKey && state.manageLastClickedPresetId) {
        const idxA = visible.findIndex(
          (x) => x.identifier === state.manageLastClickedPresetId
        );
        const idxB = visible.findIndex((x) => x.identifier === id);
        if (idxA >= 0 && idxB >= 0) {
          const [s, e] = idxA < idxB ? [idxA, idxB] : [idxB, idxA];
          for (let i = s; i <= e; i += 1) {
            if (willSel) state.manageSelectedPresetIds.add(visible[i].identifier);
            else state.manageSelectedPresetIds.delete(visible[i].identifier);
          }
        }
      } else if (willSel) {
        state.manageSelectedPresetIds.add(id);
      } else {
        state.manageSelectedPresetIds.delete(id);
      }
      state.manageLastClickedPresetId = id;
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-manage-check-preset-group') {
      ev.stopPropagation();
      const gKey = actionEl.getAttribute('data-group-key');
      if (!gKey || !state.presetDraft) return;
      const ordered = extractPresetInspectItems(state.presetDraft.data).filter(
        (x) => x.inOrder
      );
      const visible = getFilteredManagePresetItems(ordered);
      const model = buildPresetGroupingModel(visible, state.presetDraft.data);
      const grp = model.entries.find((e) => e.kind === 'group' && e.groupKey === gKey);
      if (!grp) return;
      const allSel =
        grp.items.length > 0 &&
        grp.items.every((x) => state.manageSelectedPresetIds.has(x.identifier));
      for (const it of grp.items) {
        if (allSel) state.manageSelectedPresetIds.delete(it.identifier);
        else state.manageSelectedPresetIds.add(it.identifier);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-manage-wb-select') {
      if (
        ev.target.closest(
          '.st-ps-row-btns, .st-ps-enable-pill, .st-ps-lamp, .st-ps-inline-unsew-btn'
        )
      ) {
        return;
      }
      const uid = Number(actionEl.getAttribute('data-uid'));
      if (!Number.isInteger(uid) || !state.wbDraft) return;
      const ordered = extractWorldbookInspectItems(
        state.wbDraft.data,
        state.wbDraft.uidOrder
      );
      const visible = getFilteredManageWbItems(ordered);
      const willSel = !state.manageSelectedWbUids.has(uid);

      if (ev.shiftKey && state.manageLastClickedWbUid !== null) {
        const idxA = visible.findIndex((x) => x.uid === state.manageLastClickedWbUid);
        const idxB = visible.findIndex((x) => x.uid === uid);
        if (idxA >= 0 && idxB >= 0) {
          const [s, e] = idxA < idxB ? [idxA, idxB] : [idxB, idxA];
          for (let i = s; i <= e; i += 1) {
            if (willSel) state.manageSelectedWbUids.add(visible[i].uid);
            else state.manageSelectedWbUids.delete(visible[i].uid);
          }
        }
      } else if (willSel) {
        state.manageSelectedWbUids.add(uid);
      } else {
        state.manageSelectedWbUids.delete(uid);
      }
      state.manageLastClickedWbUid = uid;
      renderWorkbenchModal();
      return;
    }
    if (action === 'manage-select-all-visible') {
      if (state.manageDomain === 'preset') {
        resetPresetDraftFromHost(false);
        const ordered = state.presetDraft
          ? extractPresetInspectItems(state.presetDraft.data).filter((x) => x.inOrder)
          : [];
        for (const it of getFilteredManagePresetItems(ordered)) {
          state.manageSelectedPresetIds.add(it.identifier);
        }
      } else {
        resetWbDraftFromHost(false);
        const ordered = state.wbDraft
          ? extractWorldbookInspectItems(state.wbDraft.data, state.wbDraft.uidOrder)
          : [];
        for (const it of getFilteredManageWbItems(ordered)) {
          state.manageSelectedWbUids.add(it.uid);
        }
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'clear-manage-selection') {
      state.manageSelectedPresetIds.clear();
      state.manageSelectedWbUids.clear();
      renderWorkbenchModal();
      return;
    }
    if (action === 'execute-manage-batch-move') {
      executeManageBatchMoveToRow(Number(state.manageBatchTargetRow) || 1);
      return;
    }
    if (action === 'execute-manage-batch-edge') {
      const edge = actionEl.getAttribute('data-edge');
      executeManageBatchMoveToRow(edge === 'top' ? 1 : 999999);
      return;
    }
    if (action === 'execute-manage-batch-enable') {
      const enable = actionEl.getAttribute('data-enable') === '1';
      if (state.manageDomain === 'preset') {
        const n = batchSetPresetDraftEntriesEnabled(
          [...state.manageSelectedPresetIds],
          enable
        );
        if (n > 0) {
          notifyToast('success', `已批量${enable ? '启用' : '停用'} ${n} 项预设条目`);
          renderWorkbenchModal();
        }
      } else {
        const n = batchSetWbDraftEntriesEnabled(
          [...state.manageSelectedWbUids],
          enable
        );
        if (n > 0) {
          notifyToast('success', `已批量${enable ? '启用' : '停用'} ${n} 条世界书`);
          renderWorkbenchModal();
        }
      }
      return;
    }
    if (action === 'move-preset-item-edge') {
      ev.stopPropagation();
      const id = actionEl.getAttribute('data-item-id');
      const edge = actionEl.getAttribute('data-edge');
      if (id) {
        movePresetDraftItemsToRow([id], edge === 'top' ? 1 : 999999);
        state.justInsertedPresetIds = new Set([id]);
        state.pendingScrollToInserted = true;
        renderWorkbenchModal();
      }
      return;
    }
    if (action === 'move-wb-item-edge') {
      ev.stopPropagation();
      const uid = Number(actionEl.getAttribute('data-uid'));
      const edge = actionEl.getAttribute('data-edge');
      if (Number.isInteger(uid)) {
        moveWbDraftItemsToRow([uid], edge === 'top' ? 1 : 999999);
        state.justInsertedWbUids = new Set([uid]);
        state.pendingScrollToInserted = true;
        renderWorkbenchModal();
      }
      return;
    }
    if (action === 'sort-wb-by-order') {
      const dir = actionEl.getAttribute('data-dir') === 'desc' ? 'desc' : 'asc';
      sortWbDraftByOrderDirection(dir);
      renderWorkbenchModal();
      notifyToast(
        'info',
        dir === 'asc'
          ? '已按 Order 从小到大排列（与 AI 从上到下阅读顺序一致）'
          : '已按 Order 从大到小排列'
      );
      return;
    }
    if (action === 'renumber-wb-orders') {
      renumberWbDraftOrdersFromUidOrder({
        start: 10,
        step: 10,
        direction: state.wbOrderSortDir || 'asc',
      });
      if (state.wbDraft) state.wbDraft.dirty = true;
      renderWorkbenchModal();
      notifyToast('success', '已按当前排列顺序重新编号 Order (步长 10)');
      return;
    }

    if (action === 'toggle-resource-picker') {
      ev.stopPropagation();
      const side = actionEl.getAttribute('data-side') || 'source';
      if (state.pickerOpenFor === side) {
        state.pickerOpenFor = '';
        renderWorkbenchModal();
        return;
      }
      state.pickerOpenFor = side;
      state.pickerSearch = '';
      const info = side === 'source' ? getCurrentSourceSummary() : getCurrentTargetSummary();
      state.pickerTab = info.defaultTab || 'preset';
      renderWorkbenchModal();
      const searchInput = modal.querySelector('[data-input="resource-picker-search"]');
      searchInput?.focus();
      return;
    }
    if (action === 'close-resource-picker') {
      if (actionEl.classList.contains('st-ps-picker-backdrop') && ev.target !== actionEl) {
        return;
      }
      state.pickerOpenFor = '';
      renderWorkbenchModal();
      return;
    }
    if (action === 'set-picker-tab') {
      state.pickerTab = actionEl.getAttribute('data-tab') || 'preset';
      renderWorkbenchModal();
      const searchInput = modal.querySelector('[data-input="resource-picker-search"]');
      searchInput?.focus();
      return;
    }
    if (action === 'pick-resource-item') {
      const side = actionEl.getAttribute('data-side') || 'source';
      const val = actionEl.getAttribute('data-val') || '';
      await applyPickedResourceValue(side, val);
      return;
    }
    if (action === 'open-insert-pos-picker') {
      ev.stopPropagation();
      openOrExecuteInsertPositionPicker({ mode: 'checked' });
      return;
    }
    if (action === 'close-insert-pos-picker') {
      if (actionEl.classList.contains('st-ps-picker-backdrop') && ev.target !== actionEl) {
        return;
      }
      state.insertPickerOpen = false;
      state.insertPickerPending = null;
      renderWorkbenchModal();
      return;
    }
    if (action === 'confirm-insert-pos') {
      ev.stopPropagation();
      const targetVal = actionEl.getAttribute('data-target') || '__BOTTOM__';
      const posVal = actionEl.getAttribute('data-pos') || 'after';
      executeInsertAtPickedPosition(targetVal, posVal);
      return;
    }
    if (action === 'toggle-picker-regex-chip') {
      ev.stopPropagation();
      const rxId = actionEl.getAttribute('data-regex-id');
      if (!rxId) return;
      if (state.insertPickerSelectedRegexIds.has(rxId)) {
        state.insertPickerSelectedRegexIds.delete(rxId);
      } else {
        state.insertPickerSelectedRegexIds.add(rxId);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'picker-select-all-regexes') {
      ev.stopPropagation();
      for (const rx of extractPresetRegexInspectItems(getActivePresetSourceData())) {
        state.insertPickerSelectedRegexIds.add(rx.id);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'picker-clear-all-regexes') {
      ev.stopPropagation();
      state.insertPickerSelectedRegexIds.clear();
      renderWorkbenchModal();
      return;
    }
    if (action === 'set-insert-macro-mode') {
      ev.stopPropagation();
      const mode = actionEl.getAttribute('data-macro-mode') || 'unwrap';
      if (['unwrap', 'bundle_chain', 'keep_raw'].includes(mode)) {
        state.insertPickerMacroMode = mode;
        renderWorkbenchModal();
      }
      return;
    }
    if (action === 'picker-include-gate-writers') {
      ev.stopPropagation();
      const srcData = getActivePresetSourceData();
      const allSourcePrompts = extractPresetInspectItems(srcData);
      const pendingItems = getPendingItemsForInsertPicker();
      const macroDiag = findMacroChainDiagnosisForInsert(
        pendingItems,
        allSourcePrompts,
        state.presetDraft?.data
      );
      if (macroDiag.suggestedEnabledWriterItems.length > 0) {
        const wanted = new Set(pendingItems.map((x) => x.identifier));
        for (const w of macroDiag.suggestedEnabledWriterItems) {
          wanted.add(w.identifier);
        }
        const mergedIds = allSourcePrompts
          .filter((x) => !x.isPureMarker && wanted.has(x.identifier))
          .map((x) => x.identifier);
        state.insertPickerPending = {
          mode: 'group',
          itemIds: mergedIds,
          groupLabel: state.insertPickerPending?.groupLabel || '',
        };
        notifyToast(
          'info',
          `已并入 ${macroDiag.suggestedEnabledWriterItems.length} 条关联宏变量条目`
        );
        renderWorkbenchModal();
      }
      return;
    }
    if (action === 'toggle-picker-script-chip') {
      ev.stopPropagation();
      const scId = actionEl.getAttribute('data-script-id');
      if (!scId) return;
      if (state.insertPickerSelectedScriptIds.has(scId)) {
        state.insertPickerSelectedScriptIds.delete(scId);
      } else {
        state.insertPickerSelectedScriptIds.add(scId);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'picker-select-all-scripts') {
      ev.stopPropagation();
      for (const sc of extractPresetHelperScriptInspectItems(getActivePresetSourceData())) {
        state.insertPickerSelectedScriptIds.add(sc.id);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'picker-clear-all-scripts') {
      ev.stopPropagation();
      state.insertPickerSelectedScriptIds.clear();
      renderWorkbenchModal();
      return;
    }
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
      const nextDir = actionEl.getAttribute('data-dir');
      const changed =
        (nextMode && state.mode !== nextMode) ||
        (nextDir && state.convertDir !== nextDir);
      if (changed) {
        if (nextMode) state.mode = nextMode;
        if (nextDir) state.convertDir = nextDir;
        state.mobilePane = 'left';
        await ensureActiveResourcesHydrated();
        renderWorkbenchModal();
      }
      return;
    }
    if (action === 'set-convert-dir') {
      const dir = actionEl.getAttribute('data-dir');
      if (dir && state.convertDir !== dir) {
        state.convertDir = dir;
        state.mobilePane = 'left';
        await ensureActiveResourcesHydrated();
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
      if (getOpenAiPresetManager()) {
        state.loadedHostPresets.clear();
      }
      state.loadedHostWorldbooks.clear();
      state.hasFetchedWorldbookListFromApi = false;
      if (state.wbSourceType === 'host' && state.wbSourceKey) {
        state.hostWorldInfoModule?.worldInfoCache?.delete?.(state.wbSourceKey);
      }
      if (state.wbTargetName && state.wbTargetName !== '__NEW_BLANK__') {
        state.hostWorldInfoModule?.worldInfoCache?.delete?.(state.wbTargetName);
      }
      refreshHostPresetNames();
      await ensureActiveResourcesHydrated({ forceRefreshWorldbooks: true });
      if (!state.presetDraft?.dirty) {
        resetPresetDraftFromHost(true);
      } else {
        reconcilePresetDraftWithLiveHost();
      }
      if (!state.wbDraft?.dirty) {
        resetWbDraftFromHost(true);
      } else {
        reconcileWbDraftWithLiveHost();
      }
      renderWorkbenchModal();

      if (!isUsingPresetTarget() && state.wbDraft && state.wbTargetName !== '__NEW_BLANK__') {
        const wbCount = Object.keys(state.wbDraft.data?.entries || {}).length;
        notifyToast('success', `已同步最新数据（当前世界书「${state.wbTargetName}」共 ${wbCount} 条）`);
      } else {
        notifyToast('success', '已重新同步最新预设与世界书条目');
      }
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
      state.selectedPresetRegexIds.clear();
      state.selectedPresetScriptIds.clear();
      await ensureActiveResourcesHydrated();
      renderWorkbenchModal();
      return;
    }
    if (action === 'set-wb-source-type') {
      state.wbSourceType = actionEl.getAttribute('data-src-type') || 'host';
      state.selectedWbItemUids.clear();
      await ensureActiveResourcesHydrated();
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
    if (action === 'toggle-source-group-mode') {
      const visibleItems = getFilteredPresetSourceItems();
      const currentlyGrouped =
        state.presetSourceGroupMode === 'grouped' ||
        (state.presetSourceGroupMode === 'auto' && visibleItems.length >= 10);
      state.presetSourceGroupMode = currentlyGrouped ? 'flat' : 'grouped';
      renderWorkbenchModal();
      return;
    }
    if (action === 'expand-all-source-groups') {
      const model = buildPresetGroupingModel(
        getFilteredPresetSourceItems(),
        getActivePresetSourceData()
      );
      for (const e of model.entries) {
        if (e.kind === 'group') state.expandedPresetSourceGroupKeys.add(e.groupKey);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'collapse-all-source-groups') {
      state.expandedPresetSourceGroupKeys.clear();
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-source-preset-group') {
      if (ev.target.closest('.st-ps-cb') || ev.target.closest('.st-ps-icon-act')) {
        return;
      }
      const gKey = actionEl.getAttribute('data-group-key');
      if (!gKey) return;
      if (state.expandedPresetSourceGroupKeys.has(gKey)) {
        state.expandedPresetSourceGroupKeys.delete(gKey);
      } else {
        state.expandedPresetSourceGroupKeys.add(gKey);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-check-source-group') {
      ev.stopPropagation();
      const gKey = actionEl.getAttribute('data-group-key');
      if (!gKey) return;
      const model = buildPresetGroupingModel(
        getFilteredPresetSourceItems(),
        getActivePresetSourceData()
      );
      const grp = model.entries.find((e) => e.kind === 'group' && e.groupKey === gKey);
      if (!grp) return;
      const selectable = grp.items.filter((x) => !x.isPureMarker);
      const allChecked =
        selectable.length > 0 &&
        selectable.every((x) => state.selectedPresetItemIds.has(x.identifier));
      for (const item of selectable) {
        if (allChecked) state.selectedPresetItemIds.delete(item.identifier);
        else state.selectedPresetItemIds.add(item.identifier);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'quick-insert-source-group') {
      ev.stopPropagation();
      const gKey = actionEl.getAttribute('data-group-key');
      if (!gKey) return;
      const model = buildPresetGroupingModel(
        getFilteredPresetSourceItems(),
        getActivePresetSourceData()
      );
      const grp = model.entries.find((e) => e.kind === 'group' && e.groupKey === gKey);
      if (!grp) return;
      const itemIds = grp.items
        .filter((x) => !x.isPureMarker)
        .map((x) => x.identifier);
      if (itemIds.length === 0) return;
      openOrExecuteInsertPositionPicker({
        mode: 'group',
        itemIds,
        groupLabel: grp.groupName,
      });
      return;
    }
    if (action === 'toggle-target-group-mode') {
      resetPresetDraftFromHost(false);
      const orderedCount = state.presetDraft
        ? extractPresetInspectItems(state.presetDraft.data).filter((x) => x.inOrder)
            .length
        : 0;
      const currentlyGrouped =
        state.presetTargetGroupMode === 'grouped' ||
        (state.presetTargetGroupMode === 'auto' && orderedCount >= 16);
      state.presetTargetGroupMode = currentlyGrouped ? 'flat' : 'grouped';
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-target-preset-group') {
      if (ev.target.closest('.st-ps-cb, .st-ps-icon-act')) {
        return;
      }
      const gKey = actionEl.getAttribute('data-group-key');
      if (!gKey) return;
      if (state.expandedPresetTargetGroupKeys.has(gKey)) {
        state.expandedPresetTargetGroupKeys.delete(gKey);
      } else {
        state.expandedPresetTargetGroupKeys.add(gKey);
      }
      renderWorkbenchModal();
      return;
    }

    // 左侧预览与单条秒插
    if (action === 'toggle-preset-preview') {
      ev.stopPropagation();
      const id = actionEl.getAttribute('data-item-id');
      if (!id) return;
      if (state.expandedPresetPreviewIds.has(id)) state.expandedPresetPreviewIds.delete(id);
      else state.expandedPresetPreviewIds.add(id);
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-preset-regex-preview') {
      ev.stopPropagation();
      const rxId = actionEl.getAttribute('data-regex-id');
      if (!rxId) return;
      if (state.expandedPresetRegexPreviewIds.has(rxId)) {
        state.expandedPresetRegexPreviewIds.delete(rxId);
      } else {
        state.expandedPresetRegexPreviewIds.add(rxId);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-preset-script-preview') {
      ev.stopPropagation();
      const scId = actionEl.getAttribute('data-script-id');
      if (!scId) return;
      if (state.expandedPresetScriptPreviewIds.has(scId)) {
        state.expandedPresetScriptPreviewIds.delete(scId);
      } else {
        state.expandedPresetScriptPreviewIds.add(scId);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-wb-preview') {
      ev.stopPropagation();
      const uid = Number(actionEl.getAttribute('data-uid'));
      if (!Number.isInteger(uid)) return;
      if (state.expandedWbPreviewUids.has(uid)) state.expandedWbPreviewUids.delete(uid);
      else state.expandedWbPreviewUids.add(uid);
      renderWorkbenchModal();
      return;
    }
    if (action === 'quick-insert-preset-item') {
      ev.stopPropagation();
      const id = actionEl.getAttribute('data-item-id');
      if (!id) return;
      openOrExecuteInsertPositionPicker({ mode: 'single', itemId: id });
      return;
    }
    if (action === 'quick-insert-preset-regex') {
      ev.stopPropagation();
      const rxId = actionEl.getAttribute('data-regex-id');
      if (!rxId) return;
      const allRx = extractPresetRegexInspectItems(getActivePresetSourceData());
      const found = allRx.find((r) => r.id === rxId);
      if (!found) return;
      const sourceTitle = getActivePresetSourceTitle() || '外部预设';
      const createdRx = insertRegexScriptsIntoPresetDraft([found], {
        sourceName: sourceTitle,
        sourceKind: 'preset_regex',
      });
      state.selectedPresetRegexIds.delete(rxId);
      state.justInsertedPresetIds.clear();
      state.justInsertedScriptIds.clear();
      state.justInsertedRegexIds = new Set(createdRx);
      state.mobilePane = 'right';
      state.pendingScrollToInserted = createdRx.length > 0;
      renderWorkbenchModal();
      notifyToast('success', `已将预设正则「${found.scriptName}」放进 B`);
      return;
    }
    if (action === 'quick-insert-preset-script') {
      ev.stopPropagation();
      const scId = actionEl.getAttribute('data-script-id');
      if (!scId) return;
      const srcData = getActivePresetSourceData();
      const allSc = extractPresetHelperScriptInspectItems(srcData);
      const found = allSc.find((s) => s.id === scId);
      if (!found) return;
      const sourceTitle = getActivePresetSourceTitle() || '外部预设';
      const createdSc = insertHelperScriptsIntoPresetDraft([found], {
        sourceName: sourceTitle,
        sourceKind: 'preset_script',
        sourceVariables: extractPresetHelperVariablesObject(srcData),
        syncVariables: state.insertPickerSyncScriptVars,
      });
      state.selectedPresetScriptIds.delete(scId);
      state.justInsertedPresetIds.clear();
      state.justInsertedRegexIds.clear();
      state.justInsertedScriptIds = new Set(createdSc);
      state.mobilePane = 'right';
      state.pendingScrollToInserted = createdSc.length > 0;
      renderWorkbenchModal();
      notifyToast('success', `已将预设脚本「${found.name}」放进 B`);
      return;
    }
    if (action === 'quick-insert-wb-item') {
      ev.stopPropagation();
      const uid = Number(actionEl.getAttribute('data-uid'));
      if (!Number.isInteger(uid)) return;
      openOrExecuteInsertPositionPicker({ mode: 'single', uid });
      return;
    }

    // 左侧多选勾选（含 Shift 连选）
    if (action === 'toggle-preset-regex') {
      if (ev.target.closest('.st-ps-row-btns')) return;
      const rxId = actionEl.getAttribute('data-regex-id');
      if (!rxId) return;
      if (state.selectedPresetRegexIds.has(rxId)) {
        state.selectedPresetRegexIds.delete(rxId);
      } else {
        state.selectedPresetRegexIds.add(rxId);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'select-all-visible-preset-regex') {
      for (const rx of getFilteredPresetSourceRegexItems()) {
        state.selectedPresetRegexIds.add(rx.id);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-preset-script') {
      if (ev.target.closest('.st-ps-row-btns')) return;
      const scId = actionEl.getAttribute('data-script-id');
      if (!scId) return;
      if (state.selectedPresetScriptIds.has(scId)) {
        state.selectedPresetScriptIds.delete(scId);
      } else {
        state.selectedPresetScriptIds.add(scId);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'select-all-visible-preset-script') {
      for (const sc of getFilteredPresetSourceScriptItems()) {
        state.selectedPresetScriptIds.add(sc.id);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-preset-item') {
      if (ev.target.closest('.st-ps-row-btns')) return;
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
      if (ev.target.closest('.st-ps-row-btns')) return;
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
      if (isUsingPresetTarget()) {
        for (const rx of getFilteredPresetSourceRegexItems()) {
          state.selectedPresetRegexIds.add(rx.id);
        }
        if (state.presetSourceFilter === 'script_only') {
          for (const sc of getFilteredPresetSourceScriptItems()) {
            state.selectedPresetScriptIds.add(sc.id);
          }
        }
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'clear-selected-preset') {
      state.selectedPresetItemIds.clear();
      state.selectedPresetRegexIds.clear();
      state.selectedPresetScriptIds.clear();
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

    // 右侧锚点选择（点击任意目标行 / 插前 / 插后）
    if (action === 'select-preset-anchor-row') {
      if (
        ev.target.closest('.st-ps-row-btns') ||
        ev.target.closest('.st-ps-cb') ||
        ev.target.closest('.st-ps-inline-unsew-btn')
      ) {
        return;
      }
      const id = actionEl.getAttribute('data-item-id');
      if (id) {
        if (state.presetAnchorTargetId === id) {
          state.presetAnchorPos = state.presetAnchorPos === 'before' ? 'after' : 'before';
        } else {
          state.presetAnchorTargetId = id;
        }
        renderWorkbenchModal();
      }
      return;
    }
    if (action === 'set-preset-anchor-exact') {
      ev.stopPropagation();
      const id = actionEl.getAttribute('data-item-id');
      const pos = actionEl.getAttribute('data-pos') || 'before';
      if (id) {
        state.presetAnchorTargetId = id;
        state.presetAnchorPos = pos;
        renderWorkbenchModal();
      }
      return;
    }
    if (action === 'set-preset-anchor-pos') {
      state.presetAnchorPos = actionEl.getAttribute('data-pos') || 'before';
      renderWorkbenchModal();
      return;
    }
    if (action === 'select-wb-anchor-row') {
      if (
        ev.target.closest('.st-ps-row-btns') ||
        ev.target.closest('.st-ps-cb') ||
        ev.target.closest('.st-ps-lamp') ||
        ev.target.closest('.st-ps-inline-unsew-btn')
      ) {
        return;
      }
      const uid = Number(actionEl.getAttribute('data-uid'));
      if (Number.isInteger(uid)) {
        if (Number(state.wbAnchorTargetUid) === uid) {
          state.wbAnchorPos = state.wbAnchorPos === 'before' ? 'after' : 'before';
        } else {
          state.wbAnchorTargetUid = uid;
        }
        renderWorkbenchModal();
      }
      return;
    }
    if (action === 'set-wb-anchor-exact') {
      ev.stopPropagation();
      const uid = Number(actionEl.getAttribute('data-uid'));
      const pos = actionEl.getAttribute('data-pos') || 'after';
      if (Number.isInteger(uid)) {
        state.wbAnchorTargetUid = uid;
        state.wbAnchorPos = pos;
        renderWorkbenchModal();
      }
      return;
    }
    if (action === 'set-wb-anchor-pos') {
      state.wbAnchorPos = actionEl.getAttribute('data-pos') || 'after';
      renderWorkbenchModal();
      return;
    }

    // 分步插入到右侧草稿
    if (action === 'stage-preset-into-preset') {
      const n = stageCheckedItemsIntoTargetPreset({ fromWorldbook: false });
      if (n > 0) renderWorkbenchModal();
      return;
    }
    if (action === 'stage-wb-into-preset') {
      const n = stageCheckedItemsIntoTargetPreset({ fromWorldbook: true });
      if (n > 0) renderWorkbenchModal();
      return;
    }
    if (action === 'stage-wb-into-wb') {
      stageCheckedItemsIntoTargetWb({ fromPreset: false });
      renderWorkbenchModal();
      return;
    }
    if (action === 'stage-preset-into-wb') {
      stageCheckedItemsIntoTargetWb({ fromPreset: true });
      renderWorkbenchModal();
      return;
    }

    // 右侧草稿行操作（上下移动、启用、展开编辑、一键剥壳、删除、重置）
    if (action === 'unwrap-draft-preset-setvar') {
      ev.stopPropagation();
      const id = actionEl.getAttribute('data-item-id');
      const p = state.presetDraft?.data?.prompts?.find((x) => x.identifier === id);
      if (p) {
        const nextContent = unwrapSetvarContent(p.content);
        if (nextContent !== p.content) {
          p.content = nextContent;
          state.presetDraft.dirty = true;
          notifyToast('success', `已剥去「${p.name || id}」的 setvar 变量壳，转为直出提示词`);
          renderWorkbenchModal();
        }
      }
      return;
    }
    if (action === 'move-draft-preset-item') {
      ev.stopPropagation();
      stepMovePresetDraftEntry(
        actionEl.getAttribute('data-item-id'),
        actionEl.getAttribute('data-dir')
      );
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-target-preset-enable') {
      ev.stopPropagation();
      togglePresetDraftEntryEnabled(actionEl.getAttribute('data-item-id'));
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-target-preset-expand') {
      ev.stopPropagation();
      const id = actionEl.getAttribute('data-item-id');
      if (state.expandedTargetPresetIds.has(id)) state.expandedTargetPresetIds.delete(id);
      else state.expandedTargetPresetIds.add(id);
      renderWorkbenchModal();
      return;
    }
    if (action === 'delete-draft-preset-item') {
      ev.stopPropagation();
      const id = actionEl.getAttribute('data-item-id');
      const wasStaged = state.presetDraft?.stagedMeta?.get(id);
      deletePresetDraftEntry(id);
      state.justInsertedPresetIds.delete(id);
      if (state.presetDraft) {
        state.presetDraft.dirty =
          state.presetDraft.stagedMeta.size > 0 ||
          (state.presetDraft.stagedRegexMeta?.size || 0) > 0 ||
          (state.presetDraft.stagedScriptMeta?.size || 0) > 0 ||
          state.presetDraft.dirty;
      }
      if (wasStaged) {
        notifyToast('info', `已从 B 拆回「${wasStaged.name || id}」`);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'move-draft-preset-regex') {
      ev.stopPropagation();
      stepMovePresetDraftRegex(
        actionEl.getAttribute('data-regex-id'),
        actionEl.getAttribute('data-dir')
      );
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-target-regex-enable') {
      ev.stopPropagation();
      togglePresetDraftRegexEnabled(actionEl.getAttribute('data-regex-id'));
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-target-regex-expand') {
      if (
        ev.target.closest('.st-ps-cb') ||
        ev.target.closest('.st-ps-inline-unsew-btn') ||
        (ev.target.closest('.st-ps-row-btns') && !actionEl.classList.contains('st-ps-icon-act'))
      ) {
        return;
      }
      ev.stopPropagation();
      const rxId = actionEl.getAttribute('data-regex-id');
      if (!rxId) return;
      if (state.expandedTargetRegexIds.has(rxId)) state.expandedTargetRegexIds.delete(rxId);
      else state.expandedTargetRegexIds.add(rxId);
      renderWorkbenchModal();
      return;
    }
    if (action === 'delete-draft-preset-regex') {
      ev.stopPropagation();
      const rxId = actionEl.getAttribute('data-regex-id');
      const wasStaged = state.presetDraft?.stagedRegexMeta?.get(rxId);
      deletePresetDraftRegex(rxId);
      if (wasStaged) {
        notifyToast('info', `已从 B 拆回预设正则「${wasStaged.name || rxId}」`);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'move-draft-preset-script') {
      ev.stopPropagation();
      stepMovePresetDraftScript(
        actionEl.getAttribute('data-script-id'),
        actionEl.getAttribute('data-dir')
      );
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-target-script-enable') {
      ev.stopPropagation();
      togglePresetDraftScriptEnabled(actionEl.getAttribute('data-script-id'));
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-target-script-expand') {
      if (
        ev.target.closest('.st-ps-cb') ||
        ev.target.closest('.st-ps-inline-unsew-btn') ||
        (ev.target.closest('.st-ps-row-btns') && !actionEl.classList.contains('st-ps-icon-act'))
      ) {
        return;
      }
      ev.stopPropagation();
      const scId = actionEl.getAttribute('data-script-id');
      if (!scId) return;
      if (state.expandedTargetScriptIds.has(scId)) state.expandedTargetScriptIds.delete(scId);
      else state.expandedTargetScriptIds.add(scId);
      renderWorkbenchModal();
      return;
    }
    if (action === 'delete-draft-preset-script') {
      ev.stopPropagation();
      const scId = actionEl.getAttribute('data-script-id');
      const wasStaged = state.presetDraft?.stagedScriptMeta?.get(scId);
      deletePresetDraftScript(scId);
      if (wasStaged) {
        notifyToast('info', `已从 B 拆回预设脚本「${wasStaged.name || scId}」`);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'unstitch-all-staged-preset') {
      ev.stopPropagation();
      const ids = [...(state.presetDraft?.stagedMeta?.keys() || [])];
      const rxIds = [...(state.presetDraft?.stagedRegexMeta?.keys() || [])];
      const scIds = [...(state.presetDraft?.stagedScriptMeta?.keys() || [])];
      for (const id of ids) {
        deletePresetDraftEntry(id);
        state.justInsertedPresetIds.delete(id);
      }
      for (const rxId of rxIds) {
        deletePresetDraftRegex(rxId);
        state.justInsertedRegexIds.delete(rxId);
      }
      for (const scId of scIds) {
        deletePresetDraftScript(scId);
        state.justInsertedScriptIds.delete(scId);
      }
      if (state.presetDraft) state.presetDraft.dirty = false;
      notifyToast(
        'success',
        `已全部拆回本次新放入的 ${ids.length + rxIds.length + scIds.length} 项`
      );
      renderWorkbenchModal();
      return;
    }
    if (action === 'unstitch-staged-preset-source') {
      ev.stopPropagation();
      const srcName = actionEl.getAttribute('data-source-name') || '';
      const ids = [];
      const rxIds = [];
      const scIds = [];
      for (const [id, meta] of state.presetDraft?.stagedMeta?.entries() || []) {
        if (String(meta?.sourceName || '') === srcName) ids.push(id);
      }
      for (const [rxId, meta] of state.presetDraft?.stagedRegexMeta?.entries() || []) {
        if (String(meta?.sourceName || '') === srcName) rxIds.push(rxId);
      }
      for (const [scId, meta] of state.presetDraft?.stagedScriptMeta?.entries() || []) {
        if (String(meta?.sourceName || '') === srcName) scIds.push(scId);
      }
      for (const id of ids) {
        deletePresetDraftEntry(id);
        state.justInsertedPresetIds.delete(id);
      }
      for (const rxId of rxIds) {
        deletePresetDraftRegex(rxId);
        state.justInsertedRegexIds.delete(rxId);
      }
      for (const scId of scIds) {
        deletePresetDraftScript(scId);
        state.justInsertedScriptIds.delete(scId);
      }
      if (state.presetDraft) {
        state.presetDraft.dirty =
          state.presetDraft.stagedMeta.size > 0 ||
          (state.presetDraft.stagedRegexMeta?.size || 0) > 0 ||
          (state.presetDraft.stagedScriptMeta?.size || 0) > 0;
      }
      notifyToast(
        'success',
        `已从 B 拆回来自「${srcName}」的 ${ids.length + rxIds.length + scIds.length} 项`
      );
      renderWorkbenchModal();
      return;
    }
    if (action === 'reset-preset-draft') {
      state.justInsertedPresetIds.clear();
      state.justInsertedRegexIds.clear();
      state.justInsertedScriptIds.clear();
      resetPresetDraftFromHost(true);
      renderWorkbenchModal();
      return;
    }

    if (action === 'move-draft-wb-item') {
      ev.stopPropagation();
      stepMoveWbDraftEntry(actionEl.getAttribute('data-uid'), actionEl.getAttribute('data-dir'));
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-target-wb-enable') {
      ev.stopPropagation();
      const u = Number(actionEl.getAttribute('data-uid'));
      const entry = state.wbDraft?.data?.entries?.[String(u)];
      if (entry) {
        entry.disable = !entry.disable;
        state.wbDraft.dirty = true;
        renderWorkbenchModal();
      }
      return;
    }
    if (action === 'toggle-target-wb-lamp') {
      ev.stopPropagation();
      const u = Number(actionEl.getAttribute('data-uid'));
      const entry = state.wbDraft?.data?.entries?.[String(u)];
      if (entry) {
        entry.constant = !entry.constant;
        state.wbDraft.dirty = true;
        renderWorkbenchModal();
      }
      return;
    }
    if (action === 'toggle-target-wb-expand') {
      ev.stopPropagation();
      const u = Number(actionEl.getAttribute('data-uid'));
      if (state.expandedTargetWbUids.has(u)) state.expandedTargetWbUids.delete(u);
      else state.expandedTargetWbUids.add(u);
      renderWorkbenchModal();
      return;
    }
    if (action === 'delete-draft-wb-item') {
      ev.stopPropagation();
      const uid = Number(actionEl.getAttribute('data-uid'));
      const wasStaged = state.wbDraft?.stagedMeta?.get(uid);
      deleteWbDraftEntry(uid);
      state.justInsertedWbUids.delete(uid);
      if (wasStaged) {
        notifyToast('info', `已从 B 拆回「${wasStaged.name || `#${uid}`}」`);
      }
      renderWorkbenchModal();
      return;
    }
    if (action === 'unstitch-all-staged-wb') {
      ev.stopPropagation();
      const uids = [...(state.wbDraft?.stagedMeta?.keys() || [])];
      for (const u of uids) {
        deleteWbDraftEntry(u);
        state.justInsertedWbUids.delete(Number(u));
      }
      if (state.wbDraft) state.wbDraft.dirty = false;
      notifyToast('success', `已全部拆回本次新放入的 ${uids.length} 条设定`);
      renderWorkbenchModal();
      return;
    }
    if (action === 'unstitch-staged-wb-source') {
      ev.stopPropagation();
      const srcName = actionEl.getAttribute('data-source-name') || '';
      const uids = [];
      for (const [u, meta] of state.wbDraft?.stagedMeta?.entries() || []) {
        if (String(meta?.sourceName || '') === srcName) uids.push(Number(u));
      }
      for (const u of uids) {
        deleteWbDraftEntry(u);
        state.justInsertedWbUids.delete(Number(u));
      }
      if (state.wbDraft) {
        state.wbDraft.dirty = state.wbDraft.stagedMeta.size > 0;
      }
      notifyToast('success', `已从 B 拆回来自「${srcName}」的 ${uids.length} 条设定`);
      renderWorkbenchModal();
      return;
    }
    if (action === 'reset-wb-draft') {
      state.justInsertedWbUids.clear();
      resetWbDraftFromHost(true);
      renderWorkbenchModal();
      return;
    }

    // 历史批次抽屉与保存动作
    if (action === 'toggle-preset-history-drawer') {
      state.presetShowHistoryDrawer = !state.presetShowHistoryDrawer;
      renderWorkbenchModal();
      return;
    }
    if (action === 'toggle-wb-history-drawer') {
      state.wbShowHistoryDrawer = !state.wbShowHistoryDrawer;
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
    if (action === 'backup-base-preset') {
      const data = readHostOpenAiPreset(state.presetTargetName);
      if (data) downloadJsonFile(`${state.presetTargetName}_备份.json`, data);
      return;
    }
    if (action === 'backup-base-wb') {
      if (state.wbTargetName && state.wbTargetName !== '__NEW_BLANK__') {
        const data = await readHostWorldbook(state.wbTargetName);
        downloadJsonFile(`${state.wbTargetName}_备份.json`, data);
      }
      return;
    }
    if (action === 'execute-preset-stitch') {
      const explicitSaveMode = actionEl.getAttribute('data-save-mode') || '';
      await commitPresetDraftSave({ fromWorldbook: false, downloadOnly: false, explicitSaveMode });
      return;
    }
    if (action === 'download-stitched-preset') {
      await commitPresetDraftSave({ fromWorldbook: false, downloadOnly: true });
      return;
    }
    if (action === 'execute-wb-to-preset') {
      const explicitSaveMode = actionEl.getAttribute('data-save-mode') || '';
      await commitPresetDraftSave({ fromWorldbook: true, downloadOnly: false, explicitSaveMode });
      return;
    }
    if (action === 'download-wb-to-preset') {
      await commitPresetDraftSave({ fromWorldbook: true, downloadOnly: true });
      return;
    }
    if (action === 'execute-wb-stitch') {
      const explicitSaveMode = actionEl.getAttribute('data-save-mode') || '';
      await commitWbDraftSave({ fromPreset: false, downloadOnly: false, explicitSaveMode });
      return;
    }
    if (action === 'download-stitched-wb') {
      await commitWbDraftSave({ fromPreset: false, downloadOnly: true });
      return;
    }
    if (action === 'execute-preset-to-wb') {
      const explicitSaveMode = actionEl.getAttribute('data-save-mode') || '';
      await commitWbDraftSave({ fromPreset: true, downloadOnly: false, explicitSaveMode });
      return;
    }
    if (action === 'download-preset-to-wb') {
      await commitWbDraftSave({ fromPreset: true, downloadOnly: true });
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
    if (target.hasAttribute?.('data-row-jump-kind')) {
      commitRowJumpFromInput(target);
      return;
    }
    if (target.hasAttribute?.('data-order-uid')) {
      commitWbOrderFromInput(target);
      return;
    }

    const changeKey = target.getAttribute('data-change');
    if (!changeKey) return;

    if (changeKey === 'manage-preset-filter') {
      state.managePresetFilter = target.value || 'all_ordered';
      renderWorkbenchModal();
      return;
    }
    if (changeKey === 'manage-wb-filter') {
      state.manageWbFilter = target.value || 'all';
      renderWorkbenchModal();
      return;
    }
    if (changeKey === 'toggle-wb-auto-sync-order') {
      state.wbAutoSyncOrderOnMove = Boolean(target.checked);
      renderWorkbenchModal();
      return;
    }

    if (changeKey === 'unified-any-source-select') {
      const val = String(target.value || '');
      const curTgtDomain = isUsingPresetTarget() ? 'preset' : 'worldbook';
      if (val.startsWith('preset_ext::')) {
        state.presetSourceType = 'external';
        state.presetSourceKey = val.slice('preset_ext::'.length);
        state.selectedPresetItemIds.clear();
        state.selectedPresetRegexIds.clear();
        state.selectedPresetScriptIds.clear();
        applySourceTargetDomainPair('preset', curTgtDomain);
      } else if (val.startsWith('preset_host::')) {
        state.presetSourceType = 'host';
        state.presetSourceKey = val.slice('preset_host::'.length);
        state.selectedPresetItemIds.clear();
        state.selectedPresetRegexIds.clear();
        state.selectedPresetScriptIds.clear();
        applySourceTargetDomainPair('preset', curTgtDomain);
      } else if (val.startsWith('wb_ext::')) {
        state.wbSourceType = 'external';
        state.wbSourceKey = val.slice('wb_ext::'.length);
        state.selectedWbItemUids.clear();
        applySourceTargetDomainPair('worldbook', curTgtDomain);
      } else if (val.startsWith('wb_host::')) {
        state.wbSourceType = 'host';
        state.wbSourceKey = val.slice('wb_host::'.length);
        state.selectedWbItemUids.clear();
        applySourceTargetDomainPair('worldbook', curTgtDomain);
      }
      await ensureActiveResourcesHydrated();
      renderWorkbenchModal();
    } else if (changeKey === 'unified-any-target-select') {
      const val = String(target.value || '');
      const curSrcDomain = isUsingPresetSource() ? 'preset' : 'worldbook';
      if (val.startsWith('preset_target::')) {
        state.presetTargetName = val.slice('preset_target::'.length);
        state.presetNewNameDirty = false;
        applySourceTargetDomainPair(curSrcDomain, 'preset');
        await ensureActiveResourcesHydrated();
        resetPresetDraftFromHost(true);
      } else if (val.startsWith('wb_target::')) {
        state.wbTargetName = val.slice('wb_target::'.length);
        state.wbNewNameDirty = false;
        if (state.wbTargetName === '__NEW_BLANK__') state.wbSaveMode = 'save_as';
        applySourceTargetDomainPair(curSrcDomain, 'worldbook');
        await ensureActiveResourcesHydrated();
        resetWbDraftFromHost(true);
      }
      renderWorkbenchModal();
    } else if (changeKey === 'unified-preset-source-select') {
      const val = String(target.value || '');
      if (val.startsWith('ext::')) {
        state.presetSourceType = 'external';
        state.presetSourceKey = val.slice(5);
      } else if (val.startsWith('host::')) {
        state.presetSourceType = 'host';
        state.presetSourceKey = val.slice(6);
      } else {
        state.presetSourceKey = val;
      }
      state.selectedPresetItemIds.clear();
      state.selectedPresetRegexIds.clear();
      state.selectedPresetScriptIds.clear();
      await ensureActiveResourcesHydrated();
      renderWorkbenchModal();
    } else if (changeKey === 'unified-wb-source-select') {
      const val = String(target.value || '');
      if (val.startsWith('ext::')) {
        state.wbSourceType = 'external';
        state.wbSourceKey = val.slice(5);
      } else if (val.startsWith('host::')) {
        state.wbSourceType = 'host';
        state.wbSourceKey = val.slice(6);
      } else {
        state.wbSourceKey = val;
      }
      state.selectedWbItemUids.clear();
      await ensureActiveResourcesHydrated();
      renderWorkbenchModal();
    } else if (changeKey === 'preset-filter-select') {
      state.presetSourceFilter = target.value || 'custom';
      renderWorkbenchModal();
    } else if (changeKey === 'wb-filter-select') {
      state.wbSourceFilter = target.value || 'all';
      renderWorkbenchModal();
    } else if (changeKey === 'preset-save-mode-select') {
      state.presetSaveMode = target.value || 'save_as';
      renderWorkbenchModal();
    } else if (changeKey === 'wb-save-mode-select') {
      state.wbSaveMode = target.value || 'save_as';
      renderWorkbenchModal();
    } else if (changeKey === 'preset-source-select') {
      state.presetSourceKey = target.value;
      state.selectedPresetItemIds.clear();
      state.selectedPresetRegexIds.clear();
      state.selectedPresetScriptIds.clear();
      await ensureActiveResourcesHydrated();
      renderWorkbenchModal();
    } else if (changeKey === 'wb-source-select') {
      state.wbSourceKey = target.value;
      state.selectedWbItemUids.clear();
      await ensureActiveResourcesHydrated();
      renderWorkbenchModal();
    } else if (changeKey === 'preset-target-select') {
      state.presetTargetName = target.value;
      state.presetNewNameDirty = false;
      await ensureActiveResourcesHydrated();
      resetPresetDraftFromHost(true);
      renderWorkbenchModal();
    } else if (changeKey === 'preset-anchor-target-select') {
      state.presetAnchorTargetId = target.value;
      renderWorkbenchModal();
    } else if (changeKey === 'preset-switch-active') {
      state.presetSwitchActiveAfterSave = Boolean(target.checked);
    } else if (changeKey === 'preset-add-prefix') {
      state.presetAddSourcePrefix = Boolean(target.checked);
    } else if (changeKey === 'wb-target-select') {
      state.wbTargetName = target.value;
      state.wbNewNameDirty = false;
      if (state.wbTargetName === '__NEW_BLANK__') state.wbSaveMode = 'save_as';
      await ensureActiveResourcesHydrated();
      resetWbDraftFromHost(true);
      renderWorkbenchModal();
    } else if (changeKey === 'wb-anchor-target-select') {
      const v = target.value;
      state.wbAnchorTargetUid = v === '__TOP__' || v === '__BOTTOM__' ? v : Number(v);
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
    } else if (changeKey === 'conv-to-preset-pos-mode') {
      state.convToPresetPositionMode = target.value;
      renderWorkbenchModal();
    } else if (changeKey === 'edit-draft-preset-role') {
      const id = target.getAttribute('data-item-id');
      const p = state.presetDraft?.data?.prompts?.find((x) => x.identifier === id);
      if (p) {
        p.role = target.value;
        state.presetDraft.dirty = true;
        renderWorkbenchModal();
      }
    } else if (changeKey === 'edit-draft-preset-injpos') {
      const id = target.getAttribute('data-item-id');
      const p = state.presetDraft?.data?.prompts?.find((x) => x.identifier === id);
      if (p) {
        p.injection_position = Number(target.value);
        state.presetDraft.dirty = true;
        renderWorkbenchModal();
      }
    } else if (changeKey === 'toggle-insert-picker-include-regexes') {
      state.insertPickerIncludeMatchedRegexes = Boolean(target.checked);
    } else if (changeKey === 'toggle-insert-picker-sync-groups') {
      state.insertPickerSyncPromptGroups = Boolean(target.checked);
    } else if (changeKey === 'toggle-insert-picker-sync-script-vars') {
      state.insertPickerSyncScriptVars = Boolean(target.checked);
    } else if (changeKey === 'edit-draft-wb-pos') {
      const u = Number(target.getAttribute('data-uid'));
      const e = state.wbDraft?.data?.entries?.[String(u)];
      if (e) {
        e.position = Number(target.value);
        state.wbDraft.dirty = true;
        renderWorkbenchModal();
      }
    }
  });

  modal.addEventListener('input', (ev) => {
    const target = ev.target;
    const inputKey = target.getAttribute('data-input');
    if (!inputKey) return;

    if (inputKey === 'manage-search') {
      const cursor = target.selectionStart;
      state.manageSearch = target.value;
      renderWorkbenchModal();
      const nextInput = modal.querySelector('[data-input="manage-search"]');
      if (nextInput) {
        nextInput.focus();
        try {
          nextInput.setSelectionRange(cursor, cursor);
        } catch (_e) {}
      }
      return;
    }
    if (inputKey === 'manage-batch-target-row') {
      state.manageBatchTargetRow = target.value;
      return;
    }
    if (inputKey === 'edit-draft-wb-outlet') {
      const u = Number(target.getAttribute('data-uid'));
      const e = state.wbDraft?.data?.entries?.[String(u)];
      if (e) {
        e.outletName = target.value;
        if (!e.extensions || typeof e.extensions !== 'object') e.extensions = {};
        e.extensions.outlet_name = target.value;
        state.wbDraft.dirty = true;
      }
      return;
    }
    if (inputKey === 'resource-picker-search') {
      const cursor = target.selectionStart;
      state.pickerSearch = target.value;
      renderWorkbenchModal();
      const nextInput = modal.querySelector('[data-input="resource-picker-search"]');
      if (nextInput) {
        nextInput.focus();
        try {
          nextInput.setSelectionRange(cursor, cursor);
        } catch (_e) {}
      }
      return;
    }
    if (inputKey === 'insert-pos-picker-search') {
      const cursor = target.selectionStart;
      state.insertPickerSearch = target.value;
      renderWorkbenchModal();
      const nextInput = modal.querySelector('[data-input="insert-pos-picker-search"]');
      if (nextInput) {
        nextInput.focus();
        try {
          nextInput.setSelectionRange(cursor, cursor);
        } catch (_e) {}
      }
      return;
    }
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
    } else if (inputKey === 'conv-to-wb-key') {
      state.convToWbDefaultKey = target.value;
    } else if (inputKey === 'conv-to-wb-depth') {
      state.convToWbDepth = Math.max(0, Number(target.value) || 0);
    } else if (inputKey === 'conv-to-preset-depth') {
      state.convToPresetDepth = Math.max(0, Number(target.value) || 0);
    } else if (inputKey === 'edit-draft-preset-name') {
      const id = target.getAttribute('data-item-id');
      const p = state.presetDraft?.data?.prompts?.find((x) => x.identifier === id);
      if (p) {
        p.name = target.value;
        state.presetDraft.dirty = true;
      }
    } else if (inputKey === 'edit-draft-preset-depth') {
      const id = target.getAttribute('data-item-id');
      const p = state.presetDraft?.data?.prompts?.find((x) => x.identifier === id);
      if (p) {
        p.injection_depth = Math.max(0, Number(target.value) || 0);
        state.presetDraft.dirty = true;
      }
    } else if (inputKey === 'edit-draft-preset-content') {
      const id = target.getAttribute('data-item-id');
      const p = state.presetDraft?.data?.prompts?.find((x) => x.identifier === id);
      if (p) {
        p.content = target.value;
        state.presetDraft.dirty = true;
      }
    } else if (inputKey === 'edit-draft-regex-name') {
      const rxId = target.getAttribute('data-regex-id');
      const rx = state.presetDraft?.data?.extensions?.regex_scripts?.find(
        (x) => String(x?.id || '') === rxId
      );
      if (rx) {
        rx.scriptName = target.value;
        state.presetDraft.dirty = true;
      }
    } else if (inputKey === 'edit-draft-regex-find') {
      const rxId = target.getAttribute('data-regex-id');
      const rx = state.presetDraft?.data?.extensions?.regex_scripts?.find(
        (x) => String(x?.id || '') === rxId
      );
      if (rx) {
        rx.findRegex = target.value;
        state.presetDraft.dirty = true;
      }
    } else if (inputKey === 'edit-draft-regex-replace') {
      const rxId = target.getAttribute('data-regex-id');
      const rx = state.presetDraft?.data?.extensions?.regex_scripts?.find(
        (x) => String(x?.id || '') === rxId
      );
      if (rx) {
        rx.replaceString = target.value;
        state.presetDraft.dirty = true;
      }
    } else if (inputKey === 'edit-draft-script-name') {
      const scId = target.getAttribute('data-script-id');
      if (scId) {
        updatePresetDraftScriptField(scId, 'name', target.value);
      }
    } else if (inputKey === 'edit-draft-script-content') {
      const scId = target.getAttribute('data-script-id');
      if (scId) {
        updatePresetDraftScriptField(scId, 'content', target.value);
      }
    } else if (inputKey === 'edit-draft-wb-comment') {
      const u = Number(target.getAttribute('data-uid'));
      const e = state.wbDraft?.data?.entries?.[String(u)];
      if (e) {
        e.comment = target.value;
        state.wbDraft.dirty = true;
      }
    } else if (inputKey === 'edit-draft-wb-keys') {
      const u = Number(target.getAttribute('data-uid'));
      const e = state.wbDraft?.data?.entries?.[String(u)];
      if (e) {
        e.key = normalizeStringArray(target.value);
        state.wbDraft.dirty = true;
      }
    } else if (inputKey === 'edit-draft-wb-depth') {
      const u = Number(target.getAttribute('data-uid'));
      const e = state.wbDraft?.data?.entries?.[String(u)];
      if (e) {
        e.depth = Math.max(0, Number(target.value) || 0);
        state.wbDraft.dirty = true;
      }
    } else if (inputKey === 'edit-draft-wb-content') {
      const u = Number(target.getAttribute('data-uid'));
      const e = state.wbDraft?.data?.entries?.[String(u)];
      if (e) {
        e.content = target.value;
        state.wbDraft.dirty = true;
      }
    }
  });
}

/* ============================================================================
 * 入口挂载与清理钩子
 * ========================================================================== */

function syncHostEntryButtons() {
  const settings = getSettings();

  let topBtn = document.getElementById('st_ps_topbar_holder');
  if (settings.showTopbarButton) {
    if (!topBtn) {
      const topBar =
        document.getElementById('top-settings-holder') || document.getElementById('top-bar');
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
    <span>检测到新版本可用</span>
    <button id="st_ps_settings_do_update_btn" type="button" class="menu_button interactable st-ps-compact-btn st-ps-btn-accent" ${state.isUpdatingExtension ? 'disabled' : ''}>
      ${state.isUpdatingExtension ? '更新中…' : '立即更新'}
    </button>
  `;
  banner.querySelector('#st_ps_settings_do_update_btn')?.addEventListener('click', () => {
    performExtensionSelfUpdate();
  });
}

async function mountSettingsPanel() {
  if (document.getElementById('st_ps_settings_panel')) return;
  const container =
    document.getElementById('extensions_settings2') ||
    document.getElementById('extensions_settings');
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

    if (verLabel) verLabel.textContent = `v${CURRENT_EXT_VERSION}`;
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
          if (m === 'manage' || m === 'sort' || m === 'order') {
            await openWorkbenchModal('manage');
          } else if (m === 'manage_wb') {
            await openWorkbenchModal('manage_wb');
          } else if (m === 'wb' || m === 'worldbook') {
            await openWorkbenchModal('worldbook');
          } else if (m === 'convert') {
            await openWorkbenchModal('convert');
          } else {
            await openWorkbenchModal('preset');
          }
          return '';
        },
        helpString:
          '打开预设与世界书缝合/排序管理（参数：manage / preset / worldbook / convert）',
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
  const presetChangedEvt = evTypes.OAI_PRESET_CHANGED_AFTER || 'oai_preset_changed_after';
  if (evSource?.on && presetChangedEvt) {
    const onHostPresetChanged = () => {
      if (state.modalOpen) return;
      state.loadedHostPresets.clear();
      if (!state.presetDraft?.dirty) {
        const curActive = getActiveOpenAiPresetName();
        if (curActive) {
          state.presetTargetName = curActive;
          state.presetNewNameDirty = false;
        }
        state.presetDraft = null;
      }
    };
    evSource.on(presetChangedEvt, onHostPresetChanged);
    state.disposers.push(() => evSource.removeListener?.(presetChangedEvt, onHostPresetChanged));
  }

  const worldUpdatedEvt = evTypes.WORLDINFO_UPDATED || 'worldinfo_updated';
  if (evSource?.on && worldUpdatedEvt) {
    const onHostWorldInfoUpdated = (updatedName, updatedData) => {
      const clean = String(updatedName || '')
        .trim()
        .replace(/\.json$/i, '');
      if (!clean) return;
      if (updatedData && typeof updatedData === 'object') {
        state.loadedHostWorldbooks.set(clean, ensureValidWorldbookObject(deepClone(updatedData)));
      } else {
        state.loadedHostWorldbooks.delete(clean);
      }
      if (state.wbDraft && state.wbDraft.baseName === clean) {
        if (!state.wbDraft.dirty) {
          resetWbDraftFromHost(true);
        } else {
          reconcileWbDraftWithLiveHost();
        }
      }
      if (state.modalOpen) {
        renderWorkbenchModal();
      }
    };
    evSource.on(worldUpdatedEvt, onHostWorldInfoUpdated);
    state.disposers.push(() => evSource.removeListener?.(worldUpdatedEvt, onHostWorldInfoUpdated));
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

setTimeout(() => {
  if (!state.initialized) {
    initExtensionRuntime().catch((err) => {
      console.error(`[${MODULE_ID}] 初始化异常:`, err);
    });
  }
}, 50);
