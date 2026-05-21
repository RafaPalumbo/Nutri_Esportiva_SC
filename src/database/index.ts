import { Avaliacao, Atleta, Equipe, UsuarioLocal } from "../types";
import { authMode, supabase } from "../lib/supabase";

const isWeb =
  typeof window !== "undefined" && typeof window.localStorage !== "undefined";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let db: any = null;

if (!isWeb) {
  const SQLite = require("expo-sqlite");
  db = SQLite.openDatabaseSync("deltah.db");
}

const USUARIOS_KEY = "usuarios_locais";
const AVALIACOES_KEY_PREFIX = "avaliacoes_";

let sqliteInicializado = false;

function keyAvaliacoes(atletaId: string) {
  return `${AVALIACOES_KEY_PREFIX}${atletaId}`;
}

function isUuid(value: string | undefined | null): boolean {
  if (!value) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function gerarDataPadraoNascimento(): string {
  return "1990-01-01";
}

function nowIso(): string {
  return new Date().toISOString();
}

/**
 * SQLite local:
 * Mantemos coluna atletaId (camelCase) para compatibilidade com base já existente.
 * Também mantemos remote_id para UUID remoto da avaliação.
 */
export function initDatabase(): void {
  if (isWeb || !db) return;
  if (sqliteInicializado) return;

  db.execSync(`
    CREATE TABLE IF NOT EXISTS equipes (
      id TEXT PRIMARY KEY,
      nome TEXT NOT NULL,
      esporte TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS atletas (
      id TEXT PRIMARY KEY,
      nome TEXT NOT NULL,
      dataNascimento TEXT NOT NULL,
      esporte TEXT NOT NULL,
      equipeId TEXT
    );

    CREATE TABLE IF NOT EXISTS usuarios (
      id TEXT PRIMARY KEY,
      nome TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      senha TEXT NOT NULL,
      perfil TEXT NOT NULL,
      criadoEm TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS avaliacoes (
      id TEXT PRIMARY KEY,
      atletaId TEXT NOT NULL,
      user_id TEXT,
      data TEXT NOT NULL,
      dados TEXT NOT NULL,
      remote_id TEXT,
      synced INTEGER NOT NULL DEFAULT 0,
      created_at TEXT,
      updated_at TEXT
    );
  `);

  const alterStatements = [
    `ALTER TABLE avaliacoes ADD COLUMN user_id TEXT`,
    `ALTER TABLE avaliacoes ADD COLUMN remote_id TEXT`,
    `ALTER TABLE avaliacoes ADD COLUMN synced INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE avaliacoes ADD COLUMN created_at TEXT`,
    `ALTER TABLE avaliacoes ADD COLUMN updated_at TEXT`,
  ];

  for (const stmt of alterStatements) {
    try {
      db.runSync(stmt);
    } catch {
      // coluna já existe
    }
  }

  sqliteInicializado = true;
}

function garantirBancoLocal() {
  if (!isWeb) initDatabase();
}

/* =========================
   Cache WEB
========================= */
function salvarCacheWeb(atletaId: string, avaliacoes: Avaliacao[]) {
  if (!isWeb) return;
  localStorage.setItem(keyAvaliacoes(atletaId), JSON.stringify(avaliacoes));
}

function carregarCacheWeb(atletaId: string): Avaliacao[] {
  if (!isWeb) return [];
  const raw = localStorage.getItem(keyAvaliacoes(atletaId));
  return raw ? (JSON.parse(raw) as Avaliacao[]) : [];
}

/* =========================
   Cache SQLite
========================= */

type CacheSqliteOptions = {
  remoteId?: string | null;
  userId?: string | null;
  atletaIdLocal?: string; // SEMPRE obrigatório no insert efetivo
  synced?: number;
};

function salvarCacheSqlite(avaliacao: Avaliacao, opts?: CacheSqliteOptions) {
  if (isWeb) return;
  garantirBancoLocal();

  // prioridade de atletaId local:
  const atletaIdLocal = opts?.atletaIdLocal ?? avaliacao.atletaId;

  if (!atletaIdLocal) {
    // defesa final para não violar NOT NULL atletaId
    console.warn(
      "[DB][SQLite/Cache] atletaId ausente no cache local; ignorando persistência local",
    );
    return;
  }

  const remoteId = opts?.remoteId ?? null;
  const userId = opts?.userId ?? null;
  const synced = opts?.synced ?? 0;
  const createdAt = avaliacao.data || nowIso();
  const updatedAt = nowIso();

  db.runSync(
    `INSERT OR REPLACE INTO avaliacoes
      (id, atletaId, user_id, data, dados, remote_id, synced, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      avaliacao.id,
      atletaIdLocal,
      userId,
      avaliacao.data,
      JSON.stringify(avaliacao),
      remoteId,
      synced,
      createdAt,
      updatedAt,
    ],
  );
}

function substituirCacheSqlitePorAtleta(
  atletaIdLocal: string,
  avaliacoes: Array<{
    avaliacao: Avaliacao;
    remoteId?: string | null;
    userId?: string | null;
  }>,
) {
  if (isWeb) return;
  garantirBancoLocal();

  db.runSync(`DELETE FROM avaliacoes WHERE atletaId = ?`, [atletaIdLocal]);

  for (const item of avaliacoes) {
    salvarCacheSqlite(item.avaliacao, {
      atletaIdLocal,
      remoteId: item.remoteId ?? null,
      userId: item.userId ?? null,
      synced: 1,
    });
  }
}

function carregarCacheSqlite(atletaId: string): Avaliacao[] {
  if (isWeb) return [];
  garantirBancoLocal();

  try {
    const rows = db.getAllSync(
      `SELECT dados FROM avaliacoes WHERE atletaId = ? ORDER BY data DESC`,
      [atletaId],
    ) as { dados: string }[];

    if (!rows || rows.length === 0) return [];
    return rows.map((r) => JSON.parse(r.dados) as Avaliacao);
  } catch (e) {
    console.error("[DB][SQLite/Cache] Falha ao carregar cache local:", e);
    return [];
  }
}

/* =========================
   Entidades locais
========================= */
export function inserirEquipe(equipe: Equipe): void {
  if (isWeb) return;
  garantirBancoLocal();

  db.runSync(`INSERT INTO equipes (id, nome, esporte) VALUES (?, ?, ?)`, [
    equipe.id,
    equipe.nome,
    equipe.esporte,
  ]);
}

export function listarEquipes(): Equipe[] {
  if (isWeb) return [];
  garantirBancoLocal();
  return db.getAllSync(`SELECT * FROM equipes`) as Equipe[];
}

export function inserirAtleta(atleta: Atleta): void {
  if (isWeb) return;
  garantirBancoLocal();

  db.runSync(
    `INSERT INTO atletas (id, nome, dataNascimento, esporte, equipeId) VALUES (?, ?, ?, ?, ?)`,
    [
      atleta.id,
      atleta.nome,
      atleta.dataNascimento,
      atleta.esporte,
      atleta.equipeId ?? null,
    ],
  );
}

export function listarAtletas(): Atleta[] {
  if (isWeb) return [];
  garantirBancoLocal();
  return db.getAllSync(`SELECT * FROM atletas`) as Atleta[];
}

export function listarAtletasPorEquipe(equipeId: string): Atleta[] {
  if (isWeb) return [];
  garantirBancoLocal();
  return db.getAllSync(`SELECT * FROM atletas WHERE equipeId = ?`, [equipeId]) as Atleta[];
}

export function listarUsuariosLocais(): UsuarioLocal[] {
  if (isWeb) {
    const raw = localStorage.getItem(USUARIOS_KEY);
    return raw ? (JSON.parse(raw) as UsuarioLocal[]) : [];
  }

  garantirBancoLocal();
  return db.getAllSync(`SELECT * FROM usuarios`) as UsuarioLocal[];
}

export function buscarUsuarioLocalPorEmail(email: string): UsuarioLocal | null {
  const emailNormalizado = email.trim().toLowerCase();

  if (isWeb) {
    const usuarios = listarUsuariosLocais();
    return usuarios.find((u) => u.email.toLowerCase() === emailNormalizado) ?? null;
  }

  garantirBancoLocal();
  const usuario = db.getFirstSync(
    `SELECT * FROM usuarios WHERE lower(email) = ?`,
    [emailNormalizado],
  ) as UsuarioLocal | null;

  return usuario ?? null;
}

export function inserirUsuarioLocal(usuario: UsuarioLocal): void {
  const emailNormalizado = usuario.email.trim().toLowerCase();
  const existente = buscarUsuarioLocalPorEmail(emailNormalizado);

  if (existente) {
    throw new Error("Já existe uma conta cadastrada com este email.");
  }

  const usuarioNormalizado: UsuarioLocal = {
    ...usuario,
    email: emailNormalizado,
  };

  if (isWeb) {
    const usuarios = listarUsuariosLocais();
    usuarios.unshift(usuarioNormalizado);
    localStorage.setItem(USUARIOS_KEY, JSON.stringify(usuarios));
    return;
  }

  garantirBancoLocal();
  db.runSync(
    `INSERT INTO usuarios (id, nome, email, senha, perfil, criadoEm) VALUES (?, ?, ?, ?, ?, ?)`,
    [
      usuarioNormalizado.id,
      usuarioNormalizado.nome,
      usuarioNormalizado.email,
      usuarioNormalizado.senha,
      usuarioNormalizado.perfil,
      usuarioNormalizado.criadoEm,
    ],
  );
}

export function autenticarUsuarioLocal(email: string, senha: string): UsuarioLocal | null {
  const usuario = buscarUsuarioLocalPorEmail(email);
  if (!usuario) return null;
  if (usuario.senha !== senha) return null;
  return usuario;
}

/* =========================
   Supabase helpers
========================= */
async function garantirAtletaRemoto(params: {
  userId: string;
  nomeUsuario?: string;
  emailUsuario?: string;
}): Promise<string> {
  if (!supabase) throw new Error("Supabase indisponível.");

  const { data: existente, error: erroBusca } = await supabase
    .from("atletas")
    .select("id")
    .eq("user_id", params.userId)
    .limit(1)
    .maybeSingle();

  if (erroBusca) {
    throw new Error(`Falha ao buscar atleta remoto: ${erroBusca.message}`);
  }

  if (existente?.id) {
    return existente.id;
  }

  const nomeFallback =
    params.nomeUsuario?.trim() ||
    params.emailUsuario?.split("@")[0] ||
    "Atleta";

  const payloadAtleta = {
    nome: nomeFallback,
    data_nascimento: gerarDataPadraoNascimento(),
    esporte: "Não informado",
    user_id: params.userId,
  };

  const { data: criado, error: erroCriacao } = await supabase
    .from("atletas")
    .insert(payloadAtleta)
    .select("id")
    .single();

  if (erroCriacao || !criado?.id) {
    throw new Error(
      `Falha ao criar atleta remoto: ${erroCriacao?.message ?? "sem id retornado"}`,
    );
  }

  return criado.id;
}

/* =========================
   Avaliações (Supabase principal + cache local/offline)
========================= */
export async function inserirAvaliacao(avaliacao: Avaliacao): Promise<void> {
  // 1) cache local primeiro (não derruba fluxo se falhar)
  try {
    if (isWeb) {
      const existentes = carregarCacheWeb(avaliacao.atletaId);
      const semDuplicado = existentes.filter((a) => a.id !== avaliacao.id);
      semDuplicado.unshift(avaliacao);
      salvarCacheWeb(avaliacao.atletaId, semDuplicado);
    } else {
      salvarCacheSqlite(avaliacao, {
        atletaIdLocal: avaliacao.atletaId,
        synced: 0,
      });
    }
  } catch (e) {
    console.warn("[DB][SQLite/Cache] Falha ao salvar cache local:", e);
  }

  // 2) remoto Supabase (fonte principal)
  if (authMode === "supabase" && supabase) {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const user = session?.user;
      if (!user?.id) return;

      const atletaIdRemoto = await garantirAtletaRemoto({
        userId: user.id,
        nomeUsuario: (user.user_metadata?.nome as string | undefined) ?? undefined,
        emailUsuario: user.email ?? undefined,
      });

      const payloadRemoto = {
        user_id: user.id, // UUID auth
        atleta_id: atletaIdRemoto, // UUID existente em atletas
        data: avaliacao.data || nowIso(),
        dados: avaliacao,
        updated_at: nowIso(),
      };

      const { data: remoto, error } = await supabase
        .from("avaliacoes")
        .insert(payloadRemoto)
        .select("id, atleta_id, user_id, data, dados, updated_at")
        .single();

      if (error) {
        console.error("[DB][Supabase] Falha ao salvar avaliação remota:", error);
        return;
      }

      // 3) sincroniza cache local com ids remotos (sem quebrar app)
      try {
        if (!isWeb && remoto) {
          salvarCacheSqlite(avaliacao, {
            atletaIdLocal: avaliacao.atletaId, // local sempre camelCase NOT NULL
            remoteId: remoto.id ?? null,       // UUID remoto da avaliação
            userId: remoto.user_id ?? user.id,
            synced: 1,
          });
        }
      } catch (e) {
        console.warn("[DB][SQLite/Cache] Falha ao sincronizar após save remoto:", e);
      }
    } catch (e) {
      console.error("[DB][Supabase] Exceção ao salvar avaliação remota:", e);
    }
  }
}

export async function listarAvaliacoesPorAtleta(atletaIdLocal: string): Promise<Avaliacao[]> {
  // 1) Supabase primeiro
  if (authMode === "supabase" && supabase) {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const userId = session?.user?.id;
      if (userId) {
        const { data, error } = await supabase
          .from("avaliacoes")
          .select("id, atleta_id, user_id, data, dados, updated_at")
          .eq("user_id", userId)
          .order("data", { ascending: false });

        if (error) {
          console.error("[DB][Supabase] Falha ao buscar avaliações:", error);
        } else if (data) {
          // App ainda usa atletaId local no JSON em dados
          const remotas = data
            .map((row: any) => row.dados as Avaliacao)
            .filter(Boolean)
            .filter((a) => a.atletaId === atletaIdLocal);

          // sincroniza cache local com mapeamento correto
          try {
            if (isWeb) {
              salvarCacheWeb(atletaIdLocal, remotas);
            } else {
              const paraCache = remotas.map((a) => {
                const remotoRow = data.find((r: any) => (r.dados as Avaliacao).id === a.id);
                return {
                  avaliacao: a,
                  remoteId: remotoRow?.id ?? null,
                  userId: remotoRow?.user_id ?? null,
                };
              });

              substituirCacheSqlitePorAtleta(atletaIdLocal, paraCache);
            }
          } catch (e) {
            console.warn("[DB][SQLite/Cache] Falha ao sincronizar cache local:", e);
          }

          return remotas; // inclusive []
        }
      }
    } catch (e) {
      console.error("[DB][Supabase] Exceção ao buscar avaliações:", e);
    }
  }

  // 2) fallback local
  try {
    if (isWeb) return carregarCacheWeb(atletaIdLocal);
    return carregarCacheSqlite(atletaIdLocal);
  } catch (e) {
    console.warn("[DB][SQLite/Cache] Falha no fallback local:", e);
    return [];
  }
}