import { log } from "console";
import WebSocket, { WebSocketServer } from "ws";

const PORT = 8080;

// 心跳检测配置
const HEARTBEAT_INTERVAL = 30000; // 30 秒发送一次 ping
const HEARTBEAT_TIMEOUT = 10000; // 10 秒内未收到 pong 则断开连接

// 扩展 WebSocket 接口，添加心跳和房间相关属性
interface ExtendedWebSocket extends WebSocket {
  isAlive: boolean;
  heartbeatTimer?: NodeJS.Timeout;
  pongTimeout?: NodeJS.Timeout;
  roomId?: string; // 当前所在的房间 ID
  userId?: string; // 用户 ID
}

// 房间接口
interface Room {
  id: string;
  name: string;
  clients: Set<ExtendedWebSocket>;
  createdAt: number;
}

// 创建 WebSocket 服务器
const wss = new WebSocketServer({ port: PORT });

// 存储所有连接的客户端
const clients = new Set<ExtendedWebSocket>();

// 存储所有房间
const rooms = new Map<string, Room>();

// 默认房间
const DEFAULT_ROOM = "public";

// 初始化默认房间
function initRooms() {
  rooms.set(DEFAULT_ROOM, {
    id: DEFAULT_ROOM,
    name: "公共聊天室",
    clients: new Set(),
    createdAt: Date.now(),
  });
  rooms.set("tech", {
    id: "tech",
    name: "技术交流群",
    clients: new Set(),
    createdAt: Date.now(),
  });
  rooms.set("music", {
    id: "music",
    name: "音乐爱好者",
    clients: new Set(),
    createdAt: Date.now(),
  });
  console.log("🏠 房间初始化完成：公共聊天室、技术交流群、音乐爱好者");
}

// 广播消息给所有客户端
function broadcast(message: string) {
  clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

// 广播消息给指定房间的所有客户端
function broadcastToRoom(
  roomId: string,
  message: string,
  excludeWs?: ExtendedWebSocket,
) {
  const room = rooms.get(roomId);
  if (!room) {
    console.warn(`⚠️ 房间 ${roomId} 不存在`);
    return;
  }

  room.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN && client !== excludeWs) {
      client.send(message);
    }
  });
}

// 获取房间列表
function getRoomList() {
  console.log(rooms, "rooms-server");
  return Array.from(rooms.values()).map((room) => ({
    id: room.id,
    name: room.name,
    clientCount: room.clients.size,
  }));
}

// 广播房间列表给所有客户端（带节流）
let broadcastRoomListTimer: NodeJS.Timeout | null = null;
function broadcastRoomList() {
  // 使用节流，避免频繁广播
  if (broadcastRoomListTimer) {
    clearTimeout(broadcastRoomListTimer);
  }

  broadcastRoomListTimer = setTimeout(() => {
    const roomListMessage = JSON.stringify({
      type: "roomList",
      rooms: getRoomList(),
      timestamp: Date.now(),
    });

    console.log("📢 广播房间列表:", getRoomList());
    broadcast(roomListMessage);
  }, 100); // 100ms 节流
}

// 清理客户端的心跳定时器
function clearHeartbeat(client: ExtendedWebSocket) {
  if (client.heartbeatTimer) {
    clearInterval(client.heartbeatTimer);
  }
  if (client.pongTimeout) {
    clearTimeout(client.pongTimeout);
  }
}

// 启动心跳检测
function startHeartbeat(ws: ExtendedWebSocket) {
  // 定期发送 ping 消息
  ws.heartbeatTimer = setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) {
      // 发送 ping 消息
      ws.ping();
      console.log("💓 发送心跳 Ping");

      // 设置超时，如果在指定时间内未收到 pong，则断开连接
      ws.pongTimeout = setTimeout(() => {
        console.log("⚠️ 心跳超时，断开连接");
        ws.terminate(); // 强制断开
      }, HEARTBEAT_TIMEOUT);
    }
  }, HEARTBEAT_INTERVAL);
}

