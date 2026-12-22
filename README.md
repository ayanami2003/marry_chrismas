# 星愿圣诞树 · Starry Noël

[打开圣诞树](https://ayanami2003.github.io/marry_chrismas/)

打开后浏览器会请求使用前置摄像头。授权后张开手掌，放在镜头中下方。移动手掌可以托起圣诞树，轻转手腕改变视角，握拳缩小。捏合拇指和食指可触发星光或查看已选照片。

- 星光按钮在掌上实景和星空手势之间切换。星空模式下张手散开、握拳聚合。
- 摄像头按钮可关闭摄像头。未授权时仍能拖动旋转，点击跳过开场或切换聚散。
- 手掌按钮展开演示和分辨率信息。树体使用独立的 4352 × 5120 超采样渲染层，实际大小受设备支持限制，粒子散开时按场景分辨率渲染。
- 右上角可以重播开场、添加照片、播放音乐和全屏。按 H 隐藏或显示控制栏。

识别模型随页面提供。视频和照片只在本地浏览器中处理，刷新后清空。音乐由 Web Audio 合成。

## 本地预览

在项目目录执行 `python3 -m http.server 8080 --bind 127.0.0.1`，访问 http://127.0.0.1:8080/ 。摄像头需要 HTTPS 或 localhost。

## 依赖

- [Three.js r170](https://github.com/mrdoob/three.js) · [MIT](lib/THREE-LICENSE.txt)
- [MediaPipe Tasks Vision 与 Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) · [Apache 2.0](lib/MediaPipe-LICENSE.txt)
- [Great Vibes](https://fonts.google.com/specimen/Great+Vibes) · [OFL](lib/Font-LICENSE.txt)
