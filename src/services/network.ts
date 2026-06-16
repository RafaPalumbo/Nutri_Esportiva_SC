import { AppState, Platform } from "react-native";

export type NetworkListener = (online: boolean) => void;

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
const SUPABASE_CHECK_URL = supabaseUrl
  ? `${supabaseUrl.replace(/\/$/, "")}/auth/v1/settings`
  : "";

const NETWORK_CHECK_TIMEOUT_MS = 4000;
const NETWORK_CHECK_INTERVAL_MS = 10000;

function calcularStatusOnlineInicial() {
  if (Platform.OS === "web" && typeof navigator !== "undefined") {
    return navigator.onLine;
  }

  return true;
}

let ultimoStatusOnline = calcularStatusOnlineInicial();
const networkListeners = new Set<NetworkListener>();

export function isErroRedeEsperado(error: unknown): boolean {
  if (!error) return false;

  const nome =
    error instanceof Error
      ? error.name
      : typeof error === "object" && "name" in error
        ? String((error as { name?: unknown }).name ?? "")
        : "";

  const mensagem =
    error instanceof Error
      ? error.message
      : typeof error === "object" && "message" in error
        ? String((error as { message?: unknown }).message ?? "")
        : String(error);

  const texto = `${nome} ${mensagem}`.toLowerCase();

  return (
    texto.includes("network request failed") ||
    texto.includes("failed to fetch") ||
    texto.includes("fetch failed") ||
    texto.includes("networkerror") ||
    texto.includes("aborterror") ||
    texto.includes("aborted") ||
    texto.includes("timeout") ||
    texto.includes("timed out") ||
    texto.includes("offline")
  );
}

function logNetworkDebug(message: string, data?: unknown) {
  if (process.env.NODE_ENV === "production") return;

  if (data) {
    console.log(`[Network] ${message}`, data);
    return;
  }

  console.log(`[Network] ${message}`);
}

function emitirStatusOnline(online: boolean) {
  ultimoStatusOnline = online;

  for (const listener of networkListeners) {
    listener(online);
  }
}

export function sinalizarConectividade(online: boolean) {
  emitirStatusOnline(online);
}

export function obterStatusOnlineInicial() {
  return ultimoStatusOnline;
}

async function fetchComTimeout(url: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, NETWORK_CHECK_TIMEOUT_MS);

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function verificarConectividade(): Promise<boolean> {
  if (Platform.OS === "web" && typeof navigator !== "undefined") {
    const online = navigator.onLine;
    emitirStatusOnline(online);
    return online;
  }

  if (!SUPABASE_CHECK_URL) {
    emitirStatusOnline(true);
    return true;
  }

  try {
    const response = await fetchComTimeout(SUPABASE_CHECK_URL, {
      method: "GET",
      headers: {
        ...(supabaseAnonKey ? { apikey: supabaseAnonKey } : {}),
        Accept: "application/json",
      },
    });

    const online = response.status > 0;
    emitirStatusOnline(online);
    return online;
  } catch (error) {
    logNetworkDebug("Falha na checagem de conectividade.", error);
    emitirStatusOnline(false);
    return false;
  }
}

export async function atualizarStatusConectividade() {
  return verificarConectividade();
}

export function assinarMudancasConectividade(listener: NetworkListener) {
  networkListeners.add(listener);
  listener(ultimoStatusOnline);

  if (Platform.OS === "web" && typeof window !== "undefined") {
    const handleOnline = () => emitirStatusOnline(true);
    const handleOffline = () => emitirStatusOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      networkListeners.delete(listener);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }

  let ativo = true;

  const verificar = async () => {
    if (ativo) {
      await verificarConectividade();
    }
  };

  const intervalo = setInterval(verificar, NETWORK_CHECK_INTERVAL_MS);
  const appStateSubscription = AppState.addEventListener("change", (state) => {
    if (state === "active") {
      void verificar();
    }
  });

  void verificar();

  return () => {
    ativo = false;
    networkListeners.delete(listener);
    clearInterval(intervalo);
    appStateSubscription.remove();
  };
}
