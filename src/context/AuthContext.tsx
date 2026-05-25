import React, { createContext, useContext, useEffect, useState } from "react";
import {
  obterToken,
  removerToken,
  salvarToken,
  tokenValido,
  decodificarToken,
  Usuario,
} from "../auth";
import { authMode, supabase } from "../lib/supabase";

interface AuthContextData {
  usuario: Usuario | null;
  token: string | null;
  logado: boolean;
  login: (token: string) => Promise<void>;
  logout: () => Promise<void>;
  carregando: boolean;
  loginComSenha: (email: string, senha: string) => Promise<{ erro?: string }>;
  enviarEmailRecuperacaoSenha: (email: string) => Promise<{ erro?: string }>;
  atualizarSenha: (novaSenha: string) => Promise<{ erro?: string }>;
  cadastrarComSenha: (params: {
    nome: string;
    email: string;
    senha: string;
    perfil: "profissional" | "atleta";
  }) => Promise<{ erro?: string }>;
}

const AuthContext = createContext<AuthContextData>({} as AuthContextData);

function normalizarPerfilUsuario(perfil: unknown): Usuario["perfil"] {
  if (perfil === "profissional" || perfil === "nutricionista") {
    return "profissional";
  }

  return "atleta";
}

function normalizarUsuario(usuario: Usuario): Usuario {
  return {
    ...usuario,
    perfil: normalizarPerfilUsuario(usuario.perfil),
  };
}

function mapSupabaseUserToUsuario(user: {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
}): Usuario {
  const perfilMeta = user.user_metadata?.tipo_perfil ?? user.user_metadata?.perfil;
  const perfil = normalizarPerfilUsuario(perfilMeta);

  const nomeMeta = user.user_metadata?.nome;
  const nome =
    typeof nomeMeta === "string" && nomeMeta.trim().length > 0
      ? nomeMeta
      : user.email?.split("@")[0] ?? "Usuário";

  return {
    id: user.id,
    nome,
    email: user.email ?? "",
    perfil,
  };
}

async function registrarConsentimentoSeNecessario(userId: string) {
  if (!supabase) return;

  try {
    const { data: existentes, error: erroBusca } = await supabase
      .from("consentimentos_lgpd")
      .select("id")
      .eq("user_id", userId)
      .limit(1);

    if (erroBusca) return;
    if (existentes && existentes.length > 0) return;

    await supabase.from("consentimentos_lgpd").insert({
      user_id: userId,
      versao_politica: "v1.0",
      origem: "app",
    });
  } catch {
    // não bloqueia login
  }
}

function obterRedirectRecuperacaoSenha() {
  // Configure no Supabase Dashboard em Authentication > URL Configuration > Redirect URLs:
  // http://localhost:8081/**, deltah://redefinir-senha e futuramente a URL de produção.
  if (
    typeof window !== "undefined" &&
    window.location?.origin &&
    window.location.origin !== "null"
  ) {
    return `${window.location.origin}/redefinir-senha`;
  }

  return "deltah://redefinir-senha";
}

