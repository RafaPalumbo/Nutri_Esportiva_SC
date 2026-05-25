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
import { listarEquipesDoAtleta, listarMinhasEquipes } from "../services/equipes";
import { buscarMeuPerfil } from "../services/perfis";
import { colors, fontSize, radius, spacing } from "../theme";
import type { EquipeApp, PerfilApp } from "../types";

type Props = NativeStackScreenProps<RootStackParamList, "Equipes">;

function resolverModo(
  perfil: PerfilApp | null,
  modoParam?: "atleta" | "profissional",
) {
  if (!perfil) return "atleta";
  if (perfil.tipoPerfil === "atleta") return "atleta";
  if (perfil.tipoPerfil === "profissional") return "profissional";
  return modoParam ?? "profissional";
}

export default function Equipes({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const [equipes, setEquipes] = useState<EquipeApp[]>([]);
  const [perfil, setPerfil] = useState<PerfilApp | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregarEquipes = useCallback(async () => {
    setCarregando(true);
    setErro(null);

    try {
      const meuPerfil = await buscarMeuPerfil();
      const modoAtual = resolverModo(meuPerfil, route.params?.modo);
      const minhasEquipes =
        modoAtual === "atleta"
          ? await listarEquipesDoAtleta()
          : await listarMinhasEquipes();

      setPerfil(meuPerfil);
      setEquipes(minhasEquipes);
    } catch (e) {
      setErro(
        e instanceof Error
          ? e.message
          : "Não foi possível carregar suas equipes agora.",
      );
    } finally {
      setCarregando(false);
    }
  }, [route.params?.modo]);

  useFocusEffect(
    useCallback(() => {
      carregarEquipes();
    }, [carregarEquipes]),
  );

  const modo = resolverModo(perfil, route.params?.modo);
  const isModoAtleta = modo === "atleta";
  const titulo = isModoAtleta ? "Equipes em que participo" : "Minhas equipes";
  const subtitulo = isModoAtleta
    ? "Acompanhe equipes às quais seu perfil está vinculado."
    : "Crie e acesse equipes profissionais.";
  const mensagemVazio = isModoAtleta
    ? "Você ainda não participa de nenhuma equipe."
    : "Você ainda não criou nenhuma equipe.";

  return (
    <SafeAreaView style={s.root} edges={["left", "right"]}>
      <Header titulo={titulo} />

      <ScrollView
        contentContainerStyle={[
          s.scroll,
          { paddingBottom: Math.max(insets.bottom, 20) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.container}>
          <View style={s.topo}>
            <View style={s.topoTexto}>
              <Text style={s.titulo}>{titulo}</Text>
              <Text style={s.subtitulo}>{subtitulo}</Text>
            </View>
            {!isModoAtleta ? (
              <TouchableOpacity
                style={s.btnCriar}
                onPress={() => navigation.navigate("CriarEquipe")}
                activeOpacity={0.86}
              >
                <Ionicons name="add" size={20} color={colors.white} />
                <Text style={s.btnCriarText}>Criar equipe</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {carregando ? (
            <View style={s.estadoCard}>
              <ActivityIndicator color={colors.primary} />
              <Text style={s.estadoTexto}>Carregando equipes...</Text>
            </View>
          ) : erro ? (
            <View style={s.estadoCard}>
              <Text style={s.erroTexto}>{erro}</Text>
              <TouchableOpacity
                style={s.btnPrimario}
                onPress={carregarEquipes}
                activeOpacity={0.86}
              >
                <Text style={s.btnPrimarioText}>Tentar novamente</Text>
              </TouchableOpacity>
            </View>
          ) : equipes.length === 0 ? (
            <View style={s.estadoCard}>
              <Ionicons name="people-outline" size={34} color={colors.primary} />
              <Text style={s.estadoTitulo}>{mensagemVazio}</Text>
              {!isModoAtleta ? (
                <TouchableOpacity
                  style={s.btnPrimario}
                  onPress={() => navigation.navigate("CriarEquipe")}
                  activeOpacity={0.86}
                >
                  <Text style={s.btnPrimarioText}>Criar equipe</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : (
            equipes.map((equipe) => (
              <TouchableOpacity
                key={equipe.id}
                style={s.card}
                onPress={() =>
                  navigation.navigate("DetalheEquipe", {
                    equipeId: equipe.id,
                    modo,
                  })
                }
                activeOpacity={0.86}
              >
                <View style={s.cardHeader}>
                  <View style={s.iconBox}>
                    <Ionicons name="people-outline" size={22} color={colors.primary} />
                  </View>
                  <View style={s.cardTextoBox}>
                    <Text style={s.cardTitulo}>{equipe.nome}</Text>
                    {equipe.descricao ? (
                      <Text style={s.cardDescricao}>{equipe.descricao}</Text>
                    ) : null}
                  </View>
                  <Ionicons name="chevron-forward" size={22} color="#999" />
                </View>
              </TouchableOpacity>
            ))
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
    maxWidth: Platform.OS === "web" ? 760 : 560,
    alignSelf: "center",
  },
  topo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  topoTexto: {
    flex: 1,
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
  },
  btnCriar: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.xs,
  },
  btnCriarText: {
    color: colors.white,
    fontSize: fontSize.sm,
    fontWeight: "800",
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
