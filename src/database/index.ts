import { Avaliacao, Atleta, Equipe, UsuarioLocal } from "../types";
import { authMode, supabase } from "../lib/supabase";
import {
  isErroRedeEsperado,
  sinalizarConectividade,
  verificarConectividade,
} from "../services/network";
import { abrirBancoSqlite } from "./sqlite";

const isWeb =
  typeof window !== "undefined" && typeof window.localStorage !== "undefined";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let db: any = null;

if (!isWeb) {
  db = abrirBancoSqlite();
}

const USUARIOS_KEY = "usuarios_locais";
const AVALIACOES_KEY_PREFIX = "avaliacoes_";
const LEGACY_ATLETA_ID_FALLBACK = "1";
const ERRO_OFFLINE_ESPERADO = "offline";

export type SyncStatus = "pending" | "synced" | "error";

export type ResultadoInserirAvaliacao = {
  syncStatus: SyncStatus;
  total: number;
  synced: number;
  errors: number;
};

type SyncMeta = {
  remoteId?: string | null;
  userId?: string | null;
  syncStatus?: SyncStatus;
  syncError?: string | null;
  lastSyncAttempt?: string | null;
};

type AvaliacaoPendenteLocal = {
  avaliacao: Avaliacao;
  remoteId?: string | null;
  userId?: string | null;
  syncStatus: SyncStatus;
};

let syncEmAndamento = false;
let sqliteInicializado = false;
const avaliacaoListeners = new Set<() => void>();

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

function logSyncDebug(message: string, data?: unknown) {
  if (process.env.NODE_ENV === "production") return;

  if (data) {
    console.log(`[Sync] ${message}`, data);
    return;
  }

  console.log(`[Sync] ${message}`);
}

function logDbWarn(message: string, error?: unknown) {
  if (process.env.NODE_ENV === "production") return;

  if (error) {
    console.warn(message, error);
    return;
  }

  console.warn(message);
}

function notificarAtualizacaoAvaliacoes() {
  for (const listener of avaliacaoListeners) {
    try {
      listener();
    } catch (error) {
      logDbWarn("[DB] Falha ao notificar atualização de avaliações:", error);
    }
  }
}

export function assinarAtualizacoesAvaliacoes(listener: () => void) {
  avaliacaoListeners.add(listener);

  return () => {
    avaliacaoListeners.delete(listener);
  };
}

function normalizarSyncStatus(
  status?: string | null,
  synced?: number | boolean | null,
): SyncStatus {
  if (status === "pending" || status === "synced" || status === "error") {
    return status;
  }

  return synced === 1 || synced === true ? "synced" : "pending";
}

function aplicarSyncMeta(avaliacao: Avaliacao, meta?: SyncMeta): Avaliacao {
  return {
    ...avaliacao,
    remoteId: meta?.remoteId ?? avaliacao.remoteId ?? null,
    syncStatus:
      meta?.syncStatus ??
      avaliacao.syncStatus ??
      (meta?.remoteId || avaliacao.remoteId ? "synced" : "pending"),
    syncError: meta?.syncError ?? avaliacao.syncError ?? null,
    lastSyncAttempt:
      meta?.lastSyncAttempt ?? avaliacao.lastSyncAttempt ?? null,
  };
}

function isAvaliacaoPendenteOuErro(avaliacao: Avaliacao): boolean {
  return avaliacao.syncStatus === "pending" || avaliacao.syncStatus === "error";
}

function limparMetadadosSync(avaliacao: Avaliacao): Avaliacao {
  const { remoteId, syncStatus, syncError, lastSyncAttempt, ...payload } =
    avaliacao;

  return payload;
}

function ordenarAvaliacoes(avaliacoes: Avaliacao[]) {
  return [...avaliacoes].sort(
    (a, b) => new Date(b.data).getTime() - new Date(a.data).getTime(),
  );
}

