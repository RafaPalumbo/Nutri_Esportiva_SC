import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import type { Avaliacao } from "../types";
import {
  calcularResumoAvaliacoes,
  gerarNomeArquivoDeltaH,
  type DadosRelatorioExportacao,
  type ResultadoExportacao,
} from "./exportarCsv";

function escaparHtml(valor: unknown): string {
  if (valor === null || valor === undefined || valor === "") return "-";

  return String(valor)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatarDataHora(dataISO: string) {
  const data = new Date(dataISO);
  if (Number.isNaN(data.getTime())) return escaparHtml(dataISO || "-");

  return escaparHtml(
    data.toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
  );
}

function formatarNumero(valor: number | null | undefined, casas = 0) {
  if (!Number.isFinite(valor)) return "-";

  return escaparHtml(
    Number(valor).toLocaleString("pt-BR", {
      minimumFractionDigits: casas,
      maximumFractionDigits: casas,
    }),
  );
}

function formatarNumeroComUnidade(
  valor: number | null | undefined,
  unidade: string,
  casas = 0,
) {
  const numero = formatarNumero(valor, casas);
  return numero === "-" ? numero : `${numero} ${escaparHtml(unidade)}`;
}

function formatarBooleano(valor: boolean | undefined) {
  if (valor === undefined) return "-";
  return valor ? "Sim" : "Não";
}

function formatarLista(valores?: string[]) {
  return escaparHtml(valores?.filter(Boolean).join(" | ") ?? "");
}

function gerarDocumentoHtml(titulo: string, conteudo: string) {
  return `<!doctype html>
  <html lang="pt-BR">
    <head>
      <meta charset="utf-8" />
      <style>
        * { box-sizing: border-box; }
        body {
          color: #222;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          font-size: 12px;
          line-height: 1.45;
          margin: 0;
          padding: 28px;
        }
        h1 { color: #8B0000; font-size: 24px; margin: 0 0 4px; }
        h2 { color: #8B0000; font-size: 16px; margin: 18px 0 8px; }
        h3 { color: #222; font-size: 14px; margin: 0 0 8px; }
        p { margin: 4px 0; }
        .meta { color: #666; margin-bottom: 18px; }
        .card {
          border: 1px solid #eadede;
          border-radius: 10px;
          margin-bottom: 12px;
          padding: 12px;
          page-break-inside: avoid;
        }
        table { border-collapse: collapse; margin: 8px 0 16px; width: 100%; }
        th, td {
          border-bottom: 1px solid #e6e6e6;
          padding: 6px 4px;
          text-align: left;
          vertical-align: top;
        }
        th { color: #666; font-size: 10px; text-transform: uppercase; }
        ul { margin: 6px 0 0; padding-left: 18px; }
        .pre { white-space: pre-wrap; }
        @media print {
          body { padding: 0; }
        }
      </style>
      <title>${escaparHtml(titulo)}</title>
    </head>
    <body>
      ${conteudo}
    </body>
  </html>`;
}

function gerarTabelaDados(linhas: Array<[string, string]>) {
  return `<table><tbody>${linhas
    .map(
      ([rotulo, valor]) =>
        `<tr><th>${escaparHtml(rotulo)}</th><td class="pre">${valor}</td></tr>`,
    )
    .join("")}</tbody></table>`;
}

function gerarRiscosHtml(avaliacao: Avaliacao) {
  const riscos = avaliacao.resultado?.riscos ?? [];
  if (riscos.length === 0) return "-";

  return `<ul>${riscos
    .map(
      (risco) =>
        `<li><strong>${escaparHtml(risco.nivel)}</strong> · ${escaparHtml(
          risco.categoria,
        )}: ${escaparHtml(risco.mensagem)}</li>`,
    )
    .join("")}</ul>`;
}

function gerarHtmlSessaoCompleta(avaliacao: Avaliacao) {
  const pre = avaliacao.preExercicio;
  const pos = avaliacao.posExercicio;
  const ambiente = avaliacao.ambiente;
  const resultado = avaliacao.resultado;
  const checklist = pre?.checklistPadronizacao;

  return `<h2>1. Identificação da sessão</h2>
    ${gerarTabelaDados([
      ["ID da avaliação", escaparHtml(avaliacao.id)],
      ["Data e horário", formatarDataHora(avaliacao.data)],
      ["Modalidade", escaparHtml(pre?.modalidade)],
      ["Duração prevista", formatarNumeroComUnidade(pre?.duracaoPrevista, "min")],
      ["Duração real", formatarNumeroComUnidade(pos?.duracaoExercicio, "min")],
      ["Intensidade percebida", escaparHtml(pre?.intensidadePercebida)],
      ["Vestimenta", escaparHtml(pre?.vestimenta)],
      ["Equipamento", escaparHtml(pre?.equipamento)],
    ])}

    <h2>2. Dados pré-exercício</h2>
    ${gerarTabelaDados([
      ["Massa corporal", formatarNumeroComUnidade(pre?.massaCorporal, "kg", 2)],
      ["Cor da urina", formatarNumero(pre?.corUrina)],
      ["Nível de sede", formatarNumero(pre?.sede)],
      ["Histórico recente de hidratação", escaparHtml(pre?.historicoHidratacao)],
      ["Sintomas", formatarLista(pre?.sintomas)],
      ["Bexiga esvaziada", escaparHtml(formatarBooleano(checklist?.bexigaEsvaziada))],
      ["Mesma balança", escaparHtml(formatarBooleano(checklist?.mesmaBalanca))],
      [
        "Superfície nivelada",
        escaparHtml(formatarBooleano(checklist?.superficieNivelada)),
      ],
      [
        "Vestimenta padronizada",
        escaparHtml(formatarBooleano(checklist?.vestimentaPadronizada)),
      ],
      ["Observações pré-sessão", escaparHtml(pre?.observacoes)],
    ])}

    <h2>3. Ambiente</h2>
    ${gerarTabelaDados([
      ["Cidade", escaparHtml(ambiente?.cidade)],
      ["Temperatura", formatarNumeroComUnidade(ambiente?.temperatura, "°C")],
      ["Umidade", formatarNumeroComUnidade(ambiente?.umidade, "%")],
      [
        "Sensação térmica",
        formatarNumeroComUnidade(ambiente?.sensacaoTermica, "°C"),
      ],
      ["Vento", formatarNumero(ambiente?.vento)],
      ["Exposição solar", escaparHtml(ambiente?.exposicaoSolar)],
      ["Chuva", escaparHtml(formatarBooleano(ambiente?.chuva))],
    ])}

    <h2>4. Dados pós-exercício</h2>
    ${gerarTabelaDados([
      ["Massa corporal", formatarNumeroComUnidade(pos?.massaCorporal, "kg", 2)],
      ["Volume ingerido", formatarNumeroComUnidade(pos?.volumeIngerido, "ml")],
      ["Volume urinário", formatarNumeroComUnidade(pos?.volumeUrinario, "ml")],
      ["Roupa encharcada", escaparHtml(formatarBooleano(pos?.roupaEncharcada))],
      [
        "Troca de vestimenta",
        escaparHtml(formatarBooleano(pos?.trocaVestimenta)),
      ],
      ["Sintomas", formatarLista(pos?.sintomas)],
      ["Tolerância ao plano hídrico", escaparHtml(pos?.toleranciaPlano)],
      ["Observações pós-sessão", escaparHtml(pos?.observacoes)],
    ])}

    <h2>5. Resultado</h2>
    ${gerarTabelaDados([
      [
        "Taxa de sudorese",
        formatarNumeroComUnidade(resultado?.taxaSudorese, "ml/h"),
      ],
      [
        "Perda hídrica absoluta",
        formatarNumeroComUnidade(resultado?.perdaHidricaAbsoluta, "L", 2),
      ],
      [
        "Perda hídrica ajustada",
        formatarNumeroComUnidade(resultado?.perdaHidricaAjustada, "L", 2),
      ],
      [
        "Perda hídrica percentual",
        formatarNumeroComUnidade(resultado?.perdaHidricaPercentual, "%", 2),
      ],
      ["Balanço hídrico", formatarNumeroComUnidade(resultado?.balanco, "ml")],
      [
        "Reposição recomendada",
        formatarNumeroComUnidade(resultado?.reposicaoRecomendada, "ml"),
      ],
      ["Classificação da perda", escaparHtml(resultado?.classificacaoPerda)],
      ["Classificação da urina", escaparHtml(resultado?.classificacaoUrina)],
      ["Riscos", gerarRiscosHtml(avaliacao)],
    ])}

    <h2>6. Alertas e observações</h2>
    ${gerarTabelaDados([
      ["Alertas", formatarLista(resultado?.alertas)],
      ["Observações pré-sessão", escaparHtml(pre?.observacoes)],
      ["Observações pós-sessão", escaparHtml(pos?.observacoes)],
    ])}`;
}

function gerarHtmlSessaoResumida(avaliacao: Avaliacao, indice: number) {
  const pre = avaliacao.preExercicio;
  const pos = avaliacao.posExercicio;
  const resultado = avaliacao.resultado;

  return `<section class="card">
    <h3>${indice}. ${formatarDataHora(avaliacao.data)} · ${escaparHtml(
      pre?.modalidade ?? "Sem modalidade",
    )}</h3>
    ${gerarTabelaDados([
      ["Duração real", formatarNumeroComUnidade(pos?.duracaoExercicio, "min")],
      ["Taxa de sudorese", formatarNumeroComUnidade(resultado?.taxaSudorese, "ml/h")],
      [
        "Perda percentual",
        formatarNumeroComUnidade(resultado?.perdaHidricaPercentual, "%", 2),
      ],
      ["Volume ingerido", formatarNumeroComUnidade(pos?.volumeIngerido, "ml")],
      ["Volume urinário", formatarNumeroComUnidade(pos?.volumeUrinario, "ml")],
      [
        "Reposição recomendada",
        formatarNumeroComUnidade(resultado?.reposicaoRecomendada, "ml"),
      ],
      ["Classificação da perda", escaparHtml(resultado?.classificacaoPerda)],
      ["Alertas principais", formatarLista(resultado?.alertas)],
    ])}
  </section>`;
}

function criarListaHtml(itens: string[]) {
  if (itens.length === 0) return "<p>-</p>";

  return `<ul>${itens.map((item) => `<li>${escaparHtml(item)}</li>`).join("")}</ul>`;
}

async function compartilharPdfMobile(html: string, nomeArquivo: string) {
  const arquivoGerado = await Print.printToFileAsync({ html });
  const diretorio = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;

  if (!diretorio) {
    throw new Error("Diretório local indisponível para exportar PDF.");
  }

  const uri = `${diretorio}${nomeArquivo}`;
  await FileSystem.deleteAsync(uri, { idempotent: true });
  await FileSystem.copyAsync({ from: arquivoGerado.uri, to: uri });

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Compartilhamento indisponível neste dispositivo.");
  }

  await Sharing.shareAsync(uri, {
    dialogTitle: nomeArquivo,
    mimeType: "application/pdf",
    UTI: "com.adobe.pdf",
  });
}

