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
  buscarMeuVinculoNaEquipe,
  listarAtletasDaEquipe,
} from "../services/equipeAtletas";
import { buscarEquipePorId } from "../services/equipes";
import { buscarMeuPerfil } from "../services/perfis";
import { colors, fontSize, radius, spacing } from "../theme";
import type { AtletaEquipeListItem, EquipeApp, PerfilApp } from "../types";

type Props = NativeStackScreenProps<RootStackParamList, "DetalheEquipe">;

const statusLabel: Record<AtletaEquipeListItem["status"], string> = {
  pendente: "pendente",
  ativo: "ativo",
  recusado: "recusado",
  removido: "removido",
};

const statusStyle: Record<AtletaEquipeListItem["status"], object> = {
  pendente: { backgroundColor: "#FFF8E1" },
  ativo: { backgroundColor: "#E8F5E9" },
  recusado: { backgroundColor: "#FFF4F4" },
  removido: { backgroundColor: "#F1F1F1" },
};

const statusTextStyle: Record<AtletaEquipeListItem["status"], object> = {
  pendente: { color: "#8A5A00" },
  ativo: { color: "#1B5E20" },
  recusado: { color: colors.primary },
  removido: { color: "#666" },
};

function resolverModo(
  perfil: PerfilApp | null,
  modoParam?: "atleta" | "profissional",
) {
  if (!perfil) return "atleta";
  if (perfil.tipoPerfil === "atleta") return "atleta";
  if (perfil.tipoPerfil === "profissional") return "profissional";
  return modoParam ?? "profissional";
}

