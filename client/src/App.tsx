import { useState, FormEvent, useRef, useEffect } from "react";
import { useWebSocket } from "./hooks/useWebSocket";
import { Message } from "./types/message";
import "./App.css";

// 格式化时间
function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

// 获取消息类型标签
function getMessageTypeLabel(type: Message["type"]): string {
  switch (type) {
    case "chat":
      return "聊天";
    case "broadcast":
      return "广播";
    case "system":
      return "系统";
    case "roomList":
      return "房间列表";
    case "roomClientList":
      return "成员列表";
    default:
      return type;
  }
}

// 获取消息类型样式
function getMessageTypeClass(type: Message["type"]): string {
  switch (type) {
    case "chat":
      return "message-chat";
    case "broadcast":
      return "message-broadcast";
    case "system":
      return "message-system";
    default:
      return "";
  }
}

// 获取连接状态样式
function getStatusClass(status: string): string {
  switch (status) {
    case "connecting":
      return "status-connecting";
    case "open":
      return "status-open";
    case "closed":
      return "status-closed";
    case "error":
      return "status-error";
    default:
      return "";
  }
}

// 获取连接状态文本
function getStatusText(status: string): string {
  switch (status) {
    case "connecting":
      return "连接中...";
    case "open":
      return "已连接";
    case "closed":
      return "已断开";
    case "error":
      return "错误";
    default:
      return status;
  }
}

function App() {
  const [serverUrl, setServerUrl] = useState("ws://127.0.0.1:8080");
  const [messageInput, setMessageInput] = useState("");
  const {
    status,
    messages,
    rooms,
    currentRoomId,
    roomClients,
    connect,
    disconnect,
    sendMessage,
    joinRoom,
    leaveRoom,
    clearMessages,
  } = useWebSocket();
  console.log(rooms, "rooms-client");

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 自动滚动到底部
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // 处理连接/断开
  const handleConnection = () => {
    if (status === "open" || status === "connecting") {
      disconnect();
    } else {
      connect(serverUrl);
    }
  };

  // 处理发送消息
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (messageInput.trim()) {
      sendMessage(messageInput.trim());
      setMessageInput("");
    }
  };

  // 获取当前房间名称
  const getCurrentRoomName = () => {
    if (!currentRoomId) return "未加入房间";
    const room = rooms.find((r) => r.id === currentRoomId);
    return room ? room.name : currentRoomId;
  };

  return (
    <div className="app">
      <header className="header">
        <h1>🔌 WebSocket 多房间聊天演示</h1>
      </header>

      <main className="main">
        {/* 左侧边栏 - 连接和房间 */}
        <aside className="sidebar">
          {/* 连接控制区域 */}
          <section className="section connection-section">
            <h2>📡 连接设置</h2>
            <div className="connection-controls">
              <input
                type="text"
                value={serverUrl}
                onChange={(e) => setServerUrl(e.target.value)}
                placeholder="WebSocket 服务器地址"
                className="url-input"
                disabled={status === "open" || status === "connecting"}
              />
              <button
                onClick={handleConnection}
                className={`btn ${status === "open" || status === "connecting" ? "btn-danger" : "btn-primary"}`}
                disabled={status === "connecting"}
              >
                {status === "open" || status === "connecting"
                  ? "断开连接"
                  : "连接"}
              </button>
            </div>
            <div className={`status-badge ${getStatusClass(status)}`}>
              状态：{getStatusText(status)}
            </div>
          </section>

          {/* 房间选择区域 */}
          {status === "open" && (
            <section className="section room-section">
              <h2>🏠 房间列表</h2>
              <div className="room-info">
                <span className="current-room-label">当前房间：</span>
                <span className="current-room-name">
                  {getCurrentRoomName()}
                </span>
                {currentRoomId && (
                  <button
                    onClick={leaveRoom}
                    className="btn btn-secondary btn-small"
                  >
                    离开
                  </button>
                )}
              </div>
              <div className="room-list">
                {rooms.length === 0 ? (
                  <div className="empty-room">暂无可用房间</div>
                ) : (
                  rooms.map((room) => (
                    <button
                      key={room.id}
                      onClick={() => joinRoom(room.id)}
                      className={`room-item ${room.id === currentRoomId ? "room-item-active" : ""}`}
                      disabled={room.id === currentRoomId}
                    >
                      <div className="room-item-content">
                        <span className="room-name">{room.name}</span>
                        <span className="room-count">
                          {room.clientCount} 人
                        </span>
                      </div>
                    </button>
                  ))
                )}
              </div>
              {roomClients.length > 0 && (
                <div className="room-members">
                  <h3>👥 在线成员 ({roomClients.length}人)</h3>
                  <div className="member-list">
                    {roomClients.map((client, index) => (
                      <span key={index} className="member-item">
                        {client.userId.replace("user_", "")}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </aside>

        {/* 右侧主内容 - 消息和发送 */}
        <div className="content">
          {/* 消息列表区域 */}
          <section className="section messages-section">
            <div className="messages-header">
              <h2>💬 消息列表</h2>
              <div className="messages-actions">
                <span className="message-count">共 {messages.length} 条</span>
                <button
                  onClick={clearMessages}
                  className="btn btn-secondary btn-small"
                  disabled={messages.length === 0}
                >
                  清空
                </button>
              </div>
            </div>
            <div className="messages-container">
              {messages.length === 0 ? (
                <div className="empty-message">暂无消息，开始聊天吧～</div>
              ) : (
                messages.map((msg, index) => (
                  <div
                    key={index}
                    className={`message-item ${getMessageTypeClass(msg.type)} ${msg.isSelf ? "message-self" : ""}`}
                  >
                    <div className="message-header">
                      <div className="message-type-group">
                        <span className="message-type">
                          {getMessageTypeLabel(msg.type)}
                        </span>
                        {msg.roomId && (
                          <span className="message-room">
                            🏠{" "}
                            {rooms.find((r) => r.id === msg.roomId)?.name ||
                              msg.roomId}
                          </span>
                        )}
                        {/* 显示发送者用户名 */}
                        {msg.fromUserId && (
                          <span className="message-username">
                            👤 {msg.fromUserId}
                          </span>
                        )}
                      </div>
                      <span className="message-time">
                        {formatTime(msg.timestamp)}
                      </span>
                    </div>
                    <div className="message-content">{msg.content}</div>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>
          </section>

          {/* 消息发送区域 */}
          <section className="section message-input-section">
            <h2>✏️ 发送消息</h2>
            <form onSubmit={handleSubmit} className="message-form">
              <input
                type="text"
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                placeholder={
                  status !== "open"
                    ? "请先连接服务器"
                    : currentRoomId
                      ? `在 ${getCurrentRoomName()} 中发送消息...`
                      : "请先加入一个房间"
                }
                className="message-input"
                disabled={status !== "open" || !currentRoomId}
              />
              <button
                type="submit"
                className="btn btn-primary"
                disabled={
                  status !== "open" || !currentRoomId || !messageInput.trim()
                }
              >
                发送
              </button>
            </form>
            {status !== "open" && (
              <p className="hint">💡 请先连接服务器后再发送消息</p>
            )}
            {status === "open" && !currentRoomId && (
              <p className="hint">💡 请先选择一个房间加入</p>
            )}
          </section>
        </div>
      </main>

      <footer className="footer">
        <p>
          WebSocket Multi-Room Demo - React + TypeScript + Vite + Node.js + ws
        </p>
      </footer>
    </div>
  );
}

export default App;
