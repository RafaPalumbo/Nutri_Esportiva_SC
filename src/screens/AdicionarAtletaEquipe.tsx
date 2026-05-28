import React, { useEffect, useState } from "react";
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
import {
  adicionarAtletaPorCodigo,
  buscarAtletaPorCodigo,
  type AtletaEncontradoPorCodigo,
} from "../services/equipeAtletas";
import { buscarMeuPerfil } from "../services/perfis";
import { colors, fontSize, radius, spacing } from "../theme";
import { mostrarMensagemWebOuMobile } from "../utils/feedback";

type Props = NativeStackScreenProps<RootStackParamList, "AdicionarAtletaEquipe">;

export default function AdicionarAtletaEquipe({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { equipeId } = route.params;
  const [codigo, setCodigo] = useState("");
  const [atleta, setAtleta] = useState<AtletaEncontradoPorCodigo | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [carregandoPerfil, setCarregandoPerfil] = useState(true);
  const [temPermissao, setTemPermissao] = useState(false);

  useEffect(() => {
    let ativo = true;

    async function carregarPerfil() {
      setCarregandoPerfil(true);
      setErro(null);

      try {
        const perfil = await buscarMeuPerfil();
        if (!ativo) return;

        const permitido = perfil.tipoPerfil !== "atleta";
        setTemPermissao(permitido);

        if (!permitido) {
          setErro("Você não tem permissão para gerenciar esta equipe.");
        }
      } catch (e) {
        if (!ativo) return;
        setErro(
          e instanceof Error
            ? e.message
            : "Não foi possível carregar seu perfil agora.",
        );
      } finally {
        if (ativo) setCarregandoPerfil(false);
      }
    }

    carregarPerfil();

    return () => {
      ativo = false;
    };
  }, []);

  function atualizarCodigo(valor: string) {
    setCodigo(valor.toUpperCase());
    setAtleta(null);
    setErro(null);
  }

  async function buscarAtleta() {
    if (buscando || enviando || !temPermissao) return;

    setBuscando(true);
    setErro(null);
    setAtleta(null);

    try {
      const atletaEncontrado = await buscarAtletaPorCodigo(codigo);
      setAtleta(atletaEncontrado);
    } catch (e) {
      setErro(
        e instanceof Error
          ? e.message
          : "Não foi possível buscar o atleta por código agora.",
      );
    } finally {
      setBuscando(false);
    }
  }

  async function enviarConvite() {
    if (enviando || !atleta || !temPermissao) return;

    setEnviando(true);
    setErro(null);

    try {
      await adicionarAtletaPorCodigo(equipeId, atleta.codigoAtleta);
      mostrarMensagemWebOuMobile(
        "Convite enviado",
        "Convite enviado com sucesso.",
        () => navigation.goBack(),
      );
    } catch (e) {
      setErro(
        e instanceof Error ? e.message : "Não foi possível enviar o convite agora.",
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <SafeAreaView style={s.root} edges={["left", "right"]}>
      <Header titulo="Adicionar atleta" />

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          s.scroll,
          { paddingBottom: Math.max(insets.bottom, 20) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.container}>
          <Text style={s.titulo}>Adicionar atleta</Text>
          <Text style={s.subtitulo}>
            Informe o código público compartilhado pelo atleta.
          </Text>

          {carregandoPerfil ? (
            <View style={s.estadoCard}>
              <ActivityIndicator color={colors.primary} />
              <Text style={s.estadoTexto}>Carregando perfil...</Text>
            </View>
          ) : temPermissao ? (
            <View style={s.card}>
              <Text style={s.label}>Código do atleta</Text>
              <TextInput
                style={s.input}
                placeholder="Ex.: DH-A1B2C3"
                placeholderTextColor="#999"
                value={codigo}
                onChangeText={atualizarCodigo}
                autoCapitalize="characters"
                autoCorrect={false}
                editable={!buscando && !enviando}
                returnKeyType="search"
                onSubmitEditing={buscarAtleta}
              />

              <TouchableOpacity
                style={[
                  s.btnPrimario,
                  (buscando || enviando) && s.btnDesabilitado,
                ]}
                onPress={buscarAtleta}
                activeOpacity={0.86}
                disabled={buscando || enviando}
              >
                {buscando ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <>
                    <Ionicons name="search" size={19} color={colors.white} />
                    <Text style={s.btnPrimarioText}>Buscar atleta</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          ) : null}

          {erro ? (
            <View style={s.erroCard}>
              <Text style={s.erroTexto}>{erro}</Text>
            </View>
          ) : null}

          {atleta && temPermissao ? (
            <View style={s.card}>
              <View style={s.atletaHeader}>
                <View style={s.avatar}>
                  <Text style={s.avatarText}>
                    {atleta.nome.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={s.atletaInfo}>
                  <Text style={s.atletaNome}>{atleta.nome}</Text>
                  <Text style={s.atletaCodigo}>{atleta.codigoAtleta}</Text>
                </View>
              </View>

              <TouchableOpacity
                style={[s.btnPrimario, enviando && s.btnDesabilitado]}
                onPress={enviarConvite}
                activeOpacity={0.86}
                disabled={enviando}
              >
                {enviando ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <>
                    <Ionicons name="mail-outline" size={19} color={colors.white} />
                    <Text style={s.btnPrimarioText}>Enviar convite</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          ) : null}

          <View style={s.voltarContainer}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={s.botaoVoltar}
              activeOpacity={0.85}
              disabled={enviando}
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
    marginBottom: spacing.md,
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
  erroCard: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 5,
  },
  erroTexto: {
    color: colors.primary,
    fontSize: fontSize.sm,
    lineHeight: 21,
    textAlign: "center",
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
  estadoTexto: {
    color: "#555",
    fontSize: fontSize.sm,
  },
  atletaHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: colors.white,
    fontSize: 22,
    fontWeight: "800",
  },
  atletaInfo: {
    flex: 1,
  },
  atletaNome: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: "800",
  },
  atletaCodigo: {
    color: "#666",
    fontSize: fontSize.sm,
    marginTop: spacing.xs,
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
