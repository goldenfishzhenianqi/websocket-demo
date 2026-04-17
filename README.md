# WebSocket 多房间实时聊天演示

一个功能完整的 WebSocket 实时通信演示项目，支持多房间聊天、心跳检测、自动重连等功能，适合学习和理解 WebSocket 工作原理。

## ✨ 功能特性

- 🔌 WebSocket 实时双向通信
- 💓 心跳检测机制（自动检测连接状态）
- 🔄 断线自动重连（最多 5 次）
- 🏠 **多房间聊天**（支持多个聊天室）
- 📢 服务器定时广播
- 👥 房间成员管理
- 📱 响应式设计

## 📁 项目结构

```
websocket-demo/
├── README.md              # 项目说明文档
├── server/                # 后端服务端
│   ├── package.json       # 服务端依赖配置
│   ├── tsconfig.json      # TypeScript 配置
│   └── src/
│       └── index.ts       # WebSocket 服务端（支持多房间、心跳检测）
└── client/                # 前端客户端
    ├── package.json       # 前端依赖配置
    ├── tsconfig.json      # TypeScript 配置
    ├── tsconfig.node.json # Node 环境 TypeScript 配置
    ├── vite.config.ts     # Vite 构建配置
    ├── index.html         # HTML 入口
    └── src/
        ├── main.tsx       # React 入口
        ├── App.tsx        # 主应用组件（支持房间选择）
        ├── App.css        # 样式文件
        ├── types/
        │   └── message.ts # 消息类型定义
        └── hooks/
            └── useWebSocket.ts # WebSocket 自定义 Hook（支持房间、重连）
```

## 🚀 快速开始

### 环境要求

- Node.js >= 16.0.0
- npm >= 7.0.0

### 1. 安装依赖

#### 安装服务端依赖

```bash
cd server
npm install
```

#### 安装客户端依赖

```bash
cd client
npm install
```

### 2. 启动服务

#### 启动 WebSocket 服务端（终端 1）

```bash
cd server
npm run dev
```

启动成功后会看到：

```
🚀 WebSocket 服务器已启动，监听端口 8080
💓 心跳检测已启用：间隔 30 秒，超时 10 秒
🏠 房间初始化完成：公共聊天室、技术交流群、音乐爱好者
按 Ctrl+C 停止服务器
```

#### 启动前端客户端（终端 2）

```bash
cd client
npm run dev
```

启动成功后会看到类似：

```
  VITE v5.0.12  ready in 200 ms

  ➜  Local:   http://localhost:3000/
  ➜  Network: use --host to expose
```

### 3. 访问应用

打开浏览器访问：http://localhost:3000

## ✅ 功能验证

### 基本功能测试

1. **连接测试**
   - 默认服务器地址为 `ws://127.0.0.1:8080`
   - 点击「连接」按钮
   - 状态应显示为「已连接」（绿色）
   - 消息列表应显示欢迎消息和房间列表

2. **多房间聊天测试** ⭐
   - 连接成功后，会自动加入「公共聊天室」
   - 可以看到所有可用房间（公共聊天室、技术交流群、音乐爱好者）
   - 点击其他房间卡片，可以切换房间
   - 切换房间后，消息列表会显示加入/离开提示
   - **公共聊天室**：消息会广播给所有用户（无论他们在哪个房间）
   - **其他房间**：消息只广播给当前房间的成员

3. **发送消息测试**
   - 在消息输入框输入任意内容
   - 点击「发送」按钮
   - 消息列表应显示你发送的消息（右对齐，带用户名）
   - 随后应显示服务器的响应

4. **房间成员测试**
   - 打开多个浏览器标签页连接到服务器
   - 加入同一个房间
   - 可以看到房间成员列表显示所有在线用户
   - 有用户加入/离开时，会收到系统通知
   - 房间人数实时更新

5. **服务器推送测试**
   - 保持连接状态
   - 每隔 5 秒，消息列表应自动显示一条服务器广播消息
   - 广播消息显示当前房间的在线人数

6. **心跳检测测试**
   - 连接成功后，客户端每 25 秒发送一次 ping
   - 服务端每 30 秒发送一次 ping
   - 打开浏览器控制台可以看到心跳日志
   - 服务端日志会显示 "发送心跳 Ping" 和 "收到心跳 Pong"

7. **断开连接测试**
   - 点击「断开连接」按钮
   - 状态应显示为「已断开」（灰色）
   - 消息列表应显示断开提示
   - 房间信息清空

8. **自动重连测试**
   - 连接后，在服务端按 Ctrl+C 停止服务器
   - 前端会自动尝试重连（最多 5 次，每次间隔 3 秒）
   - 消息列表会显示重连提示
   - 重新启动服务器后，会自动重新连接

### 服务端日志验证

在服务端终端，你应该看到类似日志：

