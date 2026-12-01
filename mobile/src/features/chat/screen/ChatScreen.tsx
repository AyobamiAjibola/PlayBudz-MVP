import { Text } from "@/components/ui/text";
import { Colors, Font, FontSize } from "@/constants/utils";
import { ActivityIndicator, FlatList, StyleSheet, TouchableOpacity, View } from "react-native";
import AddChat from '@/assets/icons/add-chat.svg';
import AppTextInput from "@/components/AppTextInput";
import SearchIcon from "@/assets/icons/search.svg"
import { useCallback, useState } from "react";
import { useGetUserConversations } from "../hooks/useGetConversations";
import { router, useFocusEffect } from "expo-router";
import NoChat from "@/assets/icons/No-Chat.svg";
import { AppButton } from "@/components/ui/button";
import { conversations } from "../types/types";
import { Avatar } from "../components/Avatar";
import { Ionicons } from "@expo/vector-icons";
import { formatRelativeTime } from "../utils";

type ChatTab = "All" | "Direct" | "Group";
const tabs: ChatTab[] = ["All", "Direct", "Group"];

const RenderEmptyChat = ({onPress, tab}: {onPress: ()=>void, tab: string}) => {
    return (
        <View style={styles.noChat}>
            <NoChat height={91.02} width={117}/>
            <Text
                style={{
                  fontFamily: Font.bold,
                  fontSize: FontSize.lg,
                  marginTop: 16
                }}
            >
                {tab === 'Group' ? 'No group chats yet' : 'No direct messages yet'}
            </Text>
            <Text
                style={{
                  color: "#424257",
                  textAlign: "center",
                  marginBottom: 16,
                  marginTop: 10
                }}
            >
                {tab !== 'Group' 
                    ? `Start a chat with friends or others in your event.`
                    : "Start a group chat with friends or other event participants."
                }
            </Text>
            <AppButton
                onPress={onPress}
                title={tab === "Group" ? "Create Group" : "Start chat"}
                buttonStyle={{
                    borderRadius: 24,
                    width: 200,
                    height: 54
                }}
            />
        </View>
    )
}

const ChatCard = ({item}: {item: conversations}) => {
    const isGroup = item.type === "GROUP";
    const lastMessage = item.lastMessage;
    const senderName = lastMessage?.senderName;

    const preview = lastMessage
        ? isGroup && senderName
            ? `${senderName}: ${lastMessage.content}`
            : lastMessage.content
        : "Start a conversation";

    return (
        <TouchableOpacity
            onPress={() =>
                router.push({
                    pathname: "/chat/[id]",
                    params: {
                        id: item.id,
                        type: item.type,
                        ...(isGroup ? { membersCount: String(item.membersCount) } : {}),
                        ...(item.avatar ? { avatar: item.avatar } : {}),
                        ...(item.name ? { fullName: item.name } : {}),
                        ...(!isGroup && item.recipientId
                            ? { recipientId: item.recipientId }
                            : {}),
                    },
                })
            }
            style={styles.chatContainer}
        >
            <Avatar
                name={item.name}
                avatar={item.avatar}
                size={64}
                borderRadius={item.type === 'GROUP' ? "20%" : "100%"}
            />
            <View
                style={{
                    borderBottomColor: "#EBEBF0",
                    borderBottomWidth: 1,
                    flex: 1,
                    height: "100%"
                }}
            >
                <View
                    style={{
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexDirection: "row"
                    }}
                >
                    <Text
                        style={{
                            fontFamily: Font.bold 
                        }}
                    >
                        { item.name }
                    </Text>

                    {item.unreadCount > 0 && (
                        <View
                            style={{
                                backgroundColor: "#330000",
                                borderRadius: "100%",
                                height: 20,
                                width: 20,
                                justifyContent: "center",
                                alignItems: "center"
                            }}
                        >
                            <Text 
                                style={{
                                    fontFamily: Font.semiBold, 
                                    fontSize: FontSize.xs, 
                                    color: "white"
                                }}
                            >
                                {item.unreadCount > 99
                                    ? "99+"
                                    : item.unreadCount
                                }
                            </Text>
                        </View>
                    )}
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4 }}>
                    <Text
                        numberOfLines={1}
                        style={{
                        flexShrink: 1,
                        fontSize: FontSize.sm,
                        fontFamily: item.unreadCount > 0 ? Font.semiBold : Font.regular,
                        }}
                    >
                        {preview}
                    </Text>

                    {lastMessage?.createdAt && (
                        <>
                            <Ionicons name="ellipse" size={4} style={{ marginHorizontal: 4 }} />
                            <Text style={{ fontSize: FontSize.sm }}>
                                {formatRelativeTime(lastMessage.createdAt)}
                            </Text>
                        </>
                    )}
                </View>
            </View>
        </TouchableOpacity>
    )
}