function chavesAvaliacao(avaliacao: Avaliacao): string[] {
  return avaliacao.remoteId
    ? [avaliacao.id, avaliacao.remoteId]
    : [avaliacao.id];
}

function registrarAvaliacaoPorChaves(
  mapa: Map<string, Avaliacao>,
  avaliacao: Avaliacao,
) {
  for (const chave of chavesAvaliacao(avaliacao)) {
    mapa.set(chave, avaliacao);
  }
}

function juntarSemDuplicar(locais: Avaliacao[], remotas: Avaliacao[]) {
  const porId = new Map<string, Avaliacao>();

  for (const avaliacao of remotas) {
    registrarAvaliacaoPorChaves(porId, avaliacao);
  }

  for (const avaliacao of locais) {
    const existente = chavesAvaliacao(avaliacao)
      .map((chave) => porId.get(chave))
      .find((item): item is Avaliacao => !!item);

    if (!existente) {
      registrarAvaliacaoPorChaves(porId, avaliacao);
      continue;
    }

    if (avaliacao.syncStatus !== "synced") {
      registrarAvaliacaoPorChaves(porId, {
        ...existente,
        ...avaliacao,
        remoteId: existente.remoteId ?? avaliacao.remoteId ?? null,
      });
    }
  }

  const unicas = new Map<string, Avaliacao>();

  for (const avaliacao of porId.values()) {
    unicas.set(avaliacao.remoteId ?? avaliacao.id, avaliacao);
  }

  return ordenarAvaliacoes(Array.from(unicas.values()));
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
      sync_status TEXT NOT NULL DEFAULT 'pending',
      sync_error TEXT,
      created_at TEXT,
      updated_at TEXT,
      last_sync_attempt TEXT
    );
  `);

  const alterStatements = [
    `ALTER TABLE avaliacoes ADD COLUMN user_id TEXT`,
    `ALTER TABLE avaliacoes ADD COLUMN remote_id TEXT`,
    `ALTER TABLE avaliacoes ADD COLUMN synced INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE avaliacoes ADD COLUMN sync_status TEXT NOT NULL DEFAULT 'pending'`,
    `ALTER TABLE avaliacoes ADD COLUMN sync_error TEXT`,
    `ALTER TABLE avaliacoes ADD COLUMN created_at TEXT`,
    `ALTER TABLE avaliacoes ADD COLUMN updated_at TEXT`,
    `ALTER TABLE avaliacoes ADD COLUMN last_sync_attempt TEXT`,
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
  localStorage.setItem(
    keyAvaliacoes(atletaId),
    JSON.stringify(ordenarAvaliacoes(avaliacoes)),
  );
}

function carregarCacheWeb(atletaId: string): Avaliacao[] {
  if (!isWeb) return [];
  try {
    const raw = localStorage.getItem(keyAvaliacoes(atletaId));
    return raw ? ordenarAvaliacoes(JSON.parse(raw) as Avaliacao[]) : [];
  } catch (error) {
    logDbWarn("[DB][Web/Cache] Falha ao carregar cache local:", error);
    return [];
  }
}

function migrarAvaliacoesLegadasWeb(atletaIdLocal: string) {
  if (!isWeb || !atletaIdLocal || atletaIdLocal === LEGACY_ATLETA_ID_FALLBACK) {
    return;
  }

  const legadas = carregarCacheWeb(LEGACY_ATLETA_ID_FALLBACK);
  if (legadas.length === 0) return;

  const migraveis = legadas.filter(isAvaliacaoPendenteOuErro);
  if (migraveis.length === 0) return;

  const restantes = legadas.filter((avaliacao) => !isAvaliacaoPendenteOuErro(avaliacao));
  const corrigidas = migraveis.map((avaliacao) =>
    aplicarSyncMeta(
      {
        ...avaliacao,
        atletaId: atletaIdLocal,
      },
      {
        remoteId: avaliacao.remoteId ?? null,
        syncStatus: avaliacao.syncStatus ?? "pending",
        syncError: avaliacao.syncError ?? null,
        lastSyncAttempt: avaliacao.lastSyncAttempt ?? null,
      },
    ),
  );

  const atuais = carregarCacheWeb(atletaIdLocal);
  salvarCacheWeb(atletaIdLocal, juntarSemDuplicar(corrigidas, atuais));

  if (restantes.length > 0) {
    salvarCacheWeb(LEGACY_ATLETA_ID_FALLBACK, restantes);
  } else {
    localStorage.removeItem(keyAvaliacoes(LEGACY_ATLETA_ID_FALLBACK));
  }
}

function listarAvaliacoesWebTodas(): Avaliacao[] {
  if (!isWeb) return [];

  const avaliacoes: Avaliacao[] = [];

  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (!key?.startsWith(AVALIACOES_KEY_PREFIX)) continue;

    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;

      avaliacoes.push(...(JSON.parse(raw) as Avaliacao[]));
    } catch (error) {
      logDbWarn("[DB][Web/Cache] Falha ao ler avaliações locais:", error);
    }
  }

  return avaliacoes;
}

function salvarAvaliacaoCacheWeb(avaliacao: Avaliacao, meta?: SyncMeta) {
  if (!isWeb) return;

  const avaliacaoComMeta = aplicarSyncMeta(avaliacao, meta);
  const existentes = carregarCacheWeb(avaliacaoComMeta.atletaId);
  const semDuplicado = existentes.filter((a) => a.id !== avaliacaoComMeta.id);
  semDuplicado.unshift(avaliacaoComMeta);
  salvarCacheWeb(avaliacaoComMeta.atletaId, semDuplicado);
}

function atualizarSyncWeb(
  avaliacaoId: string,
  meta: Required<Pick<SyncMeta, "syncStatus" | "lastSyncAttempt">> &
    Pick<SyncMeta, "remoteId" | "syncError" | "userId">,
) {
  if (!isWeb) return;

  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (!key?.startsWith(AVALIACOES_KEY_PREFIX)) continue;

    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;

      const avaliacoes = JSON.parse(raw) as Avaliacao[];
      const atualizadas = avaliacoes.map((avaliacao) =>
        avaliacao.id === avaliacaoId ? aplicarSyncMeta(avaliacao, meta) : avaliacao,
      );

      localStorage.setItem(key, JSON.stringify(ordenarAvaliacoes(atualizadas)));
    } catch (error) {
      logDbWarn("[DB][Web/Cache] Falha ao atualizar status sync:", error);
    }
  }
}

function listarPendentesWeb(): AvaliacaoPendenteLocal[] {
  return listarAvaliacoesWebTodas()
    .filter(
      (avaliacao) =>
        avaliacao.syncStatus === "pending" || avaliacao.syncStatus === "error",
    )
    .map((avaliacao) => ({
      avaliacao,
      remoteId: avaliacao.remoteId ?? null,
      syncStatus: avaliacao.syncStatus ?? "pending",
    }));
}

/* =========================
   Cache SQLite
========================= */

type CacheSqliteOptions = {
  remoteId?: string | null;
  userId?: string | null;
  atletaIdLocal?: string; // SEMPRE obrigatório no insert efetivo
  synced?: number;
  syncStatus?: SyncStatus;
  syncError?: string | null;
  lastSyncAttempt?: string | null;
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
  const syncStatus = opts?.syncStatus ?? (opts?.synced === 1 ? "synced" : "pending");
  const synced = syncStatus === "synced" ? 1 : 0;
  const createdAt = avaliacao.data || nowIso();
  const updatedAt = nowIso();
  const avaliacaoComMeta = aplicarSyncMeta(avaliacao, {
    remoteId,
    userId,
    syncStatus,
    syncError: opts?.syncError ?? null,
    lastSyncAttempt: opts?.lastSyncAttempt ?? avaliacao.lastSyncAttempt ?? null,
  });

  db.runSync(
    `INSERT OR REPLACE INTO avaliacoes
      (
        id, atletaId, user_id, data, dados, remote_id, synced, sync_status,
        sync_error, created_at, updated_at, last_sync_attempt
      )
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      avaliacaoComMeta.id,
      atletaIdLocal,
      userId,
      avaliacaoComMeta.data,
      JSON.stringify(avaliacaoComMeta),
      remoteId,
      synced,
      syncStatus,
      opts?.syncError ?? null,
      createdAt,
      updatedAt,
      opts?.lastSyncAttempt ?? avaliacao.lastSyncAttempt ?? null,
    ],
  );
}

