import React, { useCallback, useMemo, useState } from "react";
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
import { listarAvaliacoesDoAtletaVinculado } from "../services/avaliacoesEquipe";
import { colors, fontSize, radius, spacing } from "../theme";
import type { Avaliacao, ClassificacaoPerda } from "../types";

type Props = NativeStackScreenProps<RootStackParamList, "HistoricoAtletaEquipe">;

const CORES_CLASSIFICACAO: Record<ClassificacaoPerda, string> = {
  leve: "#81C784",
  moderada: "#FFB74D",
  alta: "#FF7043",
  critica: "#E53935",
};

const LABELS_CLASSIFICACAO: Record<ClassificacaoPerda, string> = {
  leve: "Leve",
  moderada: "Moderada",
  alta: "Alta",
  critica: "Crítica",
};

function formatarDataHora(dataISO: string): string {
  const timestamp = Date.parse(dataISO);
  if (Number.isNaN(timestamp)) return dataISO;

  return new Date(timestamp).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatarNumero(valor?: number, casas = 0) {
  if (typeof valor !== "number" || Number.isNaN(valor)) return "-";
  return casas > 0 ? valor.toFixed(casas) : String(Math.round(valor));
}

export default function HistoricoAtletaEquipe({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { atletaUserId, nomeAtleta } = route.params;
  const [avaliacoes, setAvaliacoes] = useState<Avaliacao[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregarHistorico = useCallback(async () => {
    setCarregando(true);
    setErro(null);

    try {
      const dados = await listarAvaliacoesDoAtletaVinculado(atletaUserId);
      setAvaliacoes(dados);
    } catch (e) {
      setErro(
        e instanceof Error
          ? e.message
          : "Não foi possível carregar o histórico deste atleta agora.",
      );
    } finally {
      setCarregando(false);
    }
  }, [atletaUserId]);

  useFocusEffect(
    useCallback(() => {
      carregarHistorico();
    }, [carregarHistorico]),
  );

  const avaliacoesOrdenadas = useMemo(
    () =>
      [...avaliacoes].sort(
        (a, b) => new Date(b.data).getTime() - new Date(a.data).getTime(),
      ),
    [avaliacoes],
  );

  return (
    <SafeAreaView style={s.root} edges={["left", "right"]}>
      <Header titulo="Histórico do atleta" />

      <ScrollView
        contentContainerStyle={[
          s.scroll,
          { paddingBottom: Math.max(insets.bottom, 20) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.container}>
          <Text style={s.titulo}>Histórico do atleta</Text>
          <Text style={s.subtitulo}>{nomeAtleta ?? "Atleta vinculado"}</Text>

          <View style={s.privacidadeBox}>
            <View style={s.privacidadeIcone}>
              <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} />
            </View>
            <View style={s.privacidadeTextoBox}>
              <Text style={s.privacidadeTitulo}>Visualização autorizada</Text>
              <Text style={s.privacidadeTexto}>
                Você está visualizando o histórico deste atleta com base no vínculo
                ativo e consentimento registrado.
              </Text>
            </View>
          </View>

          {carregando ? (
            <View style={s.estadoCard}>
              <ActivityIndicator color={colors.primary} />
              <Text style={s.estadoTexto}>Carregando histórico...</Text>
            </View>
          ) : erro ? (
            <View style={s.estadoCard}>
              <Text style={s.erroTexto}>{erro}</Text>
              <TouchableOpacity
                style={s.btnPrimario}
                onPress={carregarHistorico}
                activeOpacity={0.86}
              >
                <Text style={s.btnPrimarioText}>Tentar novamente</Text>
              </TouchableOpacity>
            </View>
          ) : avaliacoesOrdenadas.length === 0 ? (
            <View style={s.estadoCard}>
              <Ionicons name="time-outline" size={34} color={colors.primary} />
              <Text style={s.estadoTitulo}>
                Este atleta ainda não possui avaliações sincronizadas.
              </Text>
            </View>
          ) : (
            avaliacoesOrdenadas.map((avaliacao) => {
              const resultado = avaliacao.resultado;
              const classificacao = resultado?.classificacaoPerda;
              const ambiente = avaliacao.ambiente;
              const alertas = resultado?.alertas ?? [];

              return (
                <View key={avaliacao.id} style={s.card}>
                  <View style={s.cardTopo}>
                    <View style={s.cardDataContainer}>
                      <Text style={s.cardData}>
                        {formatarDataHora(avaliacao.data)}
                      </Text>
                      <Text style={s.cardSubInfo}>
                        {avaliacao.preExercicio.modalidade ?? "Modalidade não informada"}
                      </Text>
                    </View>

                    {classificacao ? (
                      <View
                        style={[
                          s.badge,
                          { backgroundColor: CORES_CLASSIFICACAO[classificacao] },
                        ]}
                      >
                        <Text style={s.badgeText}>
                          {LABELS_CLASSIFICACAO[classificacao]}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={s.cardMetrics}>
                    <View style={s.metric}>
                      <Text style={s.metricValor}>
                        {formatarNumero(resultado?.taxaSudorese)}
                      </Text>
                      <Text style={s.metricLabel}>ml/h</Text>
                    </View>

                    <View style={s.metric}>
                      <Text style={s.metricValor}>
                        {formatarNumero(resultado?.perdaHidricaPercentual, 2)}%
                      </Text>
                      <Text style={s.metricLabel}>perda</Text>
                    </View>

                    <View style={s.metric}>
                      <Text style={s.metricValor}>
                        {formatarNumero(resultado?.reposicaoRecomendada)}
                      </Text>
                      <Text style={s.metricLabel}>ml repor</Text>
                    </View>
                  </View>

                  {ambiente ? (
                    <View style={s.infoBox}>
                      <Text style={s.infoTitulo}>Ambiente</Text>
                      <Text style={s.infoTexto}>
                        {ambiente.cidade} - {ambiente.temperatura}°C - umidade{" "}
                        {ambiente.umidade}%
                      </Text>
                    </View>
                  ) : null}

                  {alertas.length > 0 ? (
                    <View style={s.alertasBox}>
                      <Text style={s.infoTitulo}>Alertas</Text>
                      {alertas.map((alerta, index) => (
                        <Text key={`${avaliacao.id}-${index}`} style={s.alerta}>
                          • {alerta}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })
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
    maxWidth: Platform.OS === "web" ? 900 : 560,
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
    borderWidth: 1,
    borderColor: "#F1F1F1",
  },
  privacidadeBox: {
    backgroundColor: "#EAF7F1",
    borderColor: "#BEE8D0",
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.md,
    padding: spacing.md,
  },
  privacidadeIcone: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  privacidadeTextoBox: {
    flex: 1,
  },
  privacidadeTitulo: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "800",
    marginBottom: spacing.xs,
  },
  privacidadeTexto: {
    color: "#2F6B49",
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  cardTopo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  cardDataContainer: {
    flex: 1,
  },
  cardData: {
    fontSize: fontSize.md,
    fontWeight: "800",
    color: colors.text,
  },
  cardSubInfo: {
    fontSize: fontSize.xs,
    color: "#666",
    marginTop: spacing.xs,
  },
  badge: {
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  badgeText: {
    color: colors.white,
    fontWeight: "800",
    fontSize: fontSize.xs,
  },
  cardMetrics: {
    flexDirection: "row",
    justifyContent: "space-around",
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    marginTop: spacing.xs,
  },
  metric: {
    alignItems: "center",
    flex: 1,
  },
  metricValor: {
    fontSize: fontSize.lg,
    fontWeight: "800",
    color: colors.primary,
  },
  metricLabel: {
    fontSize: fontSize.xs,
    color: "#666",
    fontWeight: "700",
    marginTop: 2,
  },
  infoBox: {
    backgroundColor: "#FAFAFA",
    borderRadius: radius.md,
    padding: spacing.sm,
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: "#F0F0F0",
  },
  alertasBox: {
    backgroundColor: "#FFF8E1",
    borderRadius: radius.md,
    padding: spacing.sm,
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: "#FFE0A3",
  },
  infoTitulo: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "800",
    marginBottom: spacing.xs,
  },
  infoTexto: {
    color: "#555",
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  alerta: {
    color: "#765100",
    fontSize: fontSize.sm,
    lineHeight: 20,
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
