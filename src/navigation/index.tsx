import React from "react";
import {
  NavigationContainer,
  type LinkingOptions,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Login from "../screens/Login";
import Cadastro from "../screens/Cadastro";
import RecuperarSenha from "../screens/RecuperarSenha";
import RedefinirSenha from "../screens/RedefinirSenha";
import PerguntasFrequentes from "../screens/PerguntasFrequentes";
import Relatorios from "../screens/Relatorios";
import PesoEstadoBasal from "../screens/PesoEstadoBasal";
import DadosPosExercicioScreen from "../screens/DadosPosExercicio";
import Resultado from "../screens/Resultado";
import Historico from "../screens/Historico";
import Conta from "../screens/Conta";
import TelaLGPD from "../screens/LGPD";
import PoliticaPrivacidade from "../screens/PoliticaPrivacidade";
import AtletasEquipes from "../screens/AtletasEquipes";
import MeuCodigoAtleta from "../screens/MeuCodigoAtleta";
import Equipes from "../screens/Equipes";
import CriarEquipe from "../screens/CriarEquipe";
import DetalheEquipe from "../screens/DetalheEquipe";
import AdicionarAtletaEquipe from "../screens/AdicionarAtletaEquipe";
import ConvitesEquipe from "../screens/ConvitesEquipe";
import HistoricoAtletaEquipe from "../screens/HistoricoAtletaEquipe";

import { useAuth } from "../context/AuthContext";
import type {
  DadosAmbiente,
  DadosPosExercicio as DadosPosExercicioType,
  DadosPreExercicio,
} from "../types";

export type RootStackParamList = {
  Login: { emailConfirmacaoPendente?: boolean } | undefined;
  Cadastro: undefined;
  RecuperarSenha: undefined;
  RedefinirSenha: undefined;
  PerguntasFrequentes: undefined;
  Relatorios: undefined;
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
  AtletasEquipes: undefined;
  MeuCodigoAtleta: undefined;
  Equipes: { modo?: "atleta" | "profissional" } | undefined;
  CriarEquipe: undefined;
  DetalheEquipe: { equipeId: string; modo?: "atleta" | "profissional" };
  AdicionarAtletaEquipe: { equipeId: string };
  ConvitesEquipe: undefined;
  HistoricoAtletaEquipe: {
    atletaUserId: string;
    nomeAtleta?: string;
  };
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator();

function obterPrefixesLinking() {
  const prefixes = ["deltah://", "http://localhost:8081"];

  if (
    typeof window !== "undefined" &&
    window.location?.origin &&
    window.location.origin !== "null"
  ) {
    prefixes.push(window.location.origin);
  }

  return Array.from(new Set(prefixes));
}

const linking: LinkingOptions<RootStackParamList> = {
  prefixes: obterPrefixesLinking(),
  config: {
    screens: {
      RedefinirSenha: "redefinir-senha",
    },
  },
};

function MainTabs() {
  const insets = useSafeAreaInsets();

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
      <Tab.Screen
        name="HistoricoTab"
        component={Historico}
        options={{ title: "Histórico" }}
      />
      <Tab.Screen name="ContaTab" component={Conta} options={{ title: "Conta" }} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { logado, carregando } = useAuth();

  if (carregando) return null;

  return (
    <NavigationContainer linking={linking}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!logado ? (
          <>
            <Stack.Screen name="Login" component={Login} />
            <Stack.Screen name="Cadastro" component={Cadastro} />
            <Stack.Screen name="RecuperarSenha" component={RecuperarSenha} />
            <Stack.Screen name="RedefinirSenha" component={RedefinirSenha} />
            <Stack.Screen
              name="PoliticaPrivacidade"
              component={PoliticaPrivacidade}
            />
          </>
        ) : (
          <>
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen name="RedefinirSenha" component={RedefinirSenha} />
            <Stack.Screen name="DadosPosExercicio" component={DadosPosExercicioScreen} />
            <Stack.Screen name="Resultado" component={Resultado} />
            <Stack.Screen name="LGPD" component={TelaLGPD} />
            <Stack.Screen name="Relatorios" component={Relatorios} />
            <Stack.Screen name="AtletasEquipes" component={AtletasEquipes} />
            <Stack.Screen name="MeuCodigoAtleta" component={MeuCodigoAtleta} />
            <Stack.Screen name="Equipes" component={Equipes} />
            <Stack.Screen name="CriarEquipe" component={CriarEquipe} />
            <Stack.Screen name="DetalheEquipe" component={DetalheEquipe} />
            <Stack.Screen
              name="AdicionarAtletaEquipe"
              component={AdicionarAtletaEquipe}
            />
            <Stack.Screen name="ConvitesEquipe" component={ConvitesEquipe} />
            <Stack.Screen
              name="HistoricoAtletaEquipe"
              component={HistoricoAtletaEquipe}
            />
            <Stack.Screen
              name="PerguntasFrequentes"
              component={PerguntasFrequentes}
            />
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
