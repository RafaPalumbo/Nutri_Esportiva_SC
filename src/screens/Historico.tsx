import React, { useState, useCallback, useMemo, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Header from "../components/Header";
import { colors, fontSize, radius, spacing } from "../theme";
import {
  assinarAtualizacoesAvaliacoes,
  listarAvaliacoesLocaisPorAtleta,
  listarAvaliacoesPorAtleta,
  syncPendingAvaliacoes,
} from "../database";
import { useAuth } from "../context/AuthContext";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import {
  Avaliacao,
  CategoriaRisco,
  ClassificacaoPerda,
  NivelRisco,
  RiscoTriagem,
} from "../types";
import {
  exportarCsvAvaliacoes,
  exportarCsvSessao,
  type ResultadoExportacao,
} from "../utils/exportarCsv";
import { exportarPdfAvaliacoes, exportarPdfSessao } from "../utils/exportarPdf";

const CORES_CLASSIFICACAO: Record<ClassificacaoPerda, string> = {
  leve: "#81C784",
  moderada: "#FFB74D",
  alta: "#FF7043",
  critica: "#E53935",
};

const LABELS_CLASSIFICACAO: Record<ClassificacaoPerda, string> = {
  leve: "Leve",
  moderada: "Moderada",
  alta: "Alta",
  critica: "Crítica",
};

const CORES_RISCO: Record<NivelRisco, string> = {
  baixo: "#81C784",
  moderado: "#FFB74D",
  alto: "#FF7043",
  critico: "#E53935",
};

const LABELS_RISCO: Record<NivelRisco, string> = {
  baixo: "Baixo",
  moderado: "Moderado",
  alto: "Alto",
  critico: "Crítico",
};

const LABELS_CATEGORIA_RISCO: Record<CategoriaRisco, string> = {
  hipoidratacao: "Hipoidratação",
  hiperidratacao: "Hiperidratação",
  hiponatremia: "Hiponatremia",
  calor: "Calor",
  clinico: "Clínico",
  qualidade_medida: "Qualidade da medida",
};

const PESO_RISCO: Record<NivelRisco, number> = {
  baixo: 1,
  moderado: 2,
  alto: 3,
  critico: 4,
};

function formatarDataHora(dataISO: string): string {
  return new Date(dataISO).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function obterRiscoPrincipal(riscos?: RiscoTriagem[]): RiscoTriagem | null {
  if (!riscos || riscos.length === 0) return null;
  return riscos.reduce((maior, atual) =>
    PESO_RISCO[atual.nivel] > PESO_RISCO[maior.nivel] ? atual : maior,
  );
}

function calcularMedia(valores: number[]): number {
  if (valores.length === 0) return 0;
  const soma = valores.reduce((total, valor) => total + valor, 0);
  return soma / valores.length;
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

function logHistoricoWarn(message: string, error?: unknown) {
  if (process.env.NODE_ENV === "production") return;

  if (error) {
    console.warn(message, error);
    return;
  }

  console.warn(message);
}

export default function Historico() {
  const insets = useSafeAreaInsets();
  const { usuario } = useAuth();
  const { isOnline } = useNetworkStatus();
  const atletaId = usuario?.id ?? "";

  const [avaliacoes, setAvaliacoes] = useState<Avaliacao[]>([]);
  const [mensagemExportacao, setMensagemExportacao] = useState("");
  const [exportando, setExportando] = useState<string | null>(null);
  const [sincronizando, setSincronizando] = useState(false);
  const [mensagemSync, setMensagemSync] = useState("");

  const carregarAvaliacoes = useCallback(async () => {
    if (!atletaId) {
      setAvaliacoes([]);
      return;
    }

    const locais = listarAvaliacoesLocaisPorAtleta(atletaId);
    setAvaliacoes(locais);

    try {
      const dados = await listarAvaliacoesPorAtleta(atletaId);
      setAvaliacoes(dados ?? locais);
    } catch (error) {
      logHistoricoWarn("[Historico] erro ao carregar avaliações:", error);
      setAvaliacoes(locais);
    }
  }, [atletaId]);

  const totalPendentes = useMemo(
    () =>
      avaliacoes.filter(
        (avaliacao) =>
          avaliacao.syncStatus === "pending" || avaliacao.syncStatus === "error",
      ).length,
    [avaliacoes],
  );

  const botaoSincronizarOffline = !isOnline;
  const botaoSincronizarDesabilitado = botaoSincronizarOffline || sincronizando;

  useFocusEffect(
    useCallback(() => {
      let ativo = true;

      if (!atletaId) {
        setAvaliacoes([]);
        return () => {
          ativo = false;
        };
      }

      void carregarAvaliacoes().catch((error) => {
        logHistoricoWarn("[Historico] erro ao carregar avaliações:", error);
        if (ativo) setAvaliacoes(listarAvaliacoesLocaisPorAtleta(atletaId));
      });

      return () => {
        ativo = false;
      };
    }, [atletaId, carregarAvaliacoes]),
  );

  useEffect(() => {
    if (!atletaId) return undefined;

    return assinarAtualizacoesAvaliacoes(() => {
      void carregarAvaliacoes();
    });
  }, [atletaId, carregarAvaliacoes]);

  useEffect(() => {
    let ativo = true;

    if (!usuario || !isOnline || totalPendentes === 0) return;

    syncPendingAvaliacoes()
      .then(() => {
        if (ativo) {
          return carregarAvaliacoes();
        }
      })
      .catch((error) => {
        logHistoricoWarn("[Historico] erro no sync automático:", error);
      });

    return () => {
      ativo = false;
    };
  }, [carregarAvaliacoes, isOnline, totalPendentes, usuario]);

  async function handleSincronizar() {
    if (sincronizando) return;

    if (!isOnline) {
      setMensagemSync(
        "Você está offline. A sincronização será tentada quando a conexão voltar.",
      );
      return;
    }

    if (totalPendentes === 0) {
      setMensagemSync("Não há avaliações pendentes para sincronizar.");
      return;
    }

    setSincronizando(true);
    setMensagemSync("");

    try {
      const resultado = await syncPendingAvaliacoes();
      await carregarAvaliacoes();

      if (resultado.total === 0) {
        setMensagemSync(
          totalPendentes > 0
            ? "Sincronização em andamento. O histórico será atualizado em instantes."
            : "Não há avaliações pendentes para sincronizar.",
        );
      } else if (resultado.errors > 0) {
        setMensagemSync(
          `${resultado.synced} avaliação(ões) sincronizada(s), ${resultado.errors} com erro.`,
        );
      } else {
        setMensagemSync(`${resultado.synced} avaliação(ões) sincronizada(s).`);
      }
    } catch (error) {
      logHistoricoWarn("[Historico] erro ao sincronizar:", error);
      setMensagemSync("Não foi possível sincronizar agora. Tente novamente.");
    } finally {
      setSincronizando(false);
    }
  }

  const avaliacoesComResultado = useMemo(
    () => avaliacoes.filter((avaliacao) => avaliacao.resultado),
    [avaliacoes],
  );

  const totalSessoes = avaliacoesComResultado.length;

  const mediaTaxaSudorese = useMemo(() => {
    const taxas = avaliacoesComResultado.map(
      (avaliacao) => avaliacao.resultado?.taxaSudorese ?? 0,
    );
    return Math.round(calcularMedia(taxas));
  }, [avaliacoesComResultado]);

  const mediaPerdaPercentual = useMemo(() => {
    const perdas = avaliacoesComResultado.map(
      (avaliacao) => avaliacao.resultado?.perdaHidricaPercentual ?? 0,
    );
    return Number(calcularMedia(perdas).toFixed(2));
  }, [avaliacoesComResultado]);

  const totalRiscosAltosOuCriticos = useMemo(() => {
    return avaliacoesComResultado.filter(isSessaoAltoCritico).length;
  }, [avaliacoesComResultado]);

  async function executarExportacao(
    chave: string,
    acao: () => Promise<ResultadoExportacao>,
  ) {
    if (exportando) return;

    setExportando(chave);
    setMensagemExportacao("");

    try {
      const retorno = await acao();
      setMensagemExportacao(retorno.mensagem);
    } catch (error) {
      console.error("[Historico] erro ao exportar:", error);
      setMensagemExportacao("Não foi possível gerar o arquivo agora.");
    } finally {
      setExportando(null);
    }
  }

  async function handleExportarHistorico(formato: "csv" | "pdf") {
    if (avaliacoes.length === 0) {
      setMensagemExportacao("Não há dados para exportar.");
      return;
    }

    await executarExportacao(`historico-${formato}`, () =>
      formato === "csv"
        ? exportarCsvAvaliacoes(avaliacoes)
        : exportarPdfAvaliacoes(avaliacoes),
    );
  }

  async function handleExportarSessao(
    avaliacao: Avaliacao,
    formato: "csv" | "pdf",
  ) {
    await executarExportacao(`${avaliacao.id}-${formato}`, () =>
      formato === "csv"
        ? exportarCsvSessao(avaliacao)
        : exportarPdfSessao(avaliacao),
    );
  }

  return (
    <SafeAreaView style={s.root} edges={["left", "right"]}>
      <Header titulo="DeltaH" />

      <ScrollView
        contentContainerStyle={[
          s.scroll,
          { paddingBottom: Math.max(insets.bottom, 16) + 90 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.container}>
          <View style={s.tituloRow}>
            <Text style={s.sectionTitle}>Histórico de Avaliações</Text>

            <View style={s.toolbarAcoes}>
              {usuario ? (
                <View style={s.sincronizarItem}>
                  <TouchableOpacity
                    style={[
                      s.btnToolbar,
                      s.btnSincronizar,
                      botaoSincronizarOffline && s.btnSincronizarOffline,
                    ]}
                    onPress={handleSincronizar}
                    disabled={botaoSincronizarDesabilitado}
                    accessibilityState={{ disabled: botaoSincronizarDesabilitado }}
                  >
                    <Text style={s.btnToolbarText}>
                      {sincronizando ? "Sincronizando..." : "Sincronizar"}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : null}

              {avaliacoes.length > 0 ? (
                <View style={s.exportarTudo}>
                  <Text style={s.exportarLabel}>Exportar tudo</Text>
                  <View style={s.exportarBotoes}>
                    <TouchableOpacity
                      style={[
                        s.btnToolbar,
                        s.btnExportar,
                        exportando && s.btnExportarDisabled,
                      ]}
                      onPress={() => handleExportarHistorico("csv")}
                      disabled={!!exportando}
                    >
                      <Text style={s.btnToolbarText}>CSV</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        s.btnToolbar,
                        s.btnExportar,
                        exportando && s.btnExportarDisabled,
                      ]}
                      onPress={() => handleExportarHistorico("pdf")}
                      disabled={!!exportando}
                    >
                      <Text style={s.btnToolbarText}>PDF</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null}
            </View>
          </View>

          {mensagemExportacao ? (
            <View style={s.feedbackBox}>
              <Text style={s.feedbackText}>{mensagemExportacao}</Text>
            </View>
          ) : null}

          {mensagemSync ? (
            <View style={s.feedbackBox}>
              <Text style={s.feedbackText}>{mensagemSync}</Text>
            </View>
          ) : null}

          {!usuario ? (
            <View style={s.vazio}>
              <Text style={s.vazioTexto}>
                Faça login para visualizar seu histórico.
              </Text>
            </View>
          ) : totalSessoes === 0 ? (
            <View style={s.vazio}>
              <Text style={s.vazioTexto}>Nenhuma avaliação registrada ainda.</Text>
            </View>
          ) : (
            <>
              <View style={s.painel}>
                <Text style={s.painelTitulo}>Resumo rápido</Text>

                <View style={s.painelGrid}>
                  <View style={s.painelMetric}>
                    <Text style={s.painelValor}>{totalSessoes}</Text>
                    <Text style={s.painelLabel}>sessões</Text>
                  </View>

                  <View style={s.painelMetric}>
                    <Text style={s.painelValor}>{mediaTaxaSudorese}</Text>
                    <Text style={s.painelLabel}>média ml/h</Text>
                  </View>

                  <View style={s.painelMetric}>
                    <Text style={s.painelValor}>{mediaPerdaPercentual}%</Text>
                    <Text style={s.painelLabel}>média perda</Text>
                  </View>

                  <View style={s.painelMetric}>
                    <Text style={s.painelValor}>
                      {totalRiscosAltosOuCriticos}
                    </Text>
                    <Text style={s.painelLabel}>sessões alta/crítica</Text>
                  </View>
                </View>
              </View>

              {avaliacoesComResultado.map((avaliacao) => {
                const resultado = avaliacao.resultado;
                if (!resultado) return null;

                const ambiente = avaliacao.ambiente;
                const riscoPrincipal = obterRiscoPrincipal(resultado.riscos);
                const primeiroAlerta = resultado.alertas?.[0];
                const syncStatus = avaliacao.syncStatus ?? "synced";

                return (
                  <View key={avaliacao.id} style={s.card}>
                    <View style={s.cardTopo}>
                      <View style={s.cardDataContainer}>
                        <Text style={s.cardData}>
                          {formatarDataHora(avaliacao.data)}
                        </Text>

                        {avaliacao.preExercicio.modalidade && (
                          <Text style={s.cardSubInfo}>
                            {avaliacao.preExercicio.modalidade}
                          </Text>
                        )}
                      </View>

                      <View style={s.badgesColuna}>
                        <View
                          style={[
                            s.badge,
                            {
                              backgroundColor:
                                CORES_CLASSIFICACAO[
                                  resultado.classificacaoPerda
                                ],
                            },
                          ]}
                        >
                          <Text style={s.badgeText}>
                            {
                              LABELS_CLASSIFICACAO[
                                resultado.classificacaoPerda
                              ]
                            }
                          </Text>
                        </View>

                        <View
                          style={[
                            s.syncBadge,
                            syncStatus === "error" && s.syncBadgeErro,
                            syncStatus === "synced" && s.syncBadgeOk,
                          ]}
                        >
                          <Text style={s.syncBadgeText}>
                            {syncStatus === "synced"
                              ? "Sincronizado"
                              : syncStatus === "error"
                                ? "Erro ao sincronizar"
                                : "Pendente de sincronização"}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {syncStatus === "error" && avaliacao.syncError ? (
                      <Text style={s.syncErroTexto}>{avaliacao.syncError}</Text>
                    ) : null}

                    <View style={s.cardMetrics}>
                      <View style={s.metric}>
                        <Text style={s.metricValor}>
                          {resultado.taxaSudorese}
                        </Text>
                        <Text style={s.metricLabel}>ml/h</Text>
                      </View>

                      <View style={s.metric}>
                        <Text style={s.metricValor}>
                          {resultado.perdaHidricaPercentual}%
                        </Text>
                        <Text style={s.metricLabel}>perda</Text>
                      </View>

                      <View style={s.metric}>
                        <Text style={s.metricValor}>
                          {resultado.reposicaoRecomendada}
                        </Text>
                        <Text style={s.metricLabel}>ml repor</Text>
                      </View>
                    </View>

                    {ambiente && (
                      <View style={s.infoBox}>
                        <Text style={s.infoTitulo}>Ambiente</Text>
                        <Text style={s.infoTexto}>
                          {ambiente.cidade} • {ambiente.temperatura}°C • umidade{" "}
                          {ambiente.umidade}%
                        </Text>
                      </View>
                    )}

                    {riscoPrincipal && (
                      <View style={s.riscoBox}>
                        <View
                          style={[
                            s.riscoBadge,
                            {
                              backgroundColor:
                                CORES_RISCO[riscoPrincipal.nivel],
                            },
                          ]}
                        >
                          <Text style={s.riscoBadgeText}>
                            {LABELS_RISCO[riscoPrincipal.nivel]}
                          </Text>
                        </View>

                        <View style={s.riscoConteudo}>
                          <Text style={s.riscoTitulo}>
                            Risco principal:{" "}
                            {
                              LABELS_CATEGORIA_RISCO[
                                riscoPrincipal.categoria
                              ]
                            }
                          </Text>
                          <Text style={s.riscoMensagem}>
                            {riscoPrincipal.mensagem}
                          </Text>
                        </View>
                      </View>
                    )}

                    {!riscoPrincipal && primeiroAlerta && (
                      <Text style={s.alerta}>• {primeiroAlerta}</Text>
                    )}

                    <View style={s.exportarSessao}>
                      <Text style={s.exportarSessaoLabel}>Exportar sessão</Text>
                      <View style={s.exportarBotoes}>
                        <TouchableOpacity
                          style={[
                            s.btnExportarSessao,
                            exportando && s.btnExportarDisabled,
                          ]}
                          onPress={() => handleExportarSessao(avaliacao, "csv")}
                          disabled={!!exportando}
                        >
                          <Text style={s.btnExportarSessaoText}>CSV</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[
                            s.btnExportarSessao,
                            exportando && s.btnExportarDisabled,
                          ]}
                          onPress={() => handleExportarSessao(avaliacao, "pdf")}
                          disabled={!!exportando}
                        >
                          <Text style={s.btnExportarSessaoText}>PDF</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              })}
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingHorizontal: spacing.md, paddingTop: spacing.md },
  container: {
    width: "100%",
    maxWidth: Platform.OS === "web" ? 980 : 560,
    alignSelf: "center",
  },
  tituloRow: {
    flexDirection: Platform.OS === "web" ? "row" : "column",
    alignItems: Platform.OS === "web" ? "flex-end" : "stretch",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    color: colors.primary,
    fontWeight: "800",
    fontSize: fontSize.xl,
    flex: Platform.OS === "web" ? 1 : undefined,
    width: Platform.OS === "web" ? undefined : "100%",
  },
  toolbarAcoes: {
    flexDirection: Platform.OS === "web" ? "row" : "column",
    alignItems: Platform.OS === "web" ? "flex-end" : "stretch",
    justifyContent: "flex-end",
    gap: spacing.sm,
    width: Platform.OS === "web" ? undefined : "100%",
  },
  sincronizarItem: {
    alignItems: Platform.OS === "web" ? "flex-end" : "stretch",
    justifyContent: "flex-end",
  },
  btnToolbar: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  btnToolbarText: {
    color: colors.white,
    fontWeight: "800",
    fontSize: fontSize.sm,
  },
  btnSincronizar: {
    alignSelf: Platform.OS === "web" ? "flex-end" : "stretch",
  },
  btnSincronizarOffline: {
    opacity: 0.55,
  },
  btnExportar: {
    backgroundColor: colors.primary,
  },
  btnExportarDisabled: {
    opacity: 0.55,
  },
  exportarTudo: {
    alignItems: Platform.OS === "web" ? "flex-end" : "flex-start",
    gap: spacing.xs,
    width: Platform.OS === "web" ? undefined : "100%",
  },
  exportarLabel: {
    color: "#666",
    fontSize: fontSize.xs,
    fontWeight: "700",
  },
  exportarBotoes: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
    width: Platform.OS === "web" ? undefined : "100%",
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
  vazio: {
    alignItems: "center",
    marginTop: spacing.xl,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  vazioTexto: { color: "#666", fontSize: fontSize.md },
  painel: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: "#F1F1F1",
  },
  painelTitulo: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: "800",
    marginBottom: spacing.sm,
  },
  painelGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  painelMetric: {
    width: "48%",
    backgroundColor: "#FAFAFA",
    borderRadius: radius.md,
    padding: spacing.sm,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#F0F0F0",
  },
  painelValor: {
    color: colors.primary,
    fontSize: fontSize.xl,
    fontWeight: "800",
  },
  painelLabel: {
    color: "#666",
    fontSize: fontSize.xs,
    fontWeight: "700",
    textAlign: "center",
    marginTop: spacing.xs,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: "#F1F1F1",
  },
  cardTopo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  cardDataContainer: { flex: 1 },
  cardData: {
    fontSize: fontSize.md,
    fontWeight: "800",
    color: colors.text,
  },
  cardSubInfo: {
    fontSize: fontSize.xs,
    color: "#666",
    marginTop: spacing.xs,
  },
  badge: {
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  badgeText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: fontSize.xs,
  },
  badgesColuna: {
    alignItems: "flex-end",
    gap: spacing.xs,
  },
  syncBadge: {
    backgroundColor: "#FFF3CD",
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  syncBadgeOk: {
    backgroundColor: "#D8F3DC",
  },
  syncBadgeErro: {
    backgroundColor: "#FFE0E0",
  },
  syncBadgeText: {
    color: colors.text,
    fontSize: fontSize.xs,
    fontWeight: "800",
  },
  syncErroTexto: {
    color: colors.primary,
    fontSize: fontSize.xs,
    fontWeight: "700",
    marginBottom: spacing.xs,
  },
  cardMetrics: {
    flexDirection: "row",
    justifyContent: "space-around",
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    marginTop: spacing.xs,
  },
  metric: { alignItems: "center", flex: 1 },
  metricValor: {
    fontSize: fontSize.lg,
    fontWeight: "800",
    color: colors.primary,
  },
  metricLabel: {
    fontSize: fontSize.xs,
    color: "#666",
    fontWeight: "700",
    marginTop: 2,
  },
  infoBox: {
    backgroundColor: "#FAFAFA",
    borderRadius: radius.md,
    padding: spacing.sm,
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: "#F0F0F0",
  },
  infoTitulo: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "800",
    marginBottom: spacing.xs,
  },
  infoTexto: {
    color: "#555",
    fontSize: fontSize.xs,
    marginBottom: 2,
  },
  riscoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#FFF4F1",
    borderRadius: radius.md,
    padding: spacing.sm,
    marginTop: spacing.sm,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: "#FFE0D7",
  },
  riscoBadge: {
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  riscoBadgeText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: fontSize.xs,
  },
  riscoConteudo: { flex: 1 },
  riscoTitulo: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "800",
    marginBottom: spacing.xs,
  },
  riscoMensagem: {
    color: "#555",
    fontSize: fontSize.xs,
    lineHeight: 17,
  },
  btnExportarSessao: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: "#FFF",
  },
  btnExportarSessaoText: {
    color: colors.primary,
    fontSize: fontSize.sm,
    fontWeight: "800",
  },
  exportarSessao: {
    alignItems: "flex-start",
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  exportarSessaoLabel: {
    color: "#666",
    fontSize: fontSize.xs,
    fontWeight: "700",
  },
  alerta: {
    marginTop: spacing.sm,
    fontSize: fontSize.xs,
    color: "#FF7043",
    fontWeight: "700",
  },
});