async function imprimirRelatorioWeb(html: string) {
  if (typeof document === "undefined" || !document.body) {
    throw new Error("Documento web indisponível para gerar PDF.");
  }

  await new Promise<void>((resolve, reject) => {
    const frame = document.createElement("iframe");
    let iniciouImpressao = false;
    let timeoutLimpeza: ReturnType<typeof setTimeout> | null = null;

    const limpar = () => {
      if (timeoutLimpeza) clearTimeout(timeoutLimpeza);
      frame.remove();
    };

    const falhar = (erro: Error) => {
      limpar();
      reject(erro);
    };

    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText =
      "position:fixed;left:-10000px;top:0;width:900px;height:1200px;border:0;opacity:0;pointer-events:none;";

    frame.onload = () => {
      const janelaRelatorio = frame.contentWindow;

      if (!janelaRelatorio) {
        falhar(new Error("Janela do relatório indisponível para gerar PDF."));
        return;
      }

      try {
        janelaRelatorio.addEventListener("afterprint", limpar, { once: true });
        janelaRelatorio.focus();
        janelaRelatorio.print();
        iniciouImpressao = true;

        // Mantém o documento isolado vivo enquanto o navegador prepara o PDF.
        timeoutLimpeza = setTimeout(limpar, 60000);
        resolve();
      } catch (error) {
        falhar(
          error instanceof Error
            ? error
            : new Error("Não foi possível abrir o relatório para impressão."),
        );
      }
    };

    frame.onerror = () => {
      if (!iniciouImpressao) {
        falhar(new Error("Não foi possível carregar o HTML do relatório."));
      }
    };

    frame.srcdoc = html;
    document.body.appendChild(frame);
  });
}

