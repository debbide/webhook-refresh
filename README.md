# Webhook Page Refresh

通过 Webhook 通知自动刷新浏览器中指定 URL 的标签页。

## 项目结构

```
shuaxin/
├── extension/        # 浏览器插件 (Chrome/Edge)
├── cf-worker/        # Cloudflare Workers 后端
└── docker/           # Docker 后端
```

## 快速开始

### 1. 安装浏览器插件

1. 打开 Chrome，访问 `chrome://extensions/`
2. 开启「开发者模式」
3. 点击「加载已解压的扩展程序」
4. 选择 `extension` 目录

### 2. 启动后端服务

**Docker 方式：**
```bash
cd docker
docker-compose up -d
```

**本地运行：**
```bash
cd docker
npm install
npm start
```

### 3. 配置插件

1. 点击浏览器工具栏中的插件图标
2. 输入服务器地址：`ws://localhost:3000/ws`
3. 点击「连接」

### 4. 发送 Webhook 刷新页面

```bash
curl -X POST http://localhost:3000/webhook \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com", "match": "exact"}'
```

## API 参考

### POST /webhook

| 参数 | 类型 | 必填 | 描述 |
|------|------|------|------|
| url | string | ✅ | 要刷新的目标 URL |
| match | string | ❌ | `exact`（精确匹配）或 `prefix`（前缀匹配），默认 `exact` |

### GET /health

返回服务器状态和连接的客户端数量。

## 部署 Cloudflare Workers

```bash
cd cf-worker
npx wrangler deploy
```
