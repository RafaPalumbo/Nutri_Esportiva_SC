import { Alert, Platform } from "react-native";

type AcaoFeedback = () => void | Promise<void>;

type ConfirmarAcaoParams = {
  titulo: string;
  mensagem: string;
  textoConfirmar: string;
  textoCancelar?: string;
  estiloConfirmar?: "default" | "cancel" | "destructive";
  onConfirmar: AcaoFeedback;
};

export function mostrarMensagemWebOuMobile(
  titulo: string,
  mensagem: string,
  onFechar?: AcaoFeedback,
) {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    window.alert(`${titulo}\n\n${mensagem}`);
    if (onFechar) void onFechar();
    return;
  }

  Alert.alert(
    titulo,
    mensagem,
    onFechar ? [{ text: "OK", onPress: () => void onFechar() }] : undefined,
  );
}

export function confirmarAcaoWebOuMobile({
  titulo,
  mensagem,
  textoConfirmar,
  textoCancelar = "Cancelar",
  estiloConfirmar = "default",
  onConfirmar,
}: ConfirmarAcaoParams) {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    const ok = window.confirm(`${titulo}\n\n${mensagem}`);
    if (ok) void onConfirmar();
    return;
  }

  Alert.alert(titulo, mensagem, [
    { text: textoCancelar, style: "cancel" },
    {
      text: textoConfirmar,
      style: estiloConfirmar,
      onPress: () => void onConfirmar(),
    },
  ]);
}
