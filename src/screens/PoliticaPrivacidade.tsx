import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Header from "../components/Header";
import { colors, fontSize, radius, spacing } from "../theme";

export default function PoliticaPrivacidade({ navigation }: any) {
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView style={s.root} edges={["left", "right"]}>
      <Header titulo="DeltaH" />

      <ScrollView
        contentContainerStyle={[
          s.scroll,
          { paddingBottom: Math.max(insets.bottom, 16) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.container}>
          <Text style={s.titulo}>Política de Privacidade e LGPD</Text>
          <Text style={s.subtitulo}>
            Transparência sobre coleta, uso e proteção dos seus dados no app.
          </Text>

          <View style={s.card}>
            <Text style={s.sectionTitle}>1) Dados coletados</Text>
            <Text style={s.sectionText}>
              Coletamos dados de cadastro e uso informados por você, como nome,
              e-mail, dados de avaliação, peso, hidratação, histórico e demais
              informações inseridas no app.
            </Text>

            <Text style={s.sectionTitle}>2) Finalidade do uso</Text>
            <Text style={s.sectionText}>
              Esses dados são usados para cálculo de sudorese, acompanhamento da
              hidratação, histórico de avaliações e funcionamento da conta.
            </Text>

            <Text style={s.sectionTitle}>3) Armazenamento</Text>
            <Text style={s.sectionText}>
              Os dados são armazenados no Supabase e vinculados à conta do
              usuário autenticado.
            </Text>

            <Text style={s.sectionTitle}>4) Direitos do usuário</Text>
            <Text style={s.sectionText}>
              Você pode solicitar acesso aos seus dados, exportar informações e
              excluir sua conta diretamente pelo app, conforme os recursos
              disponíveis.
            </Text>

            <Text style={s.sectionTitle}>5) Consentimento</Text>
            <Text style={s.sectionText}>
              Ao criar sua conta, você confirma que leu e concorda com esta
              Política de Privacidade e com o tratamento de dados necessário
              para o funcionamento do app.
            </Text>

            <Text style={s.sectionTitle}>6) Segurança</Text>
            <Text style={s.sectionText}>
              Os dados são utilizados apenas para as finalidades do aplicativo e
              não devem ser compartilhados indevidamente.
            </Text>

            <Text style={s.sectionTitle}>7) Importante</Text>
            <Text style={s.sectionText}>
              O app tem finalidade informativa e de acompanhamento. Ele não
              substitui orientação profissional de saúde e nutrição.
            </Text>
          </View>

          <TouchableOpacity style={s.btnVoltar} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={18} color={colors.primary} />
            <Text style={s.btnVoltarText}>Voltar ao cadastro</Text>
          </TouchableOpacity>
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
    maxWidth: Platform.OS === "web" ? 980 : 560,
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
    marginBottom: spacing.md,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: "#EFEFEF",
    marginBottom: spacing.md,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: "700",
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  sectionText: {
    color: "#444",
    fontSize: fontSize.sm,
    lineHeight: 22,
  },
  btnVoltar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
  },
  btnVoltarText: {
    color: colors.primary,
    fontSize: fontSize.sm,
    fontWeight: "700",
  },
});