function mensagemErroAtualizacaoSenha(mensagem?: string) {
  if (
    mensagem?.toLowerCase().includes("session") ||
    mensagem?.toLowerCase().includes("jwt")
  ) {
    return "Link de recuperação expirado ou inválido. Solicite um novo link.";
  }

  return "Não foi possível atualizar a senha. Solicite um novo link e tente novamente.";
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    let ativo = true;
    let unsubscribe: (() => void) | undefined;

    async function verificarSessao() {
      if (authMode === "supabase" && supabase) {
        const { data, error } = await supabase.auth.getSession();

        if (!ativo) return;

        if (!error && data.session?.user) {
          const user = data.session.user;
          setUsuario(mapSupabaseUserToUsuario(user));
          setToken(data.session.access_token ?? null);

          await registrarConsentimentoSeNecessario(user.id);
        }

        const { data: listener } = supabase.auth.onAuthStateChange(
          async (_event, session) => {
            if (!ativo) return;

            if (session?.user) {
              setUsuario(mapSupabaseUserToUsuario(session.user));
              setToken(session.access_token ?? null);

              await registrarConsentimentoSeNecessario(session.user.id);
            } else {
              setUsuario(null);
              setToken(null);
            }
          },
        );

        unsubscribe = () => listener.subscription.unsubscribe();
        setCarregando(false);
        return;
      }

      // fallback local
      const tokenSalvo = await obterToken();
      if (!ativo) return;

      if (tokenSalvo && tokenValido(tokenSalvo)) {
        const payload = decodificarToken(tokenSalvo);
        if (payload) {
          setToken(tokenSalvo);
          setUsuario(normalizarUsuario(payload.usuario));
        }
      }

      setCarregando(false);
    }

    verificarSessao();

    return () => {
      ativo = false;
      if (unsubscribe) unsubscribe();
    };
  }, []);

  async function login(novoToken: string) {
    await salvarToken(novoToken);
    const payload = decodificarToken(novoToken);
    if (payload) {
      setToken(novoToken);
      setUsuario(normalizarUsuario(payload.usuario));
    }
  }

  async function loginComSenha(email: string, senha: string) {
    if (authMode !== "supabase" || !supabase) {
      return { erro: "Auth Supabase não configurado." };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password: senha,
    });

    if (error || !data.user) {
      return { erro: error?.message ?? "Falha no login." };
    }

    setUsuario(mapSupabaseUserToUsuario(data.user));
    setToken(data.session?.access_token ?? null);

    await registrarConsentimentoSeNecessario(data.user.id);

    return {};
  }

  async function cadastrarComSenha(params: {
    nome: string;
    email: string;
    senha: string;
    perfil: "profissional" | "atleta";
  }) {
    if (authMode !== "supabase" || !supabase) {
      return { erro: "Auth Supabase não configurado." };
    }

    const { data, error } = await supabase.auth.signUp({
      email: params.email.trim().toLowerCase(),
      password: params.senha,
      options: {
        data: {
          nome: params.nome.trim(),
          perfil: params.perfil,
          tipo_perfil: params.perfil,
        },
      },
    });

    if (error) {
      return { erro: error.message };
    }

    // confirmação por e-mail pode impedir sessão imediata
    if (data.user && data.session) {
      setUsuario(mapSupabaseUserToUsuario(data.user));
      setToken(data.session.access_token ?? null);
      await registrarConsentimentoSeNecessario(data.user.id);
    }

    return {};
  }

  async function enviarEmailRecuperacaoSenha(email: string) {
    if (authMode !== "supabase" || !supabase) {
      return { erro: "Auth Supabase não configurado." };
    }

    const emailNormalizado = email.trim().toLowerCase();

    const { error } = await supabase.auth.resetPasswordForEmail(
      emailNormalizado,
      {
        redirectTo: obterRedirectRecuperacaoSenha(),
      },
    );

    if (error) {
      return {
        erro:
          "Não foi possível enviar o link de recuperação agora. Tente novamente em alguns instantes.",
      };
    }

    return {};
  }

  async function atualizarSenha(novaSenha: string) {
    if (authMode !== "supabase" || !supabase) {
      return { erro: "Auth Supabase não configurado." };
    }

    const { data: sessaoData, error: erroSessao } =
      await supabase.auth.getSession();

    if (erroSessao || !sessaoData.session) {
      return {
        erro: "Link de recuperação expirado ou inválido. Solicite um novo link.",
      };
    }

    const { error } = await supabase.auth.updateUser({
      password: novaSenha,
    });

    if (error) {
      return { erro: mensagemErroAtualizacaoSenha(error.message) };
    }

    return {};
  }

  async function logout() {
    if (authMode === "supabase" && supabase) {
      await supabase.auth.signOut();
    }

    await removerToken();
    setToken(null);
    setUsuario(null);
  }

  return (
    <AuthContext.Provider
      value={{
        usuario,
        token,
        logado: !!usuario,
        login,
        logout,
        carregando,
        loginComSenha,
        enviarEmailRecuperacaoSenha,
        atualizarSenha,
        cadastrarComSenha,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
