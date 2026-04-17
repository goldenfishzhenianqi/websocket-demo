import { useState, useCallback, useRef, useEffect } from "react";
import {
  Message,
  ConnectionStatus,
  SendMessage,
  Room,
  RoomClient,
} from "../types/message";

// 心跳检测配置
const HEARTBEAT_INTERVAL = 25000; // 25 秒发送一次 ping（比服务端超时时间短）

// 格式化用户名（从 userId 提取易读的名称）
function formatUsername(userId: string, roomClients: RoomClient[]): string {
  // 查找房间成员列表中是否有匹配的用户
  const client = roomClients.find((c) => c.userId === userId);
  if (client && client.userId) {
    // 如果 userId 是 user_xxx 格式，提取简短名称
    const match = client.userId.match(/user_(\w+)$/);
    if (match) {
      return `用户${match[1].substr(0, 6)}`; // 显示前 6 位字符
    }
    return client.userId;
  }

  // 如果没有找到，直接从 userId 提取
  const match = userId.match(/user_(\w+)$/);
  if (match) {
    return `用户${match[1].substr(0, 6)}`;
  }
  return userId;
}

interface UseWebSocketReturn {
  status: ConnectionStatus;
  messages: Message[];
  rooms: Room[];
  currentRoomId: string | null;
  roomClients: RoomClient[];
  myUserId: string | null; // 当前用户的 ID
  connect: (url: string) => void;
  disconnect: () => void;
  sendMessage: (content: string) => void;
  joinRoom: (roomId: string) => void;
  leaveRoom: () => void;
  clearMessages: () => void;
}

