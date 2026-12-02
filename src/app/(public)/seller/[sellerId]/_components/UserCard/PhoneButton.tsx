"use client";

import { PhoneIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/lib/contexts";

interface PhoneButtonProps {
  phoneNumber: string;
}

export const PhoneButton = ({ phoneNumber }: PhoneButtonProps) => {
  const { user } = useAuth();
  const [isShow, setIsShow] = useState(false);

  const handleClick = () => {
    if (!user) {
      toast.info("Войдите в аккаунт, чтобы увидеть номер телефона продавца");
      return;
    }
    setIsShow((prev) => !prev);
  };

  return (
    <Button onClick={handleClick}>
      <PhoneIcon />
      {isShow && user && phoneNumber ? phoneNumber : "Показать номер"}
    </Button>
  );
};
