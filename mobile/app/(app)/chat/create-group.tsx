import Screen from "@/components/Screen";
import { Text } from "@/components/ui/text";
import { ActivityIndicator, FlatList, StyleSheet, TouchableOpacity, View } from "react-native";
import ArrowLeft from "@/assets/icons/arrow-left.svg";
import { Colors, Font, FontSize } from "@/constants/utils";
import AppTextInput from "@/components/AppTextInput";
import PeopleIcon from "@/assets/icons/people2.svg";
import ArrowRight from "@/assets/icons/arrow-right-blk.svg";
import SearchIcon from "@/assets/icons/search.svg";
import { useEffect, useState } from "react";
import AppModal from "@/components/AppModal";
import { Feather, Ionicons } from "@expo/vector-icons";
import { Pressable } from "react-native";
import { Image } from "expo-image";
import { usePlayers } from "@/features/home/hooks/usePlayers";
import { Player } from "@/features/home/types/types";
import { useAppStore } from "@/stores/app.store";
import { pickImage } from "@/utils/pickImage";
import Toast from "react-native-toast-message";
import { api } from "@/api/axios";
import { router } from "expo-router";

export default function CreateGroup() {
  const [search, setSearch] = useState<string>("");
  const [createChat, setCreateChat] = useState<boolean>(false);
  const [step, setStep] = useState<number>(1);
  const [groupName, setGroupName] = useState<string>("");

  const {
    players: users,
    isLoading: pLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = usePlayers({ page: 1, limit: 10 });

  const [selectedUsers, setSelectedUsers] = useState<Player[]>([]);
  const selectedIds = new Set(selectedUsers.map((player) => player.id));
  const { profileImage, setProfileImage } = useAppStore();
  const [isErr, setIsErr] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [imageError, setImageError] = useState<string>("");

  const toggleUser = (player: Player) => {
    setSelectedUsers((current) =>
      current.some((selected) => selected.id === player.id)
        ? current.filter((selected) => selected.id !== player.id)
        : [...current, player]
    );
  };

  const handleUpload = async () => {
    const asset = await pickImage();

    if (asset) {
        setProfileImage(asset);
    }
  };

  const creatorFallbackImage = require("@/assets/events/user.jpg") 

  const handleGroupNext = (playerIds: Player["id"][]) => {
    if(!groupName) {
      setIsErr(true)
      return;
    }
    console.log("Selected player IDs:", playerIds);
    console.log(groupName, "group name")
    console.log(profileImage, 'profile image')
    // Continue to your group setup step.
  };

  const handleSubmit = async (playerIds: Player["id"][]) => {
    if(!groupName) {
      setIsErr(true)
      return;
    }
    if(!profileImage) {
      setImageError("Group image is required.")
      return;
    }

    setIsLoading(true)
    try {
      const formData = new FormData();

      formData.append("image", {
        uri: profileImage!.uri,
        name: profileImage!.fileName ?? `profile-${Date.now()}.jpg`,
        type: profileImage!.mimeType ?? "image/jpeg"
      } as any);
      formData.append("groupName", groupName);
      formData.append("memberIds", playerIds.join());

      const response = await api.post("/chat/create-chat-group", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      const { success, data: group } = response.data;

      if (success && group) {
        setProfileImage(null);
        setCreateChat(false);

        router.push({
          pathname: "/chat/[id]",
          params: {
            id: group.id,
            fullName: group.name,
            type: group.type,
            membersCount: String(group.members.length),
            ...(group.imageUrl ? { avatar: group.imageUrl } : {}),
          },
        });
      }

    } catch (error) {
      Toast.show({
        type: "error",
        text1: 'Error',
        text2: (error as Error).message
      });
    } finally {
      setIsLoading(false)
    }
  };

  useEffect(() => {
    if (!imageError) return;

    const timeoutId = setTimeout(() => {
      setImageError("");
    }, 2000);

    return () => clearTimeout(timeoutId);
  }, [imageError]);

  return (
    <Screen 
      screenPaddingBottom={0} 
      backBtnPadding={40} 
      showContent={true}
      RenderContent={() =>
        <View style={styles.container}>
          <TouchableOpacity onPress={()=>router.back()}>
            <ArrowLeft height={24} width={24}/>
          </TouchableOpacity>
          <Text
            style={{
              fontFamily: Font.bold,
              fontSize: 18
            }}
          >
            Start Chat
          </Text>
          <View/>
        </View>
      }
    >
      <View>
        <View className="px-6">
          <AppTextInput
            placeholder='Search people'
            leftIcon={<SearchIcon />}
            value={search}
            onChangeText={(text) => setSearch(text)}
            containerStyle={{
              marginTop: 20,
              marginBottom: 30
            }}
          />

          <TouchableOpacity
            style={{
              justifyContent: "space-between",
              alignItems: "center",
              flexDirection: "row"
            }}
            onPress={()=>setCreateChat(true)}
          >
            <View
              style={{
                gap: 10,
                flexDirection: "row",
                alignItems: "center"
              }}
            >
              <PeopleIcon/>
              <Text
                style={{
                  fontFamily: Font.semiBold
                }}
              >
                Create a group chat
              </Text>
            </View>
            <ArrowRight/>
          </TouchableOpacity>
        </View>

        <View className="px-6"
          style={{
            marginTop: 30
          }}
        >
          <Text
            style={{
              color: "#7C7C9C",
              fontFamily: Font.semiBold,
              marginBottom: 12
            }}
          >
            Suggested
          </Text>
          <FlatList
            data={selectedUsers}
            keyExtractor={(user) => user.id}
            style={{ maxHeight: 340 }}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              const creatorImg = `${process.env.EXPO_PUBLIC_SERVER}${item.image}`;
              const sports = item.interests
                .map(({ interest }) => interest.trim().replace(/^\S+\s+/, ""))
                .filter(Boolean)
                .join(" • ");

              return (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    paddingVertical: 10,
                    gap: 12
                  }}
                >
                  {item.image ? (
                    <Image
                      source={
                        item.image
                          ? { uri: creatorImg }
                          : creatorFallbackImage
                      }
                      style={{
                        height: 56,
                        width: 56,
                        borderRadius: 9999,
                        backgroundColor: "#EBEBF0"
                      }}
                    />
                  ) : (
                    <View
                      style={{
                        height: 56,
                        width: 56,
                        alignItems: "center",
                        justifyContent: "center",
                        borderRadius: 9999,
                        backgroundColor: "#EBEBF0"
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 18,
                          fontFamily: Font.semiBold,
                          color: "#3F4156"
                        }}
                      >
                        {item.fullName ? item.fullName.trim().charAt(0).toUpperCase() : ""}
                      </Text>
                    </View>
                  )}

                  <View className="ml-3 mr-4 flex-1">
                    <Text
                      numberOfLines={1}
                      style={{fontFamily: Font.semiBold}}
                    >
                      {item.fullName}
                    </Text>
                    {item.interests.length > 0 && (
                      <Text
                        numberOfLines={1}
                        style={{
                          marginTop: 4,
                          fontSize: 14,
                          color: "#626683"
                        }}
                      >
                        {sports}
                      </Text>
                    )}
                  </View>
                </View>
              );
            }}
            ListEmptyComponent={
              <Text
                style={{
                  paddingVertical: 24,
                  textAlign: "center",
                  color: "#626683"
                }}
              >
                No suggested users yet.
              </Text>
            }
          />
        </View>
      </View>

      <AppModal visible={createChat} setVisible={setCreateChat}>
        {
          step === 1 
            ? (
              <View style={styles.modalContainer}>
                <View className="px-6"
                  style={{
                    paddingTop: 24,
                    alignItems: "flex-end",
                    flexDirection: "row",
                    justifyContent: "space-between"
                  }}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Close"
                    hitSlop={10}
                    onPress={() => setCreateChat(false)}
                  >
                    <ArrowLeft height={25} width={25}/>
                  </Pressable>
                  <Text
                    style={{
                      fontFamily: Font.semiBold,
                      fontSize: FontSize.md
                    }}
                  >
                    Choose Members
                  </Text>
                  <View/>
                </View>

                <View className="px-6"
                  style={{
                    paddingBottom: 24,
                    paddingTop: 12
                  }}
                >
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
                  {selectedUsers.length > 0 && (
                    <View
                      style={{
                        marginBottom: 20,
                        flexDirection: "row",
                        flexWrap: "wrap",
                        gap: 8
                      }}
                    >
                      {selectedUsers.map((user) => (
                        <Pressable
                          key={user.id}
                          accessibilityRole="button"
                          accessibilityLabel={`Remove ${user.fullName}`}
                          onPress={() => toggleUser(user)}
                          style={styles.close}
                        >
                          <Text className="text-[#3F4156]">{user.fullName}</Text>
                          <Ionicons name="close" size={18} color="#9C9EB5" />
                        </Pressable>
                      ))}
                    </View>
                  )}

                  <Text className="text-[#777A9F]"
                    style={{
                      marginBottom: 12,
                      fontFamily: Font.semiBold
                    }}
                  >
                    Suggested
                  </Text>

                  <FlatList
                    data={users}
                    extraData={selectedUsers}
                    keyExtractor={(user) => user.id}
                    style={{ maxHeight: 340 }}
                    keyboardShouldPersistTaps="handled"
                    renderItem={({ item }) => {
                      const isSelected = selectedIds.has(item.id);
                      const creatorImg = `${process.env.EXPO_PUBLIC_SERVER}${item.image}`;
                      const sports = item.interests
                        .map(({ interest }) => interest.trim().replace(/^\S+\s+/, ""))
                        .filter(Boolean)
                        .join(" • ");

                      return (
                        <Pressable
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: isSelected }}
                          accessibilityLabel={item.fullName ?? ""}
                          onPress={() => toggleUser(item)}
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            paddingVertical: 10,
                            gap: 12
                          }}
                        >
                          {item.image ? (
                            <Image
                              source={
                                item.image
                                  ? { uri: creatorImg }
                                  : creatorFallbackImage
                              }
                              style={{
                                height: 56,
                                width: 56,
                                borderRadius: 9999,
                                backgroundColor: "#EBEBF0"
                              }}
                            />
                          ) : (
                            <View
                              style={{
                                height: 56,
                                width: 56,
                                alignItems: "center",
                                justifyContent: "center",
                                borderRadius: 9999,
                                backgroundColor: "#EBEBF0"
                              }}
                            >
                              <Text
                                style={{
                                  fontSize: 18,
                                  fontFamily: Font.semiBold,
                                  color: "#3F4156"
                                }}
                              >
                                {item.fullName ? item.fullName.trim().charAt(0).toUpperCase() : ""}
                              </Text>
                            </View>
                          )}

                          <View className="ml-3 mr-4 flex-1">
                            <Text
                              numberOfLines={1}
                              className="text-lg font-semibold text-[#202132]"
                            >
                              {item.fullName}
                            </Text>
                            {item.interests.length > 0 && (
                              <Text
                                numberOfLines={1}
                                style={{
                                  marginTop: 4,
                                  fontSize: 14,
                                  color: "#626683"
                                }}
                              >
                                {sports}
                              </Text>
                            )}
                          </View>

                          <View
                            style={{
                              backgroundColor: isSelected ? "#360504" : "transparent",
                              borderColor: isSelected ? "#360504" : "#A5A7BD",
                              height: 24,
                              width: 24,
                              alignItems: "center",
                              justifyContent: "center",
                              borderRadius: 6,
                              borderWidth: 1
                            }}
                          >
                            {isSelected && (
                              <Ionicons name="checkmark" size={18} color="#FFFFFF" />
                            )}
                          </View>
                        </Pressable>
                      );
                    }}
                    ListEmptyComponent={
                      <Text
                        style={{
                          paddingVertical: 24,
                          textAlign: "center",
                          color: "#626683"
                        }}
                      >
                        No suggested users yet.
                      </Text>
                    }
                  />

                  <Pressable
                    accessibilityRole="button"
                    disabled={selectedUsers.length === 0}
                    onPress={() => setStep(2)}
                    style={{ 
                      opacity: selectedUsers.length === 0 ? 0.5 : 1, 
                      marginTop: 20,
                      alignItems: "center",
                      borderRadius: 28,
                      backgroundColor: Colors.lightPrimary,
                      paddingVertical: 16
                    }}
                  >
                    <Text
                      style={{
                        fontSize: FontSize.md,
                        fontFamily: Font.semiBold,
                        color: Colors.primary
                      }}
                    >Next</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={styles.modalContainer}>
                <View className="px-6"
                  style={{
                    paddingTop: 24,
                    alignItems: "flex-end",
                    flexDirection: "row",
                    justifyContent: "space-between"
                  }}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Close"
                    hitSlop={10}
                    onPress={() => setStep(1)}
                  >
                    <ArrowLeft height={25} width={25}/>
                  </Pressable>
                  <Text
                    style={{
                      fontFamily: Font.semiBold,
                      fontSize: FontSize.md
                    }}
                  >
                    Create Group
                  </Text>
                  <View/>
                </View>

                <View style={styles.section}>
                  <View 
                    style={{
                      display: "flex", 
                      marginTop: 20, gap: 14,
                      justifyContent: "center"
                    }}
                  >
                    {!profileImage && <View style={styles.imageUpload}>
                        <Feather name="camera" size={30} color="white" />
                    </View>}
                    {profileImage && (
                        <Image
                            source={{ uri: profileImage.uri }}
                            style={{ width: 90, height: 90, borderRadius: 16 }}
                            contentFit="cover"
                        />
                        )
                    }
                  </View>

                  <TouchableOpacity
                    onPress={handleUpload}
                  >
                    <Text 
                      style={{
                        fontFamily: Font.bold, 
                        color: Colors.primary,
                        marginTop: 12
                      }}
                    >
                      Update group photo
                    </Text>
                    {imageError && <Text 
                      style={{
                        color: "red",
                        marginTop: 6,
                        textAlign: "center"
                      }}
                    >
                      {imageError}
                    </Text>}
                  </TouchableOpacity>

                  <View
                    style={{
                      width: "100%",
                      paddingHorizontal: 24,
                      marginTop: 40,
                      gap: 6
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: Font.semiBold,
                        color: "#7C7C9C"
                      }}
                    >
                      Group name
                    </Text>
                    <AppTextInput
                      placeholder="Add name"
                      value={groupName}
                      onChangeText={(value) => {
                        setGroupName(value);

                        if (value.trim()) {
                          setIsErr(false);
                        }
                      }}
                      style={{
                        borderColor: isErr ? "red" : "#d1d5db"
                      }}
                      returnKeyType="done"
                    />
                    <Text
                      style={{
                        fontFamily: Font.semiBold,
                        color: "#7C7C9C",
                        marginTop: 20
                      }}
                    >
                      Members
                    </Text>
                    <FlatList
                      data={selectedUsers}
                      keyExtractor={(user) => user.id}
                      style={{ maxHeight: 340 }}
                      keyboardShouldPersistTaps="handled"
                      renderItem={({ item }) => {
                        const creatorImg = `${process.env.EXPO_PUBLIC_SERVER}${item.image}`;
                        const sports = item.interests
                          .map(({ interest }) => interest.trim().replace(/^\S+\s+/, ""))
                          .filter(Boolean)
                          .join(" • ");

                        return (
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              paddingVertical: 10,
                              gap: 12
                            }}
                          >
                            {item.image ? (
                              <Image
                                source={
                                  item.image
                                    ? { uri: creatorImg }
                                    : creatorFallbackImage
                                }
                                style={{
                                  height: 56,
                                  width: 56,
                                  borderRadius: 9999,
                                  backgroundColor: "#EBEBF0"
                                }}
                              />
                            ) : (
                              <View
                                style={{
                                  height: 56,
                                  width: 56,
                                  alignItems: "center",
                                  justifyContent: "center",
                                  borderRadius: 9999,
                                  backgroundColor: "#EBEBF0"
                                }}
                              >
                                <Text
                                  style={{
                                    fontSize: 18,
                                    fontFamily: Font.semiBold,
                                    color: "#3F4156"
                                  }}
                                >
                                  {item.fullName ? item.fullName.trim().charAt(0).toUpperCase() : ""}
                                </Text>
                              </View>
                            )}

                            <View className="ml-3 mr-4 flex-1">
                              <Text
                                numberOfLines={1}
                                className="text-lg font-semibold text-[#202132]"
                              >
                                {item.fullName}
                              </Text>
                              {item.interests.length > 0 && (
                                <Text
                                  numberOfLines={1}
                                  style={{
                                    marginTop: 4,
                                    fontSize: 14,
                                    color: "#626683"
                                  }}
                                >
                                  {sports}
                                </Text>
                              )}
                            </View>
                          </View>
                        );
                      }}
                      ListEmptyComponent={
                        <Text
                          style={{
                            paddingVertical: 24,
                            textAlign: "center",
                            color: "#626683"
                          }}
                        >
                          No suggested users yet.
                        </Text>
                      }
                    />
                    <Pressable
                      accessibilityRole="button"
                      disabled={selectedUsers.length === 0}
                      onPress={() =>
                        handleSubmit(selectedUsers.map((user) => user.id))
                      }
                      style={{ 
                        opacity: selectedUsers.length === 0 ? 0.5 : 1, 
                        marginTop: 20,
                        alignItems: "center",
                        borderRadius: 28,
                        backgroundColor: Colors.lightPrimary,
                        paddingVertical: 16
                      }}
                    >
                      {isLoading 
                        ? (
                          <ActivityIndicator color={Colors.primary}/>
                        ) : (
                          <Text
                            style={{
                              fontSize: FontSize.md,
                              fontFamily: Font.semiBold,
                              color: Colors.primary
                            }}
                          >Create group chat</Text>
                      )}
                    </Pressable>
                  </View>
                </View>
              </View>
            )
        }
        
      </AppModal>
    </Screen>
  )
}

const styles = StyleSheet.create({
  imageUpload: {
    display: 'flex',
    justifyContent: "center",
    alignItems: "center",
    height: 90,
    width: 90,
    backgroundColor: "#B4B4BB",
    borderRadius: 16
  },
  container: {
    justifyContent: "space-between",
    alignItems: "flex-end",
    height: 80,
    flexDirection: "row",
    marginBottom: 20
  },
  modalContainer: {
    height: "90%",
    borderTopRightRadius: 24,
    borderTopLeftRadius: 24,
    backgroundColor: Colors.appBg,
    paddingBottom: 20
  },
  close: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#C4C5D6",
    backgroundColor: "#EBEBF0",
    paddingHorizontal: 16,
    paddingVertical: 8
  },
  section: {
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 20
  }
})
