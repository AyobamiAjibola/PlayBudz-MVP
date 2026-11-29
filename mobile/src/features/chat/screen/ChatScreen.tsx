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
import { AntDesign, Ionicons } from "@expo/vector-icons";
import { formatRelativeTime } from "../utils";
import AppModal from "@/components/AppModal";
import PeopleIcon from "@/assets/icons/people2.svg";

type ChatTab = "All" | "Direct" | "Group";
const tabs: ChatTab[] = ["All", "Direct", "Group"];

const RenderEmptyChat = ({onPress}: {onPress: ()=>void}) => {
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
                No Chat History
            </Text>
            <Text
                style={{
                  color: "#424257",
                  textAlign: "center",
                  marginBottom: 16,
                  marginTop: 10
                }}
            >
                Start a chat with friends or others {'\n'} in your event.
            </Text>
            <AppButton
                onPress={onPress}
                title="Start chat"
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
    return (
        <TouchableOpacity
            onPress={()=>router.push({
                pathname: "/chat/[id]",
                params: {
                    id: item.id,
                    recipientId: item.lastMessage?.senderId,
                    avatar: item.avatar,
                    fullName: item.name,
                    type: item.type
                },
            })}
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
                <View
                    style={{
                        alignItems: "center",
                        justifyContent: "flex-start",
                        flexDirection: "row",
                        marginTop: 4
                    }}
                >
                    <Text 
                        style={{
                            fontSize: FontSize.sm,
                            fontFamily: item.unreadCount > 0 ? Font.semiBold : Font.regular
                        }}
                    >
                        {item.lastMessage?.content ?? "Start a conversation"}
                    </Text>
                    <Ionicons name='ellipse' size={4} style={{marginHorizontal: 4}}/>
                    <Text
                        style={{
                            fontSize: FontSize.sm
                        }}
                    >
                        {formatRelativeTime(item.lastMessage?.createdAt)}
                    </Text>
                </View>
            </View>
        </TouchableOpacity>
    )
}

export default function ChatScreen() {
    const [search, setSearch] = useState<string>("");
    const [selected, setSelected] = useState<ChatTab>("All");
    const [refreshing, setRefreshing] = useState<boolean>(false);
    const [createChat, setCreateChat] = useState<boolean>(false);

    const mode =
        selected === "All"
            ? "ALL"
            : selected === "Direct"
            ? "DIRECT"
            : undefined;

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
                        onPress={()=>setCreateChat(true)}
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
                        <View style={[styles.filter, {display: !conversations?.length ? 'none' : 'flex'}]}>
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
                        />
                    }
                />
            </View>

            <AppModal
                visible={createChat}
                setVisible={setCreateChat}
            >
                <View style={styles.modalContainer}>
                    <View
                        style={{
                            justifyContent: "flex-end",
                            alignItems: "flex-end",
                            paddingTop: 24,
                            paddingRight: 24
                        }}
                    >
                        <AntDesign 
                            name="close"
                            size={25} color="#939DB1" 
                            onPress={()=>setCreateChat(false)}
                        />
                    </View>
                    <View className="px-6">
                        <AppTextInput
                            placeholder='Search people'
                            leftIcon={<SearchIcon />}
                            value={search}
                            onChangeText={(text) => setSearch(text)}
                            containerStyle={{
                                marginTop: 20,
                                marginBottom: 15
                            }}
                        />

                        <View
                            style={{
                                justifyContent: "space-between",
                                alignItems: "center"
                            }}
                        >
                            <View>
                                <PeopleIcon/>
                                <Text>
                                    Create a group chat
                                </Text>
                            </View>
                            
                        </View>
                    </View>
                </View>
            </AppModal>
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
        marginTop: 40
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
    modalContainer: {
        height: "90%",
        borderTopRightRadius: 24,
        borderTopLeftRadius: 24,
        backgroundColor: Colors.appBg,
        paddingBottom: 20
    },
})
