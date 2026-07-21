const test = require("node:test");
const assert = require("node:assert/strict");

const {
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
  isEditorAtImageLimit,
  isEditableTarget,
  isImageUploadInput,
  selectSupportedImageType
} = require("../src/content.js");

class FakeFile {
  constructor(parts, name, options) {
    this.parts = parts;
    this.name = name;
    this.type = options.type;
    this.lastModified = options.lastModified;
  }
}

class FakeDataTransfer {
  constructor() {
    this.files = [];
    this.items = {
      add: (file) => this.files.push(file)
    };
  }
}

class FakeEvent {
  constructor(type, options) {
    this.type = type;
    this.bubbles = options.bubbles;
  }
}

test("selectSupportedImageType ignores non-image clipboard data", () => {
  assert.equal(selectSupportedImageType(["text/plain", "image/png"]), "image/png");
  assert.equal(selectSupportedImageType(["text/html", "image/gif"]), null);
});

test("createClipboardFileName adds a suffix only for multiple images", () => {
  assert.equal(createClipboardFileName("image/png", 1234, 0, 1), "clipboard-1234.png");
  assert.equal(createClipboardFileName("image/jpeg", 1234, 1, 3), "clipboard-1234-2.jpg");
});

test("clipboardItemsToFiles creates uploadable files and filters unsupported entries", async () => {
  const pngBlob = { size: 10, type: "image/png" };
  const items = [
    {
      types: ["text/plain"],
      getType: async () => ({})
    },
    {
      types: ["text/html", "image/png"],
      getType: async (type) => {
        assert.equal(type, "image/png");
        return pngBlob;
      }
    }
  ];

  const files = await clipboardItemsToFiles(items, {
    FileConstructor: FakeFile,
    now: () => 5678
  });

  assert.equal(files.length, 1);
  assert.equal(files[0].name, "clipboard-5678.png");
  assert.equal(files[0].type, "image/png");
  assert.deepEqual(files[0].parts, [pngBlob]);
});

test("clipboardItemsToFiles reports when the clipboard has no supported image", async () => {
  await assert.rejects(
    clipboardItemsToFiles([{ types: ["text/plain"] }], {
      FileConstructor: FakeFile
    }),
    (error) => error instanceof ClipboardUploaderError && error.code === "NO_SUPPORTED_IMAGE"
  );
});

test("extractPastedImageFiles returns supported clipboard files without duplicates", () => {
  const png = { name: "screenshot.png", type: "image/png" };
  const gif = { name: "animation.gif", type: "image/gif" };

  assert.deepEqual(
    extractPastedImageFiles({
      files: [png, gif],
      items: [{ kind: "file", type: "image/png", getAsFile: () => png }]
    }),
    [png]
  );
});

test("extractPastedImageFiles falls back to clipboard items", () => {
  const jpeg = { name: "clipboard.jpg", type: "image/jpeg" };
  assert.deepEqual(
    extractPastedImageFiles({
      files: [],
      items: [
        { kind: "string", type: "text/plain" },
        { kind: "file", type: "image/jpeg", getAsFile: () => jpeg }
      ]
    }),
    [jpeg]
  );
});

test("isEditableTarget protects text inputs and contenteditable regions", () => {
  assert.equal(isEditableTarget({ tagName: "TEXTAREA" }), true);
  assert.equal(isEditableTarget({ tagName: "DIV", isContentEditable: true }), true);
  assert.equal(isEditableTarget({ tagName: "DIV", closest: () => null }), false);
});

test("handlePagePaste uploads images outside text editors", () => {
  const image = { name: "screenshot.png", type: "image/png" };
  const input = {};
  const calls = [];
  const event = {
    clipboardData: { files: [image] },
    defaultPrevented: false,
    target: { tagName: "DIV", closest: () => null },
    preventDefault: () => calls.push("preventDefault"),
    stopPropagation: () => calls.push("stopPropagation")
  };

  const handled = handlePagePaste(event, {}, {
    findSurface: () => ({ input, kind: "editor" }),
    injector: (target, files) => calls.push([target, files]),
    showMessage: (_documentObject, message) => calls.push(message)
  });

  assert.equal(handled, true);
  assert.deepEqual(calls, [
    "preventDefault",
    "stopPropagation",
    [input, [image]],
    "已添加剪贴板图片"
  ]);
});

test("handlePagePaste leaves normal text paste untouched", () => {
  let prevented = false;
  const handled = handlePagePaste(
    {
      clipboardData: { files: [{ type: "image/png" }] },
      defaultPrevented: false,
      target: { tagName: "TEXTAREA" },
      preventDefault: () => {
        prevented = true;
      }
    },
    {}
  );

  assert.equal(handled, false);
  assert.equal(prevented, false);
});

