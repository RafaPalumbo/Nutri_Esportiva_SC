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
import {
  aceitarConviteEquipe,
  CONSENTIMENTO_EQUIPE_TEXTO,
  listarConvitesRecebidos,
  recusarConviteEquipe,
} from "../services/equipeAtletas";
import { buscarMeuPerfil } from "../services/perfis";
import { colors, fontSize, radius, spacing } from "../theme";
import type { ConviteEquipe } from "../types";
import {
  confirmarAcaoWebOuMobile,
  mostrarMensagemWebOuMobile,
} from "../utils/feedback";

type Props = NativeStackScreenProps<RootStackParamList, "ConvitesEquipe">;

function formatarData(data?: string) {
  if (!data) return null;

  const timestamp = Date.parse(data);
  if (Number.isNaN(timestamp)) return null;

  return new Date(timestamp).toLocaleDateString("pt-BR");
}

export default function ConvitesEquipe({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const [convites, setConvites] = useState<ConviteEquipe[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [processandoId, setProcessandoId] = useState<string | null>(null);

  const carregarConvites = useCallback(async () => {
    setCarregando(true);
    setErro(null);

    try {
      await buscarMeuPerfil();
      const recebidos = await listarConvitesRecebidos();
      setConvites(recebidos);
    } catch (e) {
      setErro(
        e instanceof Error
          ? e.message
          : "Não foi possível carregar os convites.",
      );
    } finally {
      setCarregando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregarConvites();
    }, [carregarConvites]),
  );

  function aceitarConvite(vinculoId: string) {
    if (processandoId) return;

    confirmarAcaoWebOuMobile({
      titulo: "Consentimento de acesso aos dados",
      mensagem: CONSENTIMENTO_EQUIPE_TEXTO,
      textoConfirmar: "Aceitar e autorizar",
      onConfirmar: () => confirmarAceiteConvite(vinculoId),
    });
  }

  async function confirmarAceiteConvite(vinculoId: string) {
    if (processandoId) return;

    setProcessandoId(vinculoId);
    setErro(null);

    try {
      await aceitarConviteEquipe(vinculoId);
      setConvites((atuais) => atuais.filter((convite) => convite.id !== vinculoId));
      mostrarMensagemWebOuMobile("Convite aceito", "Convite aceito com sucesso.");
    } catch (e) {
      const mensagem =
        e instanceof Error
          ? e.message
          : "Não foi possível registrar o consentimento agora.";

      console.error("[ConvitesEquipe] aceitarConvite", e);
      setErro(mensagem);
      mostrarMensagemWebOuMobile("Erro ao aceitar convite", mensagem);
    } finally {
      setProcessandoId(null);
    }
  }

  function recusarConvite(vinculoId: string) {
    if (processandoId) return;

    confirmarAcaoWebOuMobile({
      titulo: "Recusar convite",
      mensagem: "Deseja recusar este convite?",
      textoConfirmar: "Recusar",
      estiloConfirmar: "destructive",
      onConfirmar: () => confirmarRecusaConvite(vinculoId),
    });
  }

  async function confirmarRecusaConvite(vinculoId: string) {
    if (processandoId) return;

    setProcessandoId(vinculoId);
    setErro(null);

    try {
      await recusarConviteEquipe(vinculoId);
      setConvites((atuais) => atuais.filter((convite) => convite.id !== vinculoId));
      mostrarMensagemWebOuMobile("Convite recusado", "Convite recusado com sucesso.");
    } catch (e) {
      const mensagem =
        e instanceof Error
          ? e.message
          : "Não foi possível recusar este convite agora.";

      console.error("[ConvitesEquipe] recusarConvite", e);
      setErro(mensagem);
      mostrarMensagemWebOuMobile("Erro ao recusar convite", mensagem);
    } finally {
      setProcessandoId(null);
    }
  }

  return (
    <SafeAreaView style={s.root} edges={["left", "right"]}>
      <Header titulo="Convites recebidos" />

      <ScrollView
        contentContainerStyle={[
          s.scroll,
          { paddingBottom: Math.max(insets.bottom, 20) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.container}>
          <Text style={s.titulo}>Convites recebidos</Text>
          <Text style={s.subtitulo}>
            Aceite ou recuse solicitações de vínculo enviadas por equipes.
          </Text>

          {carregando ? (
            <View style={s.estadoCard}>
              <ActivityIndicator color={colors.primary} />
              <Text style={s.estadoTexto}>Carregando convites...</Text>
            </View>
          ) : erro ? (
            <View style={s.estadoCard}>
              <Text style={s.erroTexto}>{erro}</Text>
              <TouchableOpacity
                style={s.btnPrimario}
                onPress={carregarConvites}
                activeOpacity={0.86}
              >
                <Text style={s.btnPrimarioText}>Tentar novamente</Text>
              </TouchableOpacity>
            </View>
          ) : convites.length === 0 ? (
            <View style={s.estadoCard}>
              <Ionicons name="mail-open-outline" size={34} color={colors.primary} />
              <Text style={s.estadoTitulo}>Você não possui convites pendentes.</Text>
            </View>
          ) : (
            convites.map((convite) => {
              const dataFormatada = formatarData(convite.createdAt);
              const processando = processandoId === convite.id;

              return (
                <View key={convite.id} style={s.card}>
                  <View style={s.cardHeader}>
                    <View style={s.iconBox}>
                      <Ionicons
                        name="people-outline"
                        size={22}
                        color={colors.primary}
                      />
                    </View>
                    <View style={s.cardTextoBox}>
                      <Text style={s.cardTitulo}>
                        {convite.nomeEquipe ?? "Equipe"}
                      </Text>
                      {convite.descricaoEquipe ? (
                        <Text style={s.cardDescricao}>
                          {convite.descricaoEquipe}
                        </Text>
                      ) : null}
                      {dataFormatada ? (
                        <Text style={s.cardData}>Convite em {dataFormatada}</Text>
                      ) : null}
                    </View>
                  </View>

                  <View style={s.acoes}>
                    <TouchableOpacity
                      style={[s.btnPrimario, processando && s.btnDesabilitado]}
                      onPress={() => aceitarConvite(convite.id)}
                      activeOpacity={0.86}
                      disabled={!!processandoId}
                    >
                      {processando ? (
                        <ActivityIndicator color={colors.white} />
                      ) : (
                        <>
                          <Ionicons
                            name="checkmark"
                            size={18}
                            color={colors.white}
                          />
                          <Text style={s.btnPrimarioText}>Aceitar</Text>
                        </>
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[s.btnSecundario, processando && s.btnDesabilitado]}
                      onPress={() => recusarConvite(convite.id)}
                      activeOpacity={0.86}
                      disabled={!!processandoId}
                    >
                      <Ionicons name="close" size={18} color={colors.primary} />
                      <Text style={s.btnSecundarioText}>Recusar</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}

          <View style={s.voltarContainer}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={s.botaoVoltar}
              activeOpacity={0.85}
              disabled={!!processandoId}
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
    marginBottom: spacing.md,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFF4F4",
    alignItems: "center",
    justifyContent: "center",
  },
  cardTextoBox: {
    flex: 1,
  },
  cardTitulo: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: "800",
  },
  cardDescricao: {
    color: "#555",
    fontSize: fontSize.sm,
    lineHeight: 20,
    marginTop: spacing.xs,
  },
  cardData: {
    color: "#777",
    fontSize: fontSize.xs,
    marginTop: spacing.xs,
  },
  acoes: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  btnPrimario: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: spacing.xs,
    flex: 1,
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
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: spacing.xs,
    flex: 1,
  },
  btnSecundarioText: {
    color: colors.primary,
    fontSize: fontSize.sm,
    fontWeight: "800",
  },
  btnDesabilitado: {
    opacity: 0.68,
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
  estadoTitulo: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: "800",
    textAlign: "center",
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
