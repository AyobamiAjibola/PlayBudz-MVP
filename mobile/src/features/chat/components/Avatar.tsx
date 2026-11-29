import { Text } from "@/components/ui/text";
import { useState, useEffect } from "react";
import { View, Image, StyleSheet } from "react-native";

interface AvatarProps {
  name: string;
  avatar?: string | null;
  size?: number;
  borderRadius?: string;
}

const BASE_URL = process.env.EXPO_PUBLIC_SERVER;

export const Avatar = ({
  name,
  avatar,
  size = 64,
  borderRadius="100%"
}: AvatarProps) => {
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [avatar]);

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase() || "?";

  const imageUrl = avatar
    ? avatar.startsWith("http")
      ? avatar
      : `${BASE_URL}${avatar.startsWith("/") ? "" : "/"}${avatar}`
    : null;

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: borderRadius
        },
      ]}
    >
      {imageUrl && !imageError ? (
        <Image
          source={{ uri: imageUrl }}
          style={{
            width: size,
            height: size,
            borderRadius: borderRadius
          }}
          resizeMode="cover"
          onError={() => setImageError(true)}
        />
      ) : (
        <Text
          style={[
            styles.initials,
            { fontSize: size * 0.35 },
          ]}
        >
          {initials}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  initials: {
    color: "#374151",
    fontWeight: "600",
  },
}); 