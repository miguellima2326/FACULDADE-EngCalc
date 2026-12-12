-- Spec 014 — uso da IA: cotas e resumo para o admin. Não guarda o texto do pedido nem da resposta.
create table if not exists "ai_usage" (
  "id"        bigint generated always as identity primary key,
  "userId"    text references "user"("id") on delete set null,
  "kind"      text not null check ("kind" in ('explain', 'suggest')),
  "status"    text not null default 'pending' check ("status" in ('pending', 'ok', 'error', 'quota')),
  "ms"        integer,
  "tokens"    integer,
  "createdAt" timestamptz not null default now()
);
create index if not exists "ai_usage_user_idx" on "ai_usage"("userId", "createdAt" desc);
create index if not exists "ai_usage_created_idx" on "ai_usage"("createdAt" desc);
