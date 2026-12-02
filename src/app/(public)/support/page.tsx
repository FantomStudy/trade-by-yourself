import { SupportChatView } from "@/components/support-chat/SupportChatView";

const PublicSupportPage = () => {
  return (
    <div className="global-container py-4">
      <SupportChatView backHref="/" />
    </div>
  );
};

export default PublicSupportPage;
