import React, { useEffect, useState } from "react";
import * as Location from "expo-location";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { colors, fontSize, radius, spacing } from "../theme";
import type { DadosAmbiente } from "../types";

interface GeocodingResultado {
  name: string;
  latitude: number;
  longitude: number;
  admin1?: string;
}

interface GeocodingResposta {
  results?: GeocodingResultado[];
}

interface PrevisaoResposta {
  current?: {
    temperature_2m?: number;
    relative_humidity_2m?: number;
    apparent_temperature?: number;
    wind_speed_10m?: number;
    precipitation?: number;
  };
  daily?: {
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_sum?: number[];
  };
}

interface Props {
  onClimaCarregado?: (dados: DadosAmbiente) => void;
}

type Coordenadas = {
  latitude: number;
  longitude: number;
};

type MotivoErroLocalizacao =
  | "permissao"
  | "timeout"
  | "indisponivel"
  | "posicao"
  | "desconhecido";

type ErroLocalizacao = Error & {
  motivoLocalizacao?: MotivoErroLocalizacao;
};

function logClimaDebug(mensagem: string, dados?: unknown) {
  if (process.env.NODE_ENV === "production") return;

  if (dados) {
    console.log(`[ClimaWidget] ${mensagem}`, dados);
    return;
  }

  console.log(`[ClimaWidget] ${mensagem}`);
}

function criarErroLocalizacao(
  motivoLocalizacao: MotivoErroLocalizacao,
  mensagem: string,
): ErroLocalizacao {
  const erro = new Error(mensagem) as ErroLocalizacao;
  erro.motivoLocalizacao = motivoLocalizacao;
  return erro;
}

function obterMotivoErroLocalizacao(error: unknown): MotivoErroLocalizacao {
  if (
    error instanceof Error &&
    "motivoLocalizacao" in error &&
    typeof (error as ErroLocalizacao).motivoLocalizacao === "string"
  ) {
    return (error as ErroLocalizacao).motivoLocalizacao ?? "desconhecido";
  }

  return "desconhecido";
}

function obterLocalizacaoWeb(): Promise<Coordenadas> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(
        criarErroLocalizacao(
          "indisponivel",
          "Geolocalização não disponível neste navegador.",
        ),
      );
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          reject(
            criarErroLocalizacao(
              "permissao",
              "Permissão de localização negada.",
            ),
          );
          return;
        }

        if (error.code === error.TIMEOUT) {
          reject(
            criarErroLocalizacao(
              "timeout",
              "Tempo esgotado ao obter localização.",
            ),
          );
          return;
        }

        reject(
          criarErroLocalizacao(
            "posicao",
            error.message || "Não foi possível obter a localização.",
          ),
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 60000,
      },
    );
  });
}

function numeroValido(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isFinite(valor);
}

function numeroOpcional(valor: unknown): number | undefined {
  return numeroValido(valor) ? valor : undefined;
}

function formatarNumero(valor: number | undefined) {
  if (!numeroValido(valor)) return "--";

  return valor.toLocaleString("pt-BR", {
    maximumFractionDigits: 1,
  });
}

function gerarDica(clima: DadosAmbiente): string {
  if (clima.chuva) return "Há chuva prevista para hoje. Considere o ambiente na sessão.";
  if (clima.temperatura >= 32)
    return "Calor intenso. A hidratação merece atenção antes e durante o treino.";
  if (clima.temperatura >= 26)
    return "Dia quente. O contexto pode elevar a perda de suor.";
  if (clima.umidade < 30)
    return "Umidade baixa. Registre a sessão com atenção ao ambiente.";
  if (clima.temperatura < 15)
    return "Temperatura baixa. O contexto também pode mudar a estratégia da sessão.";
  return "Condições ambientais carregadas para esta sessão.";
}

function formatarCidadeGeocoding(resultado: GeocodingResultado) {
  if (!resultado.admin1 || resultado.admin1 === resultado.name) {
    return resultado.name;
  }

  return `${resultado.name}, ${resultado.admin1}`;
}

