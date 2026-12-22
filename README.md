# 星愿圣诞树 · Starry Noël

[打开圣诞树](https://ayanami2003.github.io/marry_chrismas/)

手机默认请求后置摄像头，电脑默认请求前置摄像头。授权后把手臂伸到镜头前，手掌摊开，放在画面中下方。前后移动手掌改变树的远近，转动手腕改变角度，握拳收回，重新摊开时树从掌心浮起。捏合拇指和食指可触发星光或查看已选照片。

- 星光按钮在掌上实景和星空手势之间切换。星空模式下张手散开、握拳聚合。
- 带环形箭头的相机按钮切换前后镜头。摄像头按钮可关闭摄像头。未授权时仍能拖动旋转，点击跳过开场或切换聚散。
- 手掌按钮展开演示和分辨率信息。掌上实景直接用 WebGL 在透视相机下渲染松针、铃铛、彩球、雪花和粒子，绘图缓冲区以长边 4096 像素为目标，受设备和总像素上限影响。星空模式另用超采样渲染树体。
- 右上角可以重播开场、添加照片、播放音乐和全屏。按 H 隐藏或显示控制栏。

实景模式在模型加载时显示居中的树。识别成功后会显示绿色状态点和指尖光点。短暂丢失时保留上一个姿态，然后平滑回到中央。

根据单目画面中的手部关键点估算手掌姿态和相对距离。背景虚化通过手与前臂附近的柔边遮罩实现。识别模型随页面提供。Safari 直接读取可见视频区域的像素，其他支持的浏览器在独立工作线程中运行识别。视频和照片只在本地浏览器中处理，刷新后清空。音乐由 Web Audio 合成。

## 本地预览

在项目目录执行 `python3 -m http.server 8080 --bind 127.0.0.1`，访问 http://127.0.0.1:8080/ 。摄像头需要 HTTPS 或 localhost。

## 依赖

- [Three.js r170](https://github.com/mrdoob/three.js) · [MIT](lib/THREE-LICENSE.txt)
- [MediaPipe Tasks Vision 与 Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) · [Apache 2.0](lib/MediaPipe-LICENSE.txt)
- [Great Vibes](https://fonts.google.com/specimen/Great+Vibes) · [OFL](lib/Font-LICENSE.txt)
