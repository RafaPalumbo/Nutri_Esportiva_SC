import { useEffect, useState } from "react";

import {
  assinarMudancasConectividade,
  atualizarStatusConectividade,
  obterStatusOnlineInicial,
} from "../services/network";

export function useNetworkStatus() {
  const [isOnline, setIsOnline] = useState(obterStatusOnlineInicial);

  useEffect(() => {
    let ativo = true;

    atualizarStatusConectividade().then((online) => {
      if (ativo) setIsOnline(online);
    });

    const unsubscribe = assinarMudancasConectividade((online) => {
      setIsOnline(online);
    });

    return () => {
      ativo = false;
      unsubscribe();
    };
  }, []);

  return {
    isOnline,
    refresh: atualizarStatusConectividade,
  };
}
