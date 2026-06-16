import React, { useMemo, useState } from "react";
import { useNavigation } from "@react-navigation/native";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
  Share,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Header from "../components/Header";
import { useAuth } from "../context/AuthContext";
import { colors, fontSize, radius, spacing } from "../theme";
import { listarAvaliacoesPorAtleta } from "../database";
import { supabase } from "../lib/supabase";
import {
  confirmarAcaoWebOuMobile,
  mostrarMensagemWebOuMobile,
} from "../utils/feedback";

function labelPerfil(perfil?: string) {
  if (perfil === "profissional" || perfil === "nutricionista") {
    return "Profissional";
  }

  return "Atleta";
}

function baixarJsonWeb(conteudo: string, nomeArquivo: string) {
  if (
    Platform.OS !== "web" ||
    typeof document === "undefined" ||
    typeof URL === "undefined"
  ) {
    return false;
  }

  const blob = new Blob([conteudo], { type: "application/json;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = nomeArquivo;
  link.style.display = "none";

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
  return true;
}

export default function Conta() {
  const insets = useSafeAreaInsets();
  const { usuario, token, logout } = useAuth();
  const navigation = useNavigation<any>();
  const [processando, setProcessando] = useState(false);

  const iniciais = useMemo(
    () => usuario?.nome?.charAt(0).toUpperCase() ?? "?",
    [usuario?.nome],
  );

  async function handleLogout() {
    try {
      await logout();
    } catch (e) {
      console.error("[Conta] logout", e);
      mostrarMensagemWebOuMobile(
        "Erro ao sair",
        "Não foi possível sair da conta agora. Tente novamente.",
      );
    }
  }

  async function exportarMeusDados() {
    if (!usuario) return;

    try {
      const avaliacoes = await listarAvaliacoesPorAtleta(usuario.id);

      const payload = {
        usuario: {
          id: usuario.id,
          nome: usuario.nome,
          email: usuario.email,
          perfil: usuario.perfil,
        },
        exportadoEm: new Date().toISOString(),
        avaliacoes,
      };

      const conteudo = JSON.stringify(payload, null, 2);
      const nomeArquivo = "meus_dados_deltah.json";

      if (Platform.OS === "web") {
        if (!baixarJsonWeb(conteudo, nomeArquivo)) {
          throw new Error("Exportação indisponível neste navegador.");
        }

        mostrarMensagemWebOuMobile(
          "Dados exportados",
          "Arquivo meus_dados_deltah.json gerado com sucesso.",
        );
        return;
      }

      await Share.share({
        title: nomeArquivo,
        message:
          Platform.OS === "ios"
            ? conteudo
            : `${nomeArquivo}\n\n${conteudo}`,
      });
    } catch (e) {
      console.error("[LGPD] Falha ao exportar dados:", e);
      mostrarMensagemWebOuMobile(
        "Erro",
        "Não foi possível exportar seus dados agora.",
      );
    }
  }

  function confirmarExclusaoConta() {
    if (processando) return;

    confirmarAcaoWebOuMobile({
      titulo: "Excluir conta",
      mensagem:
        "Essa ação é irreversível. Deseja realmente excluir sua conta e seus dados?",
      textoConfirmar: "Excluir",
      estiloConfirmar: "destructive",
      onConfirmar: confirmarExclusaoFinal,
    });
  }

  function confirmarExclusaoFinal() {
    confirmarAcaoWebOuMobile({
      titulo: "Confirmação final",
      mensagem:
        "Tem certeza absoluta? Todos os dados relacionados à conta serão removidos.",
      textoConfirmar: "Sim, excluir tudo",
      estiloConfirmar: "destructive",
      onConfirmar: excluirConta,
    });
  }

  async function excluirConta() {
    if (!usuario) {
      mostrarMensagemWebOuMobile("Erro", "Usuário não autenticado.");
      return;
    }

    if (processando) return;

    setProcessando(true);

    try {
      if (!supabase) {
        throw new Error(
          "Não foi possível acessar o Supabase. Verifique a configuração do app e tente novamente.",
        );
      }

      if (!token) {
        throw new Error(
          "Não foi possível validar sua sessão. Faça login novamente e tente excluir a conta.",
        );
      }

      const { data, error } = await supabase.functions.invoke(
        "delete-my-account",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      console.log("[LGPD] delete-my-account data:", data);
      console.log("[LGPD] delete-my-account error:", error);

      if (error) {
        const detalhe =
          (data as any)?.error ||
          error.message ||
          "Falha ao chamar a função de exclusão.";

        throw new Error(detalhe);
      }

      if (!(data as any)?.ok) {
        const detalhe = (data as any)?.error || "Falha ao excluir conta.";
        throw new Error(detalhe);
      }

      await logout();

      mostrarMensagemWebOuMobile(
        "Conta removida",
        "Sua conta e seus dados foram excluídos com sucesso.",
      );

      navigation.reset({
        index: 0,
        routes: [{ name: "Login" }],
      });
    } catch (e) {
      console.error("[LGPD] erro exclusão de conta:", e);

      mostrarMensagemWebOuMobile(
        "Erro ao excluir conta",
        e instanceof Error
          ? e.message
          : "Não foi possível excluir a conta neste momento.",
      );
    } finally {
      setProcessando(false);
    }
  }

  return (
    <SafeAreaView style={s.root} edges={["left", "right"]}>
      <Header titulo="DeltaH" />

      <ScrollView
        style={s.scrollView}
        contentContainerStyle={[
          s.scroll,
          { paddingBottom: Math.max(insets.bottom, 16) + 90 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.content}>
          <View style={s.card}>
            <View style={s.avatar}>
              <Text style={s.avatarText}>{iniciais}</Text>
            </View>

            <Text style={s.nome}>{usuario?.nome}</Text>
            <Text style={s.email}>{usuario?.email}</Text>

            <View style={s.badge}>
              <Text style={s.badgeText}>{labelPerfil(usuario?.perfil)}</Text>
            </View>
          </View>

          <View style={s.menu}>
            <TouchableOpacity
              style={s.menuItem}
              onPress={() => navigation.navigate("AtletasEquipes")}
            >
              <Text style={s.menuItemText}>Atletas e Equipes</Text>
              <Text style={s.menuArrow}>&gt;</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={s.menuItem}
              onPress={() => navigation.navigate("Relatorios")}
            >
              <Text style={s.menuItemText}>Relatórios</Text>
              <Text style={s.menuArrow}>&gt;</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={s.menuItem}
              onPress={() => navigation.navigate("LGPD")}
            >
              <Text style={s.menuItemText}>Privacidade e LGPD</Text>
              <Text style={s.menuArrow}>&gt;</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[s.menuItem, s.menuItemLast]}
              onPress={() => navigation.navigate("PerguntasFrequentes")}
            >
              <Text style={s.menuItemText}>Perguntas frequentes</Text>
              <Text style={s.menuArrow}>&gt;</Text>
            </TouchableOpacity>
          </View>

          <View style={s.privacidadeBox}>
            <Text style={s.privacidadeTitulo}>Seus direitos (LGPD)</Text>

            <TouchableOpacity
              style={s.btnSecundario}
              onPress={exportarMeusDados}
            >
              <Text style={s.btnSecundarioText}>Exportar meus dados</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[s.btnPerigo, processando && { opacity: 0.6 }]}
              onPress={confirmarExclusaoConta}
              disabled={processando}
            >
              <Text style={s.btnPerigoText}>
                {processando ? "Processando..." : "Excluir minha conta"}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={s.btnLogout}
            onPress={() => {
              void handleLogout();
            }}
            activeOpacity={0.85}
          >
            <Text style={s.btnLogoutText}>Sair</Text>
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
  scrollView: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  content: {
    width: "100%",
    maxWidth: Platform.OS === "web" ? 760 : 560,
    alignSelf: "center",
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.lg,
    alignItems: "center",
    marginBottom: spacing.md,
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 6,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  avatarText: {
    color: colors.white,
    fontSize: 32,
    fontWeight: "700",
  },
  nome: {
    fontSize: fontSize.lg,
    fontWeight: "700",
    color: colors.text,
    marginBottom: spacing.xs,
  },
  email: {
    fontSize: fontSize.sm,
    color: "#666",
    marginBottom: spacing.sm,
  },
  badge: {
    backgroundColor: colors.background,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  badgeText: {
    fontSize: fontSize.xs,
    color: colors.primary,
    fontWeight: "700",
  },
  menu: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    marginBottom: spacing.md,
    overflow: "visible",
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 6,
  },
  menuItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  menuItemLast: {
    borderBottomWidth: 0,
  },
  menuItemText: {
    fontSize: fontSize.md,
    color: colors.text,
  },
  menuArrow: {
    fontSize: fontSize.md,
    color: "#999",
  },
  privacidadeBox: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 5,
  },
  privacidadeTitulo: {
    fontSize: fontSize.md,
    color: colors.text,
    fontWeight: "700",
    marginBottom: spacing.sm,
  },
  btnSecundario: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  btnSecundarioText: {
    color: colors.primary,
    fontWeight: "700",
    fontSize: fontSize.sm,
  },
  btnPerigo: {
    borderWidth: 1,
    borderColor: "#C62828",
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: "center",
    backgroundColor: "#FFF4F4",
  },
  btnPerigoText: {
    color: "#C62828",
    fontWeight: "700",
    fontSize: fontSize.sm,
  },
  btnLogout: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: "center",
    borderWidth: 2,
    borderColor: colors.primary,
    marginBottom: spacing.sm,
  },
  btnLogoutText: {
    color: colors.primary,
    fontWeight: "700",
    fontSize: fontSize.md,
  },
});
