import React, { useCallback, useMemo, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import Header from "../components/Header";
import { useAuth } from "../context/AuthContext";
import { listarAvaliacoesPorAtleta } from "../database";
import type { RootStackParamList } from "../navigation";
import { colors, fontSize, radius, spacing } from "../theme";
import type { Avaliacao } from "../types";
import {
  exportarCsvRelatorio,
  type DadosRelatorioExportacao,
  type ResultadoExportacao,
} from "../utils/exportarCsv";
import { exportarPdfRelatorio } from "../utils/exportarPdf";

type Props = NativeStackScreenProps<RootStackParamList, "Relatorios">;
type FiltroPeriodo = "7" | "30" | "todos";

const TEMPO_LIMITE_CARREGAMENTO_MS = 15000;

interface GrupoModalidade {
  modalidade: string;
  sessoes: Avaliacao[];
  mediaTaxa: number;
  medianaTaxa: number;
  menorTaxa: number;
  maiorTaxa: number;
  variabilidadeTaxa: number;
  mediaPerda: number;
  sessoesAltaCritica: number;
  ultimaSessao: string;
}

interface GrupoAmbiental {
  faixa: string;
  sessoes: Avaliacao[];
  mediaTaxa: number;
  mediaPerda: number;
  mediaUmidade: number | null;
  sessoesAltaCritica: number;
}

interface GrupoSemelhante {
  nome: string;
  sessoes: Avaliacao[];
  mediaTaxa: number;
  variacaoTaxa: number;
  sessoesAltaCritica: number;
}

const filtros: Array<{ label: string; valor: FiltroPeriodo }> = [
  { label: "7 dias", valor: "7" },
  { label: "30 dias", valor: "30" },
  { label: "Todos", valor: "todos" },
];

function executarComTimeout<T>(promise: Promise<T>, mensagemErro: string) {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<T>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(mensagemErro));
    }, TEMPO_LIMITE_CARREGAMENTO_MS);
  });

  return Promise.race([promise, timeout]).finally(() => {
    if (timeoutId) clearTimeout(timeoutId);
  });
}

function calcularMedia(valores: number[]): number {
  const validos = valores.filter(Number.isFinite);
  if (validos.length === 0) return 0;

  return validos.reduce((total, valor) => total + valor, 0) / validos.length;
}

function calcularMediana(valores: number[]): number {
  const validos = valores.filter(Number.isFinite).sort((a, b) => a - b);
  if (validos.length === 0) return 0;

  const meio = Math.floor(validos.length / 2);
  if (validos.length % 2 === 0) {
    return (validos[meio - 1] + validos[meio]) / 2;
  }

  return validos[meio];
}

function obterDataValida(data: string): Date | null {
  const parsed = new Date(data);
  if (Number.isNaN(parsed.getTime())) return null;

  return parsed;
}

function filtrarPorPeriodo(
  avaliacoes: Avaliacao[],
  filtro: FiltroPeriodo,
): Avaliacao[] {
  if (filtro === "todos") return avaliacoes;

  const dias = Number(filtro);
  const limite = new Date();
  limite.setHours(0, 0, 0, 0);
  limite.setDate(limite.getDate() - (dias - 1));

  return avaliacoes.filter((avaliacao) => {
    const data = obterDataValida(avaliacao.data);
    return data ? data >= limite : false;
  });
}

