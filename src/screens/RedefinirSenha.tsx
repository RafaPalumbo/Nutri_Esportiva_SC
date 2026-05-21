import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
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
import { supabase } from "../lib/supabase";
import type { RootStackParamList } from "../navigation";
import { colors, fontSize, radius, spacing } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "RedefinirSenha">;

const INPUT_PLACEHOLDER = "#8A8580";

function extrairParametrosUrl(url: string) {
  const [semHash, hash = ""] = url.split("#");
  const queryIndex = semHash.indexOf("?");
  const query = queryIndex >= 0 ? semHash.slice(queryIndex + 1) : "";

  return new URLSearchParams([query, hash].filter(Boolean).join("&"));
}

async function aplicarSessaoRecuperacao(url: string) {
  if (!supabase) {
    return "Auth Supabase não configurado.";
  }

  const params = extrairParametrosUrl(url);
  const erroLink = params.get("error_description") ?? params.get("error");

  if (erroLink) {
    return "Link de recuperação expirado ou inválido. Solicite um novo link.";
  }

  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  const code = params.get("code");

  if (accessToken && refreshToken) {
    const { error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });

    if (error) {
      return "Não foi possível validar o link de recuperação. Solicite um novo link.";
    }

    return undefined;
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      return "Não foi possível validar o link de recuperação. Solicite um novo link.";
    }
  }

  return undefined;
}

export default function RedefinirSenha({ navigation }: Props) {
  const { atualizarSenha, logout } = useAuth();
  const confirmarSenhaRef = useRef<TextInput>(null);
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [novaSenha, setNovaSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [validandoLink, setValidandoLink] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [mensagemSucesso, setMensagemSucesso] = useState("");

  useEffect(() => {
    let ativo = true;

    async function prepararSessao() {
      if (!supabase) return;

      setValidandoLink(true);

      try {
        const url = await Linking.getInitialURL();
        if (!ativo || !url) return;

        const erroSessao = await aplicarSessaoRecuperacao(url);
        if (ativo && erroSessao) {
          setErro(erroSessao);
        }
      } catch {
        if (ativo) {
          setErro(
            "Não foi possível validar o link de recuperação. Solicite um novo link.",
          );
        }
      } finally {
        if (ativo) {
          setValidandoLink(false);
        }
      }
    }

    prepararSessao();

    return () => {
      ativo = false;
      if (redirectTimer.current) {
        clearTimeout(redirectTimer.current);
      }
    };
  }, []);

  function redirecionarParaLogin() {
    redirectTimer.current = setTimeout(() => {
      logout().finally(() => {
        navigation.reset({
          index: 0,
          routes: [{ name: "Login" }],
        });
      });
    }, 1400);
  }

  async function voltarParaLogin() {
    if (carregando) return;

    await logout();

    navigation.reset({
      index: 0,
      routes: [{ name: "Login" }],
    });
  }

  async function handleAtualizarSenha() {
    if (carregando || validandoLink) return;

    if (!novaSenha || !confirmarSenha) {
      setErro("Preencha todos os campos.");
      return;
    }

    if (novaSenha.length < 6) {
      setErro("A senha deve ter pelo menos 6 caracteres.");
      return;
    }

    if (novaSenha !== confirmarSenha) {
      setErro("As senhas não coincidem.");
      return;
    }

    setCarregando(true);
    setErro("");
    setMensagemSucesso("");

    try {
      const { erro: erroAtualizacao } = await atualizarSenha(novaSenha);

      if (erroAtualizacao) {
        setErro(erroAtualizacao);
        return;
      }

      setNovaSenha("");
      setConfirmarSenha("");
      setMensagemSucesso("Senha atualizada com sucesso. Redirecionando...");
      redirecionarParaLogin();
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Não foi possível atualizar a senha.",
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

          <Text style={s.titulo}>Redefinir senha</Text>
          <Text style={s.subtitulo}>Escolha uma nova senha para sua conta.</Text>

          <TextInput
            style={s.input}
            placeholder="Nova senha"
            placeholderTextColor={INPUT_PLACEHOLDER}
            value={novaSenha}
            onChangeText={setNovaSenha}
            secureTextEntry
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => confirmarSenhaRef.current?.focus()}
          />

          <TextInput
            ref={confirmarSenhaRef}
            style={s.input}
            placeholder="Confirmar nova senha"
            placeholderTextColor={INPUT_PLACEHOLDER}
            value={confirmarSenha}
            onChangeText={setConfirmarSenha}
            secureTextEntry
            returnKeyType="send"
            onSubmitEditing={handleAtualizarSenha}
          />

          {erro ? <Text style={s.erro}>{erro}</Text> : null}
          {mensagemSucesso ? (
            <Text style={s.sucesso}>{mensagemSucesso}</Text>
          ) : null}

          <TouchableOpacity
            style={[s.btn, (carregando || validandoLink) && s.btnDesabilitado]}
            onPress={handleAtualizarSenha}
            disabled={carregando || validandoLink}
          >
            {carregando || validandoLink ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={s.btnText}>Atualizar senha</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={s.btnSecundario}
            onPress={voltarParaLogin}
            disabled={carregando}
          >
            <Text style={s.btnSecundarioText}>Voltar para login</Text>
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
  btnDesabilitado: {
    opacity: 0.7,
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
