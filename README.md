# 星愿圣诞树 · Starry Noël

一个可以用手势控制的 3D 粒子圣诞树。浏览器在本地处理摄像头画面和相册照片，刷新后清空。音乐由 Web Audio 合成。

- 点击「开启手势」，允许浏览器访问摄像头。面向摄像头举起一只手，让整只手保持在画面内。
- 握拳聚合、张手散开、左右挥动旋转，捏合拇指和食指触发星光。加入照片后捏合可以查看照片。
- 无摄像头时可点击底部手势图标，或直接拖动和点击场景。

## 本地预览

在项目目录执行 `python3 -m http.server 8080 --bind 127.0.0.1`，访问 http://127.0.0.1:8080/ 。摄像头需要 HTTPS 或 localhost。

## 依赖

- [Three.js r170](https://github.com/mrdoob/three.js) · [MIT](lib/THREE-LICENSE.txt)
- [MediaPipe Tasks Vision 与 Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) · [Apache 2.0](lib/MediaPipe-LICENSE.txt)
- [Great Vibes](https://fonts.google.com/specimen/Great+Vibes) · [OFL](lib/Font-LICENSE.txt)
