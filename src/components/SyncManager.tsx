import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";

import { useAuth } from "../context/AuthContext";
import { syncPendingAvaliacoes } from "../database";
import { useNetworkStatus } from "../hooks/useNetworkStatus";

export default function SyncManager() {
  const { usuario } = useAuth();
  const { isOnline, refresh } = useNetworkStatus();
  const syncEmAndamento = useRef(false);

  const tentarSincronizar = useCallback(
    async (onlineAtual = isOnline) => {
      if (!usuario || !onlineAtual || syncEmAndamento.current) return;

      syncEmAndamento.current = true;

      try {
        await syncPendingAvaliacoes();
      } catch (error) {
        if (process.env.NODE_ENV !== "production") {
          console.log("[SyncManager] Falha ao sincronizar avaliações:", error);
        }
      } finally {
        syncEmAndamento.current = false;
      }
    },
    [isOnline, usuario],
  );

  useEffect(() => {
    void tentarSincronizar(isOnline);
  }, [isOnline, tentarSincronizar]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;

      void refresh().then((online) => tentarSincronizar(online));
    });

    return () => {
      subscription.remove();
    };
  }, [refresh, tentarSincronizar]);

  return null;
}
