import React, { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import {
  Linking,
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
import { mostrarMensagemWebOuMobile } from "../utils/feedback";

type Props = NativeStackScreenProps<RootStackParamList, "PerguntasFrequentes">;

const perguntas = [
  {
    pergunta: "O que é taxa de sudorese?",
    resposta:
      "É uma estimativa da quantidade de suor perdida por hora durante uma sessão de treino ou competição. Ela ajuda a entender quanto líquido o atleta costuma perder em determinado contexto.",
  },
  {
    pergunta: "Como devo me pesar antes e depois do exercício?",
    resposta:
      "Use a mesma balança, em superfície nivelada, com a bexiga esvaziada e com a mesma vestimenta ou vestimenta padronizada. Isso reduz erros na comparação entre o peso pré e pós-exercício.",
  },
  {
    pergunta: "Por que preciso esvaziar a bexiga antes da pesagem?",
    resposta:
      "Porque a urina retida pode alterar o peso corporal medido e gerar erro no cálculo da perda hídrica da sessão.",
  },
  {
    pergunta: "O que significa perda de massa corporal?",
    resposta:
      "É a diferença entre a massa corporal antes e depois do exercício. Em uma sessão, essa diferença costuma representar principalmente perda de água corporal, especialmente pelo suor.",
  },
  {
    pergunta: "O que significa risco de desidratação?",
    resposta:
      "Significa que os dados indicam perda hídrica relevante, urina escura, sede elevada ou sintomas que merecem atenção. O app mostra alertas para ajudar na interpretação, mas não substitui avaliação profissional.",
  },
  {
    pergunta: "O que é risco de superingestão?",
    resposta:
      "Acontece quando a ingestão de líquidos fica acima da perda estimada. Em alguns contextos, beber líquido demais também pode ser prejudicial, especialmente em sessões longas.",
  },
  {
    pergunta: "O app substitui um profissional de saúde ou treinador?",
    resposta:
      "Não. O DeltaH é uma ferramenta de apoio para registrar dados, calcular estimativas e organizar informações. Recomendações clínicas, nutricionais e esportivas devem ser feitas por profissionais qualificados.",
  },
  {
    pergunta: "Por que o clima importa?",
    resposta:
      "Temperatura, umidade, exposição solar e vento podem alterar a perda de suor. Por isso, registrar o ambiente ajuda a comparar sessões parecidas e interpretar melhor os resultados.",
  },
  {
    pergunta: "Como exporto meus dados?",
    resposta:
      "Na tela Conta, use a opção “Exportar meus dados”. O app gera um arquivo com suas informações e avaliações registradas.",
  },
  {
    pergunta: "Como excluo minha conta?",
    resposta:
      "Na tela Conta, use a opção “Excluir minha conta”. Essa ação remove sua conta e seus dados vinculados. Ela exige conexão com a internet.",
  },
  {
    pergunta: "O histórico funciona offline?",
    resposta:
      "O app mantém dados localmente para permitir uso offline. Quando há conexão, as avaliações podem ser sincronizadas com o Supabase, permitindo acesso em outros dispositivos.",
  },
  {
    pergunta: "Como um profissional pode acessar meus históricos?",
    resposta:
      "Essa função será usada na área de Atletas e Equipes. A ideia é que o atleta compartilhe um ID público com o profissional, permitindo o vínculo e o acesso ao histórico autorizado.",
  },
  {
    pergunta: "O que faço se meus dados parecerem inconsistentes?",
    resposta:
      "Confira se as pesagens foram feitas nas mesmas condições, se o volume ingerido foi registrado corretamente, se houve urina durante a sessão e se a roupa estava muito encharcada. Se houver dúvida, repita a medida em outra sessão.",
  },
];

export default function PerguntasFrequentes({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const [perguntaAberta, setPerguntaAberta] = useState<number | null>(null);

  function alternarPergunta(index: number) {
    setPerguntaAberta((atual) => (atual === index ? null : index));
  }

  async function abrirContato() {
    const email = "privacidade@deltah.app";
    const mailto = `mailto:${email}?subject=Suporte DeltaH - Perguntas Frequentes`;

    try {
      await Linking.openURL(mailto);
    } catch (e) {
      console.error("[PerguntasFrequentes] abrirContato", e);
      mostrarMensagemWebOuMobile(
        "Contato",
        `Não foi possível abrir o e-mail automaticamente. Escreva para ${email}.`,
      );
    }
  }

  return (
    <SafeAreaView style={s.root} edges={["left", "right"]}>
      <Header titulo="DeltaH" />

      <ScrollView
        contentContainerStyle={[
          s.scroll,
          { paddingBottom: Math.max(insets.bottom, 20) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.container}>
          <Text style={s.titulo}>Perguntas Frequentes</Text>
          <Text style={s.subtitulo}>
            Tire dúvidas rápidas sobre o uso do DeltaH, os cálculos e os
            cuidados na coleta dos dados.
          </Text>

          {perguntas.map((item, index) => {
            const aberto = perguntaAberta === index;

            return (
              <TouchableOpacity
                key={item.pergunta}
                style={[s.card, aberto && s.cardAberto]}
                onPress={() => alternarPergunta(index)}
                activeOpacity={0.85}
              >
                <View style={s.cardHeader}>
                  <Text style={s.pergunta}>{item.pergunta}</Text>
                  <Ionicons
                    name={aberto ? "chevron-up" : "chevron-down"}
                    size={22}
                    color={colors.primary}
                  />
                </View>

                {aberto ? <Text style={s.resposta}>{item.resposta}</Text> : null}
              </TouchableOpacity>
            );
          })}

          <TouchableOpacity
            style={s.btnContato}
            onPress={abrirContato}
            activeOpacity={0.86}
          >
            <Ionicons name="mail-outline" size={19} color={colors.white} />
            <Text style={s.btnContatoText}>Entrar em contato</Text>
          </TouchableOpacity>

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
  cardAberto: {
    borderWidth: 1,
    borderColor: "rgba(214,48,49,0.18)",
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  pergunta: {
    color: colors.text,
    flex: 1,
    fontSize: fontSize.md,
    fontWeight: "800",
  },
  resposta: {
    color: "#555",
    fontSize: fontSize.sm,
    lineHeight: 21,
    marginTop: spacing.sm,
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
