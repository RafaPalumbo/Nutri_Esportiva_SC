import { supabase } from "../lib/supabase";
import type {
  AtletaEquipeListItem,
  ConviteEquipe,
  StatusVinculoEquipe,
} from "../types";
import { registrarAuditLog } from "./auditLogs";
import { buscarMeuPerfil } from "./perfis";

export type AtletaEncontradoPorCodigo = {
  id: string;
  nome: string;
  codigoAtleta: string;
};

export const CONSENTIMENTO_EQUIPE_VERSAO = "v1.0";
export const CONSENTIMENTO_EQUIPE_TEXTO =
  "Ao aceitar este convite, você autoriza os profissionais vinculados a esta equipe a visualizarem seus registros e histórico de hidratação no DeltaH. Você poderá sair da equipe ou solicitar remoção do vínculo futuramente.";

type EquipeAtletaRow = {
  id: string;
  equipe_id: string;
  atleta_user_id: string;
  adicionado_por?: string | null;
  status?: string | null;
  created_at?: string | null;
  accepted_at?: string | null;
  consent_version?: string | null;
  consent_text?: string | null;
  consent_accepted_at?: string | null;
};

type PerfilResumoRow = {
  id: string;
  nome?: string | null;
  codigo_atleta?: string | null;
};

type EquipeResumoRow = {
  id: string;
  nome?: string | null;
  descricao?: string | null;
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

function normalizarCodigo(codigo: string) {
  return codigo.trim().toUpperCase();
}

function mapEquipeAtleta(
  row: EquipeAtletaRow,
  perfil?: PerfilResumoRow,
): AtletaEquipeListItem {
  return {
    id: row.id,
    equipeId: row.equipe_id,
    atletaUserId: row.atleta_user_id,
    nomeAtleta: perfil?.nome ?? undefined,
    codigoAtleta: perfil?.codigo_atleta ?? null,
    status: normalizarStatus(row.status),
    createdAt: row.created_at ?? undefined,
    acceptedAt: row.accepted_at ?? null,
    consentVersion: row.consent_version ?? null,
    consentText: row.consent_text ?? null,
    consentAcceptedAt: row.consent_accepted_at ?? null,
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

async function garantirPerfilProfissional() {
  const perfil = await buscarMeuPerfil();

  if (perfil.tipoPerfil === "atleta") {
    throw new Error("Você não tem permissão para gerenciar esta equipe.");
  }

  return perfil;
}

export async function buscarAtletaPorCodigo(
  codigo: string,
): Promise<AtletaEncontradoPorCodigo> {
  const client = validarSupabase();
  const codigoNormalizado = normalizarCodigo(codigo);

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

  if (!row?.id) {
    throw new Error("Atleta não encontrado. Verifique o código e tente novamente.");
  }

  return {
    id: row.id,
    nome: row.nome ?? "Atleta",
    codigoAtleta: row.codigo_atleta ?? codigoNormalizado,
  };
}

export async function listarAtletasDaEquipe(
  equipeId: string,
): Promise<AtletaEquipeListItem[]> {
  const client = validarSupabase();
  await obterUsuarioAtual();
  await garantirPerfilProfissional();

  const { data, error } = await client
    .from("equipe_atletas")
    .select(
      "id, equipe_id, atleta_user_id, adicionado_por, status, created_at, accepted_at, consent_version, consent_text, consent_accepted_at",
    )
    .eq("equipe_id", equipeId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error("Não foi possível listar os atletas desta equipe agora.");
  }

  const vinculos = (data ?? []) as EquipeAtletaRow[];
  const atletaIds = Array.from(
    new Set(vinculos.map((row) => row.atleta_user_id).filter(Boolean)),
  );

  const perfisPorId = new Map<string, PerfilResumoRow>();

  if (atletaIds.length > 0) {
    const { data: perfis } = await client
      .from("perfis")
      .select("id, nome, codigo_atleta")
      .in("id", atletaIds);

    ((perfis ?? []) as PerfilResumoRow[]).forEach((perfil) => {
      perfisPorId.set(perfil.id, perfil);
    });
  }

  return vinculos.map((row) => mapEquipeAtleta(row, perfisPorId.get(row.atleta_user_id)));
}

export async function adicionarAtletaPorCodigo(
  equipeId: string,
  codigo: string,
): Promise<AtletaEquipeListItem> {
  const client = validarSupabase();
  const user = await obterUsuarioAtual();
  await garantirPerfilProfissional();
  const atleta = await buscarAtletaPorCodigo(codigo);

  if (atleta.id === user.id) {
    throw new Error("Você não pode adicionar a si mesmo como atleta da equipe.");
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
      "id, equipe_id, atleta_user_id, adicionado_por, status, created_at, accepted_at, consent_version, consent_text, consent_accepted_at",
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

  return mapEquipeAtleta(data as EquipeAtletaRow, {
    id: atleta.id,
    nome: atleta.nome,
    codigo_atleta: atleta.codigoAtleta,
  });
}

export async function buscarMeuVinculoNaEquipe(
  equipeId: string,
): Promise<AtletaEquipeListItem | null> {
  const client = validarSupabase();
  const user = await obterUsuarioAtual();

  const { data, error } = await client
    .from("equipe_atletas")
    .select(
      "id, equipe_id, atleta_user_id, adicionado_por, status, created_at, accepted_at, consent_version, consent_text, consent_accepted_at",
    )
    .eq("equipe_id", equipeId)
    .eq("atleta_user_id", user.id)
    .maybeSingle();

  if (error) {
    throw new Error("Não foi possível carregar seu vínculo com esta equipe agora.");
  }

  return data ? mapEquipeAtleta(data as EquipeAtletaRow) : null;
}

export async function listarConvitesRecebidos(): Promise<ConviteEquipe[]> {
  const client = validarSupabase();
  const user = await obterUsuarioAtual();

  const { data, error } = await client
    .from("equipe_atletas")
    .select(
      "id, equipe_id, atleta_user_id, status, created_at, accepted_at, consent_version, consent_text, consent_accepted_at",
    )
    .eq("atleta_user_id", user.id)
    .eq("status", "pendente")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error("Não foi possível carregar os convites.");
  }

  const convites = (data ?? []) as EquipeAtletaRow[];
  const equipeIds = Array.from(
    new Set(convites.map((row) => row.equipe_id).filter(Boolean)),
  );
  const equipesPorId = new Map<string, EquipeResumoRow>();

  if (equipeIds.length > 0) {
    const { data: equipes } = await client
      .from("equipes")
      .select("id, nome, descricao")
      .in("id", equipeIds);

    ((equipes ?? []) as EquipeResumoRow[]).forEach((equipe) => {
      equipesPorId.set(equipe.id, equipe);
    });
  }

  return convites.map((row) => {
    const equipe = equipesPorId.get(row.equipe_id);

    return {
      id: row.id,
      equipeId: row.equipe_id,
      nomeEquipe: equipe?.nome ?? undefined,
      descricaoEquipe: equipe?.descricao ?? null,
      status: normalizarStatus(row.status),
      createdAt: row.created_at ?? undefined,
    };
  });
}

export async function aceitarConviteEquipe(vinculoId: string): Promise<void> {
  const client = validarSupabase();
  const user = await obterUsuarioAtual();
  const agora = new Date().toISOString();

  const { data, error } = await client
    .from("equipe_atletas")
    .update({
      status: "ativo",
      accepted_at: agora,
      consent_version: CONSENTIMENTO_EQUIPE_VERSAO,
      consent_text: CONSENTIMENTO_EQUIPE_TEXTO,
      consent_accepted_at: agora,
    })
    .eq("id", vinculoId)
    .eq("atleta_user_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("[EquipeAtletas] aceitarConviteEquipe", error);
    throw new Error("Não foi possível registrar o consentimento agora.");
  }

  if (!data) {
    console.error("[EquipeAtletas] aceitarConviteEquipe", {
      vinculoId,
      motivo: "convite_nao_encontrado",
    });
    throw new Error("Convite não encontrado para o usuário logado.");
  }
}

export async function recusarConviteEquipe(vinculoId: string): Promise<void> {
  const client = validarSupabase();
  const user = await obterUsuarioAtual();

  const { data, error } = await client
    .from("equipe_atletas")
    .update({
      status: "recusado",
    })
    .eq("id", vinculoId)
    .eq("atleta_user_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("[EquipeAtletas] recusarConviteEquipe", error);
    throw new Error("Não foi possível recusar este convite agora.");
  }

  if (!data) {
    console.error("[EquipeAtletas] recusarConviteEquipe", {
      vinculoId,
      motivo: "convite_nao_encontrado",
    });
    throw new Error("Convite não encontrado para o usuário logado.");
  }
}

export async function sairDaEquipe(vinculoId: string): Promise<void> {
  const client = validarSupabase();
  const user = await obterUsuarioAtual();

  const { data, error } = await client
    .from("equipe_atletas")
    .update({
      status: "removido",
    })
    .eq("id", vinculoId)
    .eq("atleta_user_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("[EquipeAtletas] sairDaEquipe:", error);
    throw new Error("Não foi possível sair da equipe agora.");
  }

  if (!data) {
    throw new Error("Não foi possível sair da equipe agora.");
  }

  await registrarAuditLog({
    action: "atleta_saiu_da_equipe",
    targetType: "equipe_atleta",
    targetId: vinculoId,
  });
}
