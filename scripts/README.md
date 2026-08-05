# 剧本PDF文件替换说明

## 如何替换PDF文件

### 方法1：直接替换文件
1. 将你的剧本PDF文件重命名为：`A_LOVE_IN_TAVIS_Script.pdf`
2. 放入 `scripts` 文件夹中
3. 刷新网页即可

### 方法2：修改文件名
如果你想使用其他文件名：
1. 将你的PDF文件放入 `scripts` 文件夹
2. 修改 `index.html` 第708行的文件路径：
   ```html
   <a href="./scripts/你的文件名.pdf" class="download-link" id="download-script" target="_blank">
   ```

### 方法3：修改文件夹路径
如果你想使用其他文件夹：
1. 创建你想要的文件夹
2. 将PDF文件放入其中
3. 修改 `index.html` 中的路径

## 文件结构
```
web/
├── index.html
├── styles.css
├── script.js
└── scripts/
    ├── README.md
    └── A_LOVE_IN_TAVIS_Script.pdf  ← 把你的PDF放这里
```

## 注意事项
- 支持所有PDF文件格式
- 文件名区分大小写
- 如果PDF文件不存在，系统会自动生成TXT文件作为备用方案
- 建议使用英文文件名避免编码问题

## 当前状态
- ✅ 备用方案：自动生成TXT文件
- ⏳ 等待PDF：请将你的PDF文件放入scripts文件夹