async function buscarClimaPorCoordenadas(
  latitude: number,
  longitude: number,
  cidade: string,
): Promise<DadosAmbiente> {
  const current = [
    "temperature_2m",
    "relative_humidity_2m",
    "apparent_temperature",
    "wind_speed_10m",
    "precipitation",
  ].join(",");
  const daily = [
    "temperature_2m_max",
    "temperature_2m_min",
    "precipitation_sum",
  ].join(",");
  const url =
    "https://api.open-meteo.com/v1/forecast" +
    `?latitude=${latitude}&longitude=${longitude}` +
    `&current=${current}&daily=${daily}&timezone=auto&forecast_days=1`;

  logClimaDebug("Chamando Open-Meteo.", { latitude, longitude, url });

  const resposta = await fetch(url);

  if (!resposta.ok) {
    logClimaDebug("Erro da API Open-Meteo.", { status: resposta.status });
    throw new Error(`Open-Meteo retornou ${resposta.status} ao buscar clima.`);
  }

  const previsao = (await resposta.json()) as PrevisaoResposta;
  const temperatura = previsao.current?.temperature_2m;
  const umidade = previsao.current?.relative_humidity_2m;

  if (!numeroValido(temperatura) || !numeroValido(umidade)) {
    logClimaDebug("Resposta Open-Meteo sem dados atuais completos.", previsao);
    throw new Error("Resposta de clima sem temperatura ou umidade atual.");
  }

  const precipitacaoAtual = previsao.current?.precipitation;
  const precipitacaoDia = previsao.daily?.precipitation_sum?.[0];

  return {
    cidade,
    temperatura,
    umidade,
    sensacaoTermica: numeroOpcional(previsao.current?.apparent_temperature),
    vento: numeroOpcional(previsao.current?.wind_speed_10m),
    tempMax: numeroOpcional(previsao.daily?.temperature_2m_max?.[0]),
    tempMin: numeroOpcional(previsao.daily?.temperature_2m_min?.[0]),
    chuva:
      (numeroValido(precipitacaoAtual) && precipitacaoAtual > 0) ||
      (numeroValido(precipitacaoDia) && precipitacaoDia > 0),
  };
}

async function buscarCoordenadasPorCidade(
  cidadeDigitada: string,
): Promise<GeocodingResultado> {
  const cidade = cidadeDigitada.split(",")[0]?.trim();

  if (!cidade || cidade.length < 2) {
    throw new Error("Informe uma cidade para buscar o clima.");
  }

  const url =
    "https://geocoding-api.open-meteo.com/v1/search" +
    `?name=${encodeURIComponent(cidade)}` +
    "&count=5&language=pt&format=json&countryCode=BR";
  logClimaDebug("Chamando geocoding Open-Meteo.", { cidade, url });
  const resposta = await fetch(url);

  if (!resposta.ok) {
    logClimaDebug("Erro da API de geocoding Open-Meteo.", {
      status: resposta.status,
    });
    throw new Error(`Open-Meteo retornou ${resposta.status} ao localizar cidade.`);
  }

  const dados = (await resposta.json()) as GeocodingResposta;
  const resultado = dados.results?.find(
    (item) => numeroValido(item.latitude) && numeroValido(item.longitude),
  );

  if (!resultado) {
    throw new Error("Cidade não encontrada.");
  }

  return resultado;
}

async function obterCidadeDaLocalizacao(latitude: number, longitude: number) {
  try {
    const enderecos = await Location.reverseGeocodeAsync({
      latitude,
      longitude,
    });
    const endereco = enderecos[0];
    return endereco?.city || endereco?.district || null;
  } catch (error) {
    logClimaDebug("Erro ao resolver cidade da localização.", error);
    return null;
  }
}

async function obterCoordenadasAtuais(): Promise<Coordenadas> {
  if (Platform.OS === "web") {
    return await obterLocalizacaoWeb();
  }

  const permissao = await Location.requestForegroundPermissionsAsync();

  if (!permissao.granted) {
    throw criarErroLocalizacao(
      "permissao",
      "Permissão de localização negada.",
    );
  }

  const localizacao = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });

  return {
    latitude: localizacao.coords.latitude,
    longitude: localizacao.coords.longitude,
  };
}

