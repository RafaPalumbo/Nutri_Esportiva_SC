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

const MODALIDADES = [
  "Aeróbico",
  "Musculação",
  "Corrida",
  "Futebol",
  "Ciclismo",
  "Outro",
];

const INTENSIDADES = ["Leve", "Moderada", "Alta"];

const VESTIMENTAS = [
  "Roupa leve",
  "Roupa pesada",
  "Equipamento extra",
  "Outro",
];

export default function PesoEstadoBasal({ navigation }: any) {
  const insets = useSafeAreaInsets();

  const [massa, setMassa] = useState("");
  const [corSelecionada, setCorSelecionada] = useState<number | null>(null);
  const [sede, setSede] = useState(0);
  const [historicoHidratacao, setHistoricoHidratacao] = useState("");
  const [sintomasSelecionados, setSintomasSelecionados] = useState<string[]>([]);
  const [outro, setOutro] = useState("");
  const [ambiente, setAmbiente] = useState<DadosAmbiente | null>(null);

  const [modalidade, setModalidade] = useState("");
  const [modalidadeOutro, setModalidadeOutro] = useState("");
  const [duracaoPrevista, setDuracaoPrevista] = useState("");
  const [intensidadePercebida, setIntensidadePercebida] = useState("");
  const [vestimenta, setVestimenta] = useState("");
  const [vestimentaOutro, setVestimentaOutro] = useState("");
  const [equipamento, setEquipamento] = useState("");
  const [observacoes, setObservacoes] = useState("");

  const [bexigaEsvaziada, setBexigaEsvaziada] = useState(false);
  const [mesmaBalanca, setMesmaBalanca] = useState(false);
  const [superficieNivelada, setSuperficieNivelada] = useState(false);
  const [vestimentaPadronizada, setVestimentaPadronizada] = useState(false);

  const toggleSintoma = (sintoma: string) => {
    setSintomasSelecionados((prev) =>
      prev.includes(sintoma)
        ? prev.filter((s) => s !== sintoma)
        : [...prev, sintoma],
    );
  };

  function handleAvancar() {
    if (!massa || corSelecionada === null || !modalidade || !duracaoPrevista) {
      return;
    }

    const sintomasFinais =
      sintomasSelecionados.includes("Outro") && outro.trim()
        ? [...sintomasSelecionados.filter((s) => s !== "Outro"), outro.trim()]
        : sintomasSelecionados.filter((s) => s !== "Outro");

    const modalidadeFinal =
      modalidade === "Outro" && modalidadeOutro.trim()
        ? modalidadeOutro.trim()
        : modalidade;

    const vestimentaFinal =
      vestimenta === "Outro" && vestimentaOutro.trim()
        ? vestimentaOutro.trim()
        : vestimenta;

    const checklistPadronizacao = {
      bexigaEsvaziada,
      mesmaBalanca,
      superficieNivelada,
      vestimentaPadronizada,
    };

    const pesadoCorretamente =
      bexigaEsvaziada &&
      mesmaBalanca &&
      superficieNivelada &&
      vestimentaPadronizada;

    navigation.navigate("DadosPosExercicio", {
      preExercicio: {
        massaCorporal: parseFloat(massa),
        corUrina: corSelecionada,
        sede,
        historicoHidratacao,
        sintomas: sintomasFinais,
        pesadoCorretamente,
        modalidade: modalidadeFinal,
        duracaoPrevista: parseFloat(duracaoPrevista),
        intensidadePercebida,
        vestimenta: vestimentaFinal,
        equipamento,
        checklistPadronizacao,
        observacoes,
      },
      ambiente,
    });
  }

  const podeAvancar = Boolean(
    massa && corSelecionada !== null && modalidade && duracaoPrevista,
  );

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

            <Text style={s.label}>Modalidade / tipo de sessão *</Text>
            <View style={s.optionRow}>
              {MODALIDADES.map((item) => (
                <TouchableOpacity
                  key={item}
                  style={[
                    s.optionChip,
                    modalidade === item && s.optionChipActive,
                  ]}
                  onPress={() => setModalidade(item)}
                >
                  <Text
                    style={[
                      s.optionChipText,
                      modalidade === item && s.optionChipTextActive,
                    ]}
                  >
                    {item}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {modalidade === "Outro" && (
              <TextInput
                style={s.input}
                placeholder="Descreva a modalidade"
                placeholderTextColor="#888"
                value={modalidadeOutro}
                onChangeText={setModalidadeOutro}
              />
            )}

            <Text style={s.label}>Duração prevista da sessão (min) *</Text>
            <TextInput
              style={s.input}
              placeholder="Ex.: 60"
              placeholderTextColor="#888"
              keyboardType="numeric"
              value={duracaoPrevista}
              onChangeText={(t) => setDuracaoPrevista(t.replace(",", "."))}
            />

            <Text style={s.label}>Intensidade percebida</Text>
            <View style={s.optionRow}>
              {INTENSIDADES.map((item) => (
                <TouchableOpacity
                  key={item}
                  style={[
                    s.optionChip,
                    intensidadePercebida === item && s.optionChipActive,
                  ]}
                  onPress={() => setIntensidadePercebida(item)}
                >
                  <Text
                    style={[
                      s.optionChipText,
                      intensidadePercebida === item && s.optionChipTextActive,
                    ]}
                  >
                    {item}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={s.label}>Vestimenta</Text>
            <View style={s.optionRow}>
              {VESTIMENTAS.map((item) => (
                <TouchableOpacity
                  key={item}
                  style={[
                    s.optionChip,
                    vestimenta === item && s.optionChipActive,
                  ]}
                  onPress={() => setVestimenta(item)}
                >
                  <Text
                    style={[
                      s.optionChipText,
                      vestimenta === item && s.optionChipTextActive,
                    ]}
                  >
                    {item}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {vestimenta === "Outro" && (
              <TextInput
                style={s.input}
                placeholder="Descreva a vestimenta"
                placeholderTextColor="#888"
                value={vestimentaOutro}
                onChangeText={setVestimentaOutro}
              />
            )}

            <Text style={s.label}>Equipamento utilizado</Text>
            <TextInput
              style={s.input}
              placeholder="Ex.: colete, capacete, mochila, kimono..."
              placeholderTextColor="#888"
              value={equipamento}
              onChangeText={setEquipamento}
            />

            <Text style={s.label}>Massa corporal pré-exercício (kg) *</Text>
            <TextInput
              style={s.input}
              placeholder="Ex.: 75,5"
              placeholderTextColor="#888"
              keyboardType="numeric"
              value={massa}
              onChangeText={(t) => setMassa(t.replace(",", "."))}
            />

            <Text style={s.label}>Checklist de padronização</Text>

            <CheckItem
              label="Bexiga esvaziada antes da pesagem"
              checked={bexigaEsvaziada}
              onPress={() => setBexigaEsvaziada(!bexigaEsvaziada)}
              textColor={colors.white}
            />

            <CheckItem
              label="Mesma balança utilizada"
              checked={mesmaBalanca}
              onPress={() => setMesmaBalanca(!mesmaBalanca)}
              textColor={colors.white}
            />

            <CheckItem
              label="Superfície nivelada"
              checked={superficieNivelada}
              onPress={() => setSuperficieNivelada(!superficieNivelada)}
              textColor={colors.white}
            />

            <CheckItem
              label="Mesma vestimenta ou vestimenta padronizada"
              checked={vestimentaPadronizada}
              onPress={() => setVestimentaPadronizada(!vestimentaPadronizada)}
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

            <Text style={s.label}>Observações pré-sessão</Text>
            <TextInput
              style={[s.input, s.textArea]}
              placeholder="Ex.: treino em jejum, sono ruim, sensação de cansaço..."
              placeholderTextColor="#888"
              value={observacoes}
              onChangeText={setObservacoes}
              multiline
              textAlignVertical="top"
            />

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
  textArea: {
    minHeight: 88,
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
  coresRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  corBox: {
    width: 100,
    height: 28,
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