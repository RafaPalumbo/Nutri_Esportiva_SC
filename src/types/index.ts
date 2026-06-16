export interface Atleta {
  id: string;
  nome: string;
  dataNascimento: string;
  esporte: string;
  equipeId?: string;
}

export type ExposicaoSolar = "baixa" | "moderada" | "alta";

export interface DadosAmbiente {
  temperatura: number;
  umidade: number;
  cidade: string;
  sensacaoTermica?: number;
  vento?: number;
  exposicaoSolar?: ExposicaoSolar;
  tempMax?: number;
  tempMin?: number;
  chuva?: boolean;
}

export interface ChecklistPadronizacao {
  bexigaEsvaziada: boolean;
  mesmaBalanca: boolean;
  superficieNivelada: boolean;
  vestimentaPadronizada: boolean;
}

export interface DadosPreExercicio {
  massaCorporal: number;
  corUrina: number;
  sede: number;
  historicoHidratacao?: string;
  sintomas: string[];
  pesadoCorretamente: boolean;

  modalidade?: string;
  duracaoPrevista?: number;
  intensidadePercebida?: string;
  vestimenta?: string;
  equipamento?: string;
  checklistPadronizacao?: ChecklistPadronizacao;
  observacoes?: string;
}

export interface DadosPosExercicio {
  massaCorporal: number;
  volumeIngerido: number;
  volumeUrinario?: number;
  duracaoExercicio: number;

  roupaEncharcada?: boolean;
  trocaVestimenta?: boolean;
  sintomas?: string[];
  toleranciaPlano?: string;
  observacoes?: string;
}

export interface Avaliacao {
  id: string;
  atletaId: string;
  data: string;
  preExercicio: DadosPreExercicio;
  ambiente?: DadosAmbiente;
  posExercicio?: DadosPosExercicio;
  resultado?: ResultadoHidratacao;
  remoteId?: string | null;
  syncStatus?: "pending" | "synced" | "error";
  syncError?: string | null;
  lastSyncAttempt?: string | null;
}

export type ClassificacaoPerda = "leve" | "moderada" | "alta" | "critica";

export type ClassificacaoUrina =
  | "bem_hidratado"
  | "adequado"
  | "desidratado"
  | "muito_desidratado";

export type NivelRisco = "baixo" | "moderado" | "alto" | "critico";

export type CategoriaRisco =
  | "hipoidratacao"
  | "hiperidratacao"
  | "hiponatremia"
  | "calor"
  | "clinico"
  | "qualidade_medida";

export interface RiscoTriagem {
  id: string;
  categoria: CategoriaRisco;
  nivel: NivelRisco;
  mensagem: string;
  acao: string;
  encaminhar: boolean;
}

export interface RecomendacaoHidratacao {
  ingestaoAlvoMinMlHora: number;
  ingestaoAlvoMaxMlHora: number;
  intervaloMinutos: number;
  volumePorIntervaloMin: number;
  volumePorIntervaloMax: number;
}

export interface ResultadoHidratacao {
  taxaSudorese: number;
  perdaHidricaAbsoluta: number;
  perdaHidricaAjustada?: number;
  perdaHidricaPercentual: number;
  balanco: number;
  reposicaoRecomendada: number;
  recomendacao?: RecomendacaoHidratacao;
  classificacaoPerda: ClassificacaoPerda;
  classificacaoUrina: ClassificacaoUrina;
  alertas: string[];
  riscos?: RiscoTriagem[];
}

export interface Equipe {
  id: string;
  nome: string;
  esporte: string;
}

export type TipoPerfilApp = "atleta" | "profissional" | "ambos";

export interface PerfilApp {
  id: string;
  nome: string;
  email?: string | null;
  tipoPerfil: TipoPerfilApp;
  codigoAtleta?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface EquipeApp {
  id: string;
  nome: string;
  descricao?: string | null;
  ownerId: string;
  createdAt?: string;
  updatedAt?: string;
}

export type StatusVinculoEquipe =
  | "pendente"
  | "ativo"
  | "recusado"
  | "removido";

export interface EquipeAtletaApp {
  id: string;
  equipeId: string;
  atletaUserId: string;
  adicionadoPor: string;
  status: StatusVinculoEquipe;
  createdAt?: string;
  acceptedAt?: string | null;
  consentVersion?: string | null;
  consentText?: string | null;
  consentAcceptedAt?: string | null;
}

export interface AtletaEquipeListItem {
  id: string;
  equipeId: string;
  atletaUserId: string;
  nomeAtleta?: string;
  codigoAtleta?: string | null;
  status: "pendente" | "ativo" | "recusado" | "removido";
  createdAt?: string;
  acceptedAt?: string | null;
  consentVersion?: string | null;
  consentText?: string | null;
  consentAcceptedAt?: string | null;
}

export interface ConviteEquipe {
  id: string;
  equipeId: string;
  nomeEquipe?: string;
  descricaoEquipe?: string | null;
  status: "pendente" | "ativo" | "recusado" | "removido";
  createdAt?: string;
}

export interface AuditLogParams {
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
}

export interface UsuarioLocal {
  id: string;
  nome: string;
  email: string;
  senha: string;
  perfil: "profissional" | "nutricionista" | "atleta";
  criadoEm: string;
}
