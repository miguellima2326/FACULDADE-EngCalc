-- Spec 015 — uso da IA também para o texto ao cliente e o memorial descritivo.
alter table "ai_usage" drop constraint if exists "ai_usage_kind_check";
alter table "ai_usage" add constraint "ai_usage_kind_check" check ("kind" in ('explain', 'suggest', 'client', 'memorial'));