```
🚀 WebSocket 服务器已启动，监听端口 8080
💓 心跳检测已启用：间隔 30 秒，超时 10 秒
🏠 房间初始化完成：公共聊天室、技术交流群、音乐爱好者
✅ 新客户端连接
👤 用户加入房间公共聊天室 (public)
💓 发送心跳 Ping
💗 收到心跳 Pong
 收到客户端消息：{ type: 'chat', content: 'hello', timestamp: 1710000000000 }
📢 广播消息到房间 公共聊天室：{"type":"broadcast","content":"房间 [公共聊天室] 推送消息 - 当前在线人数：1","roomId":"public","timestamp":1710000005000}
❌ 客户端断开连接
```

### 浏览器控制台验证

在浏览器控制台（F12），你应该看到类似日志：

```
✅ WebSocket 连接成功
💓 心跳检测已启动：间隔 25 秒
🏠 收到房间列表：[{id: 'public', name: '公共聊天室', clientCount: 0}, ...]
💓 发送心跳 Ping
💗 收到心跳 Pong
📩 收到消息：{type: 'chat', content: '...', timestamp: ...}
```

## 📡 消息格式

### 客户端发送消息

```json
{
  "type": "chat",
  "content": "hello"
}
```

### 加入房间

```json
{
  "type": "joinRoom",
  "roomId": "tech"
}
```

### 离开房间

```json
{
  "type": "leaveRoom"
}
```

### 服务端响应消息

```json
{
  "type": "chat",
  "content": "服务器已收到：hello",
  "roomId": "public",
  "fromUserId": "user_1710000_abc123",
  "timestamp": 1710000000000
}
```

### 服务端广播消息

```json
{
  "type": "broadcast",
  "content": "房间 [公共聊天室] 推送消息 - 当前在线人数：3",
  "roomId": "public",
  "timestamp": 1710000005000
}
```

### 系统消息

```json
{
  "type": "system",
  "content": "已加入房间：公共聊天室",
  "roomId": "public",
  "timestamp": 1710000000000
}
```

### 房间列表消息

```json
{
  "type": "roomList",
  "rooms": [
    { "id": "public", "name": "公共聊天室", "clientCount": 3 },
    { "id": "tech", "name": "技术交流群", "clientCount": 1 },
    { "id": "music", "name": "音乐爱好者", "clientCount": 0 }
  ],
  "timestamp": 1710000000000
}
```

### 房间成员列表

```json
{
  "type": "roomClientList",
  "roomId": "public",
  "clients": [
    { "userId": "user_1710000_abc123", "roomId": "public" },
    { "userId": "user_1710001_def456", "roomId": "public" }
  ],
  "count": 2,
  "timestamp": 1710000000000
}
```

## 🔧 常见问题排查

### 1. 连接失败

**问题**: 点击连接后显示「错误」或无法连接

**排查步骤**:

1. 确认服务端已启动且没有报错
2. 检查端口 8080 是否被占用
3. 确认服务器地址为 `ws://127.0.0.1:8080`
4. 检查浏览器控制台是否有错误信息

**解决方案**:

```bash
# 检查端口占用
lsof -i :8080

# 重启服务端
cd server
npm run dev
```

### 2. 前端无法启动

**问题**: `npm run dev` 报错

**排查步骤**:

1. 确认已执行 `npm install` 安装依赖
2. 检查 Node.js 版本是否 >= 16
3. 删除 node_modules 重新安装

**解决方案**:

```bash
cd client
rm -rf node_modules package-lock.json
npm install
npm run dev
```

### 3. TypeScript 类型错误

**问题**: IDE 显示 TypeScript 类型错误

**解决方案**:

```bash
# 重新安装依赖
npm install

# 重启 TypeScript 服务器（VS Code）
# 命令面板 -> TypeScript: Restart TS Server
```

### 4. 端口被占用

**问题**: 端口 8080 或 3000 被占用

**解决方案**:

修改服务端端口（server/src/index.ts）:

```typescript
const PORT = 8081; // 改为其他端口
```

修改客户端端口（client/vite.config.ts）:

```typescript
server: {
  port: 3001,
},
```

记得同步修改前端的服务器地址！

### 5. 跨域问题

**问题**: 浏览器控制台显示 CORS 错误

**说明**: WebSocket 不受 CORS 限制，此问题通常是其他原因

**排查**:

1. 确认使用的是 `ws://` 而不是 `http://`
2. 检查服务端是否正常运行

### 6. 心跳超时断开

**问题**: 连接后一段时间自动断开，日志显示 "心跳超时"

**说明**: 这是正常的心跳检测机制，当网络异常时会自动断开

**排查**:

1. 检查网络连接是否稳定
2. 查看服务端和客户端日志确认心跳是否正常
3. 如需调整超时时间，修改配置参数：
   - 服务端：`HEARTBEAT_INTERVAL` 和 `HEARTBEAT_TIMEOUT`
   - 客户端：`HEARTBEAT_INTERVAL`

