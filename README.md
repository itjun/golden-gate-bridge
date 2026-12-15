# 金门大桥 Golden Gate Bridge

[在线探索金门大桥](https://itjun.github.io/golden-gate-bridge/)

用 Three.js 实时绘制的金门大桥和旧金山湾。可以切换全景、桥塔、桥面、海上和高空五个机位，观察车流、船尾浪花和桥在水中的倒影。

## 运行截图

以下截图来自 Apple M4 Mac 上的 Chrome 浏览器，尺寸为 1440 × 900。

![白天的金门大桥全景，桥下的船只在海湾中留下白色尾浪](docs/screenshots/panorama.png)

| 夜间全景 | 桥面视角 |
| --- | --- |
| ![桥塔和缆索灯光映在水面上，远处是旧金山夜景](docs/screenshots/night.png) | ![从桥面看双向车流穿过桥塔](docs/screenshots/roadway.png) |

## 本地运行

需要 Node.js、npm 和支持 WebGL 2 的浏览器。

```sh
npm ci
npm start
```

打开 [本地预览](http://127.0.0.1:4173/)。修改源码后重新运行 `npm start` 即可重新构建。

拖动旋转，滚轮或双指捏合缩放。底部工具条可以切换昼夜、调节海雾、车流和镜头距离。右上角可以暂停动画、复位镜头或进入全屏。

## 离线使用

运行 `npm run build` 后，直接打开 `dist/index.html`。这个文件已包含脚本、样式和场景资源，可以单独复制到其他设备。

## 测试

```sh
npx playwright install chromium
npm test
```

测试会重新构建页面，在 Chromium 中检查机位切换、场景控制和不同窗口尺寸下的布局，并在全景与高空机位往返时采样船尾浪花、桥影和相邻水面的亮度。

## 模型比例

为方便远景观察，模型缩短了水平跨度并加粗了缆索。海岸和城市采用简化造型。

## 许可证

本项目采用 [MIT 许可证](LICENSE)。
