// @ts-nocheck
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function buildResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: corsHeaders,
  });
}

Deno.serve(async (req) => {
  // 1) CORS preflight: tratar ANTES de qualquer lógica
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  try {
    // 2) método permitido
    if (req.method !== "POST") {
      return buildResponse({ ok: false, error: "Method not allowed" }, 405);
    }

    // 3) Authorization header obrigatório
    const authHeader = req.headers.get("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return buildResponse(
        { ok: false, error: "Missing or invalid Authorization header" },
        401,
      );
    }

    // 4) envs automáticas do runtime da Edge Function
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");

    if (!supabaseUrl || !serviceRoleKey || !anonKey) {
      console.error("[delete-my-account] missing envs", {
        hasSupabaseUrl: !!supabaseUrl,
        hasServiceRoleKey: !!serviceRoleKey,
        hasAnonKey: !!anonKey,
      });

      return buildResponse(
        {
          ok: false,
          error:
            "Missing required Supabase env vars in function runtime (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY / SUPABASE_ANON_KEY).",
        },
        500,
      );
    }

    // 5) client autenticado pelo token (validação do usuário)
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const {
      data: { user },
      error: userError,
    } = await userClient.auth.getUser();

    if (userError || !user) {
      console.error("[delete-my-account] invalid token/user", userError);
      return buildResponse({ ok: false, error: "Invalid or expired user token" }, 401);
    }

    const userId = user.id;
    console.log("[delete-my-account] deleting user", { userId });

    // 6) admin client (SERVICE ROLE apenas aqui, backend)
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // 7) remover dados de domínio
    const delAvaliacoes = await admin
      .from("avaliacoes")
      .delete()
      .eq("user_id", userId);
    if (delAvaliacoes.error) {
      console.error("[delete-my-account] del avaliacoes error", delAvaliacoes.error);
      return buildResponse(
        {
          ok: false,
          error: `Erro ao excluir avaliações: ${delAvaliacoes.error.message}`,
        },
        400,
      );
    }

    const delAtletas = await admin.from("atletas").delete().eq("user_id", userId);
    if (delAtletas.error) {
      console.error("[delete-my-account] del atletas error", delAtletas.error);
      return buildResponse(
        { ok: false, error: `Erro ao excluir atletas: ${delAtletas.error.message}` },
        400,
      );
    }

    const delConsent = await admin
      .from("consentimentos_lgpd")
      .delete()
      .eq("user_id", userId);
    if (delConsent.error) {
      console.error("[delete-my-account] del consent error", delConsent.error);
      return buildResponse(
        {
          ok: false,
          error: `Erro ao excluir consentimentos: ${delConsent.error.message}`,
        },
        400,
      );
    }

    const delProfile = await admin.from("profiles").delete().eq("id", userId);
    if (delProfile.error) {
      console.error("[delete-my-account] del profile error", delProfile.error);
      return buildResponse(
        { ok: false, error: `Erro ao excluir perfil: ${delProfile.error.message}` },
        400,
      );
    }

    // 8) remover usuário no auth
    const delAuth = await admin.auth.admin.deleteUser(userId);
    if (delAuth.error) {
      console.error("[delete-my-account] del auth user error", delAuth.error);
      return buildResponse(
        {
          ok: false,
          error: `Erro ao excluir usuário de autenticação: ${delAuth.error.message}`,
        },
        400,
      );
    }

    return buildResponse(
      { ok: true, message: "Conta excluída com sucesso" },
      200,
    );
  } catch (error) {
    // 9) try/catch global: nenhum erro escapa sem JSON+CORS
    console.error("[delete-my-account] unexpected error", error);
    return buildResponse(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Unexpected server error while deleting account",
      },
      500,
    );
  }
});