import AppTextInput from "@/components/AppTextInput";
import Screen from "@/components/Screen";
import { AppButton } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { Colors, Font, FontSize } from "@/constants/utils";
import { useState } from "react";
import { Pressable, View } from "react-native";
import BottomSection from "../components/BottomSection";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { createUserWithEmailAndPassword, fetchSignInMethodsForEmail } from "firebase/auth";
import { auth } from "@/config/firebase";
import Toast from "react-native-toast-message";
import { emailRegex, passwordRegex } from "@/constants/helper";
import { api } from "@/api/axios";

export default function EmailSignUpScreen() {
    const [name, setName] = useState<string>("");
    const [password, setPassword] = useState<string>("");
    const [email, setEmail] = useState<string>("");
    const [isPasswordVisible, setIsPasswordVisible] = useState(false);
    const [isLoading, setIsLoading] = useState<boolean>(false);

    const handleBtn = async () => {
        setIsLoading(true);
        //check if email exist in google auth
        try {
            const methods = await fetchSignInMethodsForEmail(auth, email);

            if (methods.length > 0) {
                Toast.show({
                    type: "error",
                    text1: "error",
                    text2: "This email is already in use.",
                });
                setIsLoading(false);
                return;
            }

            if(!emailRegex.test(email)) {
                Toast.show({
                    type: "error",
                    text1: 'Error',
                    text2: "Please enter a valid email address."
                });
                setIsLoading(false);
                return;
            }

            if(!passwordRegex.test(password)) {
                Toast.show({
                    type: "error",
                    text1: 'Error',
                    text2: "Password is incorrect."
                });
                setIsLoading(false);
                return;
            }

            try {
                const response = await api.post("/auth/send-otp", {email});

                if(response.data.success) {
                    router.push({pathname: "/otp", params: {email, password, fullName: name}})
                }

            } catch (error) {
                Toast.show({
                    type: "error",
                    text1: 'Error',
                    text2: (error as Error).message
                });
            }

        } catch (err: any) {
            console.error("Error checking email availability:", err);
            Toast.show({
                type: "error",
                text1: 'Error',
                text2: err.message || 'Could not verify email. Please try again.'
            });
        } finally {
            setIsLoading(false);
        }
    }

    const passwordRules = [
        { label: "At least 8 characters", met: password.length >= 8 },
        { label: "One lowercase letter", met: /[a-z]/.test(password) },
        { label: "One uppercase letter", met: /[A-Z]/.test(password) },
        {
            label: "One special character",
            met: /[!@#$%^&*()_+\-=[\]{};:'",.<>?\/\\|`~]/.test(password),
        },
    ];

    const isPasswordValid = passwordRules.every((rule) => rule.met);

    const validate = !email && !name && !password && !isPasswordValid

    return (
        <Screen 
            showContent={false} 
            screenPaddingBottom={0} 
            backBtnPadding={40}
            dismissKeyboard={true}
            avoidKeyboard={false}
        >
            <View className="flex-1 px-6" style={{marginTop: 10}}>
                <Text className="text-left font-bold text-black" style={{fontSize: FontSize.screenTitle, fontFamily: Font.semiBold}}>
                    Let’s create your account 
                </Text>
                <Text className="text-left"  
                    style={{
                        color: Colors.textGrey, 
                        fontSize: FontSize.default,
                        marginTop: 30, marginBottom: 10
                    }}
                >
                    Enter your details below to create account
                </Text>

                <View className="flex" style={{gap: 18}}>
                    <AppTextInput
                        value={name}
                        onChangeText={setName}
                        placeholder="Name"
                        keyboardType="default"
                        autoCapitalize="words"
                        autoCorrect={false}
                        returnKeyType="done"
                    />

                    <AppTextInput
                        value={email}
                        onChangeText={setEmail}
                        placeholder="Email address"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                        returnKeyType="done"
                    />

                    <AppTextInput
                        value={password}
                        onChangeText={setPassword}
                        placeholder="Password"
                        secureTextEntry={!isPasswordVisible}
                        autoCapitalize="none"
                        autoCorrect={false}
                        returnKeyType="done"
                        rightIcon={
                            <Pressable
                                onPress={() => setIsPasswordVisible((prev) => !prev)}
                                style={{
                                    position: "absolute",
                                    right: 16,
                                    top: 0,
                                    height: 56,
                                    justifyContent: "center",
                                }}
                                hitSlop={10}
                                >
                                <Ionicons
                                    name={isPasswordVisible ? "eye-off-outline" : "eye-outline"}
                                    size={22}
                                    color="#6B7280"
                                />
                            </Pressable>
                        }
                    />

                    <View style={{ gap: 6 }}>
                        {passwordRules.map(({ label, met }) => {
                            const color = met ? "#15803D" : "#6B7280";

                            return (
                                <View
                                    key={label}
                                    accessible
                                    accessibilityLabel={`${label}, ${met ? "met" : "not met"}`}
                                    style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
                                >
                                    <Ionicons
                                        name={met ? "checkmark-circle" : "ellipse-outline"}
                                        size={18}
                                        color={color}
                                    />
                                    <Text style={{ color, fontSize: 14 }}>{label}</Text>
                                </View>
                            );
                        })}
                    </View>
                </View>
            </View>

            <BottomSection 
                handleBtn={handleBtn} 
                btnDisabled={validate} 
                isLoading={isLoading} 
            />
        </Screen>
    )
}