function mesclarCacheSqliteComRemotas(
  avaliacoes: Array<{
    avaliacao: Avaliacao;
    remoteId?: string | null;
    userId?: string | null;
  }>,
) {
  if (isWeb) return;
  garantirBancoLocal();

  for (const item of avaliacoes) {
    salvarCacheSqlite(item.avaliacao, {
      atletaIdLocal: item.avaliacao.atletaId,
      remoteId: item.remoteId ?? null,
      userId: item.userId ?? null,
      syncStatus: "synced",
      syncError: null,
    });
  }
}

function carregarCacheSqlite(atletaId: string): Avaliacao[] {
  if (isWeb) return [];
  garantirBancoLocal();

  try {
    const rows = db.getAllSync(
      `SELECT dados, remote_id, user_id, synced, sync_status, sync_error,
        last_sync_attempt
       FROM avaliacoes
       WHERE atletaId = ?
       ORDER BY data DESC`,
      [atletaId],
    ) as Array<{
      dados: string;
      remote_id?: string | null;
      user_id?: string | null;
      synced?: number;
      sync_status?: string | null;
      sync_error?: string | null;
      last_sync_attempt?: string | null;
    }>;

    if (!rows || rows.length === 0) return [];
    return rows.map((r) =>
      aplicarSyncMeta(JSON.parse(r.dados) as Avaliacao, {
        remoteId: r.remote_id ?? null,
        userId: r.user_id ?? null,
        syncStatus: normalizarSyncStatus(r.sync_status, r.synced),
        syncError: r.sync_error ?? null,
        lastSyncAttempt: r.last_sync_attempt ?? null,
      }),
    );
  } catch (e) {
    logDbWarn("[DB][SQLite/Cache] Falha ao carregar cache local:", e);
    return [];
  }
}

