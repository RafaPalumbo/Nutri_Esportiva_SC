import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { RootStackParamList } from "../navigation";
import Header from "../components/Header";
import CheckItem from "../components/CheckItem";
import { colors, fontSize, radius, spacing } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "DadosPosExercicio">;

const SINTOMAS_POS = [
  "Náusea",
  "Fadiga excessiva",
  "Tontura",
  "Cãibras",
  "Dor de cabeça",
];

const TOLERANCIAS = [
  "Boa",
  "Desconforto",
  "Náusea",
  "Estufamento",
  "Outro",
];

export default function DadosPosExercicio({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();

  const [massaPos, setMassaPos] = useState("");
  const [volumeIngerido, setVolumeIngerido] = useState("");
  const [volumeUrinario, setVolumeUrinario] = useState("");
  const [duracao, setDuracao] = useState("");
  const [sintomasSelecionados, setSintomasSelecionados] = useState<string[]>([]);
  const [roupaEncharcada, setRoupaEncharcada] = useState(false);
  const [trocaVestimenta, setTrocaVestimenta] = useState(false);
  const [toleranciaPlano, setToleranciaPlano] = useState("");
  const [toleranciaOutro, setToleranciaOutro] = useState("");
  const [observacoes, setObservacoes] = useState("");

  const toggleSintoma = (sintoma: string) => {
    setSintomasSelecionados((prev) =>
      prev.includes(sintoma)
        ? prev.filter((s) => s !== sintoma)
        : [...prev, sintoma],
    );
  };

  function handleAvancar() {
    if (!massaPos || !volumeIngerido || !duracao) return;

    const toleranciaFinal =
      toleranciaPlano === "Outro" && toleranciaOutro.trim()
        ? toleranciaOutro.trim()
        : toleranciaPlano;

    navigation.navigate("Resultado", {
      preExercicio: route.params.preExercicio,
      ambiente: route.params.ambiente,
      posExercicio: {
        massaCorporal: parseFloat(massaPos),
        volumeIngerido: parseFloat(volumeIngerido),
        volumeUrinario: volumeUrinario ? parseFloat(volumeUrinario) : 0,
        duracaoExercicio: parseFloat(duracao),
        sintomas: sintomasSelecionados,
        roupaEncharcada,
        trocaVestimenta,
        toleranciaPlano: toleranciaFinal,
        observacoes,
      },
    });
  }

  const podeAvancar = Boolean(massaPos && volumeIngerido && duracao);

  return (
    <View style={s.root}>
      <Header titulo="DeltaH" />

      <ScrollView
        contentContainerStyle={[
          s.scroll,
          { paddingBottom: Math.max(insets.bottom, 16) + 90 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.container}>
          <Text style={s.sectionTitle}>Dados Pós-Exercício</Text>
          <Text style={s.sectionSubtitle}>
            Informe os dados ao final da sessão para calcular o resultado.
          </Text>

          <LinearGradient
            colors={["#8B0000", "#C8000A", "#D63031"]}
            locations={[0, 0.35, 1]}
            style={s.card}
          >
            <Text style={s.label}>Massa corporal pós-exercício (kg) *</Text>
            <TextInput
              style={s.input}
              placeholder="Ex.: 74,5"
              placeholderTextColor="#888"
              keyboardType="numeric"
              value={massaPos}
              onChangeText={(t) => setMassaPos(t.replace(",", "."))}
            />

            <Text style={s.label}>Volume ingerido durante treino (ml) *</Text>
            <TextInput
              style={s.input}
              placeholder="Ex.: 500"
              placeholderTextColor="#888"
              keyboardType="numeric"
              value={volumeIngerido}
              onChangeText={(t) => setVolumeIngerido(t.replace(",", "."))}
            />

            <Text style={s.label}>Volume urinário durante a sessão (ml)</Text>
            <TextInput
              style={s.input}
              placeholder="Ex.: 200"
              placeholderTextColor="#888"
              keyboardType="numeric"
              value={volumeUrinario}
              onChangeText={(t) => setVolumeUrinario(t.replace(",", "."))}
            />

            <Text style={s.label}>Duração real do exercício (min) *</Text>
            <TextInput
              style={s.input}
              placeholder="Ex.: 60"
              placeholderTextColor="#888"
              keyboardType="numeric"
              value={duracao}
              onChangeText={(t) => setDuracao(t.replace(",", "."))}
            />

            <CheckItem
              label="Roupa muito encharcada?"
              checked={roupaEncharcada}
              onPress={() => setRoupaEncharcada(!roupaEncharcada)}
              textColor={colors.white}
            />

            <CheckItem
              label="Houve troca de vestimenta durante ou após a sessão?"
              checked={trocaVestimenta}
              onPress={() => setTrocaVestimenta(!trocaVestimenta)}
              textColor={colors.white}
            />

            <Text style={s.infoTexto}>
              Roupas muito encharcadas ou troca de vestimenta podem aumentar o
              erro da medida. Interprete o resultado com cautela.
            </Text>

            <Text style={s.label}>Tolerância ao plano hídrico</Text>
            <View style={s.optionRow}>
              {TOLERANCIAS.map((item) => (
                <TouchableOpacity
                  key={item}
                  style={[
                    s.optionChip,
                    toleranciaPlano === item && s.optionChipActive,
                  ]}
                  onPress={() => setToleranciaPlano(item)}
                >
                  <Text
                    style={[
                      s.optionChipText,
                      toleranciaPlano === item && s.optionChipTextActive,
                    ]}
                  >
                    {item}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {toleranciaPlano === "Outro" && (
              <TextInput
                style={s.input}
                placeholder="Descreva a tolerância"
                placeholderTextColor="#888"
                value={toleranciaOutro}
                onChangeText={setToleranciaOutro}
              />
            )}

            <Text style={s.label}>Sintomas pós-exercício</Text>
            {SINTOMAS_POS.map((sintoma) => (
              <CheckItem
                key={sintoma}
                label={sintoma}
                checked={sintomasSelecionados.includes(sintoma)}
                onPress={() => toggleSintoma(sintoma)}
                textColor={colors.white}
              />
            ))}

            <Text style={s.label}>Observações pós-sessão</Text>
            <TextInput
              style={[s.input, s.textArea]}
              placeholder="Ex.: desconforto gastrointestinal, fadiga, dificuldade para seguir o plano..."
              placeholderTextColor="#888"
              value={observacoes}
              onChangeText={setObservacoes}
              multiline
              textAlignVertical="top"
            />

            <View style={s.botoes}>
              <TouchableOpacity
                style={s.btnSecundario}
                onPress={() => navigation.goBack()}
              >
                <Text style={s.btnSecundarioText}>&lt;&lt; Voltar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[s.btnPrimario, !podeAvancar && s.btnPrimarioDisabled]}
                onPress={handleAvancar}
                disabled={!podeAvancar}
              >
                <Text style={s.btnPrimarioText}>Avançar &gt;&gt;</Text>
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
  label: {
    color: colors.white,
    fontWeight: "700",
    fontSize: fontSize.sm,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  input: {
    backgroundColor: colors.white,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: Platform.OS === "ios" ? 12 : 10,
    fontSize: fontSize.md,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  textArea: {
    minHeight: 88,
  },
  infoTexto: {
    color: "rgba(255,255,255,0.86)",
    fontSize: fontSize.xs,
    lineHeight: 17,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  optionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  optionChip: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.55)",
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  optionChipActive: {
    backgroundColor: colors.white,
    borderColor: colors.white,
  },
  optionChipText: {
    color: colors.white,
    fontSize: fontSize.sm,
    fontWeight: "700",
  },
  optionChipTextActive: {
    color: colors.primary,
  },
  botoes: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  btnSecundario: {
    flex: 1,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.65)",
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    backgroundColor: "rgba(255,255,255,0.08)",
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
    borderColor: "rgba(255,255,255,0.85)",
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
  },
  btnPrimarioDisabled: {
    opacity: 0.45,
  },
  btnPrimarioText: {
    color: colors.white,
    fontWeight: "800",
    fontSize: fontSize.md,
  },
});