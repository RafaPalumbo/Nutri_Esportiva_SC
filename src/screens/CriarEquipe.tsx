import React, { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import Header from "../components/Header";
import type { RootStackParamList } from "../navigation";
import { criarEquipe } from "../services/equipes";
import { colors, fontSize, radius, spacing } from "../theme";
import { mostrarMensagemWebOuMobile } from "../utils/feedback";

type Props = NativeStackScreenProps<RootStackParamList, "CriarEquipe">;

export default function CriarEquipe({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [salvando, setSalvando] = useState(false);

  async function salvarEquipe() {
    if (salvando) return;

    if (!nome.trim()) {
      mostrarMensagemWebOuMobile("Nome obrigatório", "Informe o nome da equipe.");
      return;
    }

    setSalvando(true);

    try {
      const equipe = await criarEquipe({
        nome,
        descricao,
      });

      mostrarMensagemWebOuMobile(
        "Equipe criada",
        "Sua equipe foi criada com sucesso.",
        () => navigation.replace("DetalheEquipe", { equipeId: equipe.id }),
      );
    } catch (e) {
      mostrarMensagemWebOuMobile(
        "Erro ao criar equipe",
        e instanceof Error ? e.message : "Não foi possível criar a equipe agora.",
      );
    } finally {
      setSalvando(false);
    }
  }

  return (
    <SafeAreaView style={s.root} edges={["left", "right"]}>
      <Header titulo="Criar equipe" />

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          s.scroll,
          { paddingBottom: Math.max(insets.bottom, 20) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.container}>
          <Text style={s.titulo}>Criar equipe</Text>
          <Text style={s.subtitulo}>
            Cadastre uma equipe para organizar atletas vinculados.
          </Text>

          <View style={s.card}>
            <Text style={s.label}>Nome da equipe</Text>
            <TextInput
              style={s.input}
              placeholder="Ex.: Sub-20 feminino"
              placeholderTextColor="#999"
              value={nome}
              onChangeText={setNome}
              editable={!salvando}
            />

            <Text style={s.label}>Descrição opcional</Text>
            <TextInput
              style={[s.input, s.textArea]}
              placeholder="Ex.: Grupo acompanhado na temporada atual"
              placeholderTextColor="#999"
              value={descricao}
              onChangeText={setDescricao}
              editable={!salvando}
              multiline
              textAlignVertical="top"
            />

            <TouchableOpacity
              style={[s.btnPrimario, salvando && s.btnDesabilitado]}
              onPress={salvarEquipe}
              activeOpacity={0.86}
              disabled={salvando}
            >
              {salvando ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <>
                  <Ionicons name="checkmark" size={20} color={colors.white} />
                  <Text style={s.btnPrimarioText}>Criar equipe</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          <View style={s.voltarContainer}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={s.botaoVoltar}
              activeOpacity={0.85}
              disabled={salvando}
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
  label: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "800",
    marginBottom: spacing.xs,
  },
  input: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    color: colors.text,
    fontSize: fontSize.md,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  textArea: {
    minHeight: 110,
  },
  btnPrimario: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: spacing.xs,
  },
  btnDesabilitado: {
    opacity: 0.68,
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
