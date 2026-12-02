"use client";

import { ArrowLeft, Check, Copy, Headset, Mail, MessageSquare, Send } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Dialog, DialogContent, DialogHeader, DialogTitle, Input, Textarea } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { getApiErrorMessage } from "@/lib/api/get-api-error-message";
import { api } from "@/lib/api/instance";
import type { SupportTicket, SupportTicketMessage } from "@/lib/api/requests";
import { useAuth } from "@/lib/contexts";
import { fixMojibake } from "@/lib/fix-mojibake";
import { SUPPORT_CENTER_NAME, isSupportStaffRole } from "@/lib/support-display";

interface SupportHelpModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const GUEST_TOKEN_KEY = "torguisam_guest_support_token";

export const SupportHelpModal = ({ open, onOpenChange }: SupportHelpModalProps) => {
  const { user } = useAuth();
  const [copiedEmail, setCopiedEmail] = useState(false);

  // Guest chat state (for unauthenticated users)
  const [guestChatOpen, setGuestChatOpen] = useState(false);
  const [guestToken, setGuestToken] = useState<string | null>(null);
  const [guestName, setGuestName] = useState("");
  const [guestContact, setGuestContact] = useState("");
  const [guestMessage, setGuestMessage] = useState("");
  const [guestMessages, setGuestMessages] = useState<SupportTicketMessage[]>([]);
  const [guestUserId, setGuestUserId] = useState<number | null>(null);
  const [loadingGuest, setLoadingGuest] = useState(false);
  const [sendingGuest, setSendingGuest] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const supportEmail = "support@torguisam.ru";

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(supportEmail);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2000);
    toast.success("Email скопирован в буфер обмена");
  };

  const loadGuestTicket = useCallback(async (token: string) => {
    try {
      const ticket = await api<SupportTicket>(`/support/guest/tickets/${encodeURIComponent(token)}`, {
        cache: "no-store",
      });
      setGuestUserId(ticket.userId);
      setGuestMessages(ticket.messages ?? []);
    } catch {
      // Ticket may be closed or missing; keep state clean
    }
  }, []);

  useEffect(() => {
    if (!open || user || !guestChatOpen) return;
    let savedToken: string | null = null;
    try {
      savedToken = localStorage.getItem(GUEST_TOKEN_KEY);
    } catch {}

    if (savedToken) {
      setGuestToken(savedToken);
      setLoadingGuest(true);
      void loadGuestTicket(savedToken).finally(() => setLoadingGuest(false));
    }
  }, [open, user, guestChatOpen, loadGuestTicket]);

  useEffect(() => {
    if (!open || user || !guestChatOpen || !guestToken) return;
    const interval = setInterval(() => {
      void loadGuestTicket(guestToken);
    }, 4000);
    return () => clearInterval(interval);
  }, [open, user, guestChatOpen, guestToken, loadGuestTicket]);

  useEffect(() => {
    if (guestMessages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [guestMessages.length]);

  const handleGuestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = guestMessage.trim();
    if (!text || sendingGuest) return;

    if (!guestToken && !guestContact.trim()) {
      toast.error("Укажите email или телефон для обратной связи");
      return;
    }

    setSendingGuest(true);
    try {
      if (guestToken && guestMessages.length > 0) {
        await api(`/support/guest/tickets/${encodeURIComponent(guestToken)}/messages`, {
          method: "POST",
          body: { text },
        });
        setGuestMessage("");
        await loadGuestTicket(guestToken);
      } else {
        const res = await api<{ guestToken: string; ticket: SupportTicket }>("/support/guest/tickets", {
          method: "POST",
          body: {
            guestToken: guestToken || undefined,
            name: guestName.trim(),
            contact: guestContact.trim(),
            message: text,
          },
        });
        if (res?.guestToken) {
          setGuestToken(res.guestToken);
          try {
            localStorage.setItem(GUEST_TOKEN_KEY, res.guestToken);
          } catch {}
        }
        if (res?.ticket) {
          setGuestUserId(res.ticket.userId);
          setGuestMessages(res.ticket.messages ?? []);
        }
        setGuestMessage("");
        toast.success("Обращение отправлено в поддержку");
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Не удалось отправить сообщение"));
    } finally {
      setSendingGuest(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(val) => {
        if (!val) setGuestChatOpen(false);
        onOpenChange(val);
      }}
    >
      <DialogContent className="max-w-lg p-6">
        <DialogHeader className="text-left">
          <div className="flex items-center gap-3 mb-1">
            {guestChatOpen && !user ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setGuestChatOpen(false)}
                aria-label="Назад"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <Headset className="h-5 w-5" />
              </div>
            )}
            <div>
              <DialogTitle className="text-xl font-bold">
                {guestChatOpen && !user ? "Чат с поддержкой" : "Что-то не получается?"}
              </DialogTitle>
              <p className="text-xs text-gray-500">Служба поддержки «Торгуй Сам»</p>
            </div>
          </div>
        </DialogHeader>

        {guestChatOpen && !user ? (
          <form onSubmit={handleGuestSubmit} className="space-y-3 pt-2">
            {loadingGuest ? (
              <div className="py-8 text-center text-sm text-gray-500">Загрузка переписки...</div>
            ) : guestMessages.length > 0 ? (
              <div className="max-h-64 overflow-y-auto space-y-2 rounded-xl border border-gray-100 bg-gray-50 p-3">
                {guestMessages.map((msg) => {
                  const fromStaff =
                    isSupportStaffRole(msg.author?.role?.name) ||
                    Boolean(guestUserId && msg.authorId !== guestUserId);
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${fromStaff ? "items-start" : "items-end"}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${
                          fromStaff
                            ? "bg-white border border-gray-200 text-gray-900"
                            : "bg-emerald-600 text-white"
                        }`}
                      >
                        {fromStaff && (
                          <p className="mb-0.5 text-[11px] font-semibold text-purple-700">
                            {SUPPORT_CENTER_NAME}
                          </p>
                        )}
                        <p className="whitespace-pre-wrap break-words">{fixMojibake(msg.text)}</p>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Ваше имя (необязательно)
                  </label>
                  <Input
                    placeholder="Например: Иван"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Email или телефон для ответа *
                  </label>
                  <Input
                    required
                    placeholder="example@mail.ru или +7..."
                    value={guestContact}
                    onChange={(e) => setGuestContact(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div>
              <Textarea
                rows={3}
                placeholder="Опишите ваш вопрос или проблему..."
                value={guestMessage}
                onChange={(e) => setGuestMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleGuestSubmit(e);
                  }
                }}
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setGuestChatOpen(false)}>
                Назад
              </Button>
              <Button type="submit" variant="success" disabled={!guestMessage.trim() || sendingGuest}>
                <Send className="mr-1.5 h-4 w-4" />
                {sendingGuest ? "Отправка..." : "Отправить"}
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-4 pt-2">
            <p className="text-sm text-gray-600 leading-relaxed">
              Если у вас возникли сложности с регистрацией, бронированием, сменой данных, оплатой услуг
              или размещением объявлений — напишите нам! Мы оперативно поможем решить любую проблему.
            </p>

            <div className="space-y-3">
              {/* Карточка: Чат поддержки */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-emerald-50/60 p-4 transition-colors hover:bg-emerald-50">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                    <MessageSquare className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-gray-900">Онлайн-чат поддержки</h4>
                    <p className="text-xs text-gray-600">Быстрый ответ специалиста прямо на сайте</p>
                  </div>
                </div>
                {user ? (
                  <Link
                    href="/profile/messages/support"
                    onClick={() => onOpenChange(false)}
                    className="shrink-0"
                  >
                    <Button size="sm" variant="success" className="w-full sm:w-auto">
                      Открыть чат
                    </Button>
                  </Link>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="success"
                    className="w-full sm:w-auto shrink-0"
                    onClick={() => setGuestChatOpen(true)}
                  >
                    Открыть чат
                  </Button>
                )}
              </div>

              {/* Карточка: Почта */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-gray-100 bg-gray-50/80 p-4 transition-colors hover:bg-gray-50">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
                    <Mail className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-gray-900">Электронная почта</h4>
                    <a
                      href={`mailto:${supportEmail}`}
                      className="text-xs font-mono font-medium text-blue-600 hover:underline"
                    >
                      {supportEmail}
                    </a>
                    <p className="text-xs text-gray-500 mt-0.5">Для детальных обращений и вопросов</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a href={`mailto:${supportEmail}`}>
                    <Button size="sm" variant="outline">
                      Написать
                    </Button>
                  </a>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={handleCopyEmail}
                    title="Скопировать email"
                    className="px-2"
                  >
                    {copiedEmail ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4 text-gray-500" />}
                  </Button>
                </div>
              </div>
            </div>

            <div className="pt-2 text-center">
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
                className="text-xs text-gray-400 hover:text-gray-600"
              >
                Закрыть
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
