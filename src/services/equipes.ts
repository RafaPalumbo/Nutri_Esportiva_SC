import { supabase } from "../lib/supabase";
import type { EquipeApp } from "../types";
import { registrarAuditLog } from "./auditLogs";
import { buscarMeuPerfil } from "./perfis";

type EquipeRow = {
  id: string;
  nome: string;
  descricao?: string | null;
  owner_id: string;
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

function mapEquipe(row: EquipeRow): EquipeApp {
  return {
    id: row.id,
    nome: row.nome,
    descricao: row.descricao ?? null,
    ownerId: row.owner_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function criarEquipe(params: {
  nome: string;
  descricao?: string;
}): Promise<EquipeApp> {
  const client = validarSupabase();
  const user = await obterUsuarioAtual();
  const perfil = await buscarMeuPerfil();
  const nome = params.nome.trim();
  const descricao = params.descricao?.trim() || null;

  if (perfil.tipoPerfil === "atleta") {
    throw new Error("Você não tem permissão para gerenciar esta equipe.");
  }

  if (!nome) {
    throw new Error("Informe o nome da equipe.");
  }

  const { data: equipeCriada, error: erroEquipe } = await client
    .from("equipes")
    .insert({
      nome,
      descricao,
      owner_id: user.id,
    })
    .select("id, nome, descricao, owner_id, created_at, updated_at")
    .single();

  if (erroEquipe || !equipeCriada) {
    throw new Error("Não foi possível criar a equipe agora.");
  }

  const { error: erroVinculo } = await client.from("equipe_profissionais").insert({
    equipe_id: equipeCriada.id,
    profissional_id: user.id,
    papel: "dono",
    status: "ativo",
  });

  if (erroVinculo) {
    throw new Error(
      "A equipe foi criada, mas não foi possível registrar seu vínculo de dono.",
    );
  }

  return mapEquipe(equipeCriada as EquipeRow);
}

export async function listarMinhasEquipes(): Promise<EquipeApp[]> {
  const client = validarSupabase();
  const user = await obterUsuarioAtual();

  const { data: equipesDono, error: erroDono } = await client
    .from("equipes")
    .select("id, nome, descricao, owner_id, created_at, updated_at")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false });

  if (erroDono) {
    throw new Error("Não foi possível listar suas equipes agora.");
  }

  const { data: vinculos, error: erroVinculos } = await client
    .from("equipe_profissionais")
    .select("equipe_id")
    .eq("profissional_id", user.id)
    .eq("status", "ativo");

  if (erroVinculos) {
    return (equipesDono ?? []).map((row) => mapEquipe(row as EquipeRow));
  }

  const idsVinculados = (vinculos ?? [])
    .map((row: { equipe_id?: string | null }) => row.equipe_id)
    .filter((id): id is string => !!id);

  const idsDono = new Set((equipesDono ?? []).map((row) => row.id));
  const idsExtras = idsVinculados.filter((id) => !idsDono.has(id));

  let equipesVinculadas: EquipeRow[] = [];
  if (idsExtras.length > 0) {
    const { data, error } = await client
      .from("equipes")
      .select("id, nome, descricao, owner_id, created_at, updated_at")
      .in("id", idsExtras)
      .order("created_at", { ascending: false });

    if (!error && data) equipesVinculadas = data as EquipeRow[];
  }

  return [...((equipesDono ?? []) as EquipeRow[]), ...equipesVinculadas]
    .sort((a, b) => {
      const dataA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const dataB = b.created_at ? new Date(b.created_at).getTime() : 0;
      return dataB - dataA;
    })
    .map(mapEquipe);
}

export async function listarEquipesDoAtleta(): Promise<EquipeApp[]> {
  const client = validarSupabase();
  const user = await obterUsuarioAtual();

  const { data: vinculos, error: erroVinculos } = await client
    .from("equipe_atletas")
    .select("equipe_id, created_at")
    .eq("atleta_user_id", user.id)
    .in("status", ["pendente", "ativo"])
    .order("created_at", { ascending: false });

  if (erroVinculos) {
    throw new Error("Não foi possível listar as equipes em que você participa agora.");
  }

  const equipeIds = Array.from(
    new Set(
      (vinculos ?? [])
        .map((row: { equipe_id?: string | null }) => row.equipe_id)
        .filter((id): id is string => !!id),
    ),
  );

  if (equipeIds.length === 0) return [];

  const { data: equipes, error: erroEquipes } = await client
    .from("equipes")
    .select("id, nome, descricao, owner_id, created_at, updated_at")
    .in("id", equipeIds);

  if (erroEquipes) {
    throw new Error("Não foi possível carregar as equipes em que você participa agora.");
  }

  const ordem = new Map(equipeIds.map((id, index) => [id, index]));

  return ((equipes ?? []) as EquipeRow[])
    .sort((a, b) => (ordem.get(a.id) ?? 0) - (ordem.get(b.id) ?? 0))
    .map(mapEquipe);
}

export async function buscarEquipePorId(id: string): Promise<EquipeApp> {
  const client = validarSupabase();
  await obterUsuarioAtual();

  const { data, error } = await client
    .from("equipes")
    .select("id, nome, descricao, owner_id, created_at, updated_at")
    .eq("id", id)
    .single();

  if (error || !data) {
    throw new Error("Não foi possível carregar esta equipe agora.");
  }

  return mapEquipe(data as EquipeRow);
}

export async function excluirEquipe(equipeId: string): Promise<void> {
  const client = validarSupabase();
  const user = await obterUsuarioAtual();

  const { data, error } = await client
    .from("equipes")
    .delete()
    .eq("id", equipeId)
    .eq("owner_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("[Equipes] excluirEquipe:", error);
    throw new Error("Não foi possível excluir a equipe agora.");
  }

  if (!data) {
    throw new Error("Não foi possível excluir a equipe agora.");
  }

  await registrarAuditLog({
    action: "equipe_excluida",
    targetType: "equipe",
    targetId: equipeId,
  });
}
