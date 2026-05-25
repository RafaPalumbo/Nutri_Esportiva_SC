import { supabase } from "../lib/supabase";
import type { EquipeAtletaApp, StatusVinculoEquipe } from "../types";
import { buscarAtletaPorCodigo } from "./perfis";

type EquipeAtletaRow = {
  id: string;
  equipe_id: string;
  atleta_user_id: string;
  adicionado_por: string;
  status?: string | null;
  created_at?: string;
  accepted_at?: string | null;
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

function normalizarStatus(status?: string | null): StatusVinculoEquipe {
  if (
    status === "ativo" ||
    status === "recusado" ||
    status === "removido" ||
    status === "pendente"
  ) {
    return status;
  }

  return "pendente";
}

function mapEquipeAtleta(row: EquipeAtletaRow): EquipeAtletaApp {
  return {
    id: row.id,
    equipeId: row.equipe_id,
    atletaUserId: row.atleta_user_id,
    adicionadoPor: row.adicionado_por,
    status: normalizarStatus(row.status),
    createdAt: row.created_at,
    acceptedAt: row.accepted_at ?? null,
  };
}

function isErroDuplicado(error: { code?: string; message?: string }) {
  const mensagem = error.message?.toLowerCase() ?? "";

  return (
    error.code === "23505" ||
    mensagem.includes("duplicate") ||
    mensagem.includes("duplicado")
  );
}

export async function listarAtletasDaEquipe(
  equipeId: string,
): Promise<EquipeAtletaApp[]> {
  const client = validarSupabase();
  await obterUsuarioAtual();

  const { data, error } = await client
    .from("equipe_atletas")
    .select(
      "id, equipe_id, atleta_user_id, adicionado_por, status, created_at, accepted_at",
    )
    .eq("equipe_id", equipeId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error("Não foi possível listar os atletas desta equipe agora.");
  }

  return (data ?? []).map((row) => mapEquipeAtleta(row as EquipeAtletaRow));
}

export async function adicionarAtletaPorCodigo(
  equipeId: string,
  codigo: string,
): Promise<EquipeAtletaApp> {
  const client = validarSupabase();
  const user = await obterUsuarioAtual();
  const atleta = await buscarAtletaPorCodigo(codigo);

  if (!atleta) {
    throw new Error("Atleta não encontrado para este código.");
  }

  const { data, error } = await client
    .from("equipe_atletas")
    .insert({
      equipe_id: equipeId,
      atleta_user_id: atleta.id,
      adicionado_por: user.id,
      status: "pendente",
    })
    .select(
      "id, equipe_id, atleta_user_id, adicionado_por, status, created_at, accepted_at",
    )
    .single();

  if (error || !data) {
    if (error && isErroDuplicado(error)) {
      throw new Error(
        "Esse atleta já está vinculado ou convidado para esta equipe.",
      );
    }

    throw new Error("Não foi possível convidar o atleta agora.");
  }

  return mapEquipeAtleta(data as EquipeAtletaRow);
}
