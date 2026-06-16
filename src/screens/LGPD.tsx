import React from "react";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Platform,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fontSize, radius, spacing } from "../theme";
import { mostrarMensagemWebOuMobile } from "../utils/feedback";

export default function TelaLGPD() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();

  async function abrirEmailContato() {
    const mailto = "mailto:privacidade@deltah.app?subject=Solicitação LGPD - DeltaH";
    try {
      await Linking.openURL(mailto);
    } catch (e) {
      console.error("[LGPD] abrirEmailContato", e);
      mostrarMensagemWebOuMobile(
        "Contato LGPD",
        "Não foi possível abrir o e-mail automaticamente. Escreva para privacidade@deltah.app.",
      );
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.container}>
        <Text style={styles.titulo}>Privacidade e LGPD</Text>

        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 20) + 24 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.texto}>
            Este aplicativo segue a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).
            {"\n\n"}
            <Text style={styles.sub}>1) Quais dados tratamos</Text>
            {"\n"}• Dados de cadastro (nome, e-mail, perfil).
            {"\n"}• Dados de uso no contexto de hidratação esportiva (avaliações, métricas e histórico).
            {"\n\n"}
            <Text style={styles.sub}>2) Finalidade do uso</Text>
            {"\n"}• Oferecer cálculo e acompanhamento de hidratação esportiva.
            {"\n"}• Melhorar a experiência do usuário e a segurança da plataforma.
            {"\n\n"}
            <Text style={styles.sub}>3) Base legal</Text>
            {"\n"}• Execução de serviço solicitado pelo usuário.
            {"\n"}• Consentimento, quando aplicável.
            {"\n\n"}
            <Text style={styles.sub}>4) Compartilhamento</Text>
            {"\n"}• Não comercializamos dados pessoais.
            {"\n"}• Compartilhamento ocorre apenas quando necessário para operar o serviço.
            {"\n\n"}
            <Text style={styles.sub}>5) Retenção e segurança</Text>
            {"\n"}• Os dados são mantidos enquanto necessários para a finalidade do serviço.
            {"\n"}• Aplicamos medidas técnicas e organizacionais para proteção contra acessos indevidos.
            {"\n\n"}
            <Text style={styles.sub}>6) Direitos do titular</Text>
            {"\n"}• Confirmar existência de tratamento.
            {"\n"}• Solicitar acesso, correção e portabilidade.
            {"\n"}• Solicitar anonimização, bloqueio ou exclusão, quando aplicável.
            {"\n\n"}
            <Text style={styles.sub}>7) Canal de privacidade</Text>
            {"\n"}• Você pode exercer seus direitos pelo e-mail:
            {"\n"}privacidade@deltah.app
          </Text>

          <TouchableOpacity
            style={styles.btnContato}
            onPress={abrirEmailContato}
            activeOpacity={0.86}
          >
            <Ionicons name="mail-outline" size={19} color={colors.white} />
            <Text style={styles.btnContatoText}>Entrar em contato sobre LGPD</Text>
          </TouchableOpacity>

          <View style={styles.voltarContainer}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={styles.botaoVoltar}
              activeOpacity={0.85}
            >
              <Ionicons name="arrow-back" size={24} color={colors.white} />
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#fff",
  },
  container: {
    flex: 1,
    width: "100%",
    maxWidth: Platform.OS === "web" ? 760 : 560,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  titulo: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 14,
    color: "#8B0000",
  },
  texto: {
    fontSize: 16,
    lineHeight: 28,
    color: "#333",
  },
  sub: {
    fontWeight: "700",
    color: "#222",
  },
  btnContato: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  btnContatoText: {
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
