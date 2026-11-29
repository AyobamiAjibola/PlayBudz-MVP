
import { useEffect } from "react";
import { AppState } from "react-native";
import { socket } from "@/features/chat/services/socket";

export const useAppPresence = (isAuthenticated: boolean) => {
  useEffect(() => {
    if (!isAuthenticated) {
      socket.disconnect();
      return;
    }

    const handleAppStateChange = (
      nextState: string,
    ) => {
      if (nextState === "active") {
        if (!socket.connected) {
          socket.connect();
        }
      } else {
        if (socket.connected) {
          socket.disconnect();
        }
      }
    };

    const subscription = AppState.addEventListener(
      "change",
      handleAppStateChange,
    );

    // Handle the initial app state
    handleAppStateChange(AppState.currentState);

    return () => {
      subscription.remove();
    };
  }, [isAuthenticated]);
};
