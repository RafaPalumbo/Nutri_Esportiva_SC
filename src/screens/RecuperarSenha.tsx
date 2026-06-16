import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "../context/AuthContext";
import type { RootStackParamList } from "../navigation";
import { colors, fontSize, radius, spacing } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "RecuperarSenha">;

const INPUT_PLACEHOLDER = "#8A8580";
const MENSAGEM_SUCESSO =
  "Se esse e-mail estiver cadastrado, enviaremos um link de recuperação.";

export default function RecuperarSenha({ navigation }: Props) {
  const { enviarEmailRecuperacaoSenha } = useAuth();

  const [email, setEmail] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [mensagemSucesso, setMensagemSucesso] = useState("");

  function voltar() {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }

    navigation.replace("Login");
  }

  async function handleEnviar() {
    if (carregando) return;

    if (!email.trim()) {
      setErro("Informe seu e-mail.");
      return;
    }

    setCarregando(true);
    setErro("");
    setMensagemSucesso("");

    try {
      const { erro: erroRecuperacao } =
        await enviarEmailRecuperacaoSenha(email);

      if (erroRecuperacao) {
        setErro(erroRecuperacao);
        return;
      }

      setMensagemSucesso(MENSAGEM_SUCESSO);
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Não foi possível enviar o link de recuperação.",
      );
    } finally {
      setCarregando(false);
    }
  }

  return (
    <SafeAreaView style={s.root}>
      <View style={s.decorCircleTop} />
      <View style={s.decorCircleBottom} />

      <ScrollView
        contentContainerStyle={s.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.container}>
          <Image
            source={require("../../assets/logo.png")}
            style={s.logo}
            resizeMode="contain"
          />

          <Text style={s.titulo}>Recuperar senha</Text>
          <Text style={s.subtitulo}>
            Informe o e-mail usado na sua conta DeltaH.
          </Text>

          <TextInput
            style={s.input}
            placeholder="Email"
            placeholderTextColor={INPUT_PLACEHOLDER}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            returnKeyType="send"
            onSubmitEditing={handleEnviar}
          />

          {erro ? <Text style={s.erro}>{erro}</Text> : null}
          {mensagemSucesso ? (
            <Text style={s.sucesso}>{mensagemSucesso}</Text>
          ) : null}

          <TouchableOpacity
            style={s.btn}
            onPress={handleEnviar}
            disabled={carregando}
          >
            {carregando ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={s.btnText}>Enviar link de recuperação</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={s.btnSecundario} onPress={voltar}>
            <Text style={s.btnSecundarioText}>Voltar</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FAF7F4",
    overflow: "hidden",
  },
  decorCircleTop: {
    position: "absolute",
    top: -120,
    right: -100,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: "rgba(214,48,49,0.08)",
  },
  decorCircleBottom: {
    position: "absolute",
    bottom: -140,
    left: -120,
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: "rgba(139,0,0,0.06)",
  },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.md,
  },
  container: {
    width: "100%",
    maxWidth: 460,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.xl,
    alignItems: "center",
    elevation: 6,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 12,
  },
  logo: {
    width: 64,
    height: 64,
    marginBottom: spacing.sm,
  },
  titulo: {
    fontSize: fontSize.xl,
    fontWeight: "700",
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  subtitulo: {
    fontSize: fontSize.sm,
    color: "#8A8580",
    marginBottom: spacing.md,
    textAlign: "center",
  },
  input: {
    width: "100%",
    backgroundColor: "#F1ECE7",
    borderRadius: radius.md,
    padding: spacing.md,
    fontSize: fontSize.md,
    color: colors.text,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: "#E6DDD5",
  },
  erro: {
    color: colors.primary,
    fontSize: fontSize.sm,
    marginBottom: spacing.sm,
    alignSelf: "flex-start",
  },
  sucesso: {
    width: "100%",
    backgroundColor: "#EAF7EE",
    borderWidth: 1,
    borderColor: "#BFE5C8",
    color: "#236B36",
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
    fontSize: fontSize.sm,
    fontWeight: "600",
  },
  btn: {
    width: "100%",
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: "center",
    marginTop: spacing.sm,
  },
  btnText: {
    color: colors.white,
    fontWeight: "700",
    fontSize: fontSize.md,
  },
  btnSecundario: {
    marginTop: spacing.md,
  },
  btnSecundarioText: {
    color: colors.primary,
    fontSize: fontSize.sm,
    fontWeight: "700",
  },
});