function migrarAvaliacoesLegadasSqlite(atletaIdLocal: string) {
  if (isWeb || !atletaIdLocal || atletaIdLocal === LEGACY_ATLETA_ID_FALLBACK) {
    return;
  }

  garantirBancoLocal();

  try {
    const rows = db.getAllSync(
      `SELECT id, dados, remote_id, user_id, synced, sync_status, sync_error,
        last_sync_attempt
       FROM avaliacoes
       WHERE atletaId = ?
         AND (sync_status IN ('pending', 'error') OR synced = 0)`,
      [LEGACY_ATLETA_ID_FALLBACK],
    ) as Array<{
      id: string;
      dados: string;
      remote_id?: string | null;
      user_id?: string | null;
      synced?: number;
      sync_status?: string | null;
      sync_error?: string | null;
      last_sync_attempt?: string | null;
    }>;

    for (const row of rows) {
      const syncStatus = normalizarSyncStatus(row.sync_status, row.synced);
      if (syncStatus !== "pending" && syncStatus !== "error") continue;

      const avaliacao = aplicarSyncMeta(
        {
          ...(JSON.parse(row.dados) as Avaliacao),
          atletaId: atletaIdLocal,
        },
        {
          remoteId: row.remote_id ?? null,
          userId: row.user_id ?? null,
          syncStatus,
          syncError: row.sync_error ?? null,
          lastSyncAttempt: row.last_sync_attempt ?? null,
        },
      );

      db.runSync(
        `UPDATE avaliacoes
            SET atletaId = ?,
                dados = ?,
                updated_at = ?
          WHERE id = ?`,
        [atletaIdLocal, JSON.stringify(avaliacao), nowIso(), row.id],
      );
    }
  } catch (error) {
    logDbWarn("[DB][SQLite/Cache] Falha ao migrar avaliações locais:", error);
  }
}