// 客户端加入房间
function joinRoom(ws: ExtendedWebSocket, roomId: string) {
  // 离开之前的房间
  if (ws.roomId) {
    leaveRoom(ws, ws.roomId);
  }

  const room = rooms.get(roomId);
  if (!room) {
    const errorMsg = JSON.stringify({
      type: "system",
      content: `房间 ${roomId} 不存在`,
      timestamp: Date.now(),
    });
    ws.send(errorMsg);
    return;
  }

  // 加入新房间
  ws.roomId = roomId;
  room.clients.add(ws);

  console.log(`👤 用户加入房间 ${room.name} (${roomId})`);

  // 发送加入成功消息
  const joinMsg = JSON.stringify({
    type: "system",
    content: `已加入房间：${room.name}`,
    roomId: roomId,
    timestamp: Date.now(),
  });
  ws.send(joinMsg);

  // 通知房间内的其他人
  const noticeMsg = JSON.stringify({
    type: "system",
    content: `有新用户加入`,
    roomId: roomId,
    timestamp: Date.now(),
  });
  broadcastToRoom(roomId, noticeMsg, ws);

  // 发送房间成员列表
  sendRoomClientList(roomId);

  // 广播更新后的房间列表给所有客户端
  broadcastRoomList();
}

// 客户端离开房间
function leaveRoom(ws: ExtendedWebSocket, roomId: string) {
  const room = rooms.get(roomId);
  if (room && ws.roomId === roomId) {
    room.clients.delete(ws);
    ws.roomId = undefined;

    console.log(`👤 用户离开房间 ${room.name} (${roomId})`);

    // 通知房间内的其他人
    const noticeMsg = JSON.stringify({
      type: "system",
      content: `有用户离开`,
      roomId: roomId,
      timestamp: Date.now(),
    });
    broadcastToRoom(roomId, noticeMsg);

    // 发送房间成员列表
    sendRoomClientList(roomId);

    // 广播更新后的房间列表给所有客户端
    broadcastRoomList();
  }
}

// 发送房间成员列表给房间内所有人
function sendRoomClientList(roomId: string) {
  const room = rooms.get(roomId);
  if (!room) return;

  const clientList = Array.from(room.clients).map((client, index) => ({
    userId: client.userId || `user_${index + 1}`,
    roomId: client.roomId,
  }));

  const listMsg = JSON.stringify({
    type: "roomClientList",
    roomId: roomId,
    clients: clientList,
    count: clientList.length,
    timestamp: Date.now(),
  });

  broadcastToRoom(roomId, listMsg);
}

console.log(`🚀 WebSocket 服务器已启动，监听端口 ${PORT}`);
console.log(
  `💓 心跳检测已启用：间隔 ${HEARTBEAT_INTERVAL / 1000}秒，超时 ${HEARTBEAT_TIMEOUT / 1000}秒`,
);

// 初始化房间
initRooms();

