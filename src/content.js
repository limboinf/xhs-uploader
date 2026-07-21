(function initializeClipboardUploader(globalScope) {
  "use strict";

  const BUTTON_ID = "xhs-clipboard-upload-button";
  const TOAST_ID = "xhs-clipboard-upload-toast";
  const ENHANCED_ATTRIBUTE = "data-xhs-clipboard-enhanced";
  const EXTENSION_VERSION = "0.1.5";
  const DEBUG_PREFIX = `[XHS-CLIPBOARD-DEBUG v${EXTENSION_VERSION}]`;
  const SURFACE_KIND = Object.freeze({
    EDITOR: "editor",
    INITIAL: "initial"
  });
  const SUPPORTED_IMAGE_TYPES = Object.freeze({
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp"
  });

  class ClipboardUploaderError extends Error {
    constructor(code, message) {
      super(message);
      this.name = "ClipboardUploaderError";
      this.code = code;
    }
  }

  function selectSupportedImageType(types) {
    return types.find((type) => Object.hasOwn(SUPPORTED_IMAGE_TYPES, type)) || null;
  }

  function createClipboardFileName(type, timestamp, index, total) {
    const extension = SUPPORTED_IMAGE_TYPES[type] || "png";
    const suffix = total > 1 ? `-${index + 1}` : "";
    return `clipboard-${timestamp}${suffix}.${extension}`;
  }

  async function clipboardItemsToFiles(items, options = {}) {
    const FileConstructor = options.FileConstructor || globalScope.File;
    const now = options.now || Date.now;

    if (typeof FileConstructor !== "function") {
      throw new ClipboardUploaderError(
        "FILE_API_UNAVAILABLE",
        "当前浏览器无法创建图片文件"
      );
    }

    const candidates = items
      .map((item) => ({ item, type: selectSupportedImageType(item.types || []) }))
      .filter((candidate) => candidate.type);

    if (candidates.length === 0) {
      throw new ClipboardUploaderError(
        "NO_SUPPORTED_IMAGE",
        "剪贴板里没有 PNG、JPG 或 WebP 图片"
      );
    }

    const timestamp = now();
    return Promise.all(
      candidates.map(async ({ item, type }, index) => {
        const blob = await item.getType(type);
        return new FileConstructor(
          [blob],
          createClipboardFileName(type, timestamp, index, candidates.length),
          {
            type: type === "image/jpg" ? "image/jpeg" : type,
            lastModified: timestamp
          }
        );
      })
    );
  }

  async function readClipboardFiles(clipboard, options = {}) {
    if (!clipboard || typeof clipboard.read !== "function") {
      throw new ClipboardUploaderError(
        "CLIPBOARD_API_UNAVAILABLE",
        "当前 Chrome 版本不支持读取剪贴板图片"
      );
    }

    const items = await clipboard.read();
    return clipboardItemsToFiles(items, options);
  }

  function extractPastedImageFiles(clipboardData) {
    const files = Array.from(clipboardData?.files || []).filter((file) =>
      Object.hasOwn(SUPPORTED_IMAGE_TYPES, (file.type || "").toLowerCase())
    );
    if (files.length > 0) {
      return files;
    }

    return Array.from(clipboardData?.items || [])
      .filter(
        (item) =>
          item.kind === "file" &&
          Object.hasOwn(SUPPORTED_IMAGE_TYPES, (item.type || "").toLowerCase())
      )
      .map((item) => item.getAsFile?.())
      .filter(Boolean);
  }

  function isEditableTarget(target) {
    if (!target) {
      return false;
    }

    const tagName = (target.tagName || "").toUpperCase();
    if (["INPUT", "TEXTAREA", "SELECT"].includes(tagName) || target.isContentEditable) {
      return true;
    }

    return Boolean(
      target.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')
    );
  }

  function isImageUploadInput(input) {
    if (!input || input.type !== "file" || !input.multiple) {
      return false;
    }

    const accept = (input.accept || "").toLowerCase();
    return accept.includes(".jpg") && accept.includes(".png");
  }

  function findInitialUploadSurface(inputs) {
    for (const input of inputs) {
      const container = input.parentElement;
      if (!container) {
        continue;
      }

      let buttonGroup = container.querySelector(".image-upload-buttons");
      if (!buttonGroup) {
        buttonGroup = Array.from(container.querySelectorAll("div")).find((element) => {
          const directButtonTexts = Array.from(element.children)
            .filter((child) => child.tagName === "BUTTON")
            .map((button) => (button.textContent || "").trim());
          return directButtonTexts.includes("上传图片");
        });
      }

      if (buttonGroup) {
        return {
          input,
          kind: SURFACE_KIND.INITIAL,
          mountTarget: buttonGroup
        };
      }
    }

    return null;
  }

  function isEditorAtImageLimit(statusText) {
    const match = statusText.trim().match(/^(\d+)\s*\/\s*(\d+)$/);
    return Boolean(match && Number(match[1]) >= Number(match[2]));
  }

  function findEditorUploadSurface(inputs) {
    for (const input of inputs) {
      const imageList =
        typeof input.closest === "function" ? input.closest(".img-list") : null;
      if (!imageList) {
        continue;
      }

      const titleArea = imageList.querySelector(".title-area");
      const title = titleArea?.querySelector(".title");
      if ((title?.textContent || "").trim() !== "图片编辑") {
        continue;
      }

      const status = titleArea.querySelector(".status");
      if (status && isEditorAtImageLimit(status.textContent || "")) {
        continue;
      }

      const uploadEntry = imageList.querySelector(".img-upload-area .entry");
      if (!uploadEntry?.parentElement) {
        continue;
      }

      return {
        input,
        insertBefore: uploadEntry,
        kind: SURFACE_KIND.EDITOR,
        mountTarget: uploadEntry.parentElement
      };
    }

    return null;
  }

  function isElementVisible(element) {
    if (!element || element.isConnected === false) {
      return false;
    }

    const style =
      typeof globalScope.getComputedStyle === "function"
        ? globalScope.getComputedStyle(element)
        : element.style;
    if (style?.display === "none" || style?.visibility === "hidden") {
      return false;
    }

    return typeof element.getClientRects !== "function" || element.getClientRects().length > 0;
  }

  function findVisibleSurface(inputs, finder) {
    for (const input of inputs) {
      const surface = finder([input]);
      if (surface && isElementVisible(surface.mountTarget)) {
        return surface;
      }
    }

    return null;
  }

  function findUploadSurface(documentObject) {
    const inputs = Array.from(
      documentObject.querySelectorAll('input[type="file"][multiple]')
    ).filter(isImageUploadInput);

    return (
      findVisibleSurface(inputs, findEditorUploadSurface) ||
      findVisibleSurface(inputs, findInitialUploadSurface)
    );
  }

  let lastDiagnosticKey = null;

  function describeElement(element) {
    if (!element) {
      return null;
    }

    const tagName = (element.tagName || "unknown").toLowerCase();
    const id = element.id ? `#${element.id}` : "";
    const className =
      typeof element.className === "string" && element.className.trim()
        ? `.${element.className.trim().split(/\s+/).join(".")}`
        : "";
    return `${tagName}${id}${className}`;
  }

  function describeInputContext(input) {
    return {
      input: describeElement(input),
      parent: describeElement(input?.parentElement),
      insideImageList: Boolean(input?.closest?.(".img-list")),
      insideTitleArea: Boolean(input?.closest?.(".title-area"))
    };
  }

  function logSurfaceDiagnostics(documentObject, selectedSurface) {
    const inputs = Array.from(
      documentObject.querySelectorAll('input[type="file"][multiple]')
    ).filter(isImageUploadInput);
    const editorSurface = findEditorUploadSurface(inputs);
    const initialSurface = findInitialUploadSurface(inputs);
    const details = {
      url: globalScope.location?.href || "",
      imageInputCount: inputs.length,
      editorFound: Boolean(editorSurface),
      editorVisible: isElementVisible(editorSurface?.mountTarget),
      initialFound: Boolean(initialSurface),
      initialVisible: isElementVisible(initialSurface?.mountTarget),
      selectedSurface: selectedSurface?.kind || null,
      mountTarget: describeElement(selectedSurface?.mountTarget),
      inputContexts: inputs.slice(0, 3).map(describeInputContext)
    };
    const diagnosticKey = JSON.stringify(details);
    if (diagnosticKey === lastDiagnosticKey) {
      return;
    }

    lastDiagnosticKey = diagnosticKey;
    globalScope.console?.info(DEBUG_PREFIX, "页面识别状态", details);
  }

  function injectFiles(input, files, options = {}) {
    const DataTransferConstructor = options.DataTransferConstructor || globalScope.DataTransfer;
    const EventConstructor = options.EventConstructor || globalScope.Event;

    if (typeof DataTransferConstructor !== "function" || typeof EventConstructor !== "function") {
      throw new ClipboardUploaderError(
        "FILE_INJECTION_UNAVAILABLE",
        "当前浏览器无法将剪贴板图片添加到上传区域"
      );
    }

    const transfer = new DataTransferConstructor();
    files.forEach((file) => transfer.items.add(file));
    input.files = transfer.files;
    input.dispatchEvent(new EventConstructor("change", { bubbles: true }));
  }

  function getReadableError(error) {
    if (error instanceof ClipboardUploaderError) {
      return error.message;
    }

    if (error && (error.name === "NotAllowedError" || error.name === "SecurityError")) {
      return "未获得剪贴板读取权限，请检查 Chrome 扩展权限";
    }

    if (error && error.name === "NotFoundError") {
      return "剪贴板里的图片暂时无法读取，请重新复制后再试";
    }

    return "读取剪贴板图片失败，请重新复制后再试";
  }

  function createPasteIcon(documentObject) {
    const svg = documentObject.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "17");
    svg.setAttribute("height", "17");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    [
      ["path", { d: "M11 14h10" }],
      ["path", { d: "M16 4h2a2 2 0 0 1 2 2v1.344" }],
      ["path", { d: "m17 18 4-4-4-4" }],
      ["path", { d: "M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 1.793-1.113" }],
      ["rect", { x: "8", y: "2", width: "8", height: "4", rx: "1" }]
    ].forEach(([tagName, attributes]) => {
      const element = documentObject.createElementNS("http://www.w3.org/2000/svg", tagName);
      Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
      svg.appendChild(element);
    });

    return svg;
  }

  let toastTimer = null;

  function showToast(documentObject, message, tone = "success") {
    let toast = documentObject.getElementById(TOAST_ID);
    if (!toast) {
      toast = documentObject.createElement("div");
      toast.id = TOAST_ID;
      toast.className = "xhs-clipboard-toast";
      toast.setAttribute("aria-live", "polite");
      documentObject.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.dataset.tone = tone;
    toast.setAttribute("role", tone === "error" ? "alert" : "status");
    toast.classList.remove("xhs-clipboard-toast-visible");
    void toast.offsetWidth;
    toast.classList.add("xhs-clipboard-toast-visible");

    if (toastTimer) {
      globalScope.clearTimeout(toastTimer);
    }
    toastTimer = globalScope.setTimeout(() => {
      toast.classList.remove("xhs-clipboard-toast-visible");
    }, 3200);
  }

  function setButtonState(button, state) {
    const label = button.querySelector(".xhs-clipboard-button-label");
    button.dataset.state = state;
    button.disabled = state === "loading";

    if (label) {
      label.textContent = state === "loading" ? "读取中" : "粘贴图片";
    }
  }

  async function handlePasteClick(event, surface, documentObject) {
    event.preventDefault();
    event.stopPropagation();

    const button = event.currentTarget;
    if (!button || button.disabled) {
      return;
    }

    setButtonState(button, "loading");
    try {
      const files = await readClipboardFiles(globalScope.navigator.clipboard);
      globalScope.console?.info(DEBUG_PREFIX, "读取剪贴板图片", {
        fileCount: files.length,
        surface: surface.kind
      });
      injectFiles(surface.input, files);
      setButtonState(button, "success");
      showToast(
        documentObject,
        files.length === 1 ? "已添加剪贴板图片" : `已添加 ${files.length} 张剪贴板图片`
      );
    } catch (error) {
      globalScope.console?.info(DEBUG_PREFIX, "粘贴失败", {
        errorName: error?.name || "Error",
        errorCode: error?.code || null,
        surface: surface.kind
      });
      setButtonState(button, "error");
      showToast(documentObject, getReadableError(error), "error");
    } finally {
      globalScope.setTimeout(() => {
        if (button.isConnected) {
          setButtonState(button, "idle");
        }
      }, 1200);
    }
  }

  function handlePagePaste(event, documentObject, options = {}) {
    if (event.defaultPrevented || isEditableTarget(event.target)) {
      return false;
    }

    const files = extractPastedImageFiles(event.clipboardData);
    if (files.length === 0) {
      return false;
    }

    const surface = (options.findSurface || findUploadSurface)(documentObject);
    if (!surface) {
      return false;
    }

    event.preventDefault();
    event.stopPropagation();
    try {
      (options.injector || injectFiles)(surface.input, files);
      (options.showMessage || showToast)(
        documentObject,
        files.length === 1 ? "已添加剪贴板图片" : `已添加 ${files.length} 张剪贴板图片`
      );
      globalScope.console?.info(DEBUG_PREFIX, "快捷粘贴图片", {
        fileCount: files.length,
        surface: surface.kind
      });
    } catch (error) {
      (options.showMessage || showToast)(documentObject, getReadableError(error), "error");
      globalScope.console?.info(DEBUG_PREFIX, "快捷粘贴失败", {
        errorName: error?.name || "Error",
        errorCode: error?.code || null,
        surface: surface.kind
      });
    }

    return true;
  }

  function createPasteButton(documentObject, surface) {
    const button = documentObject.createElement("button");
    button.id = BUTTON_ID;
    button.className = `xhs-clipboard-button xhs-clipboard-button--${surface.kind}`;
    button.dataset.surfaceKind = surface.kind;
    button.type = "button";
    button.title = "从系统剪贴板上传图片";
    button.setAttribute("aria-label", "从系统剪贴板上传图片");
    button.appendChild(createPasteIcon(documentObject));

    const label = documentObject.createElement("span");
    label.className = "xhs-clipboard-button-label";
    label.textContent = "粘贴图片";
    button.appendChild(label);

    button.addEventListener("click", (event) => {
      void handlePasteClick(event, surface, documentObject);
    });

    return button;
  }

  function mountButton(documentObject) {
    const existingButton = documentObject.getElementById(BUTTON_ID);
    const surface = findUploadSurface(documentObject);
    logSurfaceDiagnostics(documentObject, surface);
    if (!surface) {
      existingButton?.remove();
      return false;
    }

    if (
      existingButton &&
      existingButton.dataset.surfaceKind === surface.kind &&
      existingButton.parentElement === surface.mountTarget
    ) {
      return true;
    }

    existingButton?.remove();
    surface.mountTarget.setAttribute(ENHANCED_ATTRIBUTE, "true");
    const button = createPasteButton(documentObject, surface);

    if (surface.kind === SURFACE_KIND.EDITOR) {
      surface.mountTarget.insertBefore(button, surface.insertBefore || null);
    } else {
      const uploadButton = Array.from(surface.mountTarget.children).find(
        (element) =>
          element.tagName === "BUTTON" && (element.textContent || "").trim() === "上传图片"
      );

      if (uploadButton) {
        uploadButton.insertAdjacentElement("afterend", button);
      } else {
        surface.mountTarget.appendChild(button);
      }
    }
    return true;
  }

  function boot(documentObject) {
    globalScope.console?.info(DEBUG_PREFIX, "插件已启动", {
      url: globalScope.location?.href || ""
    });
    let mountQueued = false;
    const queueMount = () => {
      if (mountQueued) {
        return;
      }

      mountQueued = true;
      globalScope.requestAnimationFrame(() => {
        mountQueued = false;
        mountButton(documentObject);
      });
    };

    mountButton(documentObject);
    documentObject.addEventListener(
      "paste",
      (event) => handlePagePaste(event, documentObject),
      true
    );
    const observer = new MutationObserver(queueMount);
    observer.observe(documentObject.documentElement, { childList: true, subtree: true });
  }

  const testApi = Object.freeze({
    ClipboardUploaderError,
    clipboardItemsToFiles,
    createClipboardFileName,
    extractPastedImageFiles,
    findEditorUploadSurface,
    findInitialUploadSurface,
    findUploadSurface,
    getReadableError,
    handlePagePaste,
    injectFiles,
    isEditableTarget,
    isEditorAtImageLimit,
    isElementVisible,
    isImageUploadInput,
    readClipboardFiles,
    selectSupportedImageType
  });

  if (typeof module === "object" && module.exports) {
    module.exports = testApi;
  }

  if (globalScope.document && globalScope.MutationObserver) {
    boot(globalScope.document);
  }
})(typeof globalThis === "object" ? globalThis : this);