function migrarAvaliacoesLegadas(atletaIdLocal: string) {
  if (isWeb) {
    migrarAvaliacoesLegadasWeb(atletaIdLocal);
    return;
  }

  migrarAvaliacoesLegadasSqlite(atletaIdLocal);
}

function atualizarSyncSqlite(
  avaliacaoId: string,
  meta: Required<Pick<SyncMeta, "syncStatus" | "lastSyncAttempt">> &
    Pick<SyncMeta, "remoteId" | "syncError" | "userId">,
) {
  if (isWeb) return;
  garantirBancoLocal();

  const row = db.getFirstSync(`SELECT dados FROM avaliacoes WHERE id = ?`, [
    avaliacaoId,
  ]) as { dados: string } | null;

  const avaliacao = row?.dados
    ? aplicarSyncMeta(JSON.parse(row.dados) as Avaliacao, meta)
    : null;

  db.runSync(
    `UPDATE avaliacoes
       SET remote_id = COALESCE(?, remote_id),
           user_id = COALESCE(?, user_id),
           synced = ?,
           sync_status = ?,
           sync_error = ?,
           last_sync_attempt = ?,
           updated_at = ?,
           dados = COALESCE(?, dados)
     WHERE id = ?`,
    [
      meta.remoteId ?? null,
      meta.userId ?? null,
      meta.syncStatus === "synced" ? 1 : 0,
      meta.syncStatus,
      meta.syncError ?? null,
      meta.lastSyncAttempt,
      nowIso(),
      avaliacao ? JSON.stringify(avaliacao) : null,
      avaliacaoId,
    ],
  );
}

function listarPendentesSqlite(): AvaliacaoPendenteLocal[] {
  if (isWeb) return [];
  garantirBancoLocal();

  const rows = db.getAllSync(
    `SELECT dados, remote_id, user_id, synced, sync_status
       FROM avaliacoes
      WHERE sync_status IN ('pending', 'error') OR synced = 0
      ORDER BY created_at ASC`,
  ) as Array<{
    dados: string;
    remote_id?: string | null;
    user_id?: string | null;
    synced?: number;
    sync_status?: string | null;
  }>;

  return rows.map((row) => {
    const syncStatus = normalizarSyncStatus(row.sync_status, row.synced);
    const avaliacao = aplicarSyncMeta(JSON.parse(row.dados) as Avaliacao, {
      remoteId: row.remote_id ?? null,
      userId: row.user_id ?? null,
      syncStatus,
    });

    return {
      avaliacao,
      remoteId: row.remote_id ?? null,
      userId: row.user_id ?? null,
      syncStatus,
    };
  });
}

function limparCacheSqliteSincronizadoAusente(
  atletaIdLocal: string,
  idsRemotosAtivos: string[],
) {
  if (isWeb) return;
  garantirBancoLocal();

  try {
    if (idsRemotosAtivos.length === 0) {
      db.runSync(
        `DELETE FROM avaliacoes
          WHERE atletaId = ?
            AND (sync_status = 'synced' OR synced = 1)`,
        [atletaIdLocal],
      );
      return;
    }

    const placeholders = idsRemotosAtivos.map(() => "?").join(", ");
    db.runSync(
      `DELETE FROM avaliacoes
        WHERE atletaId = ?
          AND (sync_status = 'synced' OR synced = 1)
          AND id NOT IN (${placeholders})`,
      [atletaIdLocal, ...idsRemotosAtivos],
    );
  } catch (error) {
    logDbWarn("[DB][SQLite/Cache] Falha ao limpar cache sincronizado:", error);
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

type UsuarioSupabase = {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
};

function mensagemErroSync(error: unknown) {
  if (error instanceof Error) return error.message;

  if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof (error as { message?: unknown }).message === "string"
  ) {
    return (error as { message: string }).message;
  }

  return "Erro desconhecido ao sincronizar.";
}

async function obterUsuarioSupabaseAtual(): Promise<UsuarioSupabase | null> {
  if (authMode !== "supabase" || !supabase) return null;

  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error) {
    throw new Error(`Falha ao obter sessão: ${error.message}`);
  }

  return session?.user
    ? {
        id: session.user.id,
        email: session.user.email ?? undefined,
        user_metadata: session.user.user_metadata,
      }
    : null;
}

