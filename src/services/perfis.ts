import { supabase } from "../lib/supabase";
import type { PerfilApp, TipoPerfilApp } from "../types";

export type AtletaEncontradoPorCodigo = Pick<
  PerfilApp,
  "id" | "nome" | "codigoAtleta"
>;

type PerfilRow = {
  id: string;
  nome: string;
  email?: string | null;
  tipo_perfil?: string | null;
  codigo_atleta?: string | null;
  created_at?: string;
  updated_at?: string;
};

function validarSupabase() {
  if (!supabase) {
    throw new Error(
      "Supabase não configurado. Faça login com conexão ativa e tente novamente.",
    );
  }

  return supabase;
}

async function obterUsuarioAtual() {
  const client = validarSupabase();
  const { data, error } = await client.auth.getSession();

  if (error) {
    throw new Error("Não foi possível validar sua sessão. Faça login novamente.");
  }

  const user = data.session?.user;
  if (!user) {
    throw new Error("Usuário não autenticado. Faça login novamente.");
  }

  return user;
}

function normalizarTipoPerfil(tipo?: string | null): TipoPerfilApp {
  if (tipo === "profissional" || tipo === "ambos") return tipo;
  if (tipo === "nutricionista") return "profissional";
  return "atleta";
}

function mapPerfil(row: PerfilRow): PerfilApp {
  return {
    id: row.id,
    nome: row.nome,
    email: row.email ?? null,
    tipoPerfil: normalizarTipoPerfil(row.tipo_perfil),
    codigoAtleta: row.codigo_atleta ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function obterNomeFallback(user: Awaited<ReturnType<typeof obterUsuarioAtual>>) {
  const nomeMetadata = user.user_metadata?.nome;

  if (typeof nomeMetadata === "string" && nomeMetadata.trim().length > 0) {
    return nomeMetadata.trim();
  }

  const email = user.email?.trim();
  if (email) return email.split("@")[0];

  return "Atleta";
}

function obterTipoPerfilFallback(
  user: Awaited<ReturnType<typeof obterUsuarioAtual>>,
): TipoPerfilApp {
  const tipoMetadata = user.user_metadata?.tipo_perfil ?? user.user_metadata?.perfil;

  return typeof tipoMetadata === "string"
    ? normalizarTipoPerfil(tipoMetadata)
    : "atleta";
}

export async function buscarMeuPerfil(): Promise<PerfilApp> {
  const client = validarSupabase();
  const user = await obterUsuarioAtual();

  const { data: perfilExistente, error: erroBusca } = await client
    .from("perfis")
    .select("id, nome, email, tipo_perfil, codigo_atleta, created_at, updated_at")
    .eq("id", user.id)
    .maybeSingle();

  if (erroBusca) {
    throw new Error("Não foi possível buscar seu perfil agora.");
  }

  if (perfilExistente) {
    return mapPerfil(perfilExistente as PerfilRow);
  }

  const perfilBasico = {
    id: user.id,
    nome: obterNomeFallback(user),
    email: user.email ?? null,
    tipo_perfil: obterTipoPerfilFallback(user),
  };

  const { data: perfilCriado, error: erroCriacao } = await client
    .from("perfis")
    .insert(perfilBasico)
    .select("id, nome, email, tipo_perfil, codigo_atleta, created_at, updated_at")
    .single();

  if (erroCriacao || !perfilCriado) {
    const { data: perfilAposConflito } = await client
      .from("perfis")
      .select("id, nome, email, tipo_perfil, codigo_atleta, created_at, updated_at")
      .eq("id", user.id)
      .maybeSingle();

    if (perfilAposConflito) {
      return mapPerfil(perfilAposConflito as PerfilRow);
    }

    throw new Error("Não foi possível criar seu perfil básico agora.");
  }

  return mapPerfil(perfilCriado as PerfilRow);
}

export async function atualizarMeuPerfil(dados: {
  nome?: string;
  tipoPerfil?: TipoPerfilApp;
}): Promise<PerfilApp> {
  const client = validarSupabase();
  const user = await obterUsuarioAtual();

  const payload: { nome?: string; tipo_perfil?: TipoPerfilApp; updated_at: string } = {
    updated_at: new Date().toISOString(),
  };

  if (dados.nome !== undefined) payload.nome = dados.nome.trim();
  if (dados.tipoPerfil !== undefined) payload.tipo_perfil = dados.tipoPerfil;

  const { data, error } = await client
    .from("perfis")
    .update(payload)
    .eq("id", user.id)
    .select("id, nome, email, tipo_perfil, codigo_atleta, created_at, updated_at")
    .single();

  if (error || !data) {
    throw new Error("Não foi possível atualizar seu perfil agora.");
  }

  return mapPerfil(data as PerfilRow);
}

export async function buscarAtletaPorCodigo(
  codigo: string,
): Promise<AtletaEncontradoPorCodigo | null> {
  const client = validarSupabase();
  const codigoNormalizado = codigo.trim();

  if (!codigoNormalizado) {
    throw new Error("Informe um código de atleta válido.");
  }

  const { data, error } = await client.rpc("buscar_atleta_por_codigo", {
    p_codigo: codigoNormalizado,
  });

  if (error) {
    throw new Error("Não foi possível buscar o atleta por código agora.");
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return null;

  return {
    id: row.id,
    nome: row.nome,
    codigoAtleta: row.codigo_atleta ?? codigoNormalizado,
  };
}
