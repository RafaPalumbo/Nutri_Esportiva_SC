import React from "react";
import { Ionicons } from "@expo/vector-icons";
import {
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
import { colors, fontSize, radius, spacing } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "AtletasEquipes">;

export default function AtletasEquipes({ navigation }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView style={s.root} edges={["left", "right"]}>
      <Header titulo="Atletas e Equipes" />

      <ScrollView
        contentContainerStyle={[
          s.scroll,
          { paddingBottom: Math.max(insets.bottom, 20) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.container}>
          <Text style={s.titulo}>Atletas e Equipes</Text>
          <Text style={s.subtitulo}>
            Organize vínculos entre atletas e profissionais em uma área dedicada.
          </Text>

          <View style={s.card}>
            <View style={s.cardHeader}>
              <View style={s.iconBox}>
                <Ionicons name="barcode-outline" size={24} color={colors.primary} />
              </View>
              <Text style={s.cardTitulo}>Meu código de atleta</Text>
            </View>
            <Text style={s.cardTexto}>
              Compartilhe seu código com um profissional para permitir vínculo com
              uma equipe.
            </Text>
            <TouchableOpacity
              style={s.btnPrimario}
              onPress={() => navigation.navigate("MeuCodigoAtleta")}
              activeOpacity={0.86}
            >
              <Text style={s.btnPrimarioText}>Ver meu código</Text>
            </TouchableOpacity>
          </View>

          <View style={s.card}>
            <View style={s.cardHeader}>
              <View style={s.iconBox}>
                <Ionicons name="people-outline" size={24} color={colors.primary} />
              </View>
              <Text style={s.cardTitulo}>Minhas equipes</Text>
            </View>
            <Text style={s.cardTexto}>Crie e gerencie equipes profissionais.</Text>
            <TouchableOpacity
              style={s.btnPrimario}
              onPress={() => navigation.navigate("Equipes")}
              activeOpacity={0.86}
            >
              <Text style={s.btnPrimarioText}>Abrir equipes</Text>
            </TouchableOpacity>
          </View>

          <View style={s.card}>
            <View style={s.cardHeader}>
              <View style={s.iconBox}>
                <Ionicons
                  name="mail-unread-outline"
                  size={24}
                  color={colors.primary}
                />
              </View>
              <Text style={s.cardTitulo}>Convites recebidos</Text>
            </View>
            <Text style={s.cardTexto}>
              Em breve, você poderá gerenciar convites recebidos por equipes.
            </Text>
            <View style={s.badge}>
              <Text style={s.badgeText}>Em breve</Text>
            </View>
          </View>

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
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 5,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFF4F4",
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitulo: {
    flex: 1,
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: "800",
  },
  cardTexto: {
    color: "#555",
    fontSize: fontSize.sm,
    lineHeight: 21,
    marginBottom: spacing.md,
  },
  btnPrimario: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: "center",
  },
  btnPrimarioText: {
    color: colors.white,
    fontSize: fontSize.sm,
    fontWeight: "800",
  },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: colors.background,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  badgeText: {
    color: colors.primary,
    fontSize: fontSize.xs,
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
