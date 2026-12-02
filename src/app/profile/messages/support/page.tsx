"use client";

import { ArrowLeft, Headphones, Image as ImageIcon, Send } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Lightbox } from "@/components/ui/Lightbox";
import {
  createSupportTicket,
  getMySupportTickets,
  getSupportTicket,
  sendSupportTicketMessage,
} from "@/lib/api/requests";
import type { SupportTicketMessage } from "@/lib/api/requests";
import { getApiErrorMessage } from "@/lib/api/get-api-error-message";
import { useAuth } from "@/lib/contexts";
import { fixMojibake } from "@/lib/fix-mojibake";
import {
  SUPPORT_CENTER_NAME,
  isImageMessage,
  isSupportStaffRole,
  supportAuthorLabel,
} from "@/lib/support-display";
import {
  createSupportSocket,
  parseSupportSocketMessage,
  sendSupportSocketEvent,
} from "@/lib/support-socket";

import styles from "./page.module.css";

const POLL_INTERVAL_MS = 2000;

const SupportChatPage = () => {
  const { user } = useAuth();
  const [message, setMessage] = useState("");
  const [ticketId, setTicketId] = useState<number | null>(null);
  const [messages, setMessages] = useState<SupportTicketMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [activeImage, setActiveImage] = useState<string | null>(null);

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ticketIdRef = useRef<number | null>(null);
  const isUnmountedRef = useRef(false);
  const lastMsgCountRef = useRef(0);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Изображение не должно превышать 5 МБ");
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === "string") {
        const dataUrl = reader.result;
        setSending(true);
        try {
          if (ticketId == null) {
            const created = await createSupportTicket(dataUrl);
            await loadTicket(created.id);
          } else {
            await sendSupportTicketMessage(ticketId, dataUrl);
            await loadTicket(ticketId);
          }
        } catch (error) {
          toast.error(getApiErrorMessage(error, "Не удалось отправить изображение"));
        } finally {
          setSending(false);
          if (fileInputRef.current) fileInputRef.current.value = "";
        }
      }
    };
    reader.readAsDataURL(file);
  };

  // Скролл контейнера сообщений. force=true — всегда (при первой загрузке).
  const scrollToBottom = useCallback((force = false) => {
    // requestAnimationFrame гарантирует что DOM уже отрисован
    requestAnimationFrame(() => {
      const el = messagesContainerRef.current;
      if (!el) return;
      const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 100;
      if (force || atBottom) {
        el.scrollTop = el.scrollHeight;
      }
    });
  }, []);

  // Загрузка тикета (полный список из БД — единый источник правды)
  const loadTicket = useCallback(async (id: number) => {
    const ticket = await getSupportTicket(id);
    if (isUnmountedRef.current) return;
    setTicketId(ticket.id);
    ticketIdRef.current = ticket.id;
    const msgs = ticket.messages ?? [];
    setMessages(msgs);
    if (msgs.length > 0) {
      try {
        localStorage.setItem(`support_last_read_${ticket.id}`, String(msgs[msgs.length - 1].id));
      } catch {}
    }
  }, []);

  // Мёрж новых WS-сообщений без полной перезаписи
  const mergeMessage = useCallback((msg: SupportTicketMessage) => {
    setMessages((prev) => {
      if (prev.some((m) => m.id === msg.id)) return prev;
      try {
        localStorage.setItem(`support_last_read_${msg.ticketId}`, String(msg.id));
      } catch {}
      return [...prev, msg];
    });
  }, []);

  // --- WebSocket ---
  const tryJoinTicket = useCallback((ws: WebSocket | null) => {
    if (ws && ws.readyState === WebSocket.OPEN && ticketIdRef.current) {
      sendSupportSocketEvent(ws, "joinTicket", { ticketId: ticketIdRef.current });
    }
  }, []);

  const connectWS = useCallback(() => {
    if (isUnmountedRef.current) return;
    const ws = createSupportSocket();
    if (!ws) return;
    wsRef.current = ws;

    ws.onopen = () => tryJoinTicket(ws);

    ws.onmessage = (event) => {
      const packet = parseSupportSocketMessage(event.data as string);
      if (!packet) return;
      if (packet.event === "newSupportMessage") {
        const payload = packet.data as { ticketId: number; message: SupportTicketMessage };
        if (payload?.message) mergeMessage(payload.message);
      }
    };

    ws.onerror = () => {
      try { ws.close(); } catch {}
    };

    ws.onclose = () => {
      wsRef.current = null;
      if (!isUnmountedRef.current) {
        reconnectTimerRef.current = setTimeout(connectWS, 2500);
      }
    };
  }, [tryJoinTicket, mergeMessage]);

  // WS lifecycle
  useEffect(() => {
    isUnmountedRef.current = false;
    connectWS();
    return () => {
      isUnmountedRef.current = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [connectWS]);

  // Когда ticketId меняется — джойним (WS может ещё не быть открытым,
  // тогда сработает onopen после reconnect)
  useEffect(() => {
    if (!ticketId) return;
    tryJoinTicket(wsRef.current);
  }, [ticketId, tryJoinTicket]);

  // Начальная загрузка
  useEffect(() => {
    void (async () => {
      try {
        const list = await getMySupportTickets();
        const open = list?.tickets?.find((t) => t.status === "OPEN" || t.status === "IN_PROGRESS");
        if (open) await loadTicket(open.id);
      } catch (error) {
        console.warn("Support tickets load:", error);
      } finally {
        if (!isUnmountedRef.current) setLoading(false);
      }
    })();
  }, [loadTicket]);

  // Polling — fallback если WS не доставил (каждые 4 сек)
  useEffect(() => {
    if (!ticketId) return;
    const interval = setInterval(() => {
      void loadTicket(ticketId).catch(() => {});
    }, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [ticketId, loadTicket]);

  // Скролл при новых сообщениях
  useEffect(() => {
    const isFirst = lastMsgCountRef.current === 0 && messages.length > 0;
    if (messages.length !== lastMsgCountRef.current) {
      lastMsgCountRef.current = messages.length;
      // При первой загрузке — принудительный скролл вниз (force=true)
      scrollToBottom(isFirst);
    }
  }, [messages, scrollToBottom]);

  // --- Отправка ---
  const handleSend = async () => {
    const text = message.trim();
    if (!text || sending) return;
    setSending(true);
    setMessage("");
    try {
      if (ticketId == null) {
        const created = await createSupportTicket(text);
        await loadTicket(created.id);
      } else {
        await sendSupportTicketMessage(ticketId, text);
        // Мгновенно перезагружаем (не ждём polling-интервал)
        await loadTicket(ticketId);
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Не удалось отправить сообщение"));
      setMessage(text);
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  return (
    <div className={styles.chatContainer}>
      <div className={styles.header}>
        <Link href="/profile/messages" className={styles.backButton}>
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex flex-1 items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-purple-100">
            <Headphones className="h-5 w-5 text-purple-600" />
          </div>
          <div className="flex-1">
            <h2 className="font-semibold">{SUPPORT_CENTER_NAME}</h2>
            <p className="text-xs text-gray-500">
              Поддержка и системные уведомления
            </p>
          </div>
        </div>
      </div>

      <div ref={messagesContainerRef} className={styles.messagesContainer}>
        {loading ? (
          <div className="py-12 text-center text-sm text-gray-500">Загрузка...</div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-purple-100">
              <Headphones className="h-8 w-8 text-purple-600" />
            </div>
            <h3 className="mb-2 text-lg font-semibold text-gray-800">Обращение в {SUPPORT_CENTER_NAME}</h3>
            <p className="text-sm text-gray-600">
              Опишите проблему — ответ появится здесь, в этом же чате
            </p>
          </div>
        ) : (
          <div className={styles.messagesList}>
            {messages.map((msg) => {
              const fromStaff =
                isSupportStaffRole(msg.author?.role?.name) ||
                Boolean(user?.id && msg.authorId && msg.authorId !== user.id);
              const isFromUser = !fromStaff;
              const authorLabel = fromStaff ? SUPPORT_CENTER_NAME : supportAuthorLabel(msg.author?.role?.name, msg.author?.fullName);
              const isImg = isImageMessage(msg.text);
              return (
                <div
                  key={msg.id}
                  className={`${styles.messageWrapper} ${isFromUser ? styles.myMessage : styles.theirMessage}`}
                >
                  <div className={styles.message}>
                    {!isFromUser ? (
                      <p className="mb-1 text-xs font-medium text-purple-700">{authorLabel}</p>
                    ) : null}
                    {isImg ? (
                      <button
                        type="button"
                        onClick={() => setActiveImage(msg.text)}
                        className="block max-w-xs overflow-hidden rounded-lg my-1 cursor-pointer transition-transform hover:opacity-95 text-left p-0 border-0 bg-transparent"
                        title="Нажмите, чтобы открыть фото"
                      >
                        <img
                          src={msg.text}
                          alt="Вложение"
                          className="max-h-60 rounded-lg object-contain bg-black/5"
                        />
                      </button>
                    ) : (
                      <p className={styles.messageContent}>{fixMojibake(msg.text)}</p>
                    )}
                    <span className={styles.messageTime}>
                      {new Date(msg.sentAt).toLocaleTimeString("ru-RU", {
                        timeZone: "Europe/Moscow",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className={styles.inputContainer}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleImageUpload}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={sending}
          className={styles.attachButton}
          title="Прикрепить изображение"
        >
          <ImageIcon className="h-5 w-5" />
        </button>
        <textarea
          className={styles.textarea}
          value={message}
          maxLength={2000}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Напишите сообщение в поддержку..."
          rows={1}
        />
        <Button
          className={styles.sendButton}
          disabled={!message.trim() || sending}
          onClick={() => void handleSend()}
        >
          <Send className="h-5 w-5" />
        </Button>
      </div>

      {activeImage && (
        <Lightbox image={activeImage} onClose={() => setActiveImage(null)} />
      )}
    </div>
  );
};

export default SupportChatPage;
