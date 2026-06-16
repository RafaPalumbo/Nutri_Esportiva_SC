import React, { useCallback, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import Header from "../components/Header";
import type { RootStackParamList } from "../navigation";
import { buscarMeuPerfil } from "../services/perfis";
import { colors, fontSize, radius, spacing } from "../theme";
import type { PerfilApp } from "../types";

type Props = NativeStackScreenProps<RootStackParamList, "AtletasEquipes">;

const TEMPO_LIMITE_CARREGAMENTO_MS = 15000;

function executarComTimeout<T>(promise: Promise<T>, mensagemErro: string) {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<T>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(mensagemErro));
    }, TEMPO_LIMITE_CARREGAMENTO_MS);
  });

  return Promise.race([promise, timeout]).finally(() => {
    if (timeoutId) clearTimeout(timeoutId);
  });
}

export default function AtletasEquipes({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const [perfil, setPerfil] = useState<PerfilApp | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregarPerfil = useCallback(async () => {
    setCarregando(true);
    setErro(null);

    try {
      const meuPerfil = await executarComTimeout(
        buscarMeuPerfil(),
        "Não foi possível carregar seu perfil. Verifique sua conexão e tente novamente.",
      );
      setPerfil(meuPerfil);
    } catch (e) {
      console.error("[AtletasEquipes] carregarPerfil", e);
      setErro(
        e instanceof Error
          ? e.message
          : "Não foi possível carregar seu perfil agora.",
      );
    } finally {
      setCarregando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregarPerfil();
    }, [carregarPerfil]),
  );

  const tipoPerfil = perfil?.tipoPerfil ?? "atleta";
  const temAreaAtleta = tipoPerfil === "atleta" || tipoPerfil === "ambos";
  const temAreaProfissional =
    tipoPerfil === "profissional" || tipoPerfil === "ambos";

  function renderCard(params: {
    icon: keyof typeof Ionicons.glyphMap;
    titulo: string;
    texto: string;
    botao: string;
    onPress: () => void;
  }) {
    return (
      <View style={s.card}>
        <View style={s.cardHeader}>
          <View style={s.iconBox}>
            <Ionicons name={params.icon} size={24} color={colors.primary} />
          </View>
          <Text style={s.cardTitulo}>{params.titulo}</Text>
        </View>
        <Text style={s.cardTexto}>{params.texto}</Text>
        <TouchableOpacity
          style={s.btnPrimario}
          onPress={params.onPress}
          activeOpacity={0.86}
        >
          <Text style={s.btnPrimarioText}>{params.botao}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={s.root} edges={["left", "right"]}>
      <Header titulo="DeltaH" />

      <ScrollView
        contentContainerStyle={[
          s.scroll,
          { paddingBottom: Math.max(insets.bottom, 20) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.container}>
          <Text style={s.titulo}>Atletas e Equipes</Text>
          <Text style={s.subtitulo}>
            Organize vínculos entre atletas e profissionais em uma área dedicada.
          </Text>

          {carregando ? (
            <View style={s.estadoCard}>
              <ActivityIndicator color={colors.primary} />
              <Text style={s.estadoTexto}>Carregando perfil...</Text>
            </View>
          ) : erro ? (
            <View style={s.estadoCard}>
              <Text style={s.erroTexto}>{erro}</Text>
              <TouchableOpacity
                style={s.btnPrimario}
                onPress={carregarPerfil}
                activeOpacity={0.86}
              >
                <Text style={s.btnPrimarioText}>Tentar novamente</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {temAreaAtleta ? (
                <>
                  {tipoPerfil === "ambos" ? (
                    <Text style={s.sectionTitulo}>Área do atleta</Text>
                  ) : null}

                  {renderCard({
                    icon: "barcode-outline",
                    titulo: "Meu código de atleta",
                    texto:
                      "Compartilhe seu código com um profissional para permitir vínculo com uma equipe.",
                    botao: "Ver meu código",
                    onPress: () => navigation.navigate("MeuCodigoAtleta"),
                  })}

                  {renderCard({
                    icon: "mail-unread-outline",
                    titulo: "Convites recebidos",
                    texto:
                      "Veja solicitações pendentes e confirme seus vínculos com equipes.",
                    botao: "Ver convites",
                    onPress: () => navigation.navigate("ConvitesEquipe"),
                  })}

                  {renderCard({
                    icon: "people-outline",
                    titulo: "Equipes em que participo",
                    texto: "Acompanhe as equipes às quais seu perfil está vinculado.",
                    botao: "Abrir equipes",
                    onPress: () =>
                      navigation.navigate("Equipes", { modo: "atleta" }),
                  })}
                </>
              ) : null}

              {temAreaProfissional ? (
                <>
                  {tipoPerfil === "ambos" ? (
                    <Text style={s.sectionTitulo}>Área do profissional</Text>
                  ) : null}

                  {renderCard({
                    icon: "people-outline",
                    titulo: "Minhas equipes",
                    texto: "Crie e gerencie equipes profissionais.",
                    botao: "Abrir equipes",
                    onPress: () =>
                      navigation.navigate("Equipes", { modo: "profissional" }),
                  })}
                </>
              ) : null}
            </>
          )}

          <View style={s.voltarContainer}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={s.botaoVoltar}
              activeOpacity={0.85}
            >
              <Ionicons name="arrow-back" size={24} color={colors.white} />
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  container: {
    width: "100%",
    maxWidth: Platform.OS === "web" ? 760 : 560,
    alignSelf: "center",
  },
  titulo: {
    color: colors.primary,
    fontSize: fontSize.xl,
    fontWeight: "800",
    marginBottom: spacing.xs,
  },
  subtitulo: {
    color: "#666",
    fontSize: fontSize.sm,
    lineHeight: 20,
    marginBottom: spacing.md,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 5,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFF4F4",
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitulo: {
    flex: 1,
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: "800",
  },
  cardTexto: {
    color: "#555",
    fontSize: fontSize.sm,
    lineHeight: 21,
    marginBottom: spacing.md,
  },
  btnPrimario: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: "center",
  },
  btnPrimarioText: {
    color: colors.white,
    fontSize: fontSize.sm,
    fontWeight: "800",
  },
  sectionTitulo: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: "800",
    marginBottom: spacing.sm,
    marginTop: spacing.xs,
  },
  estadoCard: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.lg,
    alignItems: "center",
    gap: spacing.sm,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 5,
  },
  estadoTexto: {
    color: "#555",
    fontSize: fontSize.sm,
  },
  erroTexto: {
    color: colors.primary,
    fontSize: fontSize.sm,
    lineHeight: 21,
    textAlign: "center",
  },
  voltarContainer: {
    alignItems: "center",
    marginTop: spacing.lg,
    marginBottom: spacing.lg,
  },
  botaoVoltar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
});