test("injectFiles assigns a FileList-like value and dispatches a bubbling change event", () => {
  const events = [];
  const input = {
    files: null,
    dispatchEvent: (event) => events.push(event)
  };
  const files = [{ name: "clipboard.png" }];

  injectFiles(input, files, {
    DataTransferConstructor: FakeDataTransfer,
    EventConstructor: FakeEvent
  });

  assert.deepEqual(input.files, files);
  assert.equal(events.length, 1);
  assert.equal(events[0].type, "change");
  assert.equal(events[0].bubbles, true);
});

test("isImageUploadInput selects the Xiaohongshu multi-image input", () => {
  assert.equal(
    isImageUploadInput({
      type: "file",
      multiple: true,
      accept: ".jpg,.jpeg,.png,.webp"
    }),
    true
  );
  assert.equal(
    isImageUploadInput({ type: "file", multiple: false, accept: ".jpg,.png" }),
    false
  );
  assert.equal(
    isImageUploadInput({ type: "file", multiple: true, accept: ".mp4,.mov" }),
    false
  );
});

test("findInitialUploadSurface selects the landing page button group", () => {
  const buttonGroup = {};
  const input = {
    parentElement: {
      querySelector: (selector) => (selector === ".image-upload-buttons" ? buttonGroup : null)
    }
  };

  assert.deepEqual(findInitialUploadSurface([input]), {
    input,
    kind: "initial",
    mountTarget: buttonGroup
  });
});

test("findEditorUploadSurface selects the append input on the image editor", () => {
  const entryParent = {};
  const uploadEntry = { parentElement: entryParent };
  const imageList = {
    querySelector: (selector) => {
      if (selector === ".title-area") return titleArea;
      if (selector === ".img-upload-area .entry") return uploadEntry;
      return null;
    }
  };
  const titleArea = {
    querySelector: (selector) => {
      if (selector === ".title") return { textContent: "图片编辑" };
      if (selector === ".status") return { textContent: "1/18" };
      return null;
    }
  };
  const input = {
    closest: (selector) => (selector === ".img-list" ? imageList : null)
  };

  assert.deepEqual(findEditorUploadSurface([input]), {
    input,
    insertBefore: uploadEntry,
    kind: "editor",
    mountTarget: entryParent
  });
});

test("findUploadSurface prefers the visible editor when the initial page remains hidden", () => {
  const hiddenInitialGroup = {
    getClientRects: () => []
  };
  const initialInput = {
    type: "file",
    multiple: true,
    accept: ".jpg,.jpeg,.png,.webp",
    parentElement: {
      querySelector: (selector) =>
        selector === ".image-upload-buttons" ? hiddenInitialGroup : null
    },
    closest: () => null
  };

  const editorEntryParent = {
    getClientRects: () => [{ width: 82, height: 82 }]
  };
  const editorEntry = { parentElement: editorEntryParent };
  const imageList = {
    querySelector: (selector) => {
      if (selector === ".title-area") return titleArea;
      if (selector === ".img-upload-area .entry") return editorEntry;
      return null;
    }
  };
  const titleArea = {
    querySelector: (selector) => {
      if (selector === ".title") return { textContent: "图片编辑" };
      if (selector === ".status") return { textContent: "1/18" };
      return null;
    }
  };
  const editorInput = {
    type: "file",
    multiple: true,
    accept: ".jpg,.jpeg,.png,.webp",
    parentElement: { querySelector: () => null, querySelectorAll: () => [] },
    closest: (selector) => (selector === ".img-list" ? imageList : null)
  };
  const documentObject = {
    querySelectorAll: () => [initialInput, editorInput]
  };

  assert.deepEqual(findUploadSurface(documentObject), {
    input: editorInput,
    insertBefore: editorEntry,
    kind: "editor",
    mountTarget: editorEntryParent
  });
});

test("editor paste entry is unavailable after reaching the image limit", () => {
  assert.equal(isEditorAtImageLimit("18/18"), true);
  assert.equal(isEditorAtImageLimit("17 / 18"), false);

  const titleArea = {
    querySelector: (selector) => {
      if (selector === ".title") return { textContent: "图片编辑" };
      if (selector === ".status") return { textContent: "18/18" };
      return null;
    }
  };
  const imageList = {
    querySelector: (selector) => (selector === ".title-area" ? titleArea : null)
  };
  const input = {
    closest: (selector) => (selector === ".img-list" ? imageList : null)
  };
  assert.equal(findEditorUploadSurface([input]), null);
});

test("getReadableError maps Chrome clipboard permission failures", () => {
  assert.equal(
    getReadableError({ name: "NotAllowedError" }),
    "未获得剪贴板读取权限，请检查 Chrome 扩展权限"
  );
  assert.equal(
    getReadableError(new ClipboardUploaderError("NO_SUPPORTED_IMAGE", "没有图片")),
    "没有图片"
  );
});