// 监听客户端连接
wss.on("connection", (ws: ExtendedWebSocket) => {
  console.log("✅ 新客户端连接");

  // 初始化心跳状态
  ws.isAlive = true;
  // 生成用户 ID
  ws.userId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  // 将客户端添加到集合
  clients.add(ws);

  // 发送欢迎消息和房间列表
  const welcomeMessage = JSON.stringify({
    type: "system",
    content: "欢迎连接到 WebSocket 服务器！心跳检测已启用",
    timestamp: Date.now(),
  });
  ws.send(welcomeMessage);

  // 发送房间列表
  const roomListMessage = JSON.stringify({
    type: "roomList",
    rooms: getRoomList(),
    timestamp: Date.now(),
  });
  ws.send(roomListMessage);

  // 自动加入默认房间
  setTimeout(() => {
    joinRoom(ws, DEFAULT_ROOM);
  }, 100);

  // 启动心跳检测
  startHeartbeat(ws);

  // 监听 pong 响应（WebSocket 内置机制）
  ws.on("pong", () => {
    console.log("💗 收到心跳 Pong");
    ws.isAlive = true;
    // 收到 pong 后清除超时定时器
    if (ws.pongTimeout) {
      clearTimeout(ws.pongTimeout);
      ws.pongTimeout = undefined;
    }
  });

  // 监听客户端消息
  ws.on("message", (data: WebSocket.Data) => {
    try {
      const message = data.toString();
      const parsed = JSON.parse(message);

      // 处理心跳消息（应用层心跳，可选）
      if (parsed.type === "ping") {
        const pongResponse = JSON.stringify({
          type: "pong",
          content: "pong",
          timestamp: Date.now(),
        });
        ws.send(pongResponse);
        console.log("📩 收到应用层 Ping，返回 Pong");
        return;
      }

      // 处理加入房间请求
      if (parsed.type === "joinRoom") {
        joinRoom(ws, parsed.roomId);
        return;
      }

      // 处理离开房间请求
      if (parsed.type === "leaveRoom") {
        if (ws.roomId) {
          leaveRoom(ws, ws.roomId);
        }
        return;
      }

      // 处理获取房间列表请求
      if (parsed.type === "getRoomList") {
        const roomListMessage = JSON.stringify({
          type: "roomList",
          rooms: getRoomList(),
          timestamp: Date.now(),
        });
        ws.send(roomListMessage);
        return;
      }

      console.log("📩 收到客户端消息:", parsed);

      // 获取当前房间
      const roomId = ws.roomId || DEFAULT_ROOM;

      // 创建聊天消息
      const chatMessage = JSON.stringify({
        type: "chat",
        content: parsed.content || message,
        roomId: roomId,
        fromUserId: ws.userId, // 添加发送者 ID
        timestamp: Date.now(),
      });

      // 公共聊天室的消息广播给所有用户
      // 其他房间的消息只广播给房间内成员
      if (roomId === DEFAULT_ROOM) {
        // 公共聊天室：广播给所有连接的客户端
        broadcast(chatMessage);
        console.log(`📢 公共消息已广播给所有用户`);
      } else {
        // 其他房间：只广播给房间内成员
        broadcastToRoom(roomId, chatMessage);
        console.log(`📢 消息已广播到房间 ${roomId}`);
      }
    } catch (error) {
      console.error("❌ 解析消息失败:", error);
      const errorMessage = JSON.stringify({
        type: "system",
        content: "消息格式错误，请发送 JSON 格式",
        timestamp: Date.now(),
      });
      ws.send(errorMessage);
    }
  });

  // 监听客户端断开连接
  ws.on("close", () => {
    console.log("❌ 客户端断开连接");

    // 离开当前房间
    if (ws.roomId) {
      leaveRoom(ws, ws.roomId);
    }

    clients.delete(ws);
    // 清理心跳定时器
    clearHeartbeat(ws);
  });

  // 监听错误
  ws.on("error", (error: Error) => {
    console.error("❌ WebSocket 错误:", error.message);
  });
});

// 定期检查并清理无效连接
const checkInterval = setInterval(() => {
  clients.forEach((client) => {
    if (!client.isAlive) {
      console.log("⚠️ 检测到无效连接，终止");
      client.terminate();
      return;
    }

    // 重置状态，等待下一次 ping
    client.isAlive = false;
  });
}, HEARTBEAT_INTERVAL);

// 每隔 5 秒向每个房间广播消息
setInterval(() => {
  rooms.forEach((room) => {
    if (room.clients.size > 0) {
      const broadcastMessage = JSON.stringify({
        type: "broadcast",
        content: `房间 [${room.name}] 推送消息 - 当前在线人数：${room.clients.size}`,
        roomId: room.id,
        timestamp: Date.now(),
      });

      console.log(`📢 广播消息到房间 ${room.name}:`, broadcastMessage);
      broadcastToRoom(room.id, broadcastMessage);
    }
  });
}, 60000);

// 监听服务器错误
wss.on("error", (error: Error) => {
  console.error("❌ 服务器错误:", error.message);
});

// 服务器关闭时清理定时器
process.on("SIGINT", () => {
  console.log("\n🛑 服务器正在关闭...");
  clearInterval(checkInterval);
  clients.forEach((client) => {
    clearHeartbeat(client);
    client.close();
  });
  process.exit(0);
});

console.log("按 Ctrl+C 停止服务器");
