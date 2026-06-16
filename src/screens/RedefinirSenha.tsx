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
import { logAuthDebug, supabase } from "../lib/supabase";
import type { RootStackParamList } from "../navigation";
import { colors, fontSize, radius, spacing } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "RedefinirSenha">;

const INPUT_PLACEHOLDER = "#8A8580";
const ERRO_LINK_INVALIDO =
  "Link de recuperação expirado ou inválido. Solicite um novo link.";
const ERRO_VALIDACAO_LINK =
  "Não foi possível validar o link de recuperação. Solicite um novo link.";

function extrairParametrosUrl(url: string) {
  const [semHash, hash = ""] = url.split("#");
  const queryIndex = semHash.indexOf("?");
  const query = queryIndex >= 0 ? semHash.slice(queryIndex + 1) : "";

  return new URLSearchParams([query, hash].filter(Boolean).join("&"));
}

function obterUrlAtualWeb() {
  if (
    typeof window !== "undefined" &&
    window.location?.href &&
    window.location.href !== "null"
  ) {
    return window.location.href;
  }

  return null;
}

function limparUrlRecuperacao() {
  if (typeof window === "undefined" || !window.history?.replaceState) return;

  window.history.replaceState({}, document.title, "/redefinir-senha");
}

async function aplicarSessaoRecuperacao(url: string | null) {
  if (!supabase) {
    return "Auth Supabase não configurado.";
  }

  const params = url ? extrairParametrosUrl(url) : new URLSearchParams();
  const erroLink = params.get("error_description") ?? params.get("error");

  if (erroLink) {
    return ERRO_LINK_INVALIDO;
  }

  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  const code = params.get("code");

  if (accessToken && refreshToken) {
    const { data, error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });

    if (error || !data.session) {
      logAuthDebug("Falha ao aplicar sessão de recovery por tokens.", error);
      return ERRO_VALIDACAO_LINK;
    }

    limparUrlRecuperacao();
    return undefined;
  }

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error || !data.session) {
      logAuthDebug("Falha ao trocar code de recovery por sessão.", error);
      return ERRO_VALIDACAO_LINK;
    }

    limparUrlRecuperacao();
    return undefined;
  }

  const { data, error } = await supabase.auth.getSession();

  if (error) {
    logAuthDebug("Falha ao verificar sessão na tela de redefinição.", error);
  }

  if (!data.session) {
    return ERRO_LINK_INVALIDO;
  }

  return undefined;
}

export default function RedefinirSenha({ navigation }: Props) {
  const { atualizarSenha, logout } = useAuth();
  const confirmarSenhaRef = useRef<TextInput>(null);

  const [novaSenha, setNovaSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [validandoLink, setValidandoLink] = useState(false);
  const [linkValido, setLinkValido] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [mensagemSucesso, setMensagemSucesso] = useState("");

  useEffect(() => {
    let cancelado = false;
    const subscription = Linking.addEventListener("url", ({ url }) => {
      validarUrlRecuperacao(url);
    });

    async function validarUrlRecuperacao(url: string | null) {
      setValidandoLink(true);
      setErro("");
      setLinkValido(false);

      try {
        const erroSessao = await aplicarSessaoRecuperacao(url);
        if (cancelado) return;

        if (erroSessao) {
          setErro(erroSessao);
          return;
        }

        setLinkValido(true);
      } catch (error) {
        logAuthDebug("Exceção ao validar link de recuperação.", error);
        if (!cancelado) {
          setErro(ERRO_VALIDACAO_LINK);
        }
      } finally {
        if (!cancelado) {
          setValidandoLink(false);
        }
      }
    }

    async function prepararSessao() {
      try {
        const url = obterUrlAtualWeb() ?? (await Linking.getInitialURL());
        if (!cancelado) {
          await validarUrlRecuperacao(url);
        }
      } catch (error) {
        logAuthDebug("Exceção ao obter URL inicial de recuperação.", error);
        if (!cancelado) {
          setErro(ERRO_VALIDACAO_LINK);
          setValidandoLink(false);
        }
      }
    }

    prepararSessao();

    return () => {
      cancelado = true;
      subscription.remove();
    };
  }, []);

  async function redirecionarParaLogin() {
    try {
      await logout();
    } catch (error) {
      logAuthDebug("Falha ao encerrar sessão após redefinir senha.", error);
    } finally {
      navigation.reset({
        index: 0,
        routes: [{ name: "Login" }],
      });
    }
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
    if (carregando || validandoLink || !linkValido) return;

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
      setMensagemSucesso("Senha atualizada com sucesso.");
      await redirecionarParaLogin();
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
            style={[
              s.btn,
              (carregando || validandoLink || !linkValido) &&
                s.btnDesabilitado,
            ]}
            onPress={handleAtualizarSenha}
            disabled={carregando || validandoLink || !linkValido}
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
