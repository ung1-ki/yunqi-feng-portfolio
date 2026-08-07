# 冯云琪个人作品集

个人作品集网站，包含动画、影视、建模与游戏环境、剧本，以及顺丰速运、新浪微博、澳大利亚影响者公会、欢聚集团等项目经历。

## 在线访问

https://yunqifeng.cn/

GitHub Pages 镜像：

https://ung1-ki.github.io/yunqi-feng-portfolio/

## 本地预览

在项目目录启动静态文件服务：

```powershell
python range_server.py 8765
```

然后访问 `http://localhost:8765/`。

## 更新网站

1. 修改 HTML、CSS、JavaScript、图片或轻量预览文件。
2. 提交并推送到 `main` 分支。
3. GitHub Pages 会从仓库根目录发布最新版本。

超过 50MB 的正式视频存放在雨云持久媒体目录，网页通过 `https://yunqifeng.cn/media/v1/` 按需加载。GitHub Release `media-v1` 只保留与雨云当前版本一致的 10 个恢复源，不作为网页运行时视频地址。
