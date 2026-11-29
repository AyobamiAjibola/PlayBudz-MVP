import { Text } from "@/components/ui/text";
import { FlatList, Pressable, StyleSheet, TouchableOpacity, View } from "react-native";
import { router, useIsFocused, useLocalSearchParams } from "expo-router";
import { useChat } from "@/features/chat/hooks/useChat";
import ArrowIcon from "@/assets/icons/arrow-left.svg";
import MoreIcon from "@/assets/icons/more.svg";
import { Avatar } from "@/features/chat/components/Avatar";
import { useGetConversationMessages } from "@/features/chat/hooks/useGetConversationMessages";
import { useEffect, useMemo, useState } from "react";
import { Colors, Font } from "@/constants/utils";
import { ConversationMessage } from "@/features/chat/services/chat.service";
import { useAuthStore } from "@/stores/auth.store";
import AppTextInput2 from "@/components/AppTextInput2";
import SendIcon from "@/assets/icons/Send.svg";
import { useSendMessage } from "@/features/chat/hooks/useSendMessage";
import Toast from 'react-native-toast-message';
import { socket } from "@/features/chat/services/socket";
import { useUserPresence } from "@/features/chat/hooks/useUserPresence";
import { KeyboardAvoidingView, KeyboardToolbar, useKeyboardState } from "react-native-keyboard-controller";

interface ChatMessageProps {
  message: ConversationMessage;
  currentUserId: string;
}

