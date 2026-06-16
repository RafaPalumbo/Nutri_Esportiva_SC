import { supabase } from "../lib/supabase";
import type { Avaliacao } from "../types";
import { registrarAuditLog } from "./auditLogs";
import { isErroRedeEsperado, verificarConectividade } from "./network";

type AvaliacaoEquipeRow = {
  id: string;
  user_id: string;
  atleta_id: string;
  data: string;
  dados: Avaliacao | null;
  updated_at?: string | null;
  deleted_at?: string | null;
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

function isErroPermissao(error: { code?: string; message?: string }) {
  const mensagem = error.message?.toLowerCase() ?? "";

  return (
    error.code === "42501" ||
    mensagem.includes("permission") ||
    mensagem.includes("permiss") ||
    mensagem.includes("row-level security") ||
    mensagem.includes("rls")
  );
}

function logAvaliacoesEquipeWarn(message: string, error?: unknown) {
  if (process.env.NODE_ENV === "production") return;

  if (error) {
    console.warn(message, error);
    return;
  }

  console.warn(message);
}

export async function listarAvaliacoesDoAtletaVinculado(
  atletaUserId: string,
): Promise<Avaliacao[]> {
  const client = validarSupabase();
  await obterUsuarioAtual();

  if (!atletaUserId.trim()) {
    throw new Error("Atleta inválido para consulta de histórico.");
  }

  const online = await verificarConectividade();
  if (!online) {
    throw new Error(
      "Sem conexão com a internet. Tente carregar o histórico novamente quando estiver online.",
    );
  }

  const { data, error } = await client
    .from("avaliacoes")
    .select("id, user_id, atleta_id, data, dados, updated_at, deleted_at")
    .eq("user_id", atletaUserId)
    .is("deleted_at", null)
    .order("data", { ascending: false });

  if (error) {
    if (isErroRedeEsperado(error)) {
      logAvaliacoesEquipeWarn(
        "[AvaliacoesEquipe] histórico vinculado indisponível offline:",
        error,
      );

      throw new Error(
        "Sem conexão com a internet. Tente carregar o histórico novamente quando estiver online.",
      );
    }

    logAvaliacoesEquipeWarn(
      "[AvaliacoesEquipe] erro ao listar histórico vinculado:",
      error,
    );

    if (isErroPermissao(error)) {
      throw new Error(
        "Você não tem permissão para acessar o histórico deste atleta.",
      );
    }

    throw new Error("Não foi possível carregar o histórico deste atleta agora.");
  }

  const avaliacoes = ((data ?? []) as AvaliacaoEquipeRow[])
    .map((row) => row.dados)
    .filter((avaliacao): avaliacao is Avaliacao => !!avaliacao);

  await registrarAuditLog({
    action: "historico_atleta_visualizado",
    targetType: "atleta",
    targetId: atletaUserId,
    metadata: {
      quantidadeAvaliacoes: avaliacoes.length,
      origem: "HistoricoAtletaEquipe",
    },
  });

  return avaliacoes;
}