export default function DetalheEquipe({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { equipeId } = route.params;
  const [equipe, setEquipe] = useState<EquipeApp | null>(null);
  const [atletas, setAtletas] = useState<AtletaEquipeListItem[]>([]);
  const [perfil, setPerfil] = useState<PerfilApp | null>(null);
  const [meuVinculo, setMeuVinculo] = useState<AtletaEquipeListItem | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregarDetalhe = useCallback(async () => {
    setCarregando(true);
    setErro(null);

    try {
      const [equipeEncontrada, perfilEncontrado] = await Promise.all([
        buscarEquipePorId(equipeId),
        buscarMeuPerfil(),
      ]);
      const modoAtual = resolverModo(perfilEncontrado, route.params.modo);

      let vinculos: AtletaEquipeListItem[] = [];
      let vinculoUsuario: AtletaEquipeListItem | null = null;

      if (modoAtual === "atleta") {
        vinculoUsuario = await buscarMeuVinculoNaEquipe(equipeId);
      } else {
        vinculos = await listarAtletasDaEquipe(equipeId);
      }

      setEquipe(equipeEncontrada);
      setPerfil(perfilEncontrado);
      setAtletas(vinculos);
      setMeuVinculo(vinculoUsuario);
    } catch (e) {
      setErro(
        e instanceof Error
          ? e.message
          : "Não foi possível carregar esta equipe agora.",
      );
    } finally {
      setCarregando(false);
    }
  }, [equipeId, route.params.modo]);

  useFocusEffect(
    useCallback(() => {
      carregarDetalhe();
    }, [carregarDetalhe]),
  );

  const modo = resolverModo(perfil, route.params.modo);
  const isModoAtleta = modo === "atleta";

  return (
    <SafeAreaView style={s.root} edges={["left", "right"]}>
      <Header titulo="Detalhe da equipe" />

      <ScrollView
        contentContainerStyle={[
          s.scroll,
          { paddingBottom: Math.max(insets.bottom, 20) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.container}>
          {carregando ? (
            <View style={s.estadoCard}>
              <ActivityIndicator color={colors.primary} />
              <Text style={s.estadoTexto}>Carregando equipe...</Text>
            </View>
          ) : erro ? (
            <View style={s.estadoCard}>
              <Text style={s.erroTexto}>{erro}</Text>
              <TouchableOpacity
                style={s.btnPrimario}
                onPress={carregarDetalhe}
                activeOpacity={0.86}
              >
                <Text style={s.btnPrimarioText}>Tentar novamente</Text>
              </TouchableOpacity>
            </View>
          ) : equipe ? (
            <>
              <View style={s.card}>
                <Text style={s.titulo}>{equipe.nome}</Text>
                {equipe.descricao ? (
                  <Text style={s.descricao}>{equipe.descricao}</Text>
                ) : (
                  <Text style={s.descricao}>Sem descrição informada.</Text>
                )}
              </View>

              {isModoAtleta ? (
                <View style={s.card}>
                  <Text style={s.sectionTitulo}>Seu vínculo</Text>
                  {meuVinculo ? (
                    <View style={s.vinculoLinha}>
                      <Text style={s.vinculoTexto}>Status do vínculo</Text>
                      <View
                        style={[s.statusBadge, statusStyle[meuVinculo.status]]}
                      >
                        <Text
                          style={[
                            s.statusText,
                            statusTextStyle[meuVinculo.status],
                          ]}
                        >
                          {statusLabel[meuVinculo.status]}
                        </Text>
                      </View>
                    </View>
                  ) : (
                    <Text style={s.descricao}>
                      Você não possui vínculo ativo com esta equipe.
                    </Text>
                  )}
                </View>
              ) : (
                <>
                  <View style={s.sectionHeader}>
                    <Text style={s.sectionTitulo}>Atletas da equipe</Text>
                    <TouchableOpacity
                      style={s.btnSecundario}
                      onPress={() =>
                        navigation.navigate("AdicionarAtletaEquipe", { equipeId })
                      }
                      activeOpacity={0.86}
                    >
                      <Ionicons name="add" size={18} color={colors.primary} />
                      <Text style={s.btnSecundarioText}>Adicionar atleta</Text>
                    </TouchableOpacity>
                  </View>

                  {atletas.length === 0 ? (
                    <View style={s.estadoCard}>
                      <Text style={s.estadoTitulo}>
                        Nenhum atleta vinculado ainda.
                      </Text>
                    </View>
                  ) : (
                    atletas.map((vinculo) => (
                      <View key={vinculo.id} style={s.atletaCard}>
                        <View style={s.atletaLinha}>
                          <View style={s.atletaInfo}>
                            <Text style={s.atletaNome}>
                              {vinculo.nomeAtleta ?? "Atleta"}
                            </Text>
                            <Text style={s.atletaId}>
                              {vinculo.codigoAtleta ?? "Código indisponível"}
                            </Text>
                          </View>
                          <View
                            style={[s.statusBadge, statusStyle[vinculo.status]]}
                          >
                            <Text
                              style={[
                                s.statusText,
                                statusTextStyle[vinculo.status],
                              ]}
                            >
                              {statusLabel[vinculo.status]}
                            </Text>
                          </View>
                        </View>

                        {vinculo.status === "ativo" ? (
                          <TouchableOpacity
                            style={s.btnHistorico}
                            onPress={() =>
                              navigation.navigate("HistoricoAtletaEquipe", {
                                atletaUserId: vinculo.atletaUserId,
                                nomeAtleta: vinculo.nomeAtleta,
                              })
                            }
                            activeOpacity={0.86}
                          >
                            <Ionicons
                              name="time-outline"
                              size={18}
                              color={colors.white}
                            />
                            <Text style={s.btnHistoricoText}>Ver histórico</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    ))
                  )}
                </>
              )}
            </>
          ) : null}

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
  titulo: {
    color: colors.primary,
    fontSize: fontSize.xl,
    fontWeight: "800",
    marginBottom: spacing.xs,
  },
  descricao: {
    color: "#555",
    fontSize: fontSize.sm,
    lineHeight: 21,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  sectionTitulo: {
    color: colors.text,
    flex: 1,
    fontSize: fontSize.lg,
    fontWeight: "800",
  },
  btnSecundario: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: spacing.xs,
  },
  btnSecundarioText: {
    color: colors.primary,
    fontSize: fontSize.sm,
    fontWeight: "800",
  },
  atletaCard: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 5,
  },
  atletaLinha: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  atletaInfo: {
    flex: 1,
  },
  atletaNome: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: "800",
  },
  atletaId: {
    color: "#666",
    fontSize: fontSize.xs,
    lineHeight: 18,
    marginTop: spacing.xs,
  },
  statusBadge: {
    backgroundColor: "#FFF4F4",
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  statusText: {
    color: colors.primary,
    fontSize: fontSize.xs,
    fontWeight: "800",
  },
  vinculoLinha: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  vinculoTexto: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "800",
  },
  btnHistorico: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  btnHistoricoText: {
    color: colors.white,
    fontSize: fontSize.sm,
    fontWeight: "800",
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
  btnPrimario: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    alignItems: "center",
    marginTop: spacing.xs,
  },
  btnPrimarioText: {
    color: colors.white,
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
