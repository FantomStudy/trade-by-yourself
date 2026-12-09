import type { CurrentUser } from "@/types";
import { HeartIcon, MessageSquareIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useChats } from "@/api/hooks";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { getMySupportTickets } from "@/lib/api/requests";
import { useAuth } from "@/lib/contexts";
import { createSupportSocket, parseSupportSocketMessage } from "@/lib/support-socket";
import styles from "./header.module.css";

export const HeaderActionsAuth = ({ user }: { user: CurrentUser }) => {
  const { logout } = useAuth();
  const { data: chats = [] } = useChats();
  const [hasUnreadSupport, setHasUnreadSupport] = useState(false);

  const checkSupportUnread = useCallback(async () => {
    try {
      const list = await getMySupportTickets();
      const open = list.tickets.find((t) => t.status === "OPEN" || t.status === "IN_PROGRESS");
      const last = open?.lastMessage;
      const lastReadId =
        typeof window !== "undefined" && open
          ? localStorage.getItem(`support_last_read_${open.id}`)
          : null;
      setHasUnreadSupport(Boolean(last && last.authorId !== open?.userId && String(last.id) !== lastReadId));
    } catch {
      setHasUnreadSupport(false);
    }
  }, []);

  useEffect(() => {
    void checkSupportUnread();
    const ws = createSupportSocket();
    if (!ws) return;
    ws.onmessage = (event) => {
      const packet = parseSupportSocketMessage(event.data as string);
      if (packet?.event === "supportNotification" || packet?.event === "newSupportMessage") {
        void checkSupportUnread();
      }
    };
    return () => {
      ws.close();
    };
  }, [checkSupportUnread]);

  const unreadChatsCount = useMemo(() => {
    const chatUnread = chats.reduce((total, chat) => total + (chat.unreadCount ?? 0), 0);
    return chatUnread + (hasUnreadSupport ? 1 : 0);
  }, [chats, hasUnreadSupport]);

  return (
    <div className={styles.actions}>
      <Link className={styles.chatLink} href="/profile/messages">
        <MessageSquareIcon className="text-secondary" />
        {unreadChatsCount > 0 ? (
          <span className={styles.chatBadge}>
            {unreadChatsCount > 99 ? "99+" : unreadChatsCount}
          </span>
        ) : null}
      </Link>

      <Link href="/profile/favorites">
        <HeartIcon className="text-pink" />
      </Link>

      <Link href="/profile/my-products">
        <Avatar src={user.photo} fallback={user.fullName} />
      </Link>

      <Button
        variant="success"
        render={<Link href="/profile/create-product" />}
        nativeButton={false}
      >
        Разместить объявление
      </Button>

      <Button variant="ghost" onClick={logout}>
        Выйти
      </Button>
    </div>
  );
};