### 7. 房间切换失败

**问题**: 点击房间后没有反应

**排查**:

1. 确认已连接到服务器
2. 检查服务端日志是否有 "用户加入房间" 的输出
3. 查看浏览器控制台是否有错误信息

### 8. 房间人数不更新

**问题**: 房间卡片上的人数没有实时更新

**排查**:

1. 检查服务端日志是否有 "广播房间列表" 的输出
2. 确认前端是否正确处理 `roomList` 消息
3. 刷新页面重新连接

## 🎯 技术栈

### 前端

- **React 18** - UI 框架
- **TypeScript** - 类型安全
- **Vite** - 构建工具
- **Custom Hook** - WebSocket 逻辑封装（支持房间管理、自动重连）

### 后端

- **Node.js** - 运行环境
- **ws** - WebSocket 库
- **TypeScript** - 类型安全

## 📚 代码说明

### 前端核心 Hook (useWebSocket.ts)

封装了 WebSocket 的所有核心功能：

- `connect(url)` - 连接服务器
- `disconnect()` - 断开连接
- `sendMessage(content)` - 发送消息
- `joinRoom(roomId)` - 加入房间
- `leaveRoom()` - 离开房间
- `status` - 连接状态
- `messages` - 消息列表
- `rooms` - 可用房间列表
- `currentRoomId` - 当前所在房间
- `roomClients` - 房间成员列表
- `myUserId` - 当前用户 ID
- `clearMessages()` - 清空消息列表

**功能特性**：

- 💓 **心跳检测** - 每 25 秒发送一次 ping 消息
- 🔄 **自动重连** - 断开后自动尝试重连（最多 5 次，间隔 3 秒）
- 🏠 **房间管理** - 支持加入/离开房间，获取房间列表
- 👤 **用户标识** - 自动生成用户 ID，区分自己/他人消息
- 🧹 **资源清理** - 组件卸载时自动清理定时器

### 服务端核心逻辑 (server/src/index.ts)

- 创建 WebSocket 服务器
- 维护所有连接的客户端
- 处理客户端消息并响应
- 定时向每个房间广播消息
- 处理连接/断开事件
- 房间管理（创建、加入、离开）
- 心跳检测（WebSocket 内置 ping/pong + 应用层心跳）

**功能特性**：

- 💓 **心跳检测** - 每 30 秒发送 ping，10 秒超时检测
- 🏠 **多房间支持** - 默认创建 3 个房间
- 👥 **成员管理** - 跟踪每个房间的成员
- � **房间列表广播** - 房间变化时实时更新所有客户端
- �����🔍 **连接检查** - 定期检查所有客户端的存活状态
- 🛑 **优雅关闭** - 服务器关闭时清理所有连接

## 🚀 扩展方向

### 1. 多房间聊天增强

当前已实现基础多房间功能，可以进一步优化：

- 创建自定义房间
- 房间密码保护
- 房间管理员权限
- 房间公告功能
- 房间创建/删除

### 2. 用户身份标识

添加用户 ID 和昵称：

```json
{
  "type": "chat",
  "userId": "user123",
  "username": "小明",
  "content": "hello"
}
```

可以扩展：

- 用户头像
- 用户等级
- 用户签名

### 3. 消息持久化

使用数据库存储历史消息：

- MongoDB - 存储聊天记录
- Redis - 缓存在线用户
- SQLite - 轻量级存储

可以查看：

- 历史消息
- 离线消息
- 消息搜索

### 4. 鉴权机制

连接时验证用户身份：

```typescript
const ws = new WebSocket(`ws://localhost:8080?token=${jwtToken}`);
```

可以扩展：

- JWT Token 验证
- Session 管理
- 权限控制

### 5. 消息类型扩展

支持更多消息类型：

- 图片消息（base64 或文件上传）
- 文件传输
- 系统通知
- 在线状态
- 已读回执
- @提及功能

### 6. 心跳优化

当前已实现基础心跳检测，可以进一步优化：

- 动态调整心跳间隔（网络差时缩短）
- 指数退避重连策略（重连间隔递增）
- 网络状态变化时自动重连（监听 navigator.onLine）

### 7. 性能优化

- 消息分页加载
- 虚拟滚动（大量消息时）
- 消息压缩
- 连接池管理

### 8. 监控和日志

- 连接数监控
- 消息量统计
- 错误日志收集
- 性能指标监控

## 📝 学习资源

- [WebSocket MDN 文档](https://developer.mozilla.org/zh-CN/docs/Web/API/WebSocket)
- [ws 库文档](https://github.com/websockets/ws)
- [React 官方文档](https://react.dev/)
- [Vite 官方文档](https://vitejs.dev/)
- [TypeScript 官方文档](https://www.typescriptlang.org/)

## 📄 License

MIT