function mensagemErroLocalizacao(error: unknown) {
  const motivo = obterMotivoErroLocalizacao(error);

  if (motivo === "permissao") {
    return "Localização não autorizada. Busque o clima por cidade ou continue sem clima.";
  }

  if (motivo === "timeout") {
    return "A localização demorou para responder. Busque o clima por cidade ou continue sem clima.";
  }

  if (motivo === "indisponivel") {
    return "Geolocalização indisponível neste navegador. Busque o clima por cidade ou continue sem clima.";
  }

  return "Não foi possível carregar o clima da localização atual. Busque por cidade ou continue sem clima.";
}

export default function ClimaWidget({ onClimaCarregado }: Props) {
  const [clima, setClima] = useState<DadosAmbiente | null>(null);
  const [cidadeBusca, setCidadeBusca] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [mostrarBusca, setMostrarBusca] = useState(false);
  const [erro, setErro] = useState("");

  async function carregarClima(
    latitude: number,
    longitude: number,
    cidade: string,
  ) {
    const dados = await buscarClimaPorCoordenadas(latitude, longitude, cidade);
    setClima(dados);
    onClimaCarregado?.(dados);
  }

  async function usarLocalizacao() {
    if (carregando) return;

    setCarregando(true);
    setErro("");

    try {
      const { latitude, longitude } = await obterCoordenadasAtuais();
      logClimaDebug("Localização capturada.", { latitude, longitude });

      const cidade =
        Platform.OS === "web"
          ? "Localização atual"
          : await obterCidadeDaLocalizacao(latitude, longitude);

      if (!cidade && Platform.OS !== "web") {
        setMostrarBusca(true);
        setErro(
          "Localização obtida, mas não foi possível identificar a cidade. Busque o clima por cidade.",
        );
        return;
      }

      await carregarClima(latitude, longitude, cidade ?? "Localização atual");
      setMostrarBusca(false);
    } catch (error) {
      logClimaDebug("Erro ao usar localização atual.", error);
      setMostrarBusca(true);
      setErro(mensagemErroLocalizacao(error));
    } finally {
      setCarregando(false);
    }
  }

  async function buscarPorCidade() {
    if (carregando) return;

    setCarregando(true);
    setErro("");

    try {
      const resultado = await buscarCoordenadasPorCidade(cidadeBusca);

      await carregarClima(
        resultado.latitude,
        resultado.longitude,
        formatarCidadeGeocoding(resultado),
      );
      setMostrarBusca(false);
    } catch (error) {
      logClimaDebug("Erro ao buscar cidade.", error);
      setErro(
        "Não foi possível localizar essa cidade. Verifique o nome e tente novamente.",
      );
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    void usarLocalizacao();
  }, []);

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.titulo}>Clima da sessão</Text>
        {carregando ? <ActivityIndicator color={colors.white} size="small" /> : null}
      </View>

      {clima ? (
        <>
          <View style={s.climaTopo}>
            <View style={s.temperatura}>
              <Text style={s.tempValor}>{formatarNumero(clima.temperatura)}°C</Text>
              <Text style={s.cidade}>{clima.cidade}</Text>
            </View>

            <View style={s.metricas}>
              <Text style={s.metrica}>Umidade {formatarNumero(clima.umidade)}%</Text>
              {typeof clima.sensacaoTermica === "number" ? (
                <Text style={s.metrica}>
                  Sensação {formatarNumero(clima.sensacaoTermica)}°C
                </Text>
              ) : null}
              {typeof clima.vento === "number" ? (
                <Text style={s.metrica}>Vento {formatarNumero(clima.vento)} km/h</Text>
              ) : null}
            </View>
          </View>

          <View style={s.resumoDia}>
            {typeof clima.tempMax === "number" ? (
              <Text style={s.resumoDiaText}>
                Máx. {formatarNumero(clima.tempMax)}°C
              </Text>
            ) : null}
            {typeof clima.tempMin === "number" ? (
              <Text style={s.resumoDiaText}>
                Mín. {formatarNumero(clima.tempMin)}°C
              </Text>
            ) : null}
            {clima.chuva ? <Text style={s.resumoDiaText}>Chuva prevista</Text> : null}
          </View>

          <View style={s.dica}>
            <Text style={s.dicaTexto}>{gerarDica(clima)}</Text>
          </View>
        </>
      ) : (
        <Text style={s.vazioTexto}>
          O clima é opcional. Use sua localização ou busque por cidade.
        </Text>
      )}

      <View style={s.acoes}>
        <TouchableOpacity
          style={[s.botao, carregando && s.botaoDisabled]}
          onPress={usarLocalizacao}
          disabled={carregando}
        >
          <Text style={s.botaoText}>Usar minha localização</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[s.botao, s.botaoSecundario]}
          onPress={() => setMostrarBusca((visivel) => !visivel)}
        >
          <Text style={s.botaoText}>
            {clima ? "Alterar cidade" : "Buscar por cidade"}
          </Text>
        </TouchableOpacity>
      </View>

      {mostrarBusca || (!clima && !carregando) ? (
        <View style={s.busca}>
          <TextInput
            style={s.input}
            value={cidadeBusca}
            onChangeText={setCidadeBusca}
            onSubmitEditing={buscarPorCidade}
            editable={!carregando}
            placeholder="Digite sua cidade"
            placeholderTextColor="#767676"
            returnKeyType="search"
          />
          <TouchableOpacity
            style={[s.botaoBuscar, carregando && s.botaoDisabled]}
            onPress={buscarPorCidade}
            disabled={carregando}
          >
            <Text style={s.botaoBuscarText}>Buscar clima</Text>
          </TouchableOpacity>
          <Text style={s.buscaAjuda}>Ex.: Rio de Janeiro, RJ</Text>
        </View>
      ) : null}

      {erro ? <Text style={s.erro}>{erro}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    width: "100%",
    backgroundColor: "rgba(0,0,0,0.25)",
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  titulo: {
    color: colors.white,
    fontSize: fontSize.sm,
    fontWeight: "800",
  },
  climaTopo: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    justifyContent: "space-between",
  },
  temperatura: {
    minWidth: 126,
  },
  tempValor: {
    color: colors.white,
    fontSize: fontSize.xl,
    fontWeight: "800",
  },
  cidade: {
    color: "rgba(255,255,255,0.84)",
    fontSize: fontSize.sm,
    fontWeight: "700",
    maxWidth: 250,
  },
  metricas: {
    alignItems: "flex-start",
    gap: 2,
  },
  metrica: {
    color: "rgba(255,255,255,0.9)",
    fontSize: fontSize.xs,
    fontWeight: "700",
  },
  resumoDia: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  resumoDiaText: {
    color: colors.white,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: radius.sm,
    fontSize: fontSize.xs,
    fontWeight: "700",
    paddingHorizontal: spacing.xs,
    paddingVertical: 3,
  },
  dica: {
    borderLeftColor: "rgba(255,255,255,0.24)",
    borderLeftWidth: 2,
    paddingLeft: spacing.sm,
  },
  dicaTexto: {
    color: colors.white,
    fontSize: fontSize.xs,
    lineHeight: 17,
  },
  vazioTexto: {
    color: "rgba(255,255,255,0.88)",
    fontSize: fontSize.xs,
    lineHeight: 17,
  },
  acoes: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  botao: {
    borderColor: "rgba(255,255,255,0.55)",
    borderRadius: radius.md,
    borderWidth: 1,
    backgroundColor: "rgba(255,255,255,0.16)",
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  botaoSecundario: {
    backgroundColor: "rgba(0,0,0,0.14)",
  },
  botaoDisabled: {
    opacity: 0.55,
  },
  botaoText: {
    color: colors.white,
    fontSize: fontSize.xs,
    fontWeight: "800",
  },
  busca: {
    alignItems: "flex-start",
    gap: spacing.xs,
  },
  input: {
    width: "100%",
    backgroundColor: colors.white,
    borderRadius: radius.sm,
    color: colors.text,
    fontSize: fontSize.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  botaoBuscar: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  botaoBuscarText: {
    color: colors.primary,
    fontSize: fontSize.xs,
    fontWeight: "800",
  },
  buscaAjuda: {
    color: "rgba(255,255,255,0.72)",
    fontSize: fontSize.xs,
  },
  erro: {
    color: "#FFE0E0",
    fontSize: fontSize.xs,
    fontWeight: "700",
    lineHeight: 17,
  },
});