async function buscarAvaliacaoRemotaPorClientId(userId: string, clientId: string) {
  if (!supabase) throw new Error("Supabase indisponível.");

  const online = await verificarConectividade();
  if (!online) throw new Error(ERRO_OFFLINE_ESPERADO);

  const { data, error } = await supabase
    .from("avaliacoes")
    .select("id, atleta_id, user_id, data, dados, updated_at, client_id, deleted_at")
    .eq("user_id", userId)
    .eq("client_id", clientId)
    .is("deleted_at", null)
    .limit(1)
    .maybeSingle();

  sinalizarConectividade(!isErroRedeEsperado(error));

  if (error) {
    throw new Error(`Falha ao buscar avaliação remota: ${error.message}`);
  }

  return data;
}

async function enviarAvaliacaoParaSupabase(
  avaliacao: Avaliacao,
  user: UsuarioSupabase,
) {
  if (!supabase) throw new Error("Supabase indisponível.");

  const online = await verificarConectividade();
  if (!online) throw new Error(ERRO_OFFLINE_ESPERADO);

  if (avaliacao.remoteId) {
    return {
      id: avaliacao.remoteId,
      user_id: user.id,
      client_id: avaliacao.id,
    };
  }

  const existente = await buscarAvaliacaoRemotaPorClientId(user.id, avaliacao.id);

  if (existente?.id) {
    return existente;
  }

  const atletaIdRemoto = await garantirAtletaRemoto({
    userId: user.id,
    nomeUsuario: (user.user_metadata?.nome as string | undefined) ?? undefined,
    emailUsuario: user.email ?? undefined,
  });

  const payloadRemoto = {
    user_id: user.id,
    atleta_id: atletaIdRemoto,
    client_id: avaliacao.id,
    data: avaliacao.data || nowIso(),
    dados: limparMetadadosSync(avaliacao),
    updated_at: nowIso(),
  };

  const { data: remoto, error } = await supabase
    .from("avaliacoes")
    .insert(payloadRemoto)
    .select("id, atleta_id, user_id, data, dados, updated_at, client_id, deleted_at")
    .single();

  sinalizarConectividade(!isErroRedeEsperado(error));

  if (error) {
    const conflito = await buscarAvaliacaoRemotaPorClientId(user.id, avaliacao.id);

    if (conflito?.id) {
      return conflito;
    }

    throw new Error(error.message);
  }

  return remoto;
}

function marcarSyncLocal(
  avaliacao: Avaliacao,
  meta: Required<Pick<SyncMeta, "syncStatus" | "lastSyncAttempt">> &
    Pick<SyncMeta, "remoteId" | "syncError" | "userId">,
) {
  if (isWeb) {
    atualizarSyncWeb(avaliacao.id, meta);
    return;
  }

  atualizarSyncSqlite(avaliacao.id, meta);
}

function listarPendentesLocais() {
  return isWeb ? listarPendentesWeb() : listarPendentesSqlite();
}

export function listarAvaliacoesLocaisPorAtleta(atletaIdLocal: string): Avaliacao[] {
  if (!atletaIdLocal) return [];

  migrarAvaliacoesLegadas(atletaIdLocal);

  return isWeb
    ? carregarCacheWeb(atletaIdLocal)
    : carregarCacheSqlite(atletaIdLocal);
}

