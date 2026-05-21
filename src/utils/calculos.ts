import {
  ClassificacaoPerda,
  ClassificacaoUrina,
  DadosPosExercicio,
  DadosPreExercicio,
  ResultadoHidratacao,
} from "../types";

function classificarPerda(percentual: number): ClassificacaoPerda {
  if (percentual < 1) return "leve";
  if (percentual < 2) return "moderada";
  if (percentual < 3) return "alta";
  return "critica";
}

function classificarUrina(corUrina: number): ClassificacaoUrina {
  if (corUrina <= 2) return "bem_hidratado";
  if (corUrina === 3) return "adequado";
  if (corUrina === 4) return "desidratado";
  return "muito_desidratado";
}

function gerarAlertas(
  percentual: number,
  corUrina: number,
  sintomas: string[],
  balanco: number,
  pesadoCorretamente: boolean,
  toleranciaPlano?: string,
): string[] {
  const alertas: string[] = [];

  if (percentual >= 3) {
    alertas.push("Perda hídrica crítica. Avaliação profissional necessária.");
  } else if (percentual >= 2) {
    alertas.push("Perda hídrica elevada. Reforce a hidratação imediatamente.");
  }

  if (corUrina === 5) {
    alertas.push("Urina muito escura. Sinal de desidratação severa.");
  }

  if (sintomas.includes("Tontura") || sintomas.includes("Náusea")) {
    alertas.push("Sintomas relatados exigem atenção clínica.");
  }

  if (balanco > 500) {
    alertas.push("Ingestão acima da perda. Risco de hiperidratação.");
  }

  if (!pesadoCorretamente) {
    alertas.push(
      "A padronização da pesagem não foi completa. Interprete o resultado com cautela.",
    );
  }

  if (
    toleranciaPlano &&
    toleranciaPlano !== "Boa" &&
    toleranciaPlano.trim().length > 0
  ) {
    alertas.push(`Tolerância ao plano hídrico relatada: ${toleranciaPlano}.`);
  }

  return alertas;
}

export function calcularResultado(
  pre: DadosPreExercicio,
  pos: DadosPosExercicio,
): ResultadoHidratacao {
  const duracaoHoras = pos.duracaoExercicio > 0 ? pos.duracaoExercicio / 60 : 1;

  const perdaBruta = pre.massaCorporal - pos.massaCorporal;
  const volumeIngeridoLitros = pos.volumeIngerido / 1000;
  const volumeUrinarioLitros = (pos.volumeUrinario ?? 0) / 1000;

  const perdaAjustada = Math.max(
    0,
    perdaBruta + volumeIngeridoLitros - volumeUrinarioLitros,
  );

  const perdaPercentual = (perdaBruta / pre.massaCorporal) * 100;
  const taxaSudorese = (perdaAjustada * 1000) / duracaoHoras;
  const balanco = pos.volumeIngerido - perdaAjustada * 1000;
  const reposicaoRecomendada = Math.max(0, perdaBruta * 1000 * 1.5);

  const sintomasCombinados = [
    ...(pre.sintomas ?? []),
    ...(pos.sintomas ?? []),
  ];

  return {
    taxaSudorese: Math.round(taxaSudorese),
    perdaHidricaAbsoluta: parseFloat(perdaBruta.toFixed(2)),
    perdaHidricaAjustada: parseFloat(perdaAjustada.toFixed(2)),
    perdaHidricaPercentual: parseFloat(perdaPercentual.toFixed(2)),
    balanco: Math.round(balanco),
    reposicaoRecomendada: Math.round(reposicaoRecomendada),
    classificacaoPerda: classificarPerda(perdaPercentual),
    classificacaoUrina: classificarUrina(pre.corUrina),
    alertas: gerarAlertas(
      perdaPercentual,
      pre.corUrina,
      sintomasCombinados,
      balanco,
      pre.pesadoCorretamente,
      pos.toleranciaPlano,
    ),
  };
}