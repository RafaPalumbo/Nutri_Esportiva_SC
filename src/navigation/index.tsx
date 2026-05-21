import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Login from "../screens/Login";
import Cadastro from "../screens/Cadastro";
import PesoEstadoBasal from "../screens/PesoEstadoBasal";
import DadosPosExercicioScreen from "../screens/DadosPosExercicio";
import Resultado from "../screens/Resultado";
import Historico from "../screens/Historico";
import Conta from "../screens/Conta";
import TelaLGPD from "../screens/LGPD";
import PoliticaPrivacidade from "../screens/PoliticaPrivacidade";

import { useAuth } from "../context/AuthContext";
import type {
  DadosAmbiente,
  DadosPosExercicio as DadosPosExercicioType,
  DadosPreExercicio,
} from "../types";

export type RootStackParamList = {
  Login: { emailConfirmacaoPendente?: boolean } | undefined;
  Cadastro: undefined;
  PoliticaPrivacidade: undefined;
  MainTabs: undefined;
  DadosPosExercicio: {
    preExercicio: DadosPreExercicio;
    ambiente?: DadosAmbiente | null;
  };
  Resultado: {
    preExercicio: DadosPreExercicio;
    posExercicio: DadosPosExercicioType;
    ambiente?: DadosAmbiente | null;
  };
  LGPD: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator();

function MainTabs() {
  const insets = useSafeAreaInsets();
  const { usuario } = useAuth();
  const atletaId = usuario?.id ?? "1";

  const tabBarBottomPadding = Math.max(insets.bottom, 8);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: "#C62828",
        tabBarInactiveTintColor: "#999",
        tabBarStyle: {
          height: 56 + tabBarBottomPadding,
          paddingTop: 6,
          paddingBottom: tabBarBottomPadding,
        },
        tabBarLabelStyle: {
          fontSize: 12,
        },
        tabBarIcon: ({ color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = "home-outline";
          if (route.name === "InicioTab") iconName = "home-outline";
          if (route.name === "HistoricoTab") iconName = "time-outline";
          if (route.name === "ContaTab") iconName = "person-outline";
          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen
        name="InicioTab"
        component={PesoEstadoBasal}
        options={{ title: "Início" }}
      />
      <Tab.Screen name="HistoricoTab" options={{ title: "Histórico" }}>
        {() => <Historico atletaId={atletaId} />}
      </Tab.Screen>
      <Tab.Screen name="ContaTab" component={Conta} options={{ title: "Conta" }} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { logado, carregando } = useAuth();

  if (carregando) return null;

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!logado ? (
          <>
            <Stack.Screen name="Login" component={Login} />
            <Stack.Screen name="Cadastro" component={Cadastro} />
            <Stack.Screen
              name="PoliticaPrivacidade"
              component={PoliticaPrivacidade}
            />
          </>
        ) : (
          <>
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen name="DadosPosExercicio" component={DadosPosExercicioScreen} />
            <Stack.Screen name="Resultado" component={Resultado} />
            <Stack.Screen name="LGPD" component={TelaLGPD} />
            <Stack.Screen
              name="PoliticaPrivacidade"
              component={PoliticaPrivacidade}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}