function formatarData(data: string): string {
  const dataValida = obterDataValida(data);
  if (!dataValida) return "Data indisponível";

  return dataValida.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatarNumero(valor: number, casas = 0): string {
  if (!Number.isFinite(valor)) return casas > 0 ? "0,00" : "0";

  return valor.toLocaleString("pt-BR", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

function obterNumeros(
  avaliacoes: Avaliacao[],
  seletor: (avaliacao: Avaliacao) => number | undefined,
): number[] {
  return avaliacoes
    .map(seletor)
    .filter((valor): valor is number => Number.isFinite(valor));
}

function getModalidade(avaliacao: Avaliacao): string {
  return avaliacao.preExercicio?.modalidade?.trim() || "Sem categoria";
}

function isSessaoAltoCritico(avaliacao: Avaliacao): boolean {
  const classificacao = avaliacao.resultado?.classificacaoPerda;
  const riscos = avaliacao.resultado?.riscos ?? [];

  const perdaAltaOuCritica =
    classificacao === "alta" || classificacao === "critica";

  const riscoAltoOuCritico = riscos.some(
    (risco) => risco.nivel === "alto" || risco.nivel === "critico",
  );

  return perdaAltaOuCritica || riscoAltoOuCritico;
}

function obterFaixaTemperatura(avaliacao: Avaliacao): string {
  const temperatura = avaliacao.ambiente?.temperatura;

  if (typeof temperatura !== "number" || !Number.isFinite(temperatura)) {
    return "Sem dados climáticos";
  }

  if (temperatura < 18) return "Frio";
  if (temperatura < 25) return "Ameno";
  if (temperatura <= 30) return "Quente";
  return "Muito quente";
}

function obterUltimaSessao(sessoes: Avaliacao[]): string {
  const ultima = sessoes.reduce<Avaliacao | null>((maisRecente, atual) => {
    const dataAtual = obterDataValida(atual.data);
    if (!dataAtual) return maisRecente;
    if (!maisRecente) return atual;

    const dataMaisRecente = obterDataValida(maisRecente.data);
    if (!dataMaisRecente || dataAtual > dataMaisRecente) return atual;

    return maisRecente;
  }, null);

  return ultima ? formatarData(ultima.data) : "Data indisponível";
}

function agruparPorModalidade(avaliacoes: Avaliacao[]): GrupoModalidade[] {
  const grupos = new Map<string, Avaliacao[]>();

  avaliacoes.forEach((avaliacao) => {
    const modalidade = getModalidade(avaliacao);
    const sessoes = grupos.get(modalidade) ?? [];
    sessoes.push(avaliacao);
    grupos.set(modalidade, sessoes);
  });

  return Array.from(grupos.entries())
    .map(([modalidade, sessoes]) => {
      const sessoesComResultado = sessoes.filter((avaliacao) => avaliacao.resultado);
      const taxas = obterNumeros(
        sessoesComResultado,
        (avaliacao) => avaliacao.resultado?.taxaSudorese,
      );
      const perdas = obterNumeros(
        sessoesComResultado,
        (avaliacao) => avaliacao.resultado?.perdaHidricaPercentual,
      );
      const menorTaxa = taxas.length > 0 ? Math.min(...taxas) : 0;
      const maiorTaxa = taxas.length > 0 ? Math.max(...taxas) : 0;

      return {
        modalidade,
        sessoes,
        mediaTaxa: calcularMedia(taxas),
        medianaTaxa: calcularMediana(taxas),
        menorTaxa,
        maiorTaxa,
        variabilidadeTaxa: maiorTaxa - menorTaxa,
        mediaPerda: calcularMedia(perdas),
        sessoesAltaCritica: sessoesComResultado.filter(isSessaoAltoCritico).length,
        ultimaSessao: obterUltimaSessao(sessoes),
      };
    })
    .sort((a, b) => b.sessoes.length - a.sessoes.length);
}

function agruparPorContextoAmbiental(avaliacoes: Avaliacao[]): GrupoAmbiental[] {
  const ordem = ["Frio", "Ameno", "Quente", "Muito quente", "Sem dados climáticos"];
  const grupos = new Map<string, Avaliacao[]>();

  avaliacoes.forEach((avaliacao) => {
    const faixa = obterFaixaTemperatura(avaliacao);
    const sessoes = grupos.get(faixa) ?? [];
    sessoes.push(avaliacao);
    grupos.set(faixa, sessoes);
  });

  return Array.from(grupos.entries())
    .map(([faixa, sessoes]) => {
      const sessoesComResultado = sessoes.filter((avaliacao) => avaliacao.resultado);
      const taxas = obterNumeros(
        sessoesComResultado,
        (avaliacao) => avaliacao.resultado?.taxaSudorese,
      );
      const perdas = obterNumeros(
        sessoesComResultado,
        (avaliacao) => avaliacao.resultado?.perdaHidricaPercentual,
      );
      const umidades = obterNumeros(
        sessoes,
        (avaliacao) => avaliacao.ambiente?.umidade,
      );

      return {
        faixa,
        sessoes,
        mediaTaxa: calcularMedia(taxas),
        mediaPerda: calcularMedia(perdas),
        mediaUmidade: umidades.length > 0 ? calcularMedia(umidades) : null,
        sessoesAltaCritica: sessoesComResultado.filter(isSessaoAltoCritico).length,
      };
    })
    .sort((a, b) => ordem.indexOf(a.faixa) - ordem.indexOf(b.faixa));
}

function agruparSessoesSemelhantes(avaliacoes: Avaliacao[]): GrupoSemelhante[] {
  const grupos = new Map<string, Avaliacao[]>();

  avaliacoes.forEach((avaliacao) => {
    const nome = `${getModalidade(avaliacao)} • ${obterFaixaTemperatura(avaliacao)}`;
    const sessoes = grupos.get(nome) ?? [];
    sessoes.push(avaliacao);
    grupos.set(nome, sessoes);
  });

  return Array.from(grupos.entries())
    .filter(([, sessoes]) => sessoes.length >= 2)
    .map(([nome, sessoes]) => {
      const sessoesComResultado = sessoes.filter((avaliacao) => avaliacao.resultado);
      const taxas = obterNumeros(
        sessoesComResultado,
        (avaliacao) => avaliacao.resultado?.taxaSudorese,
      );
      const menorTaxa = taxas.length > 0 ? Math.min(...taxas) : 0;
      const maiorTaxa = taxas.length > 0 ? Math.max(...taxas) : 0;

      return {
        nome,
        sessoes,
        mediaTaxa: calcularMedia(taxas),
        variacaoTaxa: maiorTaxa - menorTaxa,
        sessoesAltaCritica: sessoesComResultado.filter(isSessaoAltoCritico).length,
      };
    })
    .sort((a, b) => b.sessoes.length - a.sessoes.length);
}

function calcularTendencia(avaliacoes: Avaliacao[]) {
  const ordenadas = avaliacoes
    .filter((avaliacao) => avaliacao.resultado && obterDataValida(avaliacao.data))
    .sort((a, b) => {
      const dataA = obterDataValida(a.data)?.getTime() ?? 0;
      const dataB = obterDataValida(b.data)?.getTime() ?? 0;
      return dataA - dataB;
    });

  if (ordenadas.length < 3) {
    return {
      suficiente: false,
      status: "Dados insuficientes",
      diferenca: 0,
      texto: "São necessárias pelo menos 3 avaliações para estimar tendência.",
    };
  }

  const tamanhoMetade = Math.floor(ordenadas.length / 2);
  const inicio = ordenadas.slice(0, tamanhoMetade);
  const fim = ordenadas.slice(ordenadas.length - tamanhoMetade);
  const mediaInicio = calcularMedia(
    obterNumeros(inicio, (avaliacao) => avaliacao.resultado?.taxaSudorese),
  );
  const mediaFim = calcularMedia(
    obterNumeros(fim, (avaliacao) => avaliacao.resultado?.taxaSudorese),
  );
  const diferenca = mediaFim - mediaInicio;
  const status =
    Math.abs(diferenca) <= 50
      ? "Estável"
      : diferenca > 0
        ? "Aumentando"
        : "Diminuindo";

  return {
    suficiente: true,
    status,
    diferenca,
    texto:
      status === "Estável"
        ? "A média inicial e final do período está parecida."
        : "A comparação usa a média da primeira metade contra a segunda metade do período.",
  };
}

export default function Relatorios({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { usuario } = useAuth();

  const [avaliacoes, setAvaliacoes] = useState<Avaliacao[]>([]);
  const [filtroPeriodo, setFiltroPeriodo] = useState<FiltroPeriodo>("30");
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [exportando, setExportando] = useState<"csv" | "pdf" | null>(null);
  const [mensagemExportacao, setMensagemExportacao] = useState("");

  const carregarAvaliacoes = useCallback(async () => {
    if (!usuario?.id) {
      setAvaliacoes([]);
      setErro(null);
      setCarregando(false);
      return;
    }

    setCarregando(true);
    setErro(null);

    try {
      const dados = await executarComTimeout(
        listarAvaliacoesPorAtleta(usuario.id),
        "Não foi possível carregar seus relatórios. Verifique sua conexão e tente novamente.",
      );
      setAvaliacoes(dados ?? []);
    } catch (error) {
      console.error("[Relatorios] erro ao carregar avaliações:", error);
      setAvaliacoes([]);
      setErro(
        error instanceof Error
          ? error.message
          : "Não foi possível carregar seus relatórios agora.",
      );
    } finally {
      setCarregando(false);
    }
  }, [usuario?.id]);

  useFocusEffect(
    useCallback(() => {
      void carregarAvaliacoes();
    }, [carregarAvaliacoes]),
  );

  const avaliacoesFiltradas = useMemo(
    () => filtrarPorPeriodo(avaliacoes, filtroPeriodo),
    [avaliacoes, filtroPeriodo],
  );

  const avaliacoesComResultado = useMemo(
    () => avaliacoesFiltradas.filter((avaliacao) => avaliacao.resultado),
    [avaliacoesFiltradas],
  );

  const taxasSudorese = useMemo(
    () =>
      obterNumeros(
        avaliacoesComResultado,
        (avaliacao) => avaliacao.resultado?.taxaSudorese,
      ),
    [avaliacoesComResultado],
  );

  const perdasPercentuais = useMemo(
    () =>
      obterNumeros(
        avaliacoesComResultado,
        (avaliacao) => avaliacao.resultado?.perdaHidricaPercentual,
      ),
    [avaliacoesComResultado],
  );

  const duracoes = useMemo(
    () =>
      obterNumeros(
        avaliacoesFiltradas,
        (avaliacao) => avaliacao.posExercicio?.duracaoExercicio,
      ),
    [avaliacoesFiltradas],
  );

  const volumesIngeridos = useMemo(
    () =>
      obterNumeros(
        avaliacoesFiltradas,
        (avaliacao) => avaliacao.posExercicio?.volumeIngerido,
      ),
    [avaliacoesFiltradas],
  );

  const reposicoes = useMemo(
    () =>
      obterNumeros(
        avaliacoesComResultado,
        (avaliacao) => avaliacao.resultado?.reposicaoRecomendada,
      ),
    [avaliacoesComResultado],
  );

  const balancos = useMemo(
    () =>
      obterNumeros(
        avaliacoesComResultado,
        (avaliacao) => avaliacao.resultado?.balanco,
      ),
    [avaliacoesComResultado],
  );

  const menorTaxaSudorese =
    taxasSudorese.length > 0 ? Math.min(...taxasSudorese) : 0;
  const maiorTaxaSudorese =
    taxasSudorese.length > 0 ? Math.max(...taxasSudorese) : 0;
  const variabilidadeTaxa = maiorTaxaSudorese - menorTaxaSudorese;
  const mediaTaxaSudorese = calcularMedia(taxasSudorese);
  const medianaTaxaSudorese = calcularMediana(taxasSudorese);
  const mediaPerdaPercentual = calcularMedia(perdasPercentuais);
  const mediaDuracao = calcularMedia(duracoes);
  const mediaVolumeIngerido = calcularMedia(volumesIngeridos);
  const mediaReposicao = calcularMedia(reposicoes);
  const mediaBalanco = calcularMedia(balancos);
  const sessoesAltaCritica = avaliacoesComResultado.filter(
    isSessaoAltoCritico,
  ).length;

  const gruposModalidade = useMemo(
    () => agruparPorModalidade(avaliacoesFiltradas),
    [avaliacoesFiltradas],
  );
  const gruposAmbientais = useMemo(
    () => agruparPorContextoAmbiental(avaliacoesFiltradas),
    [avaliacoesFiltradas],
  );
  const gruposSemelhantes = useMemo(
    () => agruparSessoesSemelhantes(avaliacoesFiltradas),
    [avaliacoesFiltradas],
  );
  const tendencia = useMemo(
    () => calcularTendencia(avaliacoesFiltradas),
    [avaliacoesFiltradas],
  );

  const leiturasRapidas = useMemo(() => {
    const leituras: string[] = [];

    if (avaliacoesComResultado.length < 3) {
      leituras.push(
        "Registre mais sessões para gerar leituras longitudinais mais confiáveis.",
      );
    }

    if (mediaPerdaPercentual >= 2) {
      leituras.push(
        "A perda média de massa está elevada no período. Vale revisar a estratégia de ingestão de líquidos.",
      );
    }

    if (sessoesAltaCritica > 0) {
      leituras.push(
        "Existem sessões classificadas como alta/crítica no período. Recomenda-se atenção e acompanhamento profissional.",
      );
    }

    if (
      variabilidadeTaxa >= 500 ||
      (mediaTaxaSudorese > 0 && variabilidadeTaxa / mediaTaxaSudorese >= 0.5)
    ) {
      leituras.push(
        "Sua taxa de sudorese variou bastante entre sessões. O contexto do treino e clima pode estar influenciando.",
      );
    }

    if (mediaBalanco > 500) {
      leituras.push(
        "A ingestão média ficou acima da perda estimada. Atenção ao risco de superingestão.",
      );
    }

    if (mediaBalanco < -500) {
      leituras.push(
        "A ingestão média ficou abaixo da perda estimada. Pode ser necessário ajustar a reposição durante a sessão.",
      );
    }

    if (leituras.length === 0) {
      leituras.push("Os dados do período não indicam alertas longitudinais importantes.");
    }

    return leituras;
  }, [
    avaliacoesComResultado.length,
    mediaBalanco,
    mediaPerdaPercentual,
    mediaTaxaSudorese,
    sessoesAltaCritica,
    variabilidadeTaxa,
  ]);

  const dadosRelatorioExportacao = useMemo<DadosRelatorioExportacao>(() => {
    const periodo =
      filtros.find((filtro) => filtro.valor === filtroPeriodo)?.label ??
      "Todos";

    return {
      periodo,
      resumo: {
        totalSessoes: avaliacoesFiltradas.length,
        mediaTaxaSudorese,
        medianaTaxaSudorese,
        menorTaxaSudorese,
        maiorTaxaSudorese,
        variabilidadeTaxa,
        mediaPerdaPercentual,
        mediaDuracao,
        mediaVolumeIngerido,
        mediaReposicao,
        mediaBalanco,
        sessoesAltaCritica,
      },
      modalidades: gruposModalidade.map((grupo) => ({
        modalidade: grupo.modalidade,
        totalSessoes: grupo.sessoes.length,
        mediaTaxaSudorese: grupo.mediaTaxa,
        medianaTaxaSudorese: grupo.medianaTaxa,
        menorTaxaSudorese: grupo.menorTaxa,
        maiorTaxaSudorese: grupo.maiorTaxa,
        variabilidadeTaxa: grupo.variabilidadeTaxa,
        mediaPerdaPercentual: grupo.mediaPerda,
        sessoesAltaCritica: grupo.sessoesAltaCritica,
        ultimaSessao: grupo.ultimaSessao,
      })),
      contextoAmbiental: gruposAmbientais.map((grupo) => ({
        faixa: grupo.faixa,
        totalSessoes: grupo.sessoes.length,
        mediaTaxaSudorese: grupo.mediaTaxa,
        mediaPerdaPercentual: grupo.mediaPerda,
        mediaUmidade: grupo.mediaUmidade,
        sessoesAltaCritica: grupo.sessoesAltaCritica,
      })),
      sessoesSemelhantes: gruposSemelhantes.map((grupo) => ({
        grupo: grupo.nome,
        totalSessoes: grupo.sessoes.length,
        mediaTaxaSudorese: grupo.mediaTaxa,
        variabilidadeTaxa: grupo.variacaoTaxa,
        sessoesAltaCritica: grupo.sessoesAltaCritica,
      })),
      leiturasRapidas,
      tendencia: {
        status: tendencia.status,
        diferenca: tendencia.diferenca,
        texto: tendencia.texto,
      },
    };
  }, [
    avaliacoesFiltradas.length,
    filtroPeriodo,
    gruposAmbientais,
    gruposModalidade,
    gruposSemelhantes,
    leiturasRapidas,
    maiorTaxaSudorese,
    mediaBalanco,
    mediaDuracao,
    mediaPerdaPercentual,
    mediaReposicao,
    mediaTaxaSudorese,
    mediaVolumeIngerido,
    medianaTaxaSudorese,
    menorTaxaSudorese,
    sessoesAltaCritica,
    tendencia.diferenca,
    tendencia.status,
    tendencia.texto,
    variabilidadeTaxa,
  ]);

  const semAvaliacoes = !carregando && avaliacoesFiltradas.length === 0;

  async function executarExportacao(
    formato: "csv" | "pdf",
    acao: () => Promise<ResultadoExportacao>,
  ) {
    if (exportando) return;

    if (avaliacoesFiltradas.length === 0) {
      setMensagemExportacao("Não há dados para exportar.");
      return;
    }

    setExportando(formato);
    setMensagemExportacao("");

    try {
      const retorno = await acao();
      setMensagemExportacao(retorno.mensagem);
    } catch (error) {
      console.error("[Relatorios] erro ao exportar relatório:", error);
      setMensagemExportacao("Não foi possível gerar o arquivo agora.");
    } finally {
      setExportando(null);
    }
  }

  async function handleExportarRelatorio(formato: "csv" | "pdf") {
    await executarExportacao(formato, () =>
      formato === "csv"
        ? exportarCsvRelatorio(dadosRelatorioExportacao)
        : exportarPdfRelatorio(dadosRelatorioExportacao),
    );
  }

  return (
    <SafeAreaView style={s.root} edges={["left", "right"]}>
      <Header titulo="DeltaH" />

      <ScrollView
        contentContainerStyle={[
          s.scroll,
          { paddingBottom: Math.max(insets.bottom, 20) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.container}>
          <Text style={s.titulo}>Relatórios</Text>
          <Text style={s.subtitulo}>
            Resumo dos seus históricos por período e tipo de sessão.
          </Text>

          <View style={s.filtros}>
            {filtros.map((filtro) => {
              const selecionado = filtroPeriodo === filtro.valor;

              return (
                <TouchableOpacity
                  key={filtro.valor}
                  style={[s.filtroChip, selecionado && s.filtroChipAtivo]}
                  onPress={() => setFiltroPeriodo(filtro.valor)}
                  activeOpacity={0.85}
                >
                  <Text
                    style={[
                      s.filtroChipText,
                      selecionado && s.filtroChipTextAtivo,
                    ]}
                  >
                    {filtro.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={s.exportarRelatorio}>
            <Text style={s.exportarTitulo}>Exportar período filtrado</Text>
            <View style={s.exportarBotoes}>
              <TouchableOpacity
                style={[s.btnExportar, exportando && s.btnExportarDisabled]}
                onPress={() => handleExportarRelatorio("csv")}
                disabled={!!exportando}
              >
                <Text style={s.btnExportarText}>CSV</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[s.btnExportar, exportando && s.btnExportarDisabled]}
                onPress={() => handleExportarRelatorio("pdf")}
                disabled={!!exportando}
              >
                <Text style={s.btnExportarText}>PDF</Text>
              </TouchableOpacity>
            </View>
          </View>

          {mensagemExportacao ? (
            <View style={s.feedbackBox}>
              <Text style={s.feedbackText}>{mensagemExportacao}</Text>
            </View>
          ) : null}

          {carregando ? (
            <View style={s.estadoCard}>
              <ActivityIndicator color={colors.primary} />
              <Text style={s.estadoTexto}>Carregando relatórios...</Text>
            </View>
          ) : erro ? (
            <View style={s.estadoCard}>
              <Text style={s.estadoTitulo}>Não foi possível carregar</Text>
              <Text style={s.estadoTexto}>{erro}</Text>
              <TouchableOpacity
                style={s.btnPrimario}
                onPress={() => {
                  void carregarAvaliacoes();
                }}
                activeOpacity={0.86}
              >
                <Text style={s.btnPrimarioText}>Tentar novamente</Text>
              </TouchableOpacity>
            </View>
          ) : semAvaliacoes ? (
            <View style={s.estadoCard}>
              <Text style={s.estadoTitulo}>Nenhuma avaliação encontrada</Text>
              <Text style={s.estadoTexto}>
                Nenhuma avaliação encontrada para gerar relatórios.
              </Text>
            </View>
          ) : (
            <>
              <Text style={s.sectionTitle}>Painel longitudinal</Text>

              <View style={s.painelLongitudinal}>
                <View style={s.painelGrupo}>
                  <Text style={s.painelGrupoTitulo}>Visão geral</Text>
                  <View style={s.painelLinha}>
                    <PainelMetrica
                      valor={formatarNumero(avaliacoesFiltradas.length)}
                      label="Total de sessões"
                    />
                    <PainelMetrica
                      valor={formatarNumero(sessoesAltaCritica)}
                      label="Sessões alta/crítica"
                    />
                    <PainelMetrica
                      valor={`${formatarNumero(mediaPerdaPercentual, 2)}%`}
                      label="Média perda"
                    />
                  </View>
                </View>

                <View style={s.painelDivisor} />

                <View style={s.painelGrupo}>
                  <Text style={s.painelGrupoTitulo}>Taxa de sudorese</Text>
                  <View style={s.taxaPainel}>
                    <View style={s.taxaDestaque}>
                      <Text style={s.taxaDestaqueValor}>
                        {formatarNumero(mediaTaxaSudorese)}
                      </Text>
                      <Text style={s.taxaDestaqueUnidade}>ml/h</Text>
                      <Text style={s.taxaDestaqueLabel}>Média</Text>
                    </View>

                    <View style={s.taxaMetricas}>
                      <PainelMetrica
                        valor={formatarNumero(medianaTaxaSudorese)}
                        label="Mediana"
                      />
                      <PainelMetrica
                        valor={formatarNumero(menorTaxaSudorese)}
                        label="Menor"
                      />
                      <PainelMetrica
                        valor={formatarNumero(maiorTaxaSudorese)}
                        label="Maior"
                      />
                      <PainelMetrica
                        valor={formatarNumero(variabilidadeTaxa)}
                        label="Variabilidade"
                      />
                    </View>
                  </View>
                </View>

                <View style={s.painelDivisor} />

                <View style={s.painelGrupo}>
                  <Text style={s.painelGrupoTitulo}>Ingestão e reposição</Text>
                  <View style={s.painelLinha}>
                    <PainelMetrica
                      valor={`${formatarNumero(mediaVolumeIngerido)} ml`}
                      label="Média ingerido"
                    />
                    <PainelMetrica
                      valor={`${formatarNumero(mediaReposicao)} ml`}
                      label="Média reposição"
                    />
                    <PainelMetrica
                      valor={`${formatarNumero(mediaBalanco)} ml`}
                      label="Média balanço"
                    />
                  </View>
                </View>

                <View style={s.painelDivisor} />

                <View style={s.painelGrupo}>
                  <Text style={s.painelGrupoTitulo}>Sessão</Text>
                  <View style={s.sessaoMetrica}>
                    <PainelMetrica
                      valor={`${formatarNumero(mediaDuracao)} min`}
                      label="Média duração"
                    />
                  </View>
                </View>
              </View>

              <Text style={s.sectionTitle}>Tendência do período</Text>
              <View style={s.card}>
                <Text style={s.tendenciaStatus}>{tendencia.status}</Text>
                <Text style={s.cardTexto}>
                  {tendencia.suficiente
                    ? `Diferença média entre início e final: ${formatarNumero(
                        tendencia.diferenca,
                      )} ml/h. ${tendencia.texto}`
                    : tendencia.texto}
                </Text>
              </View>

              <Text style={s.sectionTitle}>Por modalidade</Text>
              {gruposModalidade.map((grupo) => (
                <View key={grupo.modalidade} style={s.card}>
                  <View style={s.cardTopo}>
                    <View style={s.cardTituloBox}>
                      <Text style={s.cardTitulo}>{grupo.modalidade}</Text>
                      <Text style={s.cardSubtitulo}>
                        {grupo.sessoes.length}{" "}
                        {grupo.sessoes.length === 1 ? "sessão" : "sessões"}
                      </Text>
                    </View>
                    <Badge texto={grupo.ultimaSessao} />
                  </View>

                  <View style={s.metricasLinha}>
                    <Metrica valor={formatarNumero(grupo.mediaTaxa)} label="média ml/h" />
                    <Metrica valor={formatarNumero(grupo.medianaTaxa)} label="mediana ml/h" />
                    <Metrica valor={formatarNumero(grupo.menorTaxa)} label="menor ml/h" />
                    <Metrica valor={formatarNumero(grupo.maiorTaxa)} label="maior ml/h" />
                    <Metrica valor={formatarNumero(grupo.variabilidadeTaxa)} label="variação" />
                    <Metrica valor={`${formatarNumero(grupo.mediaPerda, 2)}%`} label="perda média" />
                    <Metrica valor={grupo.sessoesAltaCritica} label="alta/crítica" />
                  </View>
                </View>
              ))}

              <Text style={s.sectionTitle}>Contexto ambiental</Text>
              {gruposAmbientais.map((grupo) => (
                <View key={grupo.faixa} style={s.card}>
                  <View style={s.cardTopo}>
                    <View style={s.cardTituloBox}>
                      <Text style={s.cardTitulo}>{grupo.faixa}</Text>
                      <Text style={s.cardSubtitulo}>
                        {grupo.sessoes.length}{" "}
                        {grupo.sessoes.length === 1 ? "sessão" : "sessões"}
                      </Text>
                    </View>
                  </View>

                  <View style={s.metricasLinha}>
                    <Metrica valor={formatarNumero(grupo.mediaTaxa)} label="média ml/h" />
                    <Metrica valor={`${formatarNumero(grupo.mediaPerda, 2)}%`} label="perda média" />
                    <Metrica
                      valor={
                        grupo.mediaUmidade === null
                          ? "sem dados"
                          : `${formatarNumero(grupo.mediaUmidade)}%`
                      }
                      label="umidade média"
                    />
                    <Metrica valor={grupo.sessoesAltaCritica} label="alta/crítica" />
                  </View>
                </View>
              ))}

              <Text style={s.sectionTitle}>Sessões semelhantes</Text>
              {gruposSemelhantes.length === 0 ? (
                <View style={s.card}>
                  <Text style={s.cardTexto}>
                    Ainda não há sessões semelhantes suficientes para comparação.
                  </Text>
                </View>
              ) : (
                gruposSemelhantes.map((grupo) => (
                  <View key={grupo.nome} style={s.card}>
                    <View style={s.cardTopo}>
                      <View style={s.cardTituloBox}>
                        <Text style={s.cardTitulo}>{grupo.nome}</Text>
                        <Text style={s.cardSubtitulo}>
                          {grupo.sessoes.length} sessões comparáveis
                        </Text>
                      </View>
                    </View>

                    <View style={s.metricasLinha}>
                      <Metrica valor={formatarNumero(grupo.mediaTaxa)} label="média ml/h" />
                      <Metrica valor={formatarNumero(grupo.variacaoTaxa)} label="variação" />
                      <Metrica valor={grupo.sessoesAltaCritica} label="alta/crítica" />
                    </View>
                  </View>
                ))
              )}

              <Text style={s.sectionTitle}>Leituras rápidas</Text>
              <View style={s.card}>
                {leiturasRapidas.map((leitura) => (
                  <Text key={leitura} style={s.leituraTexto}>
                    • {leitura}
                  </Text>
                ))}
              </View>
            </>
          )}

          <View style={s.voltarContainer}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={s.botaoVoltar}
              activeOpacity={0.85}
            >
              <Ionicons name="arrow-back" size={24} color={colors.white} />
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function PainelMetrica({
  valor,
  label,
}: {
  valor: string | number;
  label: string;
}) {
  return (
    <View style={s.painelMetrica}>
      <Text style={s.painelMetricaValor}>{valor}</Text>
      <Text style={s.painelMetricaLabel}>{label}</Text>
    </View>
  );
}

function Metrica({
  valor,
  label,
}: {
  valor: string | number;
  label: string;
}) {
  return (
    <View style={s.metricaItem}>
      <Text style={s.metricaValor}>{valor}</Text>
      <Text style={s.metricaLabel}>{label}</Text>
    </View>
  );
}

function Badge({ texto }: { texto: string }) {
  return (
    <View style={s.badge}>
      <Text style={s.badgeText}>{texto}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  container: {
    width: "100%",
    maxWidth: Platform.OS === "web" ? 980 : 560,
    alignSelf: "center",
  },
  titulo: {
    color: colors.primary,
    fontSize: fontSize.xl,
    fontWeight: "800",
    marginBottom: spacing.xs,
  },
  subtitulo: {
    color: "#666",
    fontSize: fontSize.sm,
    lineHeight: 20,
    marginBottom: spacing.md,
  },
  filtros: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  filtroChip: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.white,
  },
  filtroChipAtivo: {
    backgroundColor: colors.primary,
  },
  filtroChipText: {
    color: colors.primary,
    fontSize: fontSize.sm,
    fontWeight: "700",
  },
  filtroChipTextAtivo: {
    color: colors.white,
  },
  exportarRelatorio: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  exportarTitulo: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "800",
  },
  exportarBotoes: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  btnExportar: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  btnExportarDisabled: {
    opacity: 0.55,
  },
  btnExportarText: {
    color: colors.white,
    fontSize: fontSize.sm,
    fontWeight: "800",
  },
  btnPrimario: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    alignItems: "center",
    marginTop: spacing.sm,
  },
  btnPrimarioText: {
    color: colors.white,
    fontSize: fontSize.sm,
    fontWeight: "800",
  },
  feedbackBox: {
    backgroundColor: "#EAF7F1",
    borderWidth: 1,
    borderColor: "#BEE8D0",
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  feedbackText: {
    color: "#217A47",
    fontSize: fontSize.sm,
    fontWeight: "700",
  },
  estadoCard: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.lg,
    alignItems: "center",
    marginBottom: spacing.md,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 5,
  },
  estadoTitulo: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: "800",
    marginBottom: spacing.xs,
  },
  estadoTexto: {
    color: "#666",
    fontSize: fontSize.sm,
    lineHeight: 20,
    textAlign: "center",
  },
  sectionTitle: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: "800",
    marginBottom: spacing.md,
    marginTop: spacing.sm,
  },
  painelLongitudinal: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: "rgba(214,48,49,0.12)",
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.lg,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 6,
  },
  painelGrupo: {
    gap: spacing.sm,
  },
  painelGrupoTitulo: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: "800",
  },
  painelLinha: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  painelDivisor: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  painelMetrica: {
    minWidth: 128,
    flexGrow: 1,
    flexBasis: Platform.OS === "web" ? "28%" : "45%",
    backgroundColor: "#FAF7F4",
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
  },
  painelMetricaValor: {
    color: colors.primary,
    fontSize: fontSize.lg,
    fontWeight: "800",
    marginBottom: spacing.xs,
  },
  painelMetricaLabel: {
    color: "#666",
    fontSize: fontSize.sm,
    fontWeight: "700",
  },
  taxaPainel: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    alignItems: "stretch",
  },
  taxaDestaque: {
    minWidth: 180,
    flexGrow: 1,
    flexBasis: Platform.OS === "web" ? "34%" : "100%",
    backgroundColor: "#FFF4F4",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "rgba(214,48,49,0.14)",
    padding: spacing.md,
    justifyContent: "center",
  },
  taxaDestaqueValor: {
    color: colors.primary,
    fontSize: 30,
    fontWeight: "800",
  },
  taxaDestaqueUnidade: {
    color: colors.primary,
    fontSize: fontSize.sm,
    fontWeight: "700",
    marginTop: spacing.xs,
  },
  taxaDestaqueLabel: {
    color: "#666",
    fontSize: fontSize.sm,
    fontWeight: "700",
    marginTop: spacing.sm,
  },
  taxaMetricas: {
    flexDirection: "row",
    flexWrap: "wrap",
    flexGrow: 1,
    flexBasis: Platform.OS === "web" ? "60%" : "100%",
    gap: spacing.sm,
  },
  sessaoMetrica: {
    width: "100%",
    maxWidth: 260,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 5,
  },
  cardTopo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  cardTituloBox: {
    flex: 1,
  },
  cardTitulo: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: "800",
    marginBottom: spacing.xs,
  },
  cardSubtitulo: {
    color: "#666",
    fontSize: fontSize.sm,
  },
  cardTexto: {
    color: "#555",
    fontSize: fontSize.sm,
    lineHeight: 21,
  },
  tendenciaStatus: {
    color: colors.primary,
    fontSize: fontSize.lg,
    fontWeight: "800",
    marginBottom: spacing.xs,
  },
  badge: {
    backgroundColor: colors.background,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  badgeText: {
    color: colors.primary,
    fontSize: fontSize.xs,
    fontWeight: "800",
  },
  metricasLinha: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  metricaItem: {
    minWidth: 110,
    flex: 1,
    backgroundColor: "#FAF7F4",
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  metricaValor: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: "800",
  },
  metricaLabel: {
    color: "#666",
    fontSize: fontSize.xs,
    fontWeight: "700",
    marginTop: spacing.xs,
  },
  leituraTexto: {
    color: "#555",
    fontSize: fontSize.sm,
    lineHeight: 22,
    marginBottom: spacing.sm,
  },
  voltarContainer: {
    alignItems: "center",
    marginTop: spacing.lg,
    marginBottom: spacing.lg,
  },
  botaoVoltar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
});