export function useWebSocket(): UseWebSocketReturn {
  const [status, setStatus] = useState<ConnectionStatus>("closed");
  const [messages, setMessages] = useState<Message[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [currentRoomId, setCurrentRoomId] = useState<string | null>(null);
  const [roomClients, setRoomClients] = useState<RoomClient[]>([]);
  const [myUserId, setMyUserId] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const myUserIdRef = useRef<string | null>(null); // 用 ref 存储，避免依赖问题
  const heartbeatTimerRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectTimerRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectCountRef = useRef(0);
  const connectUrlRef = useRef<string>(""); // 存储连接 URL
  const MAX_RECONNECT_COUNT = 5; // 最大重连次数
  const RECONNECT_DELAY = 3000; // 重连延迟（毫秒）

  // 添加消息到列表
  const addMessage = useCallback((message: Message) => {
    setMessages((prev) => [...prev, message]);
  }, []);

  // 清除心跳定时器
  const clearHeartbeat = useCallback(() => {
    if (heartbeatTimerRef.current) {
      clearInterval(heartbeatTimerRef.current);
      heartbeatTimerRef.current = null;
    }
  }, []);

  // 清除重连定时器
  const clearReconnect = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  // 启动心跳检测
  const startHeartbeat = useCallback(() => {
    clearHeartbeat();

    heartbeatTimerRef.current = setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        // 发送应用层 ping 消息
        const pingMessage = JSON.stringify({
          type: "ping",
          content: "ping",
        });
        wsRef.current.send(pingMessage);
        console.log("💓 发送心跳 Ping");
      }
    }, HEARTBEAT_INTERVAL);

    console.log(`💓 心跳检测已启动：间隔 ${HEARTBEAT_INTERVAL / 1000}秒`);
  }, [clearHeartbeat]);

  // 停止心跳检测
  const stopHeartbeat = useCallback(() => {
    clearHeartbeat();
    console.log("🛑 心跳检测已停止");
  }, [clearHeartbeat]);

  // 尝试重连（使用 ref 中的 URL）
  const reconnect = useCallback(() => {
    if (reconnectCountRef.current >= MAX_RECONNECT_COUNT) {
      console.warn("⚠️ 达到最大重连次数，停止重连");
      addMessage({
        type: "system",
        content: `重连失败：已达到最大重连次数 (${MAX_RECONNECT_COUNT})`,
        timestamp: Date.now(),
      });
      reconnectCountRef.current = 0;
      return;
    }

    const url = connectUrlRef.current;
    if (!url) {
      console.warn("⚠️ 没有保存的连接 URL，无法重连");
      return;
    }

    reconnectCountRef.current += 1;
    console.log(
      `🔄 尝试重连 (${reconnectCountRef.current}/${MAX_RECONNECT_COUNT})...`,
    );

    reconnectTimerRef.current = setTimeout(() => {
      // 直接在这里执行连接逻辑，避免循环依赖
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        console.warn("已经连接，请先断开");
        return;
      }

      clearReconnect();
      setStatus("connecting");

      try {
        const ws = new WebSocket(url);

        ws.onopen = () => {
          console.log("✅ WebSocket 连接成功");
          setStatus("open");
          reconnectCountRef.current = 0;
          addMessage({
            type: "system",
            content: "已连接到服务器（心跳检测已启用）",
            timestamp: Date.now(),
          });
          startHeartbeat();
        };

        ws.onmessage = (event) => {
          try {
            const messageData: any = JSON.parse(event.data);
            const message: Message = {
              ...messageData,
              fromUsername: messageData.fromUserId
                ? formatUsername(messageData.fromUserId, roomClients)
                : undefined,
            };

            if (message.type === "pong") {
              console.log("💗 收到心跳 Pong");
              return;
            }
            console.log("📩 收到消息:", message);
            addMessage(message);
          } catch (error) {
            console.error("解析消息失败:", error);
            addMessage({
              type: "system",
              content: `收到原始消息：${event.data}`,
              timestamp: Date.now(),
            });
          }
        };

        ws.onclose = () => {
          console.log("❌ WebSocket 连接关闭");
          setStatus("closed");
          stopHeartbeat();
          if (wsRef.current === ws) {
            wsRef.current = null;
          }
          addMessage({
            type: "system",
            content: "与服务器断开连接",
            timestamp: Date.now(),
          });
          if (status === "open") {
            console.log("⚠️ 意外断开，准备重连...");
            reconnect();
          }
        };

        ws.onerror = (error) => {
          console.error("❌ WebSocket 错误:", error);
          setStatus("error");
          addMessage({
            type: "system",
            content: "连接错误，请检查服务器是否运行",
            timestamp: Date.now(),
          });
        };

        wsRef.current = ws;
      } catch (error) {
        console.error("创建连接失败:", error);
        setStatus("error");
        addMessage({
          type: "system",
          content: "创建连接失败",
          timestamp: Date.now(),
        });
      }
    }, RECONNECT_DELAY);
  }, [addMessage, startHeartbeat, stopHeartbeat, clearReconnect, status]);

  // 连接 WebSocket
  const connect = useCallback(
    (url: string) => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        console.warn("已经连接，请先断开");
        return;
      }

      // 保存连接 URL 用于重连
      connectUrlRef.current = url;
      // 清除之前的重连定时器
      clearReconnect();
      // 重置重连计数
      reconnectCountRef.current = 0;

      setStatus("connecting");

      try {
        const ws = new WebSocket(url);

        // 连接成功
        ws.onopen = () => {
          console.log("✅ WebSocket 连接成功");
          setStatus("open");
          // 生成并保存当前用户 ID
          const userId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
          myUserIdRef.current = userId;
          setMyUserId(userId);
          addMessage({
            type: "system",
            content: "已连接到服务器（心跳检测已启用）",
            timestamp: Date.now(),
          });
          // 启动心跳检测
          startHeartbeat();
        };

        // 收到消息
        ws.onmessage = (event) => {
          try {
            const messageData: any = JSON.parse(event.data);
            const message: Message = {
              ...messageData,
              fromUsername: messageData.fromUserId
                ? formatUsername(messageData.fromUserId, roomClients)
                : undefined,
              isSelf: messageData.fromUserId === myUserIdRef.current, // 判断是否是自己发送的消息
            };

            // 处理 pong 响应（不显示在消息列表中）
            if (message.type === "pong") {
              console.log("💗 收到心跳 Pong");
              return;
            }

            // 处理房间列表
            if (message.type === "roomList") {
              const roomListData = message as any;
              setRooms(roomListData.rooms || []);
              console.log("🏠 收到房间列表:", roomListData.rooms);
              return;
            }

            // 处理房间成员列表
            if (message.type === "roomClientList") {
              const clientListData = message as any;
              setRoomClients(clientListData.clients || []);
              setCurrentRoomId(clientListData.roomId || null);
              console.log("👥 收到房间成员列表:", clientListData);
              // 不将成员列表消息添加到消息记录中
              return;
            }

            console.log("📩 收到消息:", message);
            addMessage(message);
          } catch (error) {
            console.error("解析消息失败:", error);
            addMessage({
              type: "system",
              content: `收到原始消息：${event.data}`,
              timestamp: Date.now(),
            });
          }
        };

        // 连接关闭
        ws.onclose = () => {
          console.log("❌ WebSocket 连接关闭");
          setStatus("closed");
          stopHeartbeat();

          if (wsRef.current === ws) {
            wsRef.current = null;
          }

          addMessage({
            type: "system",
            content: "与服务器断开连接",
            timestamp: Date.now(),
          });

          // 如果是意外断开，尝试重连
          if (status === "open") {
            console.log("⚠️ 意外断开，准备重连...");
            reconnect();
          }
        };

        // 连接错误
        ws.onerror = (error) => {
          console.error("❌ WebSocket 错误:", error);
          setStatus("error");
          addMessage({
            type: "system",
            content: "连接错误，请检查服务器是否运行",
            timestamp: Date.now(),
          });
        };

        wsRef.current = ws;
      } catch (error) {
        console.error("创建连接失败:", error);
        setStatus("error");
        addMessage({
          type: "system",
          content: "创建连接失败",
          timestamp: Date.now(),
        });
      }
    },
    [
      addMessage,
      startHeartbeat,
      stopHeartbeat,
      reconnect,
      clearReconnect,
      status,
    ],
  );

  // 断开连接
  const disconnect = useCallback(() => {
    // 清除重连定时器
    clearReconnect();
    reconnectCountRef.current = 0;

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
      stopHeartbeat();
      setStatus("closed");
      setRooms([]);
      setCurrentRoomId(null);
      setRoomClients([]);
      console.log("手动断开连接");
    }
  }, [clearReconnect, stopHeartbeat]);

  // 发送消息
  const sendMessage = useCallback(
    (content: string) => {
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        console.warn("WebSocket 未连接，无法发送消息");
        addMessage({
          type: "system",
          content: "发送失败：未连接到服务器",
          timestamp: Date.now(),
        });
        return;
      }

      const message: SendMessage = {
        type: "chat",
        content,
      };

      try {
        wsRef.current.send(JSON.stringify(message));
        console.log("📤 发送消息:", message);

        // 在消息列表显示已发送的消息（标记为自己发送）
        addMessage({
          type: "chat",
          content,
          timestamp: Date.now(),
          isSelf: true,
          fromUserId: myUserIdRef.current || undefined,
        });
      } catch (error) {
        console.error("发送消息失败:", error);
        addMessage({
          type: "system",
          content: "发送失败",
          timestamp: Date.now(),
        });
      }
    },
    [addMessage],
  );

  // 加入房间
  const joinRoom = useCallback(
    (roomId: string) => {
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        console.warn("WebSocket 未连接，无法加入房间");
        addMessage({
          type: "system",
          content: "加入失败：未连接到服务器",
          timestamp: Date.now(),
        });
        return;
      }

      const joinMessage = {
        type: "joinRoom",
        roomId,
      };

      try {
        wsRef.current.send(JSON.stringify(joinMessage));
        console.log("🚪 请求加入房间:", roomId);
      } catch (error) {
        console.error("加入房间失败:", error);
        addMessage({
          type: "system",
          content: "加入房间失败",
          timestamp: Date.now(),
        });
      }
    },
    [addMessage],
  );

  // 离开房间
  const leaveRoom = useCallback(() => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      console.warn("WebSocket 未连接，无法离开房间");
      return;
    }

    const leaveMessage = {
      type: "leaveRoom",
    };

    try {
      wsRef.current.send(JSON.stringify(leaveMessage));
      console.log("🚪 请求离开房间");
      setCurrentRoomId(null);
      setRoomClients([]);
    } catch (error) {
      console.error("离开房间失败:", error);
    }
  }, []);

  // 清空消息列表
  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      clearHeartbeat();
      clearReconnect();
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [clearHeartbeat, clearReconnect]);

  return {
    status,
    messages,
    rooms,
    currentRoomId,
    roomClients,
    myUserId,
    connect,
    disconnect,
    sendMessage,
    joinRoom,
    leaveRoom,
    clearMessages,
  };
}