/* =========================
   Avaliações (Supabase principal + cache local/offline)
========================= */
export async function inserirAvaliacao(
  avaliacao: Avaliacao,
): Promise<ResultadoInserirAvaliacao> {
  const avaliacaoPendente = aplicarSyncMeta(avaliacao, {
    syncStatus: "pending",
    syncError: null,
    remoteId: avaliacao.remoteId ?? null,
  });

  // 1) cache local primeiro (não derruba fluxo se falhar)
  try {
    if (isWeb) {
      salvarAvaliacaoCacheWeb(avaliacaoPendente, {
        syncStatus: "pending",
        syncError: null,
      });
    } else {
      salvarCacheSqlite(avaliacaoPendente, {
        atletaIdLocal: avaliacaoPendente.atletaId,
        syncStatus: "pending",
        syncError: null,
      });
    }

    notificarAtualizacaoAvaliacoes();
  } catch (e) {
    logDbWarn("[DB][Cache] Falha ao salvar avaliação local:", e);
  }

  const online = await verificarConectividade();
  if (!online) {
    logSyncDebug("Avaliação salva offline.", { id: avaliacaoPendente.id });
    return { syncStatus: "pending", total: 1, synced: 0, errors: 0 };
  }

  try {
    const resultado = await syncPendingAvaliacoes();

    if (resultado.synced > 0 && resultado.errors === 0) {
      return {
        syncStatus: "synced",
        total: resultado.total,
        synced: resultado.synced,
        errors: resultado.errors,
      };
    }

    if (resultado.errors > 0) {
      return {
        syncStatus: "error",
        total: resultado.total,
        synced: resultado.synced,
        errors: resultado.errors,
      };
    }

    return {
      syncStatus: "pending",
      total: resultado.total,
      synced: resultado.synced,
      errors: resultado.errors,
    };
  } catch (e) {
    const mensagem = mensagemErroSync(e);
    const tentativa = nowIso();

    if (isErroRedeEsperado(e)) {
      logSyncDebug("Sync imediato adiado por falha de rede.", e);
      marcarSyncLocal(avaliacaoPendente, {
        syncStatus: "pending",
        syncError: null,
        lastSyncAttempt: tentativa,
      });
      notificarAtualizacaoAvaliacoes();
      return { syncStatus: "pending", total: 1, synced: 0, errors: 0 };
    }

    logDbWarn("[DB][Supabase] Exceção ao salvar avaliação remota:", e);
    marcarSyncLocal(avaliacaoPendente, {
      syncStatus: "error",
      syncError: mensagem,
      lastSyncAttempt: tentativa,
    });
    notificarAtualizacaoAvaliacoes();
    return { syncStatus: "error", total: 1, synced: 0, errors: 1 };
  }
}

