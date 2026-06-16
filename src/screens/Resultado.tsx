import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Header from "../components/Header";
import { colors, fontSize, radius, spacing } from "../theme";
import { calcularResultado } from "../utils/calculos";
import { ClassificacaoPerda } from "../types";
import { inserirAvaliacao } from "../database";
import { useAuth } from "../context/AuthContext";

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

function gerarIdLocal() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function Resultado({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const { preExercicio, posExercicio, ambiente } = route.params;
  const { usuario } = useAuth();
  const avaliacaoIdRef = useRef(gerarIdLocal());
  const salvouRef = useRef(false);
  const [mensagemSync, setMensagemSync] = useState("");

  const resultado = useMemo(
    () => calcularResultado(preExercicio, posExercicio),
    [preExercicio, posExercicio],
  );

  useEffect(() => {
    if (salvouRef.current) return;
    if (!usuario?.id) {
      setMensagemSync(
        "Não foi possível identificar sua conta para salvar a avaliação.",
      );
      return;
    }

    salvouRef.current = true;

    (async () => {
      try {
        const retorno = await inserirAvaliacao({
          id: avaliacaoIdRef.current,
          atletaId: usuario.id,
          data: new Date().toISOString(),
          preExercicio,
          ambiente,
          posExercicio,
          resultado,
        });

        setMensagemSync(
          retorno.syncStatus === "synced"
            ? "Avaliação salva e sincronizada."
            : retorno.syncStatus === "pending"
              ? "Avaliação salva offline. Será sincronizada quando houver conexão."
              : "Avaliação salva localmente, mas houve erro ao sincronizar. Tente novamente pelo histórico.",
        );
      } catch (e) {
        console.error("erro ao salvar:", e);
        setMensagemSync(
          "Não foi possível salvar a avaliação. Tente novamente antes de sair da tela.",
        );
      }
    })();
  }, [ambiente, posExercicio, preExercicio, resultado, usuario?.id]);

  function irParaHistorico() {
    navigation.navigate("MainTabs", {
      screen: "HistoricoTab",
    });
  }

  const recomendacao = resultado.recomendacao;

  return (
    <View style={s.root}>
      <Header titulo="DeltaH" />

      <ScrollView
        contentContainerStyle={[
          s.scroll,
          { paddingBottom: Math.max(insets.bottom, 16) + 90 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.container}>
          <Text style={s.sectionTitle}>Resultado da Avaliação</Text>
          <Text style={s.sectionSubtitle}>
            Resumo da sessão e recomendações práticas de hidratação.
          </Text>

          <LinearGradient
            colors={["#8B0000", "#C8000A", "#D63031"]}
            locations={[0, 0.35, 1]}
            style={s.card}
          >
            <View style={s.metricRow}>
              <Text style={s.metricLabel}>Taxa de sudorese</Text>
              <Text style={s.metricValor}>{resultado.taxaSudorese} ml/h</Text>
            </View>

            <View style={s.metricRow}>
              <Text style={s.metricLabel}>Perda de massa</Text>
              <Text style={s.metricValor}>{resultado.perdaHidricaPercentual}%</Text>
            </View>

            {typeof resultado.perdaHidricaAjustada === "number" && (
              <View style={s.metricRow}>
                <Text style={s.metricLabel}>Perda ajustada</Text>
                <Text style={s.metricValor}>{resultado.perdaHidricaAjustada} L</Text>
              </View>
            )}

            <View style={s.metricRow}>
              <Text style={s.metricLabel}>Classificação</Text>
              <View
                style={[
                  s.badge,
                  {
                    backgroundColor: CORES_CLASSIFICACAO[resultado.classificacaoPerda],
                  },
                ]}
              >
                <Text style={s.badgeText}>
                  {LABELS_CLASSIFICACAO[resultado.classificacaoPerda]}
                </Text>
              </View>
            </View>

            <View style={s.metricRow}>
              <Text style={s.metricLabel}>Balanço hídrico</Text>
              <Text style={s.metricValor}>
                {resultado.balanco > 0 ? "+" : ""}
                {resultado.balanco} ml
              </Text>
            </View>

            <View style={[s.metricRow, s.destaque]}>
              <Text style={s.metricLabel}>Reposição recomendada</Text>
              <Text style={s.metricValorDestaque}>
                {resultado.reposicaoRecomendada} ml
              </Text>
            </View>

            {recomendacao && (
              <View style={s.box}>
                <Text style={s.boxTitulo}>Recomendação prática</Text>

                <Text style={s.boxTexto}>
                  Meta sugerida: {recomendacao.ingestaoAlvoMinMlHora}–
                  {recomendacao.ingestaoAlvoMaxMlHora} ml/h
                </Text>

                <Text style={s.boxTexto}>
                  Fracionamento: {recomendacao.volumePorIntervaloMin}–
                  {recomendacao.volumePorIntervaloMax} ml a cada{" "}
                  {recomendacao.intervaloMinutos} min
                </Text>
              </View>
            )}

            {ambiente && (
              <View style={s.box}>
                <Text style={s.boxTitulo}>Ambiente da sessão</Text>

                <Text style={s.boxTexto}>
                  • {ambiente.cidade}: {ambiente.temperatura}°C, umidade{" "}
                  {ambiente.umidade}%
                </Text>

                {typeof ambiente.sensacaoTermica === "number" && (
                  <Text style={s.boxTexto}>
                    • Sensação térmica: {ambiente.sensacaoTermica}°C
                  </Text>
                )}

                {typeof ambiente.vento === "number" && (
                  <Text style={s.boxTexto}>• Vento: {ambiente.vento} km/h</Text>
                )}

                {ambiente.exposicaoSolar && (
                  <Text style={s.boxTexto}>
                    • Exposição solar: {ambiente.exposicaoSolar}
                  </Text>
                )}
              </View>
            )}

            {resultado.alertas.length > 0 && (
              <View style={s.box}>
                <Text style={s.boxTitulo}>Alertas</Text>

                {resultado.alertas.map((alerta: string, i: number) => (
                  <Text key={i} style={s.boxTexto}>
                    • {alerta}
                  </Text>
                ))}
              </View>
            )}

            {mensagemSync ? (
              <View style={s.syncBox}>
                <Text style={s.syncText}>{mensagemSync}</Text>
              </View>
            ) : null}

            <View style={s.botoes}>
              <TouchableOpacity
                style={s.btnSecundario}
                onPress={() => navigation.popToTop()}
              >
                <Text style={s.btnSecundarioText}>Nova Avaliação</Text>
              </TouchableOpacity>

              <TouchableOpacity style={s.btnPrimario} onPress={irParaHistorico}>
                <Text style={s.btnPrimarioText}>Ver Histórico</Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingHorizontal: spacing.md, paddingTop: spacing.md },
  container: {
    width: "100%",
    maxWidth: Platform.OS === "web" ? 980 : 560,
    alignSelf: "center",
  },
  sectionTitle: {
    color: colors.primary,
    fontWeight: "800",
    fontSize: fontSize.xl,
    marginBottom: spacing.xs,
  },
  sectionSubtitle: {
    color: "#6B6B6B",
    fontSize: fontSize.sm,
    marginBottom: spacing.md,
  },
  card: {
    width: "100%",
    borderRadius: radius.lg,
    padding: spacing.md,
    paddingBottom: spacing.lg,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    overflow: "hidden",
  },
  metricRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.15)",
    gap: spacing.sm,
  },
  metricLabel: {
    color: "rgba(255,255,255,0.9)",
    fontSize: fontSize.md,
    flex: 1,
    fontWeight: "700",
  },
  metricValor: {
    color: colors.white,
    fontSize: fontSize.lg,
    fontWeight: "800",
    textAlign: "right",
  },
  destaque: {
    borderBottomWidth: 0,
    marginTop: spacing.xs,
  },
  metricValorDestaque: {
    color: colors.white,
    fontSize: fontSize.xl,
    fontWeight: "800",
    textAlign: "right",
  },
  badge: {
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  badgeText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: fontSize.xs,
  },
  box: {
    marginTop: spacing.md,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderRadius: radius.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  boxTitulo: {
    color: colors.white,
    fontWeight: "800",
    marginBottom: spacing.xs,
    fontSize: fontSize.sm,
  },
  boxTexto: {
    color: "rgba(255,255,255,0.96)",
    fontSize: fontSize.sm,
    lineHeight: 19,
    marginBottom: 3,
  },
  syncBox: {
    marginTop: spacing.md,
    backgroundColor: "rgba(255,255,255,0.16)",
    borderRadius: radius.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
  },
  syncText: {
    color: colors.white,
    fontSize: fontSize.sm,
    fontWeight: "700",
  },
  botoes: {
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "flex-end",
    marginTop: spacing.lg,
  },
  btnSecundario: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.7)",
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  btnSecundarioText: {
    color: colors.white,
    fontWeight: "700",
    fontSize: fontSize.sm,
  },
  btnPrimario: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.9)",
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: "rgba(255,255,255,0.24)",
  },
  btnPrimarioText: {
    color: colors.white,
    fontWeight: "800",
    fontSize: fontSize.sm,
  },
});
