import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import type { Avaliacao } from "../types";

const SEPARADOR_CSV = ";";
const QUEBRA_LINHA_CSV = "\r\n";

export interface ResultadoExportacao {
  sucesso: boolean;
  mensagem: string;
}

export interface ResumoRelatorioExportacao {
  totalSessoes: number;
  mediaTaxaSudorese: number;
  medianaTaxaSudorese: number;
  menorTaxaSudorese: number;
  maiorTaxaSudorese: number;
  variabilidadeTaxa: number;
  mediaPerdaPercentual: number;
  mediaDuracao: number;
  mediaVolumeIngerido: number;
  mediaReposicao: number;
  mediaBalanco: number;
  sessoesAltaCritica: number;
}

export interface ModalidadeRelatorioExportacao {
  modalidade: string;
  totalSessoes: number;
  mediaTaxaSudorese: number;
  medianaTaxaSudorese: number;
  menorTaxaSudorese: number;
  maiorTaxaSudorese: number;
  variabilidadeTaxa: number;
  mediaPerdaPercentual: number;
  sessoesAltaCritica: number;
  ultimaSessao: string;
}

export interface ContextoAmbientalRelatorioExportacao {
  faixa: string;
  totalSessoes: number;
  mediaTaxaSudorese: number;
  mediaPerdaPercentual: number;
  mediaUmidade: number | null;
  sessoesAltaCritica: number;
}

export interface SessaoSemelhanteRelatorioExportacao {
  grupo: string;
  totalSessoes: number;
  mediaTaxaSudorese: number;
  variabilidadeTaxa: number;
  sessoesAltaCritica: number;
}

export interface TendenciaRelatorioExportacao {
  status: string;
  diferenca: number;
  texto: string;
}

export interface DadosRelatorioExportacao {
  periodo: string;
  resumo: ResumoRelatorioExportacao;
  modalidades: ModalidadeRelatorioExportacao[];
  contextoAmbiental: ContextoAmbientalRelatorioExportacao[];
  sessoesSemelhantes: SessaoSemelhanteRelatorioExportacao[];
  leiturasRapidas: string[];
  tendencia: TendenciaRelatorioExportacao;
}

function obterDataArquivo() {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");

  return `${ano}-${mes}-${dia}`;
}

export function gerarNomeArquivoDeltaH(prefixo: string, extensao: string) {
  return `${prefixo}_${obterDataArquivo()}.${extensao}`;
}

function obterDataValida(dataISO: string) {
  const data = new Date(dataISO);
  return Number.isNaN(data.getTime()) ? null : data;
}

