import { supabase } from "../lib/supabase";
import type { AuditLogParams } from "../types";

export async function registrarAuditLog(
  params: AuditLogParams,
): Promise<void> {
  try {
    if (!supabase) {
      console.warn("[AuditLogs] registrarAuditLog Supabase não configurado.");
      return;
    }

    const { data, error: sessionError } = await supabase.auth.getSession();

    if (sessionError || !data.session?.user) {
      console.warn(
        "[AuditLogs] registrarAuditLog usuário não autenticado.",
        sessionError,
      );
      return;
    }

    const { error } = await supabase.rpc("registrar_audit_log", {
      p_action: params.action,
      p_target_type: params.targetType ?? null,
      p_target_id: params.targetId ?? null,
      p_metadata: params.metadata ?? {},
    });

    if (error) {
      console.error("[AuditLogs] registrarAuditLog", error);
    }
  } catch (error) {
    console.error("[AuditLogs] registrarAuditLog", error);
  }
}
