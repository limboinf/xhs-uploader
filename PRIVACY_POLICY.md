# 隐私政策 / Privacy Policy

**生效日期 / Effective date: 2026-07-21**

本隐私政策适用于 Chrome 扩展“小红书剪贴板图片上传”（以下简称“本扩展”）。本扩展用于将用户主动复制到系统剪贴板中的图片添加到小红书创作服务平台的图片上传区域。

This Privacy Policy applies to the Chrome extension "Xiaohongshu Clipboard Image Uploader" (the "Extension"). The Extension allows users to add images they have intentionally copied to the system clipboard to the image upload area of the Xiaohongshu Creator Platform.

## 1. 数据处理 / Data Processing

本扩展不收集、存储、出售或向开发者及第三方传输用户的个人信息、浏览历史或剪贴板内容。

当用户在支持的页面点击“粘贴图片”，或在非文本编辑区域执行粘贴操作时，本扩展会在用户设备本地读取剪贴板中的图片。扩展仅处理 PNG、JPG、JPEG 和 WebP 图片，不读取或保存剪贴板文本。

读取到的图片仅在浏览器内存中临时转换为文件对象，并交给小红书页面现有的图片上传组件。本扩展自身不会将图片上传到开发者或其他第三方服务器，也不会保留图片副本。

The Extension does not collect, store, sell, or transmit users' personal information, browsing history, or clipboard content to the developer or any third party.

When a user clicks "Paste Image" on a supported page, or performs a paste action outside a text editing area, the Extension reads image data from the system clipboard locally on the user's device. It processes only PNG, JPG, JPEG, and WebP images and does not read or store clipboard text.

Clipboard images are temporarily converted into file objects in browser memory and passed to the existing image upload component on the Xiaohongshu page. The Extension itself does not upload images to the developer's or any other third-party server and does not retain copies of the images.

## 2. 权限用途 / Permission Usage

本扩展使用以下 Chrome 权限：

- `clipboardRead`：仅用于响应用户主动发起的粘贴图片操作，读取系统剪贴板中的受支持图片。
- 页面访问范围：仅在 `https://creator.xiaohongshu.com/publish/*` 下运行，用于查找小红书页面现有的图片上传区域并添加粘贴入口。

The Extension uses the following Chrome permission:

- `clipboardRead`: Used only to read supported images from the system clipboard in response to a user-initiated paste action.
- Site access: Limited to `https://creator.xiaohongshu.com/publish/*` so the Extension can locate the existing image upload area and add the paste control.

## 3. 本地处理与存储 / Local Processing and Storage

所有扩展逻辑均在用户设备上的浏览器内运行。本扩展：

- 不使用本地存储、同步存储、Cookie 或数据库保存用户数据；
- 不包含后台服务或远程托管代码；
- 不包含广告、分析、跟踪或遥测功能；
- 不向开发者控制的服务器发起网络请求。

All Extension logic runs locally in the browser on the user's device. The Extension:

- does not use local storage, synchronized storage, cookies, or databases to retain user data;
- does not include a background service or remotely hosted code;
- does not include advertising, analytics, tracking, or telemetry; and
- does not send network requests to servers controlled by the developer.

## 4. 诊断信息 / Diagnostic Information

本扩展可能在浏览器开发者工具的控制台中输出本地诊断信息，包括当前页面地址、页面识别结果、处理的图片数量和错误类型。这些日志不包含剪贴板图片内容，也不会由本扩展发送到任何服务器。关闭页面或清除浏览器控制台后，这些临时日志将不再保留。

The Extension may write local diagnostic information to the browser's developer console, including the current page URL, page detection results, the number of images processed, and error types. These logs do not contain clipboard image content and are not sent to any server by the Extension. They are temporary and are no longer retained after the page is closed or the browser console is cleared.

## 5. 第三方服务 / Third-Party Services

当图片被交给小红书页面的上传组件后，后续上传和处理由小红书创作服务平台完成，并受小红书自身的服务条款和隐私政策约束。本扩展不控制小红书如何处理用户主动上传的内容。

After an image is passed to the upload component on the Xiaohongshu page, subsequent uploading and processing are performed by the Xiaohongshu Creator Platform and are governed by Xiaohongshu's own terms of service and privacy policy. The Extension does not control how Xiaohongshu processes content that a user chooses to upload.

## 6. 数据保留与共享 / Data Retention and Sharing

由于本扩展不收集或存储用户数据，因此不存在由本扩展执行的数据保留、共享或删除流程。本扩展不会出售用户数据，也不会将用户数据用于与扩展核心功能无关的用途。

Because the Extension does not collect or store user data, there is no data retention, sharing, or deletion process performed by the Extension. The Extension does not sell user data or use it for purposes unrelated to its core functionality.

## 7. 政策变更 / Changes to This Policy

如果本扩展的数据处理方式发生变化，本隐私政策将相应更新，并修改生效日期。重大变更将在 Chrome Web Store 商品详情页或扩展的发布说明中说明。

If the Extension's data processing practices change, this Privacy Policy will be updated and the effective date will be revised. Material changes will be disclosed on the Chrome Web Store listing or in the Extension's release notes.

## 8. 联系方式 / Contact

如对本隐私政策有疑问，请通过 Chrome Web Store 商品详情页中列出的开发者支持联系方式与开发者联系。

For questions about this Privacy Policy, please contact the developer using the support contact information listed on the Extension's Chrome Web Store page.
