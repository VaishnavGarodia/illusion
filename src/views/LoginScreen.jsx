import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
  SafeAreaView,
} from "react-native";
import { useAuth } from "../context/AuthContext";
import mixpanel, { trackError } from "../services/mixpanelService";
import LoadingScreen from "../components/LoadingScreen";
import {
  initializeRealtimeService,
  loadDataWithProgress,
} from "../services/realtime";

const LoginScreen = ({ onExit }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [isLogin, setIsLogin] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [showLoadingScreen, setShowLoadingScreen] = useState(false);
  const [error, setError] = useState(null);

  const { signIn, signUp } = useAuth();

  const handleAuthentication = async () => {
    if (!email || !password || (!isLogin && !name)) {
      Alert.alert("Error", "Please fill in all fields");
      return;
    }

    try {
      setIsLoading(true);

      if (isLogin) {
        await signIn(email, password);
      } else {
        await signUp(email, password, name);
        Alert.alert(
          "Success",
          "Account created successfully! Please check your email for verification."
        );
      }

      // Auth was successful, onExit will be called by App.jsx
    } catch (error) {
      trackError("authentication", error, "LoginScreen", {
        email: email.includes("@") ? email.split("@")[1] : "invalid",
        isLogin: isLogin,
      });

      Alert.alert(
        "Authentication Error",
        error.message || "An error occurred during authentication"
      );
    } finally {
      setIsLoading(false);
    }
  };

  if (showLoadingScreen) {
    return <LoadingScreen message="Loading your world..." />;
  }

  // Show simple loading indicator during login attempt
  if (isLoading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#E17055" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.container}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.inner}>
            <View style={styles.fixedContainer}>
              <View style={styles.headerContainer}>
                <Text style={styles.title}>
                  {isLogin ? "Welcome Back" : "Create Account"}
                </Text>
              </View>

              <View style={styles.formContainer}>
                <View style={styles.inputsContainer}>
                  {!isLogin && (
                    <TextInput
                      style={styles.input}
                      placeholder="Full Name"
                      placeholderTextColor="#999"
                      value={name}
                      onChangeText={setName}
                      autoCapitalize="words"
                    />
                  )}

                  <TextInput
                    style={styles.input}
                    placeholder="Email"
                    placeholderTextColor="#999"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />

                  <TextInput
                    style={styles.input}
                    placeholder="Password"
                    placeholderTextColor="#999"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                  />
                </View>

                <View style={styles.buttonsContainer}>
                  <TouchableOpacity
                    style={styles.authButton}
                    onPress={handleAuthentication}
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <ActivityIndicator color="#FFF" />
                    ) : (
                      <Text style={styles.authButtonText}>
                        {isLogin ? "Sign In" : "Sign Up"}
                      </Text>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.switchButton}
                    onPress={() => setIsLogin(!isLogin)}
                  >
                    <Text style={styles.switchButtonText}>
                      {isLogin
                        ? "Don't have an account? Sign Up"
                        : "Already have an account? Sign In"}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#121212",
  },
  container: {
    flex: 1,
  },
  inner: {
    flex: 1,
  },
  fixedContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    padding: 24,
    paddingTop: Platform.OS === "ios" ? 60 : 40,
  },
  headerContainer: {
    width: "100%",
    maxWidth: 400,
    marginBottom: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#FFD700",
    textAlign: "center",
  },
  formContainer: {
    width: "100%",
    maxWidth: 400,
  },
  inputsContainer: {
    marginBottom: 20,
  },
  input: {
    backgroundColor: "#222",
    padding: 15,
    borderRadius: 8,
    marginBottom: 16,
    color: "#FFF",
    borderWidth: 1,
    borderColor: "#444",
    height: 50,
    width: "100%",
  },
  buttonsContainer: {
    gap: 16,
  },
  authButton: {
    backgroundColor: "#E17055",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    height: 50,
    justifyContent: "center",
    width: "100%",
  },
  authButtonText: {
    color: "#FFF",
    fontSize: 18,
    fontWeight: "bold",
  },
  switchButton: {
    alignItems: "center",
    height: 40,
    justifyContent: "center",
    width: "100%",
  },
  switchButtonText: {
    color: "#FFD700",
    fontSize: 16,
  },
});

export default LoginScreen;
