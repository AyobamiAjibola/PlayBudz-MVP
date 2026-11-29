
import { useEffect, useState } from "react";
import { socket } from "@/features/chat/services/socket";

interface UserStatus {
  userId: string;
  isOnline: boolean;
  lastSeen?: string;
}

export const useUserPresence = (userId: string) => {
  const [isOnline, setIsOnline] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;

    const fetchStatus = () => {
      socket.emit(
        "user:get-status",
        { userId },
        (response: UserStatus) => {
          setIsOnline(response.isOnline);
          setIsLoading(false);
        },
      );
    };

    const handleStatusChange = (status: UserStatus) => {
      if (status.userId === userId) {
        setIsOnline(status.isOnline);
      }
    };

    socket.on("user:status", handleStatusChange);
    socket.on("connect", fetchStatus);

    if (socket.connected) {
      fetchStatus();
    }

    return () => {
      socket.off("user:status", handleStatusChange);
      socket.off("connect", fetchStatus);
    };
  }, [userId]);

  return { isOnline, isLoading };
};
