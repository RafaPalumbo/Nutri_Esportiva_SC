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
  login: (token: string) => Promise<void>; // compatibilidade modo local
  logout: () => Promise<void>;
  carregando: boolean;

  // Supabase
  loginComSenha: (email: string, senha: string) => Promise<{ erro?: string }>;
  cadastrarComSenha: (params: {
    nome: string;
    email: string;
    senha: string;
    perfil: "nutricionista" | "atleta";
  }) => Promise<{ erro?: string }>;
}

const AuthContext = createContext<AuthContextData>({} as AuthContextData);

function mapSupabaseUserToUsuario(user: {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
}): Usuario {
  const perfilMeta = user.user_metadata?.perfil;
  const perfil =
    perfilMeta === "atleta" || perfilMeta === "nutricionista"
      ? perfilMeta
      : "atleta";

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

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    let ativo = true;

    async function verificarSessao() {
      // Modo Supabase
      if (authMode === "supabase" && supabase) {
        const { data, error } = await supabase.auth.getSession();

        if (!ativo) return;

        if (!error && data.session?.user) {
          setUsuario(mapSupabaseUserToUsuario(data.session.user));
          setToken(data.session.access_token ?? null);
        }

        const { data: listener } = supabase.auth.onAuthStateChange(
          (_event, session) => {
            if (!ativo) return;

            if (session?.user) {
              setUsuario(mapSupabaseUserToUsuario(session.user));
              setToken(session.access_token ?? null);
            } else {
              setUsuario(null);
              setToken(null);
            }
          },
        );

        setCarregando(false);

        return () => {
          listener.subscription.unsubscribe();
        };
      }

      // Modo local legado
      const tokenSalvo = await obterToken();

      if (!ativo) return;

      if (tokenSalvo && tokenValido(tokenSalvo)) {
        const payload = decodificarToken(tokenSalvo);
        if (payload) {
          setToken(tokenSalvo);
          setUsuario(payload.usuario);
        }
      }

      setCarregando(false);
      return undefined;
    }

    let cleanup: (() => void) | undefined;

    verificarSessao().then((fn) => {
      cleanup = fn;
    });

    return () => {
      ativo = false;
      if (cleanup) cleanup();
    };
  }, []);

  async function login(novoToken: string) {
    // compatibilidade com fluxo local atual
    await salvarToken(novoToken);
    const payload = decodificarToken(novoToken);
    if (payload) {
      setToken(novoToken);
      setUsuario(payload.usuario);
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
    return {};
  }

  async function cadastrarComSenha(params: {
    nome: string;
    email: string;
    senha: string;
    perfil: "nutricionista" | "atleta";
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
        },
      },
    });

    if (error) {
      return { erro: error.message };
    }

    // Se confirmação de email estiver desligada, já entra com sessão
    if (data.user && data.session) {
      setUsuario(mapSupabaseUserToUsuario(data.user));
      setToken(data.session.access_token ?? null);
    }

    return {};
  }

  async function logout() {
    if (authMode === "supabase" && supabase) {
      await supabase.auth.signOut();
    }

    // limpa legado local também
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