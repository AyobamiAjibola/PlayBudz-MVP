import { Font, FontSize } from "@/constants/utils";
import { useState } from "react";
import { Pressable, StyleProp, TextInput, TextInputProps, View, ViewStyle } from "react-native";

interface AppTextInputProps extends TextInputProps {
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  onPressRightIcon?: ()=>void;
  onPressLeftIcon?: ()=>void;
  containerStyle?: StyleProp<ViewStyle>;
}

export default function AppTextInput2({
  style,
  secureTextEntry,
  leftIcon,
  rightIcon,
  onPressRightIcon,
  onPressLeftIcon,
  containerStyle,
  ...props
}: AppTextInputProps) {

  const isPasswordField = secureTextEntry === true;
  const MIN_HEIGHT = 30;
  const MAX_HEIGHT = 84;
  const VERTICAL_PADDING = 10;

  const [inputHeight, setInputHeight] = useState(MIN_HEIGHT);

  return (
    <View className="relative" 
      style={[
        containerStyle,
        {
          paddingVertical: VERTICAL_PADDING,
          borderWidth: 1,
          borderColor: "#d1d5db",
          borderRadius: 12,
          backgroundColor: "white",
        },
      ]}
    >
      <Pressable
        onPress={onPressLeftIcon}
        style={{
          position: "absolute",
          right: 0,
          left: 16,
          top: 0,
          height: 56,
          justifyContent: "center",
          zIndex: 999,
          width: 22
        }}
        hitSlop={10}
      >{ leftIcon }</Pressable>

      <TextInput
        {...props}
        multiline
        secureTextEntry={false}
        textAlignVertical="top"
        scrollEnabled
        onContentSizeChange={({ nativeEvent }) => {
          const height = Math.ceil(nativeEvent.contentSize.height);
          setInputHeight(
            Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, height))
          );
        }}
        style={[{
          paddingLeft: leftIcon ? 48 : 14,
          fontSize: 16,
          lineHeight: 20,
          paddingRight: rightIcon ? 48 : 14
        }, style]}
      />

      <Pressable
        onPress={onPressRightIcon}
        style={{
          position: "absolute",
          right: 16,
          top: 0,
          height: 56,
          justifyContent: "center",
          width: 22
        }}
        hitSlop={10}
      >{ rightIcon }</Pressable>
    </View>
  );
}