function formatarData(dataISO: string) {
  const data = obterDataValida(dataISO);
  if (!data) return dataISO || "";

  return data.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatarHorario(dataISO: string) {
  const data = obterDataValida(dataISO);
  if (!data) return "";

  return data.toLocaleString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatarNumero(valor: number | null | undefined, casas = 0) {
  if (typeof valor !== "number" || !Number.isFinite(valor)) return "";

  return valor.toLocaleString("pt-BR", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

function formatarBooleano(valor: boolean | undefined) {
  if (valor === undefined) return "";
  return valor ? "Sim" : "Não";
}

function juntarTextos(valores?: string[]) {
  return valores?.filter(Boolean).join(" | ") ?? "";
}

function formatarRiscos(avaliacao: Avaliacao) {
  return (
    avaliacao.resultado?.riscos
      ?.map((risco) => `${risco.nivel}: ${risco.categoria} - ${risco.mensagem}`)
      .join(" | ") ?? ""
  );
}

function obterNumeros(
  avaliacoes: Avaliacao[],
  seletor: (avaliacao: Avaliacao) => number | undefined,
) {
  return avaliacoes
    .map(seletor)
    .filter((valor): valor is number => Number.isFinite(valor));
}

function calcularMedia(valores: number[]) {
  if (valores.length === 0) return 0;
  return valores.reduce((soma, valor) => soma + valor, 0) / valores.length;
}

function calcularMediana(valores: number[]) {
  if (valores.length === 0) return 0;

  const ordenados = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenados.length / 2);

  return ordenados.length % 2 === 0
    ? (ordenados[meio - 1] + ordenados[meio]) / 2
    : ordenados[meio];
}

export function isSessaoAltoCritico(avaliacao: Avaliacao) {
  const classificacao = avaliacao.resultado?.classificacaoPerda;
  const riscos = avaliacao.resultado?.riscos ?? [];

  return (
    classificacao === "alta" ||
    classificacao === "critica" ||
    riscos.some((risco) => risco.nivel === "alto" || risco.nivel === "critico")
  );
}

export function calcularResumoAvaliacoes(avaliacoes: Avaliacao[]) {
  const avaliacoesComResultado = avaliacoes.filter(
    (avaliacao) => avaliacao.resultado,
  );
  const taxas = obterNumeros(
    avaliacoesComResultado,
    (avaliacao) => avaliacao.resultado?.taxaSudorese,
  );
  const perdas = obterNumeros(
    avaliacoesComResultado,
    (avaliacao) => avaliacao.resultado?.perdaHidricaPercentual,
  );
  const duracoes = obterNumeros(
    avaliacoes,
    (avaliacao) => avaliacao.posExercicio?.duracaoExercicio,
  );
  const volumesIngeridos = obterNumeros(
    avaliacoes,
    (avaliacao) => avaliacao.posExercicio?.volumeIngerido,
  );
  const volumesUrinarios = obterNumeros(
    avaliacoes,
    (avaliacao) => avaliacao.posExercicio?.volumeUrinario,
  );
  const reposicoes = obterNumeros(
    avaliacoesComResultado,
    (avaliacao) => avaliacao.resultado?.reposicaoRecomendada,
  );
  const balancos = obterNumeros(
    avaliacoesComResultado,
    (avaliacao) => avaliacao.resultado?.balanco,
  );
  const menorTaxaSudorese = taxas.length > 0 ? Math.min(...taxas) : 0;
  const maiorTaxaSudorese = taxas.length > 0 ? Math.max(...taxas) : 0;

  return {
    totalSessoes: avaliacoes.length,
    mediaTaxaSudorese: calcularMedia(taxas),
    medianaTaxaSudorese: calcularMediana(taxas),
    menorTaxaSudorese,
    maiorTaxaSudorese,
    variabilidadeTaxa: maiorTaxaSudorese - menorTaxaSudorese,
    mediaPerdaPercentual: calcularMedia(perdas),
    mediaDuracao: calcularMedia(duracoes),
    mediaVolumeIngerido: calcularMedia(volumesIngeridos),
    mediaVolumeUrinario: calcularMedia(volumesUrinarios),
    mediaReposicaoRecomendada: calcularMedia(reposicoes),
    mediaBalancoHidrico: calcularMedia(balancos),
    sessoesAltaCritica: avaliacoesComResultado.filter(isSessaoAltoCritico)
      .length,
  };
}

function escaparCsv(valor: unknown): string {
  if (valor === null || valor === undefined) return "";

  const texto = String(valor);
  const precisaEscapar =
    texto.includes(SEPARADOR_CSV) ||
    texto.includes('"') ||
    texto.includes("\n") ||
    texto.includes("\r");

  if (!precisaEscapar) return texto;

  return `"${texto.replace(/"/g, '""')}"`;
}

function gerarCsv(linhas: unknown[][]) {
  return linhas
    .map((linha) => linha.map(escaparCsv).join(SEPARADOR_CSV))
    .join(QUEBRA_LINHA_CSV);
}

function baixarArquivoWeb(conteudo: string, nomeArquivo: string, tipo: string) {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }

  const blob = new Blob([conteudo], { type: tipo });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = nomeArquivo;
  link.style.display = "none";

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
  return true;
}

async function compartilharCsvMobile(conteudo: string, nomeArquivo: string) {
  const diretorio = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
  if (!diretorio) {
    throw new Error("Diretório local indisponível para exportar CSV.");
  }

  const uri = `${diretorio}${nomeArquivo}`;
  await FileSystem.writeAsStringAsync(uri, conteudo, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Compartilhamento indisponível neste dispositivo.");
  }

  await Sharing.shareAsync(uri, {
    dialogTitle: nomeArquivo,
    mimeType: "text/csv",
    UTI: "public.comma-separated-values-text",
  });
}

async function exportarConteudoCsv(
  csv: string,
  nomeArquivo: string,
): Promise<ResultadoExportacao> {
  const csvComBom = `\uFEFF${csv}`;

  try {
    if (Platform.OS === "web") {
      const iniciouDownload = baixarArquivoWeb(
        csvComBom,
        nomeArquivo,
        "text/csv;charset=utf-8;",
      );

      return iniciouDownload
        ? { sucesso: true, mensagem: "Arquivo gerado com sucesso." }
        : {
            sucesso: false,
            mensagem: "Ambiente web indisponível para exportação.",
          };
    }

    await compartilharCsvMobile(csvComBom, nomeArquivo);
    return { sucesso: true, mensagem: "Arquivo gerado com sucesso." };
  } catch (error) {
    console.error("[Exportar CSV] erro ao gerar arquivo:", error);
    return {
      sucesso: false,
      mensagem: "Não foi possível gerar o arquivo CSV agora.",
    };
  }
}

const CABECALHO_SESSOES = [
  "id",
  "data",
  "horario",
  "modalidade",
  "duracao prevista",
  "duracao real",
  "intensidade",
  "massa pre",
  "massa pos",
  "volume ingerido",
  "volume urinario",
  "taxa sudorese ml/h",
  "perda absoluta",
  "perda ajustada",
  "perda percentual",
  "balanco hidrico",
  "reposicao recomendada",
  "classificacao perda",
  "classificacao urina",
  "cidade",
  "temperatura",
  "umidade",
  "sensacao termica",
  "exposicao solar",
  "sintomas pre",
  "sintomas pos",
  "tolerancia plano",
  "observacoes pre",
  "observacoes pos",
  "alertas",
];

function criarLinhaSessao(avaliacao: Avaliacao) {
  const pre = avaliacao.preExercicio;
  const pos = avaliacao.posExercicio;
  const resultado = avaliacao.resultado;
  const ambiente = avaliacao.ambiente;

  return [
    avaliacao.id,
    formatarData(avaliacao.data),
    formatarHorario(avaliacao.data),
    pre?.modalidade ?? "",
    formatarNumero(pre?.duracaoPrevista),
    formatarNumero(pos?.duracaoExercicio),
    pre?.intensidadePercebida ?? "",
    formatarNumero(pre?.massaCorporal, 2),
    formatarNumero(pos?.massaCorporal, 2),
    formatarNumero(pos?.volumeIngerido),
    formatarNumero(pos?.volumeUrinario),
    formatarNumero(resultado?.taxaSudorese),
    formatarNumero(resultado?.perdaHidricaAbsoluta, 2),
    formatarNumero(resultado?.perdaHidricaAjustada, 2),
    formatarNumero(resultado?.perdaHidricaPercentual, 2),
    formatarNumero(resultado?.balanco),
    formatarNumero(resultado?.reposicaoRecomendada),
    resultado?.classificacaoPerda ?? "",
    resultado?.classificacaoUrina ?? "",
    ambiente?.cidade ?? "",
    formatarNumero(ambiente?.temperatura),
    formatarNumero(ambiente?.umidade),
    formatarNumero(ambiente?.sensacaoTermica),
    ambiente?.exposicaoSolar ?? "",
    juntarTextos(pre?.sintomas),
    juntarTextos(pos?.sintomas),
    pos?.toleranciaPlano ?? "",
    pre?.observacoes ?? "",
    pos?.observacoes ?? "",
    juntarTextos(resultado?.alertas),
  ];
}

function criarLinhasResumoAvaliacoes(avaliacoes: Avaliacao[]) {
  const resumo = calcularResumoAvaliacoes(avaliacoes);

  return [
    ["Resumo geral"],
    ["Metrica", "Valor"],
    ["Total de sessoes", formatarNumero(resumo.totalSessoes)],
    ["Media da taxa de sudorese (ml/h)", formatarNumero(resumo.mediaTaxaSudorese)],
    [
      "Mediana da taxa de sudorese (ml/h)",
      formatarNumero(resumo.medianaTaxaSudorese),
    ],
    ["Menor taxa de sudorese (ml/h)", formatarNumero(resumo.menorTaxaSudorese)],
    ["Maior taxa de sudorese (ml/h)", formatarNumero(resumo.maiorTaxaSudorese)],
    [
      "Variabilidade da taxa de sudorese (ml/h)",
      formatarNumero(resumo.variabilidadeTaxa),
    ],
    [
      "Media da perda percentual (%)",
      formatarNumero(resumo.mediaPerdaPercentual, 2),
    ],
    ["Media da duracao (min)", formatarNumero(resumo.mediaDuracao)],
    [
      "Media do volume ingerido (ml)",
      formatarNumero(resumo.mediaVolumeIngerido),
    ],
    [
      "Media do volume urinario (ml)",
      formatarNumero(resumo.mediaVolumeUrinario),
    ],
    [
      "Media da reposicao recomendada (ml)",
      formatarNumero(resumo.mediaReposicaoRecomendada),
    ],
    ["Media do balanco hidrico (ml)", formatarNumero(resumo.mediaBalancoHidrico)],
    ["Sessoes alta/critica", formatarNumero(resumo.sessoesAltaCritica)],
    [],
  ];
}

export function gerarCsvSessao(avaliacao: Avaliacao) {
  const pre = avaliacao.preExercicio;
  const pos = avaliacao.posExercicio;
  const ambiente = avaliacao.ambiente;
  const resultado = avaliacao.resultado;
  const checklist = pre?.checklistPadronizacao;

  return gerarCsv([
    ["Relatorio de Sessao - DeltaH"],
    ["Secao", "Campo", "Valor"],
    ["Identificacao", "ID da avaliacao", avaliacao.id],
    ["Identificacao", "Data", formatarData(avaliacao.data)],
    ["Identificacao", "Horario", formatarHorario(avaliacao.data)],
    ["Identificacao", "Modalidade", pre?.modalidade ?? ""],
    [
      "Identificacao",
      "Duracao prevista (min)",
      formatarNumero(pre?.duracaoPrevista),
    ],
    [
      "Identificacao",
      "Duracao real (min)",
      formatarNumero(pos?.duracaoExercicio),
    ],
    ["Identificacao", "Intensidade percebida", pre?.intensidadePercebida ?? ""],
    ["Identificacao", "Vestimenta", pre?.vestimenta ?? ""],
    ["Identificacao", "Equipamento", pre?.equipamento ?? ""],
    ["Pre-exercicio", "Massa corporal (kg)", formatarNumero(pre?.massaCorporal, 2)],
    ["Pre-exercicio", "Cor da urina", formatarNumero(pre?.corUrina)],
    ["Pre-exercicio", "Nivel de sede", formatarNumero(pre?.sede)],
    [
      "Pre-exercicio",
      "Historico recente de hidratacao",
      pre?.historicoHidratacao ?? "",
    ],
    ["Pre-exercicio", "Sintomas", juntarTextos(pre?.sintomas)],
    [
      "Checklist de padronizacao",
      "Bexiga esvaziada",
      formatarBooleano(checklist?.bexigaEsvaziada),
    ],
    [
      "Checklist de padronizacao",
      "Mesma balanca",
      formatarBooleano(checklist?.mesmaBalanca),
    ],
    [
      "Checklist de padronizacao",
      "Superficie nivelada",
      formatarBooleano(checklist?.superficieNivelada),
    ],
    [
      "Checklist de padronizacao",
      "Vestimenta padronizada",
      formatarBooleano(checklist?.vestimentaPadronizada),
    ],
    ["Pre-exercicio", "Observacoes pre-sessao", pre?.observacoes ?? ""],
    ["Ambiente", "Cidade", ambiente?.cidade ?? ""],
    ["Ambiente", "Temperatura (C)", formatarNumero(ambiente?.temperatura)],
    ["Ambiente", "Umidade (%)", formatarNumero(ambiente?.umidade)],
    [
      "Ambiente",
      "Sensacao termica (C)",
      formatarNumero(ambiente?.sensacaoTermica),
    ],
    ["Ambiente", "Vento", formatarNumero(ambiente?.vento)],
    ["Ambiente", "Exposicao solar", ambiente?.exposicaoSolar ?? ""],
    ["Ambiente", "Chuva", formatarBooleano(ambiente?.chuva)],
    ["Pos-exercicio", "Massa corporal (kg)", formatarNumero(pos?.massaCorporal, 2)],
    ["Pos-exercicio", "Volume ingerido (ml)", formatarNumero(pos?.volumeIngerido)],
    ["Pos-exercicio", "Volume urinario (ml)", formatarNumero(pos?.volumeUrinario)],
    ["Pos-exercicio", "Roupa encharcada", formatarBooleano(pos?.roupaEncharcada)],
    [
      "Pos-exercicio",
      "Troca de vestimenta",
      formatarBooleano(pos?.trocaVestimenta),
    ],
    ["Pos-exercicio", "Sintomas", juntarTextos(pos?.sintomas)],
    ["Pos-exercicio", "Tolerancia ao plano hidrico", pos?.toleranciaPlano ?? ""],
    ["Pos-exercicio", "Observacoes pos-sessao", pos?.observacoes ?? ""],
    ["Resultado", "Taxa de sudorese (ml/h)", formatarNumero(resultado?.taxaSudorese)],
    [
      "Resultado",
      "Perda hidrica absoluta (L)",
      formatarNumero(resultado?.perdaHidricaAbsoluta, 2),
    ],
    [
      "Resultado",
      "Perda hidrica ajustada (L)",
      formatarNumero(resultado?.perdaHidricaAjustada, 2),
    ],
    [
      "Resultado",
      "Perda hidrica percentual (%)",
      formatarNumero(resultado?.perdaHidricaPercentual, 2),
    ],
    ["Resultado", "Balanco hidrico (ml)", formatarNumero(resultado?.balanco)],
    [
      "Resultado",
      "Reposicao recomendada (ml)",
      formatarNumero(resultado?.reposicaoRecomendada),
    ],
    ["Resultado", "Classificacao da perda", resultado?.classificacaoPerda ?? ""],
    ["Resultado", "Classificacao da urina", resultado?.classificacaoUrina ?? ""],
    ["Resultado", "Alertas", juntarTextos(resultado?.alertas)],
    ["Resultado", "Riscos", formatarRiscos(avaliacao)],
  ]);
}

export async function exportarCsvSessao(
  avaliacao: Avaliacao,
  nomeArquivo = gerarNomeArquivoDeltaH("deltah_sessao", "csv"),
): Promise<ResultadoExportacao> {
  return exportarConteudoCsv(gerarCsvSessao(avaliacao), nomeArquivo);
}

export function gerarCsvAvaliacoes(avaliacoes: Avaliacao[]): string {
  return gerarCsv([
    ...criarLinhasResumoAvaliacoes(avaliacoes),
    ["Sessoes"],
    CABECALHO_SESSOES,
    ...avaliacoes.map(criarLinhaSessao),
  ]);
}

export async function exportarCsvAvaliacoes(
  avaliacoes: Avaliacao[],
  nomeArquivo = gerarNomeArquivoDeltaH("deltah_historico", "csv"),
): Promise<ResultadoExportacao> {
  if (avaliacoes.length === 0) {
    return { sucesso: false, mensagem: "Não há dados para exportar." };
  }

  return exportarConteudoCsv(gerarCsvAvaliacoes(avaliacoes), nomeArquivo);
}

export function gerarCsvRelatorio(dados: DadosRelatorioExportacao): string {
  const cabecalho = [
    "tipo da linha",
    "secao",
    "grupo",
    "total de sessoes",
    "media taxa sudorese",
    "mediana taxa sudorese",
    "menor taxa",
    "maior taxa",
    "variabilidade",
    "media perda percentual",
    "media duracao",
    "media ingerido",
    "media reposicao",
    "media balanco",
    "sessoes alta critica",
    "detalhe",
  ];

  const resumo = dados.resumo;
  const linhas: unknown[][] = [
    [
      "resumo",
      "Painel longitudinal",
      dados.periodo,
      resumo.totalSessoes,
      resumo.mediaTaxaSudorese,
      resumo.medianaTaxaSudorese,
      resumo.menorTaxaSudorese,
      resumo.maiorTaxaSudorese,
      resumo.variabilidadeTaxa,
      resumo.mediaPerdaPercentual,
      resumo.mediaDuracao,
      resumo.mediaVolumeIngerido,
      resumo.mediaReposicao,
      resumo.mediaBalanco,
      resumo.sessoesAltaCritica,
      "",
    ],
    [
      "tendencia",
      "Tendência do período",
      dados.tendencia.status,
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      `Diferença: ${dados.tendencia.diferenca} ml/h. ${dados.tendencia.texto}`,
    ],
  ];

  dados.modalidades.forEach((grupo) => {
    linhas.push([
      "modalidade",
      "Por modalidade",
      grupo.modalidade,
      grupo.totalSessoes,
      grupo.mediaTaxaSudorese,
      grupo.medianaTaxaSudorese,
      grupo.menorTaxaSudorese,
      grupo.maiorTaxaSudorese,
      grupo.variabilidadeTaxa,
      grupo.mediaPerdaPercentual,
      "",
      "",
      "",
      "",
      grupo.sessoesAltaCritica,
      `Última sessão: ${grupo.ultimaSessao}`,
    ]);
  });

  dados.contextoAmbiental.forEach((grupo) => {
    linhas.push([
      "contexto ambiental",
      "Contexto ambiental",
      grupo.faixa,
      grupo.totalSessoes,
      grupo.mediaTaxaSudorese,
      "",
      "",
      "",
      "",
      grupo.mediaPerdaPercentual,
      "",
      "",
      "",
      "",
      grupo.sessoesAltaCritica,
      grupo.mediaUmidade === null
        ? "Umidade média: sem dados"
        : `Umidade média: ${grupo.mediaUmidade}%`,
    ]);
  });

  dados.sessoesSemelhantes.forEach((grupo) => {
    linhas.push([
      "sessao semelhante",
      "Sessões semelhantes",
      grupo.grupo,
      grupo.totalSessoes,
      grupo.mediaTaxaSudorese,
      "",
      "",
      "",
      grupo.variabilidadeTaxa,
      "",
      "",
      "",
      "",
      "",
      grupo.sessoesAltaCritica,
      "",
    ]);
  });

  dados.leiturasRapidas.forEach((leitura) => {
    linhas.push([
      "leitura rapida",
      "Leituras rápidas",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      leitura,
    ]);
  });

  return gerarCsv([cabecalho, ...linhas]);
}

export async function exportarCsvRelatorio(
  dados: DadosRelatorioExportacao,
  nomeArquivo = gerarNomeArquivoDeltaH("deltah_relatorio", "csv"),
): Promise<ResultadoExportacao> {
  if (dados.resumo.totalSessoes === 0) {
    return { sucesso: false, mensagem: "Não há dados para exportar." };
  }

  return exportarConteudoCsv(gerarCsvRelatorio(dados), nomeArquivo);
}
