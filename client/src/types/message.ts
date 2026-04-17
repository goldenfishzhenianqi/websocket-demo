// 消息类型定义
export type MessageType =
  | "chat"
  | "broadcast"
  | "system"
  | "roomList"
  | "roomClientList"
  | "ping"
  | "pong";

// 连接状态类型
export type ConnectionStatus = "connecting" | "open" | "closed" | "error";

// 消息接口
export interface Message {
  type: MessageType;
  content: string;
  timestamp: number;
  roomId?: string;
  fromUserId?: string; // 发送者 ID
  fromUsername?: string; // 发送者用户名（用于显示）
  isSelf?: boolean; // 是否是自己发送的消息
}

// 发送消息的接口（不需要时间戳，由服务端添加）
export interface SendMessage {
  type: MessageType;
  content: string;
  roomId?: string;
}

// 房间信息接口
export interface Room {
  id: string;
  name: string;
  clientCount: number;
}

// 房间成员接口
export interface RoomClient {
  userId: string;
  roomId?: string;
}