export default function ChatScreen() {
    const [search, setSearch] = useState<string>("");
    const [selected, setSelected] = useState<ChatTab>("All");
    const [refreshing, setRefreshing] = useState<boolean>(false);

    const mode =
        selected === "All"
            ? "ALL"
            : selected === "Direct"
            ? "DIRECT"
            : "GROUP";

    const {
        conversations,
        isLoading,
        isFetching,
        isError,
        error,
        refetch,
    } = useGetUserConversations({ page: 1, limit: 50, search, type: mode });

    const onRefresh = async () => {
        setRefreshing(true);

        try {
            await refetch();
        } finally {
            setRefreshing(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            refetch();
        }, [refetch])
    );

    if(isLoading) {
        return (
            <View
                style={{
                    paddingHorizontal: 30,
                    justifyContent: "center",
                    alignItems: "center",
                    gap: 8,
                    minHeight: 200
                }}
            >
                <ActivityIndicator/>
                <Text>Loading...</Text>
            </View>
        )
    }

    const handleChange = (item: ChatTab) => {
        setSelected(item);
    };

    return (
        <View style={{flex: 1}}>
            <View className="px-6" style={[styles.container, { height: 190}]}>
                <View style={styles.titleSection}>
                    <Text 
                        style={{
                            fontSize: FontSize.lg,
                            fontFamily: Font.bold
                        }}
                    >
                        Chats
                    </Text>

                    <TouchableOpacity 
                        onPress={()=>router.push("/chat/create-group")}
                    >
                        <AddChat/>
                    </TouchableOpacity>
                </View>
                <AppTextInput
                    placeholder='Search chat'
                    leftIcon={<SearchIcon />}
                    value={search}
                    onChangeText={(text) => setSearch(text)}
                    containerStyle={{
                        marginTop: 20,
                        marginBottom: 15
                    }}
                />
            </View>

            <View 
                style={{
                    flex: 1,
                    paddingHorizontal: 24,
                    backgroundColor: Colors.appBg
                }}
            >
                <FlatList
                    data={conversations}
                    ListHeaderComponent={
                        <View style={[styles.filter, {display: 'flex'}]}>
                            {tabs.map((item) => (
                                <TouchableOpacity key={item} onPress={()=>handleChange(item)}>
                                    <Text
                                        style={[styles.filterBtn, {
                                            color: selected === item ? "white" : "#585874",
                                            fontFamily: selected === item ? Font.semiBold : Font.regular,
                                            backgroundColor: selected === item ? "#1A0000" : "#EBEBF0"
                                        }]}
                                    >
                                        {item}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    }
                    keyExtractor={(item) => item.id as string}
                    refreshing={refreshing}
                    onRefresh={onRefresh}
                    decelerationRate="fast"
                    contentContainerStyle={[styles.listContent, {
                        justifyContent: 'flex-start'
                    }]}
                    renderItem={({ item }) => (
                        <ChatCard item={item} />
                    )}
                    showsVerticalScrollIndicator={false}
                    ListEmptyComponent={
                        <RenderEmptyChat 
                            onPress={()=>router.push('/home')}
                            tab={selected}
                        />
                    }
                />
            </View>
        </View>
    )
}

const styles = StyleSheet.create({
    chatContainer: {
        display: "flex",
        justifyContent: "flex-start",
        alignItems: "flex-start",
        gap: 20,
        flexDirection: "row",
        marginTop: 30
    },
    noChat: {
        alignItems: "center",
        flexDirection: "column",
        marginTop: 80
    },
    listContent: {
        // flexGrow: 1,
    },
    filterBtn: {
        borderRadius: 16,
        paddingHorizontal: 18,
        paddingVertical: 8
    },
    filter: {
        gap: 12,
        flexDirection: 'row',
        justifyContent: "flex-start",
        alignItems: 'flex-start',
        marginTop: 16,
        flex: 1
    },
    titleSection: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexDirection: "row"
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
})
