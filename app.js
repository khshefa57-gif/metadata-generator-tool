(() => {
  "use strict";

  const DEFAULT_MODEL = "gemini-3.5-flash-lite";

  const ADOBE_CATEGORIES = [
    "1 - Animals",
    "2 - Buildings and Architecture",
    "3 - Business",
    "4 - Drinks",
    "5 - The Environment",
    "6 - States of Mind",
    "7 - Food",
    "8 - Graphic Resources",
    "9 - Hobbies and Leisure",
    "10 - Industry",
    "11 - Landscapes",
    "12 - Lifestyle",
    "13 - People",
    "14 - Plants and Flowers",
    "15 - Culture and Religion",
    "16 - Science",
    "17 - Social Issues",
    "18 - Sports",
    "19 - Technology",
    "20 - Transport",
    "21 - Travel"
  ];

  const state = {
    apiKeys: [], // [{ id, key, status: "untested" | "ready" | "cooldown" | "invalid" }]
    keyCursor: 0,
    model: DEFAULT_MODEL,
    mode: "metadata", // "metadata" | "prompt"
    platform: "AdobeStock",
    assetType: "Images",
    settingsEnabled: true,
    titleMin: 5,
    titleMax: 20,
    kwMin: 15,
    kwMax: 49,
    descMin: 50,
    descMax: 200,
    customPrompt: "",
    relevantKw: true,
    relatedKw: true,
    transparentBg: false,
    silhouette: false,
    singleWordKeywords: false,
    darkMode: false,
    isProcessing: false,
    assets: []
  };

  // Storage wrapper (Chrome Extension + standalone fallback)
  const storage = {
    async get(keys) {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        return new Promise((resolve) => chrome.storage.local.get(keys, resolve));
      }
      const out = {};
      keys.forEach((k) => {
        const val = localStorage.getItem(k);
        if (val !== null) {
          try { out[k] = JSON.parse(val); } catch { out[k] = val; }
        }
      });
      return out;
    },
    async set(obj) {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        return new Promise((resolve) => chrome.storage.local.set(obj, resolve));
      }
      Object.entries(obj).forEach(([k, v]) => {
        localStorage.setItem(k, JSON.stringify(v));
      });
    }
  };

  const els = {
    geminiStatusBtn: document.getElementById("geminiStatusBtn"),
    geminiStatusText: document.getElementById("geminiStatusText"),
    modelBadgeText: document.getElementById("modelBadgeText"),
    sidebarKeyCount: document.getElementById("sidebarKeyCount"),
    headerExportBtn: document.getElementById("headerExportBtn"),
    openTutorialBtn: document.getElementById("openTutorialBtn"),
    sidebarHelpBtn: document.getElementById("sidebarHelpBtn"),
    themeToggleBtn: document.getElementById("themeToggleBtn"),
    themeIconMoon: document.getElementById("themeIconMoon"),
    themeIconSun: document.getElementById("themeIconSun"),
    openApiModalBtn: document.getElementById("openApiModalBtn"),
    apiModal: document.getElementById("apiModal"),
    closeApiModalBtn: document.getElementById("closeApiModalBtn"),
    apiKeyInput: document.getElementById("apiKeyInput"),
    addApiKeysBtn: document.getElementById("addApiKeysBtn"),
    savedKeysCount: document.getElementById("savedKeysCount"),
    savedKeysList: document.getElementById("savedKeysList"),
    clearAllKeysBtn: document.getElementById("clearAllKeysBtn"),
    geminiModelSelect: document.getElementById("geminiModelSelect"),
    customModelInput: document.getElementById("customModelInput"),
    testAllKeysBtn: document.getElementById("testAllKeysBtn"),
    saveApiKeyBtn: document.getElementById("saveApiKeyBtn"),
    apiTestResult: document.getElementById("apiTestResult"),
    helpModal: document.getElementById("helpModal"),
    closeHelpModalBtn: document.getElementById("closeHelpModalBtn"),
    closeHelpDoneBtn: document.getElementById("closeHelpDoneBtn"),
    settingsToggle: document.getElementById("settingsToggle"),
    settingsToggleLabel: document.getElementById("settingsToggleLabel"),
    settingsBody: document.getElementById("settingsBody"),
    titleMin: document.getElementById("titleMin"),
    titleMax: document.getElementById("titleMax"),
    titleRangeBadge: document.getElementById("titleRangeBadge"),
    kwMin: document.getElementById("kwMin"),
    kwMax: document.getElementById("kwMax"),
    keywordsRangeBadge: document.getElementById("keywordsRangeBadge"),
    descMin: document.getElementById("descMin"),
    descMax: document.getElementById("descMax"),
    descRangeBadge: document.getElementById("descRangeBadge"),
    customPrompt: document.getElementById("customPrompt"),
    relevantKwCheck: document.getElementById("relevantKwCheck"),
    relatedKwCheck: document.getElementById("relatedKwCheck"),
    transparentToggle: document.getElementById("transparentToggle"),
    transparentToggleLabel: document.getElementById("transparentToggleLabel"),
    silhouetteToggle: document.getElementById("silhouetteToggle"),
    silhouetteToggleLabel: document.getElementById("silhouetteToggleLabel"),
    singleWordToggle: document.getElementById("singleWordToggle"),
    singleWordToggleLabel: document.getElementById("singleWordToggleLabel"),
    dropzone: document.getElementById("dropzone"),
    fileInput: document.getElementById("fileInput"),
    browseFilesBtn: document.getElementById("browseFilesBtn"),
    processBtn: document.getElementById("processBtn"),
    processBtnText: document.getElementById("processBtnText"),
    progressBarWrap: document.getElementById("progressBarWrap"),
    progressBarFill: document.getElementById("progressBarFill"),
    emptyState: document.getElementById("emptyState"),
    resultsPopulated: document.getElementById("resultsPopulated"),
    assetCountText: document.getElementById("assetCountText"),
    doneCountText: document.getElementById("doneCountText"),
    clearAllBtn: document.getElementById("clearAllBtn"),
    downloadCsvBtn: document.getElementById("downloadCsvBtn"),
    assetsList: document.getElementById("assetsList"),
    toast: document.getElementById("toast")
  };

  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.add("hidden"), 3000);
  }

  function maskKey(key) {
    if (!key || key.length < 10) return key || "";
    return `${key.slice(0, 7)}•••••${key.slice(-5)}`;
  }

  function getActiveModel() {
    if (els.geminiModelSelect.value === "custom") {
      return els.customModelInput.value.trim() || DEFAULT_MODEL;
    }
    return els.geminiModelSelect.value || DEFAULT_MODEL;
  }

  function updateApiStatusUI() {
    const validCount = state.apiKeys.filter((k) => k.status !== "invalid").length;
    const totalCount = state.apiKeys.length;
    const hasKeys = validCount > 0;
    els.geminiStatusBtn.classList.toggle("active", hasKeys);
    els.geminiStatusText.textContent = hasKeys
      ? `Google Gemini ON (${validCount} Key${validCount > 1 ? "s" : ""})`
      : "Google Gemini OFF";
    els.sidebarKeyCount.textContent = String(totalCount);
    els.modelBadgeText.textContent = state.model;
  }

  function renderSavedKeys() {
    els.savedKeysCount.textContent = String(state.apiKeys.length);
    els.savedKeysList.innerHTML = "";

    if (!state.apiKeys.length) {
      const empty = document.createElement("div");
      empty.style.fontSize = "12px";
      empty.style.color = "var(--text-muted)";
      empty.style.padding = "8px 0";
      empty.textContent = "No API keys added yet. Paste one or more keys above and click + Add.";
      els.savedKeysList.appendChild(empty);
      return;
    }

    state.apiKeys.forEach((item, index) => {
      const row = document.createElement("div");
      row.className = "saved-key-item";

      const meta = document.createElement("div");
      meta.className = "saved-key-meta";

      const idxLabel = document.createElement("span");
      idxLabel.style.fontSize = "11px";
      idxLabel.style.fontWeight = "700";
      idxLabel.style.color = "var(--text-muted)";
      idxLabel.textContent = `#${index + 1}`;

      const mask = document.createElement("span");
      mask.className = "saved-key-mask";
      mask.textContent = maskKey(item.key);

      const badge = document.createElement("span");
      badge.className = `key-badge ${item.status}`;
      badge.textContent =
        item.status === "ready"
          ? "Ready"
          : item.status === "cooldown"
          ? "Rate Limited"
          : item.status === "invalid"
          ? "Invalid"
          : "Saved";

      meta.append(idxLabel, mask, badge);

      const actions = document.createElement("div");
      actions.className = "saved-key-actions";

      const testBtn = document.createElement("button");
      testBtn.type = "button";
      testBtn.className = "mini-btn";
      testBtn.textContent = "Test";
      testBtn.addEventListener("click", async () => {
        testBtn.disabled = true;
        testBtn.textContent = "...";
        const res = await testSingleKey(item);
        renderSavedKeys();
        updateApiStatusUI();
        savePreferences();
        els.apiTestResult.textContent = res.ok
          ? `Key #${index + 1} connected to ${getActiveModel()}!`
          : `Key #${index + 1} failed: ${res.error}`;
        els.apiTestResult.className = `test-result ${res.ok ? "ok" : "err"}`;
        els.apiTestResult.classList.remove("hidden");
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "mini-btn danger";
      delBtn.textContent = "Remove";
      delBtn.addEventListener("click", () => {
        state.apiKeys = state.apiKeys.filter((k) => k.id !== item.id);
        renderSavedKeys();
        updateApiStatusUI();
        savePreferences();
      });

      actions.append(testBtn, delBtn);
      row.append(meta, actions);
      els.savedKeysList.appendChild(row);
    });
  }

  async function testSingleKey(keyObj) {
    const model = getActiveModel();
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(keyObj.key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts: [{ text: "Reply with OK" }] }] })
        }
      );
      const data = await res.json();
      if (!res.ok) {
        const msg = data?.error?.message || `HTTP ${res.status}`;
        keyObj.status = res.status === 429 ? "cooldown" : "invalid";
        return { ok: false, error: msg };
      }
      keyObj.status = "ready";
      return { ok: true };
    } catch (err) {
      keyObj.status = "invalid";
      return { ok: false, error: err.message };
    }
  }

  function applyTheme() {
    document.body.classList.toggle("dark", state.darkMode);
    els.themeIconMoon.classList.toggle("hidden", state.darkMode);
    els.themeIconSun.classList.toggle("hidden", !state.darkMode);
  }

  function syncSlidersUI() {
    if (Number(els.titleMin.value) > Number(els.titleMax.value)) {
      els.titleMax.value = els.titleMin.value;
    }
    if (Number(els.kwMin.value) > Number(els.kwMax.value)) {
      els.kwMax.value = els.kwMin.value;
    }
    if (Number(els.descMin.value) > Number(els.descMax.value)) {
      els.descMax.value = els.descMin.value;
    }

    state.titleMin = Number(els.titleMin.value);
    state.titleMax = Number(els.titleMax.value);
    state.kwMin = Number(els.kwMin.value);
    state.kwMax = Number(els.kwMax.value);
    state.descMin = Number(els.descMin.value);
    state.descMax = Number(els.descMax.value);

    els.titleRangeBadge.textContent = `${state.titleMin} - ${state.titleMax}`;
    els.keywordsRangeBadge.textContent = `${state.kwMin} - ${state.kwMax}`;
    els.descRangeBadge.textContent = `${state.descMin} - ${state.descMax}`;
  }

  function savePreferences() {
    storage.set({
      gemini_api_keys: state.apiKeys,
      gemini_model: state.model,
      dark_mode: state.darkMode,
      platform: state.platform,
      title_min: state.titleMin,
      title_max: state.titleMax,
      kw_min: state.kwMin,
      kw_max: state.kwMax,
      desc_min: state.descMin,
      desc_max: state.descMax,
      custom_prompt: state.customPrompt,
      relevant_kw: state.relevantKw,
      related_kw: state.relatedKw,
      transparent_bg: state.transparentBg,
      silhouette: state.silhouette,
      single_word_kw: state.singleWordKeywords
    });
  }

  async function loadPreferences() {
    const data = await storage.get([
      "gemini_api_keys",
      "gemini_api_key",
      "gemini_model",
      "dark_mode",
      "platform",
      "title_min",
      "title_max",
      "kw_min",
      "kw_max",
      "desc_min",
      "desc_max",
      "custom_prompt",
      "relevant_kw",
      "related_kw",
      "transparent_bg",
      "silhouette",
      "single_word_kw"
    ]);

    if (Array.isArray(data.gemini_api_keys)) {
      state.apiKeys = data.gemini_api_keys;
    } else if (data.gemini_api_key) {
      state.apiKeys = [{ id: `k_${Date.now()}`, key: data.gemini_api_key, status: "untested" }];
    }

    // Auto-migrate deprecated gemini-2.5-flash to gemini-3.5-flash-lite
    if (data.gemini_model && data.gemini_model !== "gemini-2.5-flash") {
      state.model = data.gemini_model;
    } else {
      state.model = DEFAULT_MODEL;
    }

    const presetOptions = Array.from(els.geminiModelSelect.options).map((o) => o.value);
    if (presetOptions.includes(state.model)) {
      els.geminiModelSelect.value = state.model;
      els.customModelInput.classList.add("hidden");
    } else {
      els.geminiModelSelect.value = "custom";
      els.customModelInput.value = state.model;
      els.customModelInput.classList.remove("hidden");
    }

    if (typeof data.dark_mode === "boolean") state.darkMode = data.dark_mode;
    if (data.platform) state.platform = data.platform;
    if (data.title_min) els.titleMin.value = data.title_min;
    if (data.title_max) els.titleMax.value = data.title_max;
    if (data.kw_min) els.kwMin.value = data.kw_min;
    if (data.kw_max) els.kwMax.value = data.kw_max;
    if (data.desc_min) els.descMin.value = data.desc_min;
    if (data.desc_max) els.descMax.value = data.desc_max;
    if (data.custom_prompt) {
      state.customPrompt = data.custom_prompt;
      els.customPrompt.value = data.custom_prompt;
    }
    if (typeof data.relevant_kw === "boolean") {
      state.relevantKw = data.relevant_kw;
      els.relevantKwCheck.checked = data.relevant_kw;
    }
    if (typeof data.related_kw === "boolean") {
      state.relatedKw = data.related_kw;
      els.relatedKwCheck.checked = data.related_kw;
    }
    if (typeof data.transparent_bg === "boolean") {
      state.transparentBg = data.transparent_bg;
      els.transparentToggle.checked = data.transparent_bg;
      els.transparentToggleLabel.textContent = data.transparent_bg ? "ON" : "OFF";
    }
    if (typeof data.silhouette === "boolean") {
      state.silhouette = data.silhouette;
      els.silhouetteToggle.checked = data.silhouette;
      els.silhouetteToggleLabel.textContent = data.silhouette ? "ON" : "OFF";
    }
    if (typeof data.single_word_kw === "boolean") {
      state.singleWordKeywords = data.single_word_kw;
      els.singleWordToggle.checked = data.single_word_kw;
      els.singleWordToggleLabel.textContent = data.single_word_kw ? "ON" : "OFF";
    }

    document.querySelectorAll(".platform-pill").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.platform === state.platform);
    });

    syncSlidersUI();
    applyTheme();
    renderSavedKeys();
    updateApiStatusUI();
  }

  // Normalize SVG markup so it always has explicit pixel width/height for Canvas rasterization
  function normalizeSvgToDataUrl(svgText) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, "image/svg+xml");
    const svgEl = doc.querySelector("svg");
    if (!svgEl) throw new Error("Invalid SVG file.");

    if (!svgEl.getAttribute("xmlns")) {
      svgEl.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    }

    let w = parseFloat(svgEl.getAttribute("width") || "0");
    let h = parseFloat(svgEl.getAttribute("height") || "0");
    const vb = (svgEl.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number);

    if ((!w || !h || String(svgEl.getAttribute("width")).includes("%")) && vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
      const ratio = vb[2] / vb[3];
      if (ratio >= 1) {
        w = 1024;
        h = Math.round(1024 / ratio);
      } else {
        h = 1024;
        w = Math.round(1024 * ratio);
      }
    } else if (!w || !h) {
      w = 1024;
      h = 1024;
    }

    svgEl.setAttribute("width", String(w));
    svgEl.setAttribute("height", String(h));

    const serialized = new XMLSerializer().serializeToString(svgEl);
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`;
  }

  // Extract embedded preview (XMP JPEG, raw JPEG, or PostScript %%BeginPreview) from .eps / .ai files
  function extractXmpBase64Jpeg(text) {
    const match = text.match(/<(?:xmpGImg|xapGImg):image>([\s\S]*?)<\/(?:xmpGImg|xapGImg):image>/i);
    if (!match) return null;
    const cleaned = match[1].replace(/&#xA;|&#10;|&#13;|\s+/gi, "");
    if (cleaned.length < 100) return null;
    return `data:image/jpeg;base64,${cleaned}`;
  }

  function extractEmbeddedJpegFromBinary(bytes) {
    let bestSlice = null;
    let i = 0;
    while (i < bytes.length - 4) {
      if (bytes[i] === 0xff && bytes[i + 1] === 0xd8 && bytes[i + 2] === 0xff) {
        let end = -1;
        for (let j = i + 3; j < bytes.length - 1; j++) {
          if (bytes[j] === 0xff && bytes[j + 1] === 0xd9) {
            end = j + 2;
            break;
          }
        }
        if (end !== -1 && end - i > 1500) {
          if (!bestSlice || end - i > bestSlice.length) {
            bestSlice = bytes.slice(i, end);
          }
          i = end;
          continue;
        }
      }
      i++;
    }
    return bestSlice ? new Blob([bestSlice], { type: "image/jpeg" }) : null;
  }

  function extractPostScriptPreviewCanvas(text) {
    const headerMatch = text.match(/%%BeginPreview:\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)/);
    if (!headerMatch) return null;
    const w = parseInt(headerMatch[1], 10);
    const h = parseInt(headerMatch[2], 10);
    const depth = parseInt(headerMatch[3], 10);
    if (!w || !h || w > 4096 || h > 4096) return null;

    const afterHeader = text.slice(headerMatch.index + headerMatch[0].length);
    const endIdx = afterHeader.indexOf("%%EndPreview");
    const block = endIdx !== -1 ? afterHeader.slice(0, endIdx) : afterHeader.slice(0, w * h * 2);
    const hex = block.replace(/[^0-9a-fA-F]/g, "");
    if (hex.length < 8) return null;

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    const imgData = ctx.createImageData(w, h);
    const data = imgData.data;

    if (depth === 1) {
      const bytesPerRow = Math.ceil(w / 8);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const byteIdx = y * bytesPerRow + Math.floor(x / 8);
          const hexPos = byteIdx * 2;
          if (hexPos + 1 >= hex.length) break;
          const byteVal = parseInt(hex.slice(hexPos, hexPos + 2), 16);
          const bit = (byteVal >> (7 - (x % 8))) & 1;
          const v = bit ? 0 : 255;
          const p = (y * w + x) * 4;
          data[p] = v; data[p + 1] = v; data[p + 2] = v; data[p + 3] = 255;
        }
      }
    } else if (depth === 8) {
      for (let idx = 0; idx < w * h; idx++) {
        const hexPos = idx * 2;
        if (hexPos + 1 >= hex.length) break;
        const v = parseInt(hex.slice(hexPos, hexPos + 2), 16);
        const p = idx * 4;
        data[p] = v; data[p + 1] = v; data[p + 2] = v; data[p + 3] = 255;
      }
    } else {
      return null;
    }

    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL("image/png");
  }

  function createVectorFallbackThumbnail(filename, textSnippet) {
    const bbMatch = textSnippet.match(/%%BoundingBox:\s*([\d.-]+)\s+([\d.-]+)\s+([\d.-]+)\s+([\d.-]+)/);
    const dims = bbMatch
      ? `${Math.round(parseFloat(bbMatch[3]) - parseFloat(bbMatch[1]))} × ${Math.round(parseFloat(bbMatch[4]) - parseFloat(bbMatch[2]))} pt`
      : "Vector Artwork";

    const canvas = document.createElement("canvas");
    canvas.width = 400;
    canvas.height = 320;
    const ctx = canvas.getContext("2d");

    const grad = ctx.createLinearGradient(0, 0, 400, 320);
    grad.addColorStop(0, "#eef2ff");
    grad.addColorStop(1, "#f5f3ff");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 400, 320);

    ctx.strokeStyle = "#6366f1";
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, 360, 280);

    ctx.fillStyle = "#4f46e5";
    ctx.font = "bold 44px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(filename.toLowerCase().endsWith(".ai") ? "AI" : "EPS", 200, 155);

    ctx.fillStyle = "#6b7280";
    ctx.font = "600 18px sans-serif";
    ctx.fillText(dims, 200, 198);

    ctx.fillStyle = "#9ca3af";
    ctx.font = "13px sans-serif";
    ctx.fillText("Filename-based metadata mode", 200, 232);

    return canvas.toDataURL("image/png");
  }

  function rasterizeUrlToCanvas(srcUrl, usePng) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onerror = () => reject(new Error("Could not decode image/vector preview."));
      img.onload = () => {
        const maxDim = 640;
        let width = img.naturalWidth || img.width || 1024;
        let height = img.naturalHeight || img.height || 1024;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!usePng) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, width, height);
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outMime = usePng ? "image/png" : "image/jpeg";
        const dataUrl = canvas.toDataURL(outMime, 0.82);
        resolve({
          mimeType: outMime,
          dataUrl,
          base64: dataUrl.split(",")[1],
          isVectorFallback: false
        });
      };
      img.src = srcUrl;
    });
  }

  // Prepare any raster image OR vector (.svg, .eps, .ai) into a PNG/JPEG preview + base64
  async function prepareAssetMedia(file) {
    const lower = file.name.toLowerCase();
    const isSvg = file.type === "image/svg+xml" || lower.endsWith(".svg");
    const isEpsOrAi = lower.endsWith(".eps") || lower.endsWith(".ai");
    const usePng = isSvg || file.type === "image/png" || state.transparentBg;

    if (isSvg) {
      const svgText = await file.text();
      const svgDataUrl = normalizeSvgToDataUrl(svgText);
      return await rasterizeUrlToCanvas(svgDataUrl, true);
    }

    if (isEpsOrAi) {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      const decoder = new TextDecoder("latin1");
      const text = decoder.decode(bytes.slice(0, Math.min(bytes.length, 4 * 1024 * 1024)));

      // 1. Try XMP base64 JPEG thumbnail (standard in Illustrator CC/CS6+ EPS & AI)
      const xmpDataUrl = extractXmpBase64Jpeg(text);
      if (xmpDataUrl) {
        return await rasterizeUrlToCanvas(xmpDataUrl, false);
      }

      // 2. Try raw binary JPEG preview
      const jpgBlob = extractEmbeddedJpegFromBinary(bytes);
      if (jpgBlob) {
        const objUrl = URL.createObjectURL(jpgBlob);
        try {
          return await rasterizeUrlToCanvas(objUrl, false);
        } finally {
          URL.revokeObjectURL(objUrl);
        }
      }

      // 3. Try PostScript %%BeginPreview ASCII hex bitmap
      const psPreviewUrl = extractPostScriptPreviewCanvas(text);
      if (psPreviewUrl) {
        return await rasterizeUrlToCanvas(psPreviewUrl, true);
      }

      // 4. Fallback: render clean vector badge preview & allow filename-based Gemini generation
      const fallbackUrl = createVectorFallbackThumbnail(file.name, text.slice(0, 8192));
      return {
        mimeType: "image/png",
        dataUrl: fallbackUrl,
        base64: "",
        isVectorFallback: true
      };
    }

    const objUrl = URL.createObjectURL(file);
    try {
      return await rasterizeUrlToCanvas(objUrl, usePng);
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  }

  function buildGeminiPrompt() {
    if (state.mode === "prompt") {
      return [
        "You are an expert AI art prompt engineer.",
        `Analyze this ${state.assetType.toLowerCase()} asset and write a rich, detailed image-generation prompt describing the subject, composition, lighting, color palette, mood, and artistic medium.`,
        state.customPrompt.trim() ? `Extra user instruction: ${state.customPrompt.trim()}` : "",
        `Return ONLY valid JSON in this exact schema:
{
  "prompt": "detailed generation prompt here",
  "style_tags": ["tag1", "tag2", "tag3", "tag4", "tag5"]
}`
      ].filter(Boolean).join("\n\n");
    }

    const titleBounds = state.settingsEnabled ? `${state.titleMin} to ${state.titleMax} words` : "7 to 18 words";
    const kwBounds = state.settingsEnabled ? `${state.kwMin} to ${state.kwMax} keywords` : "25 to 49 keywords";
    const descBounds = state.settingsEnabled ? `${state.descMin} to ${state.descMax} characters` : "80 to 190 characters";

    const kwTypes = [];
    if (state.relevantKw) kwTypes.push("highly relevant literal visual descriptors");
    if (state.relatedKw) kwTypes.push("conceptual, mood, commercial use-case, and related search terms");

    return [
      `You are a senior ${state.platform} SEO metadata specialist for commercial ${state.assetType}.`,
      "Analyze the attached visual asset carefully and generate high-converting, platform-compliant stock metadata.",
      "STRICT RULES:",
      `- Title: ${titleBounds}, clear English, max 200 characters, descriptive and commercial, NO brand names, NO trademarks, NO camera specs, NO words like 'best' or 'high quality'.`,
      `- Keywords: ${kwBounds} (never exceed 49 for Adobe Stock). Order the top 10 most important, highest-demand buyer search keywords first. Include ${kwTypes.join(" and ") || "accurate relevant keywords"}. ${state.singleWordKeywords ? "STRICTLY single-word keywords ONLY (1 word per keyword, NO spaces or multi-word phrases)." : "Use high-demand single words and short 2-word search phrases."} Lowercase, no duplicates.`,
      `- Description: ${descBounds}, concise natural sentence summarizing the visual scene and commercial context.`,
      `- Category: Choose the single best matching category string EXACTLY from this list: ${ADOBE_CATEGORIES.join(" | ")}.`,
      state.transparentBg ? "- The asset has or represents a transparent/isolated background: include 'isolated' and 'transparent background' or 'cutout' where appropriate." : "",
      state.silhouette ? "- The asset is a silhouette graphic: include 'silhouette' in the title/keywords along with relevant shadow, outline, and minimalist graphic terms." : "",
      state.customPrompt.trim() ? `- Custom user instruction: ${state.customPrompt.trim()}` : "",
      `Return ONLY valid JSON matching this exact schema:
{
  "title": "...",
  "keywords": ["...", "..."],
  "description": "...",
  "category": "..."
}`
    ].filter(Boolean).join("\n");
  }

  async function callGeminiWithRotation(asset) {
    if (!asset.isVectorFallback && (!asset.base64 || !asset.mimeType)) {
      const prepared = await prepareAssetMedia(asset.file);
      asset.base64 = prepared.base64;
      asset.mimeType = prepared.mimeType;
      asset.previewUrl = prepared.dataUrl;
      asset.isVectorFallback = Boolean(prepared.isVectorFallback);
    }

    const candidates = state.apiKeys.filter((k) => k.status !== "invalid");
    if (!candidates.length) {
      throw new Error("No valid Gemini API keys available. Please configure at least one key.");
    }

    let lastError = "Unknown API error.";
    const totalAttempts = candidates.length;

    for (let attempt = 0; attempt < totalAttempts; attempt++) {
      const keyObj = candidates[(state.keyCursor + attempt) % candidates.length];
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(state.model)}:generateContent?key=${encodeURIComponent(keyObj.key)}`;

      const body = {
        contents: [
          {
            parts: asset.base64
              ? [
                  { text: buildGeminiPrompt() },
                  {
                    inline_data: {
                      mime_type: asset.mimeType,
                      data: asset.base64
                    }
                  }
                ]
              : [
                  {
                    text:
                      buildGeminiPrompt() +
                      `\n\nNOTE: No raster preview was embedded in this vector file. Infer the subject and commercial stock metadata accurately from the filename: "${asset.filename}".`
                  }
                ]
          }
        ],
        generationConfig: {
          temperature: 0.35,
          responseMimeType: "application/json"
        }
      };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });

      const data = await res.json();
      if (res.ok) {
        keyObj.status = "ready";
        state.keyCursor = (state.keyCursor + attempt + 1) % candidates.length;
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) throw new Error("Empty response from Gemini.");
        const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
        return JSON.parse(cleaned);
      }

      lastError = data?.error?.message || `HTTP ${res.status}`;
      if (res.status === 429) {
        keyObj.status = "cooldown";
      } else if (res.status === 400 || res.status === 401 || res.status === 403) {
        keyObj.status = "invalid";
      }
      renderSavedKeys();
      updateApiStatusUI();
    }

    throw new Error(lastError);
  }

  async function addFiles(fileList) {
    const valid = Array.from(fileList).filter((f) => {
      const name = f.name.toLowerCase();
      return (
        f.type.startsWith("image/") ||
        name.endsWith(".svg") ||
        name.endsWith(".eps") ||
        name.endsWith(".ai") ||
        name.endsWith(".tif") ||
        name.endsWith(".tiff")
      );
    });

    if (!valid.length) {
      showToast("Please select valid image or vector files (JPG, PNG, WEBP, SVG, EPS/AI).");
      return;
    }

    let added = 0;
    for (const file of valid) {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const asset = {
        id,
        file,
        filename: file.name,
        previewUrl: "",
        mimeType: "",
        base64: "",
        status: "pending",
        error: "",
        title: "",
        keywords: [],
        description: "",
        category: ADOBE_CATEGORIES[7],
        promptText: ""
      };

      try {
        const prepared = await prepareAssetMedia(file);
        asset.previewUrl = prepared.dataUrl;
        asset.mimeType = prepared.mimeType;
        asset.base64 = prepared.base64;
        asset.isVectorFallback = Boolean(prepared.isVectorFallback);
      } catch (err) {
        asset.status = "error";
        asset.error = err.message;
      }

      state.assets.push(asset);
      added++;
    }

    renderAssets();
    showToast(`Loaded ${added} file${added > 1 ? "s" : ""} as image preview.`);
  }

  function renderAssets() {
    const hasAssets = state.assets.length > 0;
    els.emptyState.classList.toggle("hidden", hasAssets);
    els.resultsPopulated.classList.toggle("hidden", !hasAssets);

    const doneCount = state.assets.filter((a) => a.status === "done").length;
    els.assetCountText.textContent = `${state.assets.length} asset${state.assets.length === 1 ? "" : "s"}`;
    els.doneCountText.textContent = `${doneCount} completed`;
    els.headerExportBtn.disabled = doneCount === 0;
    els.downloadCsvBtn.disabled = doneCount === 0;

    els.assetsList.innerHTML = "";

    state.assets.forEach((asset) => {
      const card = document.createElement("article");
      card.className = "asset-card";

      const thumbCol = document.createElement("div");
      thumbCol.className = "asset-thumb-col";

      if (asset.previewUrl) {
        const img = document.createElement("img");
        img.className = "asset-thumb";
        img.src = asset.previewUrl;
        img.alt = asset.filename;
        thumbCol.appendChild(img);
      } else {
        const placeholder = document.createElement("div");
        placeholder.className = "asset-thumb";
        placeholder.style.display = "flex";
        placeholder.style.alignItems = "center";
        placeholder.style.justifyContent = "center";
        placeholder.style.fontSize = "12px";
        placeholder.style.fontWeight = "700";
        placeholder.style.color = "var(--text-muted)";
        placeholder.textContent = "No Preview";
        thumbCol.appendChild(placeholder);
      }

      const fname = document.createElement("div");
      fname.className = "asset-filename";
      fname.textContent = asset.filename;

      const statusBadge = document.createElement("span");
      statusBadge.className = `asset-status ${asset.status}`;
      statusBadge.textContent =
        asset.status === "pending"
          ? "Pending"
          : asset.status === "processing"
          ? "Generating..."
          : asset.status === "done"
          ? "Ready"
          : "Error";

      thumbCol.append(fname, statusBadge);

      const fieldsCol = document.createElement("div");
      fieldsCol.className = "asset-fields";

      if (asset.status === "error") {
        const errBox = document.createElement("div");
        errBox.style.color = "#dc2626";
        errBox.style.fontSize = "12.5px";
        errBox.textContent = `Error: ${asset.error}`;
        fieldsCol.appendChild(errBox);
      }

      if (state.mode === "prompt") {
        const head = document.createElement("div");
        head.className = "field-head";
        head.innerHTML = `<span>Generated AI Prompt</span><span>${asset.promptText.length} chars</span>`;
        const ta = document.createElement("textarea");
        ta.className = "asset-textarea";
        ta.rows = 4;
        ta.value = asset.promptText;
        ta.placeholder = "Click Generate Prompts to create prompt...";
        ta.addEventListener("input", (e) => {
          asset.promptText = e.target.value;
        });
        fieldsCol.append(head, ta);
      } else {
        const titleWrap = document.createElement("div");
        const titleHead = document.createElement("div");
        titleHead.className = "field-head";
        const wordCount = asset.title ? asset.title.trim().split(/\s+/).length : 0;
        titleHead.innerHTML = `<span>Title (${state.platform})</span><span>${wordCount} words • ${asset.title.length}/200 chars</span>`;
        const titleInput = document.createElement("input");
        titleInput.type = "text";
        titleInput.className = "asset-input";
        titleInput.maxLength = 200;
        titleInput.value = asset.title;
        titleInput.placeholder = "SEO title will appear here...";
        titleInput.addEventListener("input", (e) => {
          asset.title = e.target.value;
          const wc = asset.title ? asset.title.trim().split(/\s+/).length : 0;
          titleHead.lastElementChild.textContent = `${wc} words • ${asset.title.length}/200 chars`;
        });
        titleWrap.append(titleHead, titleInput);

        const catWrap = document.createElement("div");
        const catHead = document.createElement("div");
        catHead.className = "field-head";
        catHead.innerHTML = `<span>Adobe Stock Category</span>`;
        const catSelect = document.createElement("select");
        catSelect.className = "asset-select";
        ADOBE_CATEGORIES.forEach((cat) => {
          const opt = document.createElement("option");
          opt.value = cat;
          opt.textContent = cat;
          if (asset.category === cat) opt.selected = true;
          catSelect.appendChild(opt);
        });
        catSelect.addEventListener("change", (e) => {
          asset.category = e.target.value;
        });
        catWrap.append(catHead, catSelect);

        const kwWrap = document.createElement("div");
        const kwHead = document.createElement("div");
        kwHead.className = "field-head";
        kwHead.innerHTML = `<span>Keywords (${asset.keywords.length}/49)</span>`;
        const copyKwBtn = document.createElement("button");
        copyKwBtn.type = "button";
        copyKwBtn.className = "mini-btn";
        copyKwBtn.textContent = "Copy Keywords";
        copyKwBtn.addEventListener("click", () => {
          navigator.clipboard.writeText(asset.keywords.join(", "));
          showToast("Keywords copied!");
        });
        kwHead.appendChild(copyKwBtn);

        const chipsWrap = document.createElement("div");
        chipsWrap.className = "kw-chips";
        asset.keywords.forEach((kw, idx) => {
          const chip = document.createElement("span");
          chip.className = "kw-chip";
          chip.textContent = kw;
          const delBtn = document.createElement("button");
          delBtn.type = "button";
          delBtn.textContent = "×";
          delBtn.title = "Remove keyword";
          delBtn.addEventListener("click", () => {
            asset.keywords.splice(idx, 1);
            renderAssets();
          });
          chip.appendChild(delBtn);
          chipsWrap.appendChild(chip);
        });

        const addKwInput = document.createElement("input");
        addKwInput.type = "text";
        addKwInput.className = "asset-input";
        addKwInput.style.marginTop = "6px";
        addKwInput.placeholder = "Add keyword and press Enter...";
        addKwInput.addEventListener("keydown", (e) => {
          if (e.key === "Enter" && addKwInput.value.trim()) {
            e.preventDefault();
            if (asset.keywords.length >= 49) {
              showToast("Adobe Stock allows a maximum of 49 keywords.");
              return;
            }
            const next = addKwInput.value.trim().toLowerCase();
            if (!asset.keywords.includes(next)) {
              asset.keywords.push(next);
              renderAssets();
            }
          }
        });

        kwWrap.append(kwHead, chipsWrap, addKwInput);

        const descWrap = document.createElement("div");
        const descHead = document.createElement("div");
        descHead.className = "field-head";
        descHead.innerHTML = `<span>Description</span><span>${asset.description.length} chars</span>`;
        const descInput = document.createElement("textarea");
        descInput.className = "asset-textarea";
        descInput.rows = 2;
        descInput.value = asset.description;
        descInput.placeholder = "Asset description...";
        descInput.addEventListener("input", (e) => {
          asset.description = e.target.value;
          descHead.lastElementChild.textContent = `${asset.description.length} chars`;
        });
        descWrap.append(descHead, descInput);

        fieldsCol.append(titleWrap, catWrap, kwWrap, descWrap);
      }

      const footer = document.createElement("div");
      footer.className = "asset-card-footer";

      const regenBtn = document.createElement("button");
      regenBtn.type = "button";
      regenBtn.className = "mini-btn";
      regenBtn.textContent = "Regenerate";
      regenBtn.addEventListener("click", () => processSingleAsset(asset));

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "mini-btn danger";
      removeBtn.textContent = "Remove";
      removeBtn.addEventListener("click", () => {
        state.assets = state.assets.filter((a) => a.id !== asset.id);
        renderAssets();
      });

      footer.append(regenBtn, removeBtn);
      fieldsCol.appendChild(footer);

      card.append(thumbCol, fieldsCol);
      els.assetsList.appendChild(card);
    });
  }

  async function processSingleAsset(asset) {
    if (!state.apiKeys.some((k) => k.status !== "invalid")) {
      els.apiModal.classList.remove("hidden");
      showToast("Please add at least one Gemini API key first.");
      return;
    }

    asset.status = "processing";
    asset.error = "";
    renderAssets();

    try {
      const result = await callGeminiWithRotation(asset);
      if (state.mode === "prompt") {
        asset.promptText = result.prompt || "";
        asset.keywords = Array.isArray(result.style_tags) ? result.style_tags : [];
      } else {
        asset.title = String(result.title || "").slice(0, 200);
        let parsedKws = Array.isArray(result.keywords)
          ? result.keywords.map((k) => String(k).trim().toLowerCase()).filter(Boolean)
          : [];
        if (state.singleWordKeywords) {
          const singleSet = new Set();
          parsedKws.forEach((kw) => {
            kw.split(/\s+/).forEach((w) => {
              const clean = w.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "");
              if (clean.length > 1) singleSet.add(clean);
            });
          });
          parsedKws = Array.from(singleSet);
        }
        asset.keywords = parsedKws.slice(0, 49);
        asset.description = String(result.description || "");
        const matchedCat = ADOBE_CATEGORIES.find(
          (c) => c.toLowerCase() === String(result.category || "").toLowerCase()
        );
        asset.category = matchedCat || ADOBE_CATEGORIES[7];
      }
      asset.status = "done";
    } catch (err) {
      asset.status = "error";
      asset.error = err.message || "Failed to generate metadata.";
    }
    renderAssets();
  }

  async function processAllAssets() {
    if (!state.assets.length) {
      showToast("Upload at least one image or vector first.");
      return;
    }
    if (!state.apiKeys.some((k) => k.status !== "invalid")) {
      els.apiModal.classList.remove("hidden");
      showToast("Please add at least one Gemini API key first.");
      return;
    }
    if (state.isProcessing) return;

    const targets = state.assets.filter((a) => a.status !== "done" && (a.base64 || a.isVectorFallback));
    const queue = targets.length ? targets : state.assets.filter((a) => a.base64 || a.isVectorFallback);
    if (!queue.length) {
      showToast("No readable assets to process.");
      return;
    }

    state.isProcessing = true;
    els.processBtn.disabled = true;
    els.progressBarWrap.classList.remove("hidden");
    els.progressBarFill.style.width = "0%";

    const validKeyCount = Math.max(1, state.apiKeys.filter((k) => k.status !== "invalid").length);
    const concurrency = Math.min(queue.length, Math.max(2, Math.min(validKeyCount * 2, 6)));
    let nextIndex = 0;
    let completed = 0;

    async function worker() {
      while (nextIndex < queue.length) {
        const current = queue[nextIndex++];
        await processSingleAsset(current);
        completed++;
        els.processBtnText.textContent = `Processing ${completed} / ${queue.length} (${concurrency}x)...`;
        const pct = Math.round((completed / queue.length) * 100);
        els.progressBarFill.style.width = `${pct}%`;
      }
    }

    await Promise.all(Array.from({ length: concurrency }, () => worker()));

    state.isProcessing = false;
    els.processBtn.disabled = false;
    els.processBtnText.textContent = state.mode === "prompt" ? "Generate Prompts" : "Process Metadata";
    setTimeout(() => els.progressBarWrap.classList.add("hidden"), 900);
    showToast("Batch processing complete!");
  }

  function csvEscape(val) {
    const s = String(val ?? "");
    return `"${s.replace(/"/g, '""')}"`;
  }

  function exportCsv() {
    const doneAssets = state.assets.filter((a) => a.status === "done");
    if (!doneAssets.length) {
      showToast("No completed assets to export.");
      return;
    }

    const rows = [];
    if (state.mode === "prompt") {
      rows.push(["Filename", "Prompt", "Style Tags"].map(csvEscape).join(","));
      doneAssets.forEach((a) => {
        rows.push([a.filename, a.promptText, a.keywords.join(", ")].map(csvEscape).join(","));
      });
    } else {
      rows.push(["Filename", "Title", "Keywords", "Category", "Releases"].map(csvEscape).join(","));
      doneAssets.forEach((a) => {
        const catNum = a.category.split(" - ")[0] || "8";
        rows.push([a.filename, a.title, a.keywords.join(", "), catNum, ""].map(csvEscape).join(","));
      });
    }

    const csvContent = "\uFEFF" + rows.join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const dateStr = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `${state.platform.toLowerCase()}_metadata_${dateStr}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast("CSV exported!");
  }

  function bindEvents() {
    els.themeToggleBtn.addEventListener("click", () => {
      state.darkMode = !state.darkMode;
      applyTheme();
      savePreferences();
    });

    const openApi = () => {
      els.apiTestResult.classList.add("hidden");
      renderSavedKeys();
      els.apiModal.classList.remove("hidden");
    };
    els.openApiModalBtn.addEventListener("click", openApi);
    els.geminiStatusBtn.addEventListener("click", openApi);
    els.closeApiModalBtn.addEventListener("click", () => els.apiModal.classList.add("hidden"));

    els.geminiModelSelect.addEventListener("change", () => {
      const isCustom = els.geminiModelSelect.value === "custom";
      els.customModelInput.classList.toggle("hidden", !isCustom);
      state.model = getActiveModel();
      updateApiStatusUI();
      savePreferences();
    });

    els.customModelInput.addEventListener("input", () => {
      state.model = getActiveModel();
      updateApiStatusUI();
      savePreferences();
    });

    els.addApiKeysBtn.addEventListener("click", () => {
      const raw = els.apiKeyInput.value;
      const tokens = raw
        .split(/[\s,;]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 12);

      if (!tokens.length) {
        showToast("Paste at least one valid API key.");
        return;
      }

      let added = 0;
      tokens.forEach((key) => {
        if (!state.apiKeys.some((k) => k.key === key)) {
          state.apiKeys.push({
            id: `k_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            key,
            status: "untested"
          });
          added++;
        }
      });

      els.apiKeyInput.value = "";
      renderSavedKeys();
      updateApiStatusUI();
      savePreferences();
      showToast(added ? `Added ${added} API key${added > 1 ? "s" : ""}.` : "Key(s) already saved.");
    });

    els.clearAllKeysBtn.addEventListener("click", () => {
      state.apiKeys = [];
      renderSavedKeys();
      updateApiStatusUI();
      savePreferences();
    });

    els.testAllKeysBtn.addEventListener("click", async () => {
      if (!state.apiKeys.length) {
        els.apiTestResult.textContent = "Add at least one API key first.";
        els.apiTestResult.className = "test-result err";
        els.apiTestResult.classList.remove("hidden");
        return;
      }
      els.apiTestResult.textContent = `Testing ${state.apiKeys.length} key(s) with ${getActiveModel()}...`;
      els.apiTestResult.className = "test-result";
      els.apiTestResult.classList.remove("hidden");

      let okCount = 0;
      for (const k of state.apiKeys) {
        const res = await testSingleKey(k);
        if (res.ok) okCount++;
      }
      renderSavedKeys();
      updateApiStatusUI();
      savePreferences();
      els.apiTestResult.textContent = `${okCount} of ${state.apiKeys.length} key(s) connected to ${getActiveModel()}.`;
      els.apiTestResult.className = `test-result ${okCount > 0 ? "ok" : "err"}`;
    });

    els.saveApiKeyBtn.addEventListener("click", () => {
      // Also auto-add if user typed a key and forgot to click + Add
      if (els.apiKeyInput.value.trim().length >= 12) {
        els.addApiKeysBtn.click();
      }
      state.model = getActiveModel();
      savePreferences();
      updateApiStatusUI();
      els.apiModal.classList.add("hidden");
      showToast("Gemini API configuration saved.");
    });

    const openHelp = () => els.helpModal.classList.remove("hidden");
    const closeHelp = () => els.helpModal.classList.add("hidden");
    els.openTutorialBtn.addEventListener("click", openHelp);
    els.sidebarHelpBtn.addEventListener("click", openHelp);
    els.closeHelpModalBtn.addEventListener("click", closeHelp);
    els.closeHelpDoneBtn.addEventListener("click", closeHelp);

    document.querySelectorAll(".mode-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".mode-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        state.mode = tab.dataset.mode;
        els.processBtnText.textContent = state.mode === "prompt" ? "Generate Prompts" : "Process Metadata";
        renderAssets();
      });
    });

    els.settingsToggle.addEventListener("change", () => {
      state.settingsEnabled = els.settingsToggle.checked;
      els.settingsToggleLabel.textContent = state.settingsEnabled ? "ON" : "OFF";
      els.settingsBody.classList.toggle("disabled", !state.settingsEnabled);
    });

    [els.titleMin, els.titleMax, els.kwMin, els.kwMax, els.descMin, els.descMax].forEach((input) => {
      input.addEventListener("input", () => {
        syncSlidersUI();
        savePreferences();
      });
    });

    els.customPrompt.addEventListener("input", () => {
      state.customPrompt = els.customPrompt.value;
      savePreferences();
    });

    els.relevantKwCheck.addEventListener("change", () => {
      state.relevantKw = els.relevantKwCheck.checked;
      savePreferences();
    });

    els.relatedKwCheck.addEventListener("change", () => {
      state.relatedKw = els.relatedKwCheck.checked;
      savePreferences();
    });

    els.transparentToggle.addEventListener("change", () => {
      state.transparentBg = els.transparentToggle.checked;
      els.transparentToggleLabel.textContent = state.transparentBg ? "ON" : "OFF";
      savePreferences();
    });

    els.silhouetteToggle.addEventListener("change", () => {
      state.silhouette = els.silhouetteToggle.checked;
      els.silhouetteToggleLabel.textContent = state.silhouette ? "ON" : "OFF";
      savePreferences();
    });

    els.singleWordToggle.addEventListener("change", () => {
      state.singleWordKeywords = els.singleWordToggle.checked;
      els.singleWordToggleLabel.textContent = state.singleWordKeywords ? "ON" : "OFF";
      savePreferences();
    });

    document.querySelectorAll(".platform-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".platform-pill").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.platform = btn.dataset.platform;
        savePreferences();
        renderAssets();
      });
    });

    document.querySelectorAll(".asset-type-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".asset-type-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.assetType = btn.dataset.type;
      });
    });

    els.browseFilesBtn.addEventListener("click", () => els.fileInput.click());
    els.fileInput.addEventListener("change", (e) => {
      if (e.target.files.length) addFiles(e.target.files);
      e.target.value = "";
    });

    els.dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      els.dropzone.classList.add("dragover");
    });
    els.dropzone.addEventListener("dragleave", () => {
      els.dropzone.classList.remove("dragover");
    });
    els.dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      els.dropzone.classList.remove("dragover");
      if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
    });

    els.processBtn.addEventListener("click", processAllAssets);
    els.clearAllBtn.addEventListener("click", () => {
      state.assets = [];
      renderAssets();
    });

    els.downloadCsvBtn.addEventListener("click", exportCsv);
    els.headerExportBtn.addEventListener("click", exportCsv);
  }

  bindEvents();
  loadPreferences();
})();
