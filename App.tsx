import React, { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import AppNavigator from "./src/navigation";
import { AuthProvider } from "./src/context/AuthContext";
import { initDatabase } from "./src/database";
import SyncManager from "./src/components/SyncManager";

export default function App() {
  useEffect(() => {
    try {
      initDatabase();
    } catch (e) {
      console.error("[App] Falha ao inicializar banco local:", e);
    }
  }, []);

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <SyncManager />
        <StatusBar style="dark" translucent={false} />
        <AppNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
