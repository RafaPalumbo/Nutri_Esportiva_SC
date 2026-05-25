import React, { useCallback, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import {
  ActivityIndicator,
  Alert,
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
import { listarAtletasDaEquipe } from "../services/equipeAtletas";
import { buscarEquipePorId } from "../services/equipes";
import { colors, fontSize, radius, spacing } from "../theme";
import type { EquipeApp, EquipeAtletaApp } from "../types";

type Props = NativeStackScreenProps<RootStackParamList, "DetalheEquipe">;

const statusLabel: Record<EquipeAtletaApp["status"], string> = {
  pendente: "Pendente",
  ativo: "Ativo",
  recusado: "Recusado",
  removido: "Removido",
};

export default function DetalheEquipe({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { equipeId } = route.params;
  const [equipe, setEquipe] = useState<EquipeApp | null>(null);
  const [atletas, setAtletas] = useState<EquipeAtletaApp[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregarDetalhe = useCallback(async () => {
    setCarregando(true);
    setErro(null);

    try {
      const [equipeEncontrada, vinculos] = await Promise.all([
        buscarEquipePorId(equipeId),
        listarAtletasDaEquipe(equipeId),
      ]);

      setEquipe(equipeEncontrada);
      setAtletas(vinculos);
    } catch (e) {
      setErro(
        e instanceof Error
          ? e.message
          : "Não foi possível carregar esta equipe agora.",
      );
    } finally {
      setCarregando(false);
    }
  }, [equipeId]);

  useFocusEffect(
    useCallback(() => {
      carregarDetalhe();
    }, [carregarDetalhe]),
  );

  function avisarEmBreve() {
    Alert.alert(
      "Em breve",
      "A inclusão de atletas pela tela ficará disponível em uma próxima etapa.",
    );
  }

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

              <View style={s.sectionHeader}>
                <Text style={s.sectionTitulo}>Atletas</Text>
                <TouchableOpacity
                  style={s.btnSecundario}
                  onPress={avisarEmBreve}
                  activeOpacity={0.86}
                >
                  <Ionicons name="add" size={18} color={colors.primary} />
                  <Text style={s.btnSecundarioText}>Adicionar por código</Text>
                </TouchableOpacity>
              </View>

              {atletas.length === 0 ? (
                <View style={s.estadoCard}>
                  <Text style={s.estadoTitulo}>
                    Nenhum atleta vinculado a esta equipe ainda.
                  </Text>
                </View>
              ) : (
                atletas.map((vinculo) => (
                  <View key={vinculo.id} style={s.atletaCard}>
                    <View style={s.atletaInfo}>
                      <Text style={s.atletaNome}>Atleta</Text>
                      <Text style={s.atletaId}>{vinculo.atletaUserId}</Text>
                    </View>
                    <View style={s.statusBadge}>
                      <Text style={s.statusText}>{statusLabel[vinculo.status]}</Text>
                    </View>
                  </View>
                ))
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
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 5,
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
