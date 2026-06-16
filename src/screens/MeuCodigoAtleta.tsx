import React, { useEffect, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  Share,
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
import type { PerfilApp, TipoPerfilApp } from "../types";
import { mostrarMensagemWebOuMobile } from "../utils/feedback";

type Props = NativeStackScreenProps<RootStackParamList, "MeuCodigoAtleta">;

const labelTipoPerfil: Record<TipoPerfilApp, string> = {
  atleta: "Atleta",
  profissional: "Profissional",
  ambos: "Atleta e profissional",
};

export default function MeuCodigoAtleta({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const [perfil, setPerfil] = useState<PerfilApp | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  async function carregarPerfil() {
    setCarregando(true);
    setErro(null);

    try {
      const meuPerfil = await buscarMeuPerfil();
      setPerfil(meuPerfil);
    } catch (e) {
      setErro(
        e instanceof Error
          ? e.message
          : "Não foi possível carregar seu código agora.",
      );
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregarPerfil();
  }, []);

  async function copiarCodigo() {
    const codigo = perfil?.codigoAtleta?.trim();

    if (!codigo) {
      mostrarMensagemWebOuMobile(
        "Código indisponível",
        "Seu código ainda não está disponível.",
      );
      return;
    }

    if (Platform.OS === "web" && navigator?.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(codigo);
        mostrarMensagemWebOuMobile(
          "Código copiado",
          "Seu código de atleta foi copiado.",
        );
        return;
      } catch {
        mostrarMensagemWebOuMobile(
          "Copiar código",
          "Não foi possível copiar automaticamente.",
        );
      }
    }

    try {
      await Share.share({
        title: "Meu código de atleta DeltaH",
        message: codigo,
      });
    } catch {
      mostrarMensagemWebOuMobile("Código de atleta", codigo);
    }
  }

  async function compartilharCodigo() {
    const codigo = perfil?.codigoAtleta?.trim();

    if (!codigo) {
      mostrarMensagemWebOuMobile(
        "Código indisponível",
        "Seu código ainda não está disponível.",
      );
      return;
    }

    try {
      await Share.share({
        title: "Meu código de atleta DeltaH",
        message: `Meu código de atleta no DeltaH é ${codigo}.`,
      });
    } catch {
      mostrarMensagemWebOuMobile("Código de atleta", codigo);
    }
  }

  return (
    <SafeAreaView style={s.root} edges={["left", "right"]}>
      <Header titulo="Meu código de atleta" />

      <ScrollView
        contentContainerStyle={[
          s.scroll,
          { paddingBottom: Math.max(insets.bottom, 20) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.container}>
          <Text style={s.titulo}>Meu código de atleta</Text>
          <Text style={s.subtitulo}>
            Use este código para permitir que um profissional encontre seu perfil.
          </Text>

          {carregando ? (
            <View style={s.estadoCard}>
              <ActivityIndicator color={colors.primary} />
              <Text style={s.estadoTexto}>Carregando seu perfil...</Text>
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
            <View style={s.card}>
              <View style={s.perfilLinha}>
                <View style={s.avatar}>
                  <Text style={s.avatarText}>
                    {perfil?.nome?.charAt(0).toUpperCase() ?? "?"}
                  </Text>
                </View>
                <View style={s.perfilInfo}>
                  <Text style={s.nome}>{perfil?.nome ?? "Usuário"}</Text>
                  <Text style={s.tipo}>
                    {labelTipoPerfil[perfil?.tipoPerfil ?? "atleta"]}
                  </Text>
                </View>
              </View>

              <View style={s.codigoBox}>
                <Text style={s.codigoLabel}>Código de atleta</Text>
                <Text style={s.codigoTexto} selectable>
                  {perfil?.codigoAtleta ?? "Código ainda indisponível"}
                </Text>
              </View>

              <TouchableOpacity
                style={s.btnPrimario}
                onPress={copiarCodigo}
                activeOpacity={0.86}
              >
                <Ionicons name="copy-outline" size={18} color={colors.white} />
                <Text style={s.btnPrimarioText}>Copiar código</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={s.btnSecundario}
                onPress={compartilharCodigo}
                activeOpacity={0.86}
              >
                <Ionicons name="share-social-outline" size={18} color={colors.primary} />
                <Text style={s.btnSecundarioText}>Compartilhar código</Text>
              </TouchableOpacity>
            </View>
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
    maxWidth: Platform.OS === "web" ? 680 : 560,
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
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 5,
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
  perfilLinha: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.sm,
  },
  avatarText: {
    color: colors.white,
    fontSize: 24,
    fontWeight: "800",
  },
  perfilInfo: {
    flex: 1,
  },
  nome: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: "800",
  },
  tipo: {
    color: "#666",
    fontSize: fontSize.sm,
    marginTop: spacing.xs,
  },
  codigoBox: {
    backgroundColor: "#FFF4F4",
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: "center",
    marginBottom: spacing.md,
  },
  codigoLabel: {
    color: "#666",
    fontSize: fontSize.xs,
    fontWeight: "800",
    marginBottom: spacing.xs,
    textTransform: "uppercase",
  },
  codigoTexto: {
    color: colors.primaryDark,
    fontSize: 28,
    fontWeight: "900",
    textAlign: "center",
  },
  btnPrimario: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  btnPrimarioText: {
    color: colors.white,
    fontSize: fontSize.sm,
    fontWeight: "800",
  },
  btnSecundario: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  btnSecundarioText: {
    color: colors.primary,
    fontSize: fontSize.sm,
    fontWeight: "800",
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
