import React from "react";
import { Linking, StatusBar, StyleSheet, Platform, KeyboardAvoidingView } from "react-native";
import { WebView } from "react-native-webview";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import HTML from "./src/webBundle";

// A real-looking origin (not about:blank) so localStorage works and persists.
const BASE_URL = "https://blaze.local/";

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor="#04040E" />
      <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
        <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <WebView
            source={{ html: HTML, baseUrl: BASE_URL }}
            style={styles.web}
            javaScriptEnabled
            domStorageEnabled
            allowFileAccess={false}
            mixedContentMode="never"
            originWhitelist={["https://blaze.local*", "about:blank"]}
            setSupportMultipleWindows={false}
            javaScriptCanOpenWindowsAutomatically={false}
            onShouldStartLoadWithRequest={(req) => {
              if (req.url.startsWith(BASE_URL) || req.url === "about:blank") return true;
              if (req.url.startsWith("https://")) Linking.openURL(req.url);
              return false;
            }}
            scrollEnabled={false}
            bounces={false}
            overScrollMode="never"
            showsVerticalScrollIndicator={false}
            showsHorizontalScrollIndicator={false}
          />
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#04040E" },
  web: { flex: 1, backgroundColor: "#04040E" },
});
