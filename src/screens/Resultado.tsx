import React, { useEffect, useMemo } from "react";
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

export default function Resultado({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const { preExercicio, posExercicio, ambiente } = route.params;
  const { usuario } = useAuth();

  const resultado = useMemo(
    () => calcularResultado(preExercicio, posExercicio),
    [preExercicio, posExercicio],
  );

  useEffect(() => {
    try {
      inserirAvaliacao({
        id: Date.now().toString(),
        atletaId: usuario?.id ?? "1",
        data: new Date().toISOString(),
        preExercicio,
        ambiente,
        posExercicio,
        resultado,
      });
    } catch (e) {
      console.error("erro ao salvar:", e);
    }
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
              <Text style={s.metricValor} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                {resultado.taxaSudorese} ml/h
              </Text>
            </View>

            <View style={s.metricRow}>
              <Text style={s.metricLabel}>Perda de massa</Text>
              <Text style={s.metricValor} numberOfLines={1}>
                {resultado.perdaHidricaPercentual}%
              </Text>
            </View>

            {typeof resultado.perdaHidricaAjustada === "number" && (
              <View style={s.metricRow}>
                <Text style={s.metricLabel}>Perda ajustada</Text>
                <Text style={s.metricValor} numberOfLines={1}>
                  {resultado.perdaHidricaAjustada} L
                </Text>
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
              <Text style={s.metricValor} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                {resultado.balanco > 0 ? "+" : ""}
                {resultado.balanco} ml
              </Text>
            </View>

            <View style={[s.metricRow, s.destaque]}>
              <Text style={s.metricLabel}>Reposição recomendada</Text>
              <Text
                style={s.metricValorDestaque}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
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
                  • {ambiente.cidade}: {ambiente.temperatura}°C, umidade {ambiente.umidade}%
                </Text>
                {typeof ambiente.sensacaoTermica === "number" && (
                  <Text style={s.boxTexto}>• Sensação térmica: {ambiente.sensacaoTermica}°C</Text>
                )}
                {typeof ambiente.vento === "number" && (
                  <Text style={s.boxTexto}>• Vento: {ambiente.vento} km/h</Text>
                )}
                {ambiente.exposicaoSolar && (
                  <Text style={s.boxTexto}>• Exposição solar: {ambiente.exposicaoSolar}</Text>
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

            <View style={s.botoes}>
              <TouchableOpacity style={s.btnSecundario} onPress={() => navigation.popToTop()}>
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
    maxWidth: "52%",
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
    maxWidth: "58%",
    color: colors.white,
    fontSize: 46,
    fontWeight: "800",
    textAlign: "right",
  },
  badge: {
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    maxWidth: "48%",
  },
  badgeText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: fontSize.sm,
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
    fontSize: fontSize.md,
  },
  boxTexto: {
    color: "rgba(255,255,255,0.96)",
    fontSize: fontSize.md,
    lineHeight: 24,
    marginBottom: 2,
  },
  botoes: {
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "space-between",
    marginTop: spacing.lg,
  },
  btnSecundario: {
    flex: 1,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.7)",
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
  },
  btnSecundarioText: {
    color: colors.white,
    fontWeight: "700",
    fontSize: fontSize.md,
  },
  btnPrimario: {
    flex: 1,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.9)",
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    backgroundColor: "rgba(255,255,255,0.24)",
    alignItems: "center",
  },
  btnPrimarioText: {
    color: colors.white,
    fontWeight: "800",
    fontSize: fontSize.md,
  },
});