async function exportarHtmlPdf(
  html: string,
  nomeArquivo: string,
): Promise<ResultadoExportacao> {
  try {
    if (Platform.OS === "web") {
      await imprimirRelatorioWeb(html);
      return {
        sucesso: true,
        mensagem: "Arquivo gerado com sucesso.",
      };
    }

    await compartilharPdfMobile(html, nomeArquivo);
    return { sucesso: true, mensagem: "Arquivo gerado com sucesso." };
  } catch (error) {
    console.error("[Exportar PDF] erro ao gerar arquivo:", error);
    return {
      sucesso: false,
      mensagem: "Não foi possível gerar o arquivo PDF agora.",
    };
  }
}

function gerarHtmlResumoAvaliacoes(avaliacoes: Avaliacao[]) {
  const resumo = calcularResumoAvaliacoes(avaliacoes);

  return gerarTabelaDados([
    ["Total de sessões", formatarNumero(resumo.totalSessoes)],
    [
      "Média da taxa de sudorese",
      formatarNumeroComUnidade(resumo.mediaTaxaSudorese, "ml/h"),
    ],
    [
      "Mediana da taxa de sudorese",
      formatarNumeroComUnidade(resumo.medianaTaxaSudorese, "ml/h"),
    ],
    [
      "Menor taxa de sudorese",
      formatarNumeroComUnidade(resumo.menorTaxaSudorese, "ml/h"),
    ],
    [
      "Maior taxa de sudorese",
      formatarNumeroComUnidade(resumo.maiorTaxaSudorese, "ml/h"),
    ],
    [
      "Variabilidade da taxa",
      formatarNumeroComUnidade(resumo.variabilidadeTaxa, "ml/h"),
    ],
    [
      "Média da perda percentual",
      formatarNumeroComUnidade(resumo.mediaPerdaPercentual, "%", 2),
    ],
    ["Média da duração", formatarNumeroComUnidade(resumo.mediaDuracao, "min")],
    [
      "Média do volume ingerido",
      formatarNumeroComUnidade(resumo.mediaVolumeIngerido, "ml"),
    ],
    [
      "Média do volume urinário",
      formatarNumeroComUnidade(resumo.mediaVolumeUrinario, "ml"),
    ],
    [
      "Média da reposição recomendada",
      formatarNumeroComUnidade(resumo.mediaReposicaoRecomendada, "ml"),
    ],
    [
      "Média do balanço hídrico",
      formatarNumeroComUnidade(resumo.mediaBalancoHidrico, "ml"),
    ],
    ["Sessões alta/crítica", formatarNumero(resumo.sessoesAltaCritica)],
  ]);
}

