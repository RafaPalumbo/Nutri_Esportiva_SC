import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

export const authMode =
  process.env.EXPO_PUBLIC_AUTH_MODE?.trim().toLowerCase() ?? "local";
export const authDebugAtivo = process.env.NODE_ENV !== "production";

const podeInicializar =
  authMode === "supabase" &&
  supabaseUrl.length > 0 &&
  supabaseAnonKey.length > 0 &&
  /^https?:\/\//.test(supabaseUrl);

const memoriaStorage: Record<string, string> = {};

export function logAuthDebug(mensagem: string, erro?: unknown) {
  if (!authDebugAtivo) return;

  if (erro) {
    console.warn(`[Auth] ${mensagem}`, erro);
    return;
  }

  console.warn(`[Auth] ${mensagem}`);
}

const supabaseStorage = {
  async getItem(key: string) {
    try {
      if (Platform.OS === "web") {
        if (typeof localStorage === "undefined") {
          return memoriaStorage[key] ?? null;
        }

        return localStorage.getItem(key) ?? memoriaStorage[key] ?? null;
      }

      return (await SecureStore.getItemAsync(key)) ?? memoriaStorage[key] ?? null;
    } catch (erro) {
      logAuthDebug("Falha ao ler sessão do storage.", erro);
      return memoriaStorage[key] ?? null;
    }
  },

  async setItem(key: string, value: string) {
    memoriaStorage[key] = value;

    try {
      if (Platform.OS === "web") {
        if (typeof localStorage === "undefined") {
          return;
        }

        localStorage.setItem(key, value);
        return;
      }

      await SecureStore.setItemAsync(key, value);
    } catch (erro) {
      logAuthDebug("Falha ao persistir sessão do storage.", erro);
    }
  },

  async removeItem(key: string) {
    delete memoriaStorage[key];

    try {
      if (Platform.OS === "web") {
        if (typeof localStorage === "undefined") {
          return;
        }

        localStorage.removeItem(key);
        return;
      }

      await SecureStore.deleteItemAsync(key);
    } catch (erro) {
      logAuthDebug("Falha ao remover sessão do storage.", erro);
    }
  },
};

export const supabase: SupabaseClient | null = podeInicializar
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage: supabaseStorage,
        storageKey: "deltah-supabase-auth",
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: Platform.OS === "web",
        flowType: "implicit",
      },
    })
  : null;

export const supabaseConfigValida = podeInicializar;