export default function ViewChat() {
  const { id, fullName, avatar, type, recipientId } = useLocalSearchParams<{
    id: string;
    avatar: string;
    fullName: string;
    type: string;
    recipientId: string;
  }>();
  const { isJoined } = useChat(id ?? "");
  const user = useAuthStore((state) => state.user);
  const [message, setMessage] = useState<string>("");
  const { isOnline, isLoading: isOnlineLoading } = useUserPresence(recipientId);
  const isKeyboardVisible = useKeyboardState((state) => state.isVisible);
  const { sendMessage, isSending } = useSendMessage(id);

  const handleSendMessage = async () => {
    const content = message.trim();

    if (!content || isSending || !isJoined) {
      return;
    }

    try {
      await sendMessage(content);

      // Clear only after successful send
      setMessage("");
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Message not sent",
        text2:
          error instanceof Error
            ? error.message
            : "Please try again",
      });
    }
  };

  const {
    data,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useGetConversationMessages(id ?? "");

  const isFocused = useIsFocused();

  const messages = useMemo(() => {
    return data?.pages.flatMap(
      (page) => page.data
    ) ?? [];
  }, [data]);

  const latestMessage = messages[0];

  function RenderContent () {
    return (
      <View style={styles.wrapper}>
        <View style={styles.leftContent}>
          <TouchableOpacity onPress={()=>router.back()}>
            <ArrowIcon/>
          </TouchableOpacity>
          <Avatar
            name={fullName}
            avatar={avatar}
            size={48}
            borderRadius={type === 'GROUP' ? "20%" : "100%"}
          />
          <View>
            <Text style={{fontFamily: Font.bold}}>
              {fullName}
            </Text>
            {!isLoading && (
              <Text
                style={{
                  fontSize: 14,
                  color: "#7C7C9C"
                  // color: isOnline ? "#16a34a" : "#7C7C9C"
                }}
              >
                {isOnline ? "Online" : "Offline"}
              </Text>
            )}
          </View>
        </View>
        <TouchableOpacity>
          <MoreIcon/>
        </TouchableOpacity>
      </View>
    )
  }

  const ChatMessage = ({
    message,
    currentUserId,
  }: ChatMessageProps) => {
    const isMine = message.senderId === currentUserId;

    const time = new Date(message.createdAt).toLocaleTimeString(
      "en-CA",
      {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }
    );

    return (
      <View
        className={`flex-row mb-4 px-6 items-end ${
          isMine ? "justify-end" : "justify-start"
        }`}
      >
        {!isMine && (
          <View className="mr-1">
            {message.sender.image ? (
              <Avatar
                name={fullName}
                avatar={avatar}
                size={20}
              />
            ) : (
              <View className="w-5 h-5 rounded-full bg-gray-300 items-center justify-center">
                <Text className="text-[9px] text-gray-700">
                  {message.sender.fullName?.charAt(0)}
                </Text>
              </View>
            )}
          </View>
        )}

        <View
          className={`max-w-[80%] rounded-2xl px-3 py-2 ${
            isMine
              ? "bg-[#650000] rounded-br-sm"
              : "bg-[#EBEBEF] rounded-bl-sm"
          }`}
        >
          <Text
            className={`text-[13px] leading-5 ${
              isMine ? "text-white" : "text-[#4A4A62]"
            }`}
          >
            {message.content}
          </Text>

          <Text
            className={`text-[9px] text-right mt-1 ${
              isMine ? "text-white/70" : "text-[#9696B5]"
            }`}
          >
            {time}
          </Text>
        </View>
      </View>
    );
  };

  useEffect(() => {
    if (
      !isFocused ||
      !isJoined ||
      !id ||
      !latestMessage
    ) {
      return;
    }

    // No need to mark my own message as read
    if (latestMessage.senderId === user?.profile.id) {
      return;
    }

    socket.emit("message:read", {
      conversationId: id,
      messageId: latestMessage.id,
    });
  }, [
    isFocused,
    isJoined,
    id,
    latestMessage?.id,
    user,
  ]);

  if(!isJoined || isLoading) {
    <View style={{flex: 1, justifyContent: 'center', alignItems: 'center'}}>
      <Text>
        Connecting...
      </Text>
    </View>
  }

  if (isError) {
    return <Text>Unable to load messages.</Text>;
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <View className="px-6" style={[styles.container, { height: 140}]}>
        <RenderContent/>
      </View>
      <FlatList
        data={messages}
        inverted
        keyExtractor={(item) => item.id}
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <ChatMessage
            message={item}
            currentUserId={user?.profile.id as string}
          />
        )}
        onEndReached={() => {
          if (
            hasNextPage &&
            !isFetchingNextPage
          ) {
            fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.3}
        ListEmptyComponent={
          <View 
            style={{
              flex: 1,
              justifyContent: "center",
              alignItems: "center",
              paddingBottom: 12
            }}
          >
            <Text>
              No messages yet. Start a conversation!
            </Text>
          </View>
        }
      />

      <View className="px-6" 
        style={[
          styles.containerBottom, 
          //{ height: isKeyboardVisible ? 140 : 140 }
          {
            flexDirection: "row",
            alignItems: "flex-end",
            flexShrink: 0,
            paddingTop: 10,
            paddingBottom: isKeyboardVisible ? 10 : 24,
          },
        ]}
      >
        <AppTextInput2
          placeholder="Type message here..."
          value={message}
          onChangeText={setMessage}
          containerStyle={{flex: 1}}
        />
        <Pressable onPress={handleSendMessage}
          disabled={
            !message.trim() ||
            isSending ||
            !isJoined
          }

          style={{
            justifyContent: "center",
            alignItems: "center",
            height: 50,
            width: 50,
            borderRadius: 12,
            backgroundColor: Colors.primary,
            opacity: 
              !message.trim() || isSending || !isJoined
                ? 0.5
                : 1,
          }}
        >
          <SendIcon height={30} width={30}/>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  wrapper: {
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    marginTop: 50, marginBottom: 20,
    flexDirection: "row"
  },
  leftContent: {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1
  },
  container: {
    display: "flex",
    backgroundColor: "white",
    flexDirection: "column",
    justifyContent: "flex-end",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: -0.2, // Negative for shadow above
    },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    // Android
    elevation: 6,
  },
  containerBottom: {
    display: "flex",
    backgroundColor: "white",
    flexDirection: "row",
    justifyContent: "flex-start",
    paddingTop: 20,
    gap: 10,
    shadowColor: "#7f7f7f",
    shadowOffset: {
      width: 0,
      height: -0.2, // Negative for shadow above
    },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    // Android
    elevation: 6,
  },
})