export async function exportarPdfSessao(
  avaliacao: Avaliacao,
  nomeArquivo = gerarNomeArquivoDeltaH("deltah_sessao", "pdf"),
): Promise<ResultadoExportacao> {
  const titulo = "Relatório de Sessão — DeltaH";
  const conteudo = `<h1>${titulo}</h1>
    <p class="meta">Sessão de ${formatarDataHora(
      avaliacao.data,
    )} · Exportado em ${escaparHtml(new Date().toLocaleString("pt-BR"))}</p>
    ${gerarHtmlSessaoCompleta(avaliacao)}`;

  return exportarHtmlPdf(gerarDocumentoHtml(titulo, conteudo), nomeArquivo);
}

export async function exportarPdfAvaliacoes(
  avaliacoes: Avaliacao[],
  nomeArquivo = gerarNomeArquivoDeltaH("deltah_historico", "pdf"),
): Promise<ResultadoExportacao> {
  if (avaliacoes.length === 0) {
    return { sucesso: false, mensagem: "Não há dados para exportar." };
  }

  const titulo = "Relatório Geral de Sessões — DeltaH";
  const conteudo = `<h1>${titulo}</h1>
    <p class="meta">Exportado em ${escaparHtml(
      new Date().toLocaleString("pt-BR"),
    )}</p>
    <h2>Resumo geral</h2>
    ${gerarHtmlResumoAvaliacoes(avaliacoes)}
    <h2>Sessões</h2>
    ${avaliacoes
      .map((avaliacao, indice) => gerarHtmlSessaoResumida(avaliacao, indice + 1))
      .join("")}`;

  return exportarHtmlPdf(gerarDocumentoHtml(titulo, conteudo), nomeArquivo);
}