export async function listarAvaliacoesPorAtleta(atletaIdLocal: string): Promise<Avaliacao[]> {
  const locais = listarAvaliacoesLocaisPorAtleta(atletaIdLocal);

  const online = await verificarConectividade();
  if (!online) {
    logSyncDebug("Histórico carregado em modo offline.", {
      atletaId: atletaIdLocal,
      locais: locais.length,
    });
    return locais;
  }

  // Supabase só é consultado depois do cache local e com conexão disponível.
  if (authMode === "supabase" && supabase) {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const userId = session?.user?.id;
      if (userId) {
        const { data, error } = await supabase
          .from("avaliacoes")
          .select("id, atleta_id, user_id, data, dados, updated_at, client_id, deleted_at")
          .eq("user_id", userId)
          .is("deleted_at", null)
          .order("data", { ascending: false });

        sinalizarConectividade(!isErroRedeEsperado(error));

        if (error) {
          if (isErroRedeEsperado(error)) {
            logSyncDebug("Busca remota ignorada por falha de rede.", error);
            return locais;
          }

          logDbWarn("[DB][Supabase] Falha ao buscar avaliações:", error);
          return locais;
        } else if (data) {
          // App ainda usa atletaId local no JSON em dados
          const remotas = data
            .map((row: any) => {
              const dados = row.dados as Avaliacao | null;
              if (!dados) return null;

              return aplicarSyncMeta(dados, {
                remoteId: row.id ?? null,
                userId: row.user_id ?? userId,
                syncStatus: "synced",
                syncError: null,
              });
            })
            .filter((a): a is Avaliacao => !!a)
            .filter((a) => a.atletaId === atletaIdLocal);
          const locaisPendentes = locais.filter(isAvaliacaoPendenteOuErro);
          const mescladas = juntarSemDuplicar(locaisPendentes, remotas);

          // sincroniza cache local com mapeamento correto
          try {
            if (isWeb) {
              salvarCacheWeb(atletaIdLocal, mescladas);
            } else {
              limparCacheSqliteSincronizadoAusente(
                atletaIdLocal,
                remotas.map((avaliacao) => avaliacao.id),
              );

              const paraCache = remotas.map((a) => {
                const remotoRow = data.find(
                  (r: any) => (r.dados as Avaliacao | null)?.id === a.id,
                );
                return {
                  avaliacao: a,
                  remoteId: remotoRow?.id ?? null,
                  userId: remotoRow?.user_id ?? null,
                };
              });

              mesclarCacheSqliteComRemotas(paraCache);
            }
          } catch (e) {
            logDbWarn("[DB][Cache] Falha ao sincronizar cache local:", e);
          }

          return mescladas; // inclusive []
        }
      }
    } catch (e) {
      if (isErroRedeEsperado(e)) {
        logSyncDebug("Busca remota interrompida por rede indisponível.", e);
        return locais;
      }

      logDbWarn("[DB][Supabase] Exceção ao buscar avaliações:", e);
      return locais;
    }
  }

  return locais;
}

export async function syncPendingAvaliacoes(): Promise<{
  total: number;
  synced: number;
  errors: number;
}> {
  if (syncEmAndamento) {
    return { total: 0, synced: 0, errors: 0 };
  }

  syncEmAndamento = true;
  let deveNotificar = false;

  try {
    const user = await obterUsuarioSupabaseAtual();
    if (!user?.id) {
      return { total: 0, synced: 0, errors: 0 };
    }

    const online = await verificarConectividade();
    if (!online) {
      return { total: 0, synced: 0, errors: 0 };
    }

    const pendentes = listarPendentesLocais();
    let synced = 0;
    let errors = 0;

    for (const item of pendentes) {
      const tentativa = nowIso();

      try {
        const remoto = await enviarAvaliacaoParaSupabase(item.avaliacao, user);

        marcarSyncLocal(item.avaliacao, {
          remoteId: remoto?.id ?? item.remoteId ?? null,
          userId: user.id,
          syncStatus: "synced",
          syncError: null,
          lastSyncAttempt: tentativa,
        });

        deveNotificar = true;
        synced += 1;
      } catch (error) {
        const mensagem = mensagemErroSync(error);

        if (isErroRedeEsperado(error)) {
          sinalizarConectividade(false);
          logSyncDebug("Sync pausado por rede indisponível.", {
            id: item.avaliacao.id,
            error,
          });

          marcarSyncLocal(item.avaliacao, {
            remoteId: item.remoteId ?? null,
            userId: user.id,
            syncStatus: "pending",
            syncError: null,
            lastSyncAttempt: tentativa,
          });

          deveNotificar = true;
          break;
        }

        errors += 1;

        logSyncDebug("Falha ao sincronizar avaliação.", {
          id: item.avaliacao.id,
          error,
        });

        marcarSyncLocal(item.avaliacao, {
          remoteId: item.remoteId ?? null,
          userId: user.id,
          syncStatus: "error",
          syncError: mensagem,
          lastSyncAttempt: tentativa,
        });

        deveNotificar = true;
      }
    }

    return { total: pendentes.length, synced, errors };
  } finally {
    syncEmAndamento = false;
    if (deveNotificar) {
      notificarAtualizacaoAvaliacoes();
    }
  }
}
