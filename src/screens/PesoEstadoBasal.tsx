import React, { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Text,
  View,
  TextInput,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Header from "../components/Header";
import CheckItem from "../components/CheckItem";
import { colors, spacing, radius, fontSize } from "../theme";
import ClimaWidget from "../components/ClimaWidget";
import { DadosAmbiente } from "../types";

const SINTOMAS = ["Náusea", "Fadiga", "Tontura", "Outro"];

export default function PesoEstadoBasal({ navigation }: any) {
  const insets = useSafeAreaInsets();

  const [massa, setMassa] = useState("");
  const [pesadoCorretamente, setPesadoCorretamente] = useState(false);
  const [corSelecionada, setCorSelecionada] = useState<number | null>(null);
  const [sede, setSede] = useState(0);
  const [historicoHidratacao, setHistoricoHidratacao] = useState("");
  const [sintomasSelecionados, setSintomasSelecionados] = useState<string[]>([]);
  const [outro, setOutro] = useState("");
  const [ambiente, setAmbiente] = useState<DadosAmbiente | null>(null);

  const toggleSintoma = (sintoma: string) => {
    setSintomasSelecionados((prev) =>
      prev.includes(sintoma) ? prev.filter((s) => s !== sintoma) : [...prev, sintoma],
    );
  };

  function handleAvancar() {
    if (!massa || corSelecionada === null) return;

    const sintomasFinais =
      sintomasSelecionados.includes("Outro") && outro.trim()
        ? [...sintomasSelecionados.filter((s) => s !== "Outro"), outro.trim()]
        : sintomasSelecionados.filter((s) => s !== "Outro");

    navigation.navigate("DadosPosExercicio", {
      preExercicio: {
        massaCorporal: parseFloat(massa),
        corUrina: corSelecionada,
        sede,
        historicoHidratacao,
        sintomas: sintomasFinais,
        pesadoCorretamente,
      },
      ambiente,
    });
  }

  const podeAvancar = Boolean(massa && corSelecionada !== null);

  return (
    <SafeAreaView style={s.root} edges={["left", "right"]}>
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
          <Text style={s.sectionTitle}>Peso e Estado Basal</Text>
          <Text style={s.sectionSubtitle}>
            Preencha os dados pré-exercício para iniciar a avaliação.
          </Text>

          <LinearGradient
            colors={["#8B0000", "#C8000A", "#D63031"]}
            locations={[0, 0.35, 1]}
            style={s.card}
          >
            <View style={s.climaWrapper}>
              <ClimaWidget onClimaCarregado={(dados) => setAmbiente(dados)} />
            </View>

            <Text style={s.label}>Massa corporal pré-exercício (kg) *</Text>
            <TextInput
              style={s.input}
              placeholder="Ex.: 75,5"
              placeholderTextColor="#888"
              keyboardType="numeric"
              value={massa}
              onChangeText={(t) => setMassa(t.replace(",", "."))}
            />

            <CheckItem
              label="Foi pesado com bexiga vazia e roupa padrão? *"
              checked={pesadoCorretamente}
              onPress={() => setPesadoCorretamente(!pesadoCorretamente)}
              textColor={colors.white}
            />

            <Text style={s.label}>Cor da urina (aprox.) *</Text>
            <View style={s.coresRow}>
              {colors.urina.map((cor, index) => (
                <TouchableOpacity
                  key={index}
                  onPress={() => setCorSelecionada(index + 1)}
                  style={[
                    s.corBox,
                    { backgroundColor: cor },
                    corSelecionada === index + 1 && s.corBoxSelected,
                  ]}
                />
              ))}
            </View>

            <Text style={s.label}>Nível de sede *</Text>
            <View style={s.sedeWrapper}>
              <Text style={s.sedeText}>Pouca</Text>
              <View style={s.track}>
                {[0, 1, 2, 3, 4].map((v) => (
                  <TouchableOpacity
                    key={v}
                    onPress={() => setSede(v)}
                    style={[s.dot, sede === v && s.dotActive]}
                  />
                ))}
              </View>
              <Text style={s.sedeText}>Muita</Text>
            </View>

            <Text style={s.label}>Histórico recente de hidratação</Text>
            <TextInput
              style={s.input}
              placeholder="Ex.: 0,5L nas últimas 2 horas"
              placeholderTextColor="#888"
              value={historicoHidratacao}
              onChangeText={setHistoricoHidratacao}
            />

            <Text style={s.label}>Sintomas</Text>
            {SINTOMAS.map((sintoma) => (
              <CheckItem
                key={sintoma}
                label={sintoma}
                checked={sintomasSelecionados.includes(sintoma)}
                onPress={() => toggleSintoma(sintoma)}
                textColor={colors.white}
              />
            ))}

            {sintomasSelecionados.includes("Outro") && (
              <TextInput
                style={[s.input, { marginTop: spacing.xs }]}
                placeholder="Descreva o sintoma"
                placeholderTextColor="#888"
                value={outro}
                onChangeText={setOutro}
              />
            )}

            <TouchableOpacity
              style={[s.avancar, !podeAvancar && s.avancarDisabled]}
              onPress={handleAvancar}
              disabled={!podeAvancar}
            >
              <Text style={s.avancarText}>Avançar &gt;&gt;</Text>
            </TouchableOpacity>
          </LinearGradient>
        </View>
      </ScrollView>
    </SafeAreaView>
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
  climaWrapper: {
    width: "100%",
    alignSelf: "stretch",
    marginBottom: spacing.sm,
    overflow: "hidden",
    borderRadius: radius.md,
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
  coresRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  corBox: {
    width: 52,
    height: 52,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.12)",
  },
  corBoxSelected: {
    borderWidth: 3,
    borderColor: colors.white,
  },
  sedeWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  sedeText: {
    color: colors.white,
    fontSize: fontSize.md,
    fontWeight: "700",
  },
  track: {
    flex: 1,
    minHeight: 36,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.25)",
    borderRadius: 20,
    paddingHorizontal: spacing.xs,
  },
  dot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.45)",
  },
  dotActive: { backgroundColor: colors.white },
  avancar: {
    alignSelf: "flex-end",
    marginTop: spacing.lg,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.55)",
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  avancarDisabled: { opacity: 0.5 },
  avancarText: {
    color: colors.white,
    fontWeight: "800",
    fontSize: fontSize.md,
  },
});