export async function exportarPdfRelatorio(
  dados: DadosRelatorioExportacao,
  nomeArquivo = gerarNomeArquivoDeltaH("deltah_relatorio", "pdf"),
): Promise<ResultadoExportacao> {
  if (dados.resumo.totalSessoes === 0) {
    return { sucesso: false, mensagem: "Não há dados para exportar." };
  }

  const resumo = dados.resumo;
  const titulo = "Relatório DeltaH";
  const conteudo = `<h1>${titulo}</h1>
    <p class="meta">Exportado em ${escaparHtml(
      new Date().toLocaleString("pt-BR"),
    )} · Período: ${escaparHtml(dados.periodo)}</p>

    <h2>Painel longitudinal</h2>
    ${gerarTabelaDados([
      ["Total de sessões", formatarNumero(resumo.totalSessoes)],
      [
        "Média taxa",
        formatarNumeroComUnidade(resumo.mediaTaxaSudorese, "ml/h"),
      ],
      [
        "Mediana taxa",
        formatarNumeroComUnidade(resumo.medianaTaxaSudorese, "ml/h"),
      ],
      [
        "Menor taxa",
        formatarNumeroComUnidade(resumo.menorTaxaSudorese, "ml/h"),
      ],
      [
        "Maior taxa",
        formatarNumeroComUnidade(resumo.maiorTaxaSudorese, "ml/h"),
      ],
      [
        "Variabilidade",
        formatarNumeroComUnidade(resumo.variabilidadeTaxa, "ml/h"),
      ],
      [
        "Média perda",
        formatarNumeroComUnidade(resumo.mediaPerdaPercentual, "%", 2),
      ],
      ["Média duração", formatarNumeroComUnidade(resumo.mediaDuracao, "min")],
      [
        "Média ingerido",
        formatarNumeroComUnidade(resumo.mediaVolumeIngerido, "ml"),
      ],
      [
        "Média reposição",
        formatarNumeroComUnidade(resumo.mediaReposicao, "ml"),
      ],
      ["Média balanço", formatarNumeroComUnidade(resumo.mediaBalanco, "ml")],
      ["Sessões alta/crítica", formatarNumero(resumo.sessoesAltaCritica)],
    ])}

    <h2>Tendência do período</h2>
    <section class="card">
      <h3>${escaparHtml(dados.tendencia.status)}</h3>
      <p>Diferença média: ${formatarNumero(
        dados.tendencia.diferenca,
      )} ml/h. ${escaparHtml(dados.tendencia.texto)}</p>
    </section>

    <h2>Por modalidade</h2>
    <table>
      <thead><tr><th>Modalidade</th><th>Sessões</th><th>Média</th><th>Mediana</th><th>Faixa taxa</th><th>Perda</th><th>Alta/crítica</th><th>Última sessão</th></tr></thead>
      <tbody>${dados.modalidades
        .map(
          (grupo) =>
            `<tr><td>${escaparHtml(grupo.modalidade)}</td><td>${formatarNumero(
              grupo.totalSessoes,
            )}</td><td>${formatarNumero(
              grupo.mediaTaxaSudorese,
            )} ml/h</td><td>${formatarNumero(
              grupo.medianaTaxaSudorese,
            )} ml/h</td><td>${formatarNumero(
              grupo.menorTaxaSudorese,
            )}–${formatarNumero(grupo.maiorTaxaSudorese)} ml/h</td><td>${formatarNumero(
              grupo.mediaPerdaPercentual,
              2,
            )}%</td><td>${formatarNumero(
              grupo.sessoesAltaCritica,
            )}</td><td>${escaparHtml(grupo.ultimaSessao)}</td></tr>`,
        )
        .join("")}</tbody>
    </table>

    <h2>Contexto ambiental</h2>
    <table>
      <thead><tr><th>Faixa</th><th>Sessões</th><th>Média taxa</th><th>Média perda</th><th>Umidade</th><th>Alta/crítica</th></tr></thead>
      <tbody>${dados.contextoAmbiental
        .map(
          (grupo) =>
            `<tr><td>${escaparHtml(grupo.faixa)}</td><td>${formatarNumero(
              grupo.totalSessoes,
            )}</td><td>${formatarNumero(
              grupo.mediaTaxaSudorese,
            )} ml/h</td><td>${formatarNumero(
              grupo.mediaPerdaPercentual,
              2,
            )}%</td><td>${
              grupo.mediaUmidade === null
                ? "-"
                : `${formatarNumero(grupo.mediaUmidade)}%`
            }</td><td>${formatarNumero(grupo.sessoesAltaCritica)}</td></tr>`,
        )
        .join("")}</tbody>
    </table>

    <h2>Sessões semelhantes</h2>
    ${
      dados.sessoesSemelhantes.length === 0
        ? "<p>Ainda não há sessões semelhantes suficientes para comparação.</p>"
        : `<table><thead><tr><th>Grupo</th><th>Sessões</th><th>Média taxa</th><th>Variação</th><th>Alta/crítica</th></tr></thead>
          <tbody>${dados.sessoesSemelhantes
            .map(
              (grupo) =>
                `<tr><td>${escaparHtml(grupo.grupo)}</td><td>${formatarNumero(
                  grupo.totalSessoes,
                )}</td><td>${formatarNumero(
                  grupo.mediaTaxaSudorese,
                )} ml/h</td><td>${formatarNumero(
                  grupo.variabilidadeTaxa,
                )} ml/h</td><td>${formatarNumero(
                  grupo.sessoesAltaCritica,
                )}</td></tr>`,
            )
            .join("")}</tbody></table>`
    }

    <h2>Leituras rápidas</h2>
    ${criarListaHtml(dados.leiturasRapidas)}`;

  return exportarHtmlPdf(gerarDocumentoHtml(titulo, conteudo), nomeArquivo);
}
