import { PropsWithChildren, useEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/config/firebase";
import { useAuthStore } from "@/stores/auth.store";
import { connectSocket, disconnectSocket, socket } from "@/features/chat/services/socket";
import { ConversationUpdatesListener } from "@/features/chat/components/ConversationUpdatesListener";
import { useQueryClient } from "@tanstack/react-query";

export function AuthProvider({
  children,
}: PropsWithChildren) {
  const setUser = useAuthStore((state) => state.setUser);
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();
  const setIsLoading = useAuthStore(
    (state) => state.setIsLoading
  );
  const setError = useAuthStore((state) => state.setError);
  const refreshUser = useAuthStore(
    (state) => state.refreshUser
  );

  useEffect(() => {
    let active = true;
    let authVersion = 0;

    setIsLoading(true);

    const unsubscribe = onAuthStateChanged(
      auth,
      async (firebaseUser) => {
        const version = ++authVersion;

        try {
          if (!firebaseUser) {
            disconnectSocket();

            queryClient.removeQueries({
              queryKey: ["user-conversations"],
            });

            setUser(null);
            setError(null);
            return;
          }

          const token = await firebaseUser.getIdToken();
          if (!active || version !== authVersion) return;

          await refreshUser(firebaseUser);
          
          if (!active || version !== authVersion) return;

          connectSocket(token);
          setError(null);
        } catch (error) {
          if (!active || version !== authVersion) return;

          disconnectSocket();
          setUser(null);
          setError(
            error instanceof Error
              ? error
              : new Error("Authentication failed")
          );
          
        } finally {
          if (active && version === authVersion) {
            setIsLoading(false);
          }
        }
      },
      (error) => {
        if (!active) return;

        ++authVersion;
        disconnectSocket();
        setUser(null);
        setError(error);
        setIsLoading(false);
      }
    );

    return () => {
      active = false;
      ++authVersion;
      unsubscribe();
      disconnectSocket();
    };
  }, [
    refreshUser,
    setError,
    setIsLoading,
    setUser,
  ]);

  useEffect(() => {
    const handleConnect = () => {
      console.log("Socket connected:", socket.id);
    };

    const handleDisconnect = (reason: string) => {
      console.log("Socket disconnected:", reason);
    };

    const handleError = (error: Error) => {
      console.error("Socket connection error:", error.message);
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleError);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleError);
    };
  }, []);

  return (
    <>
      {user && <ConversationUpdatesListener />}
      {children}
    </>
  );
}