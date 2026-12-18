-- Parceiros: RLS, restrições e ligação com as matérias.
-- Uso (depois do 10_rls.sql, no mesmo banco):
--   psql -d teste -f 00_stub_supabase.sql -f ../schema.sql -f 10_rls.sql -f 20_parceiros.sql
\set ON_ERROR_STOP 1

-- ===== editor =====
reset role; set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
insert into partners (slug, name, segment, tagline, instagram, website, whatsapp, status, body)
values ('padaria-do-ze', 'Padaria do Zé', 'Gastronomia', 'Pão quentinho desde 1990', 'padariadoze', 'https://padariadoze.com.br', '5517999990000', 'published',
        '[{"type":"text","html":"<p>O melhor pão de queijo da Redentora</p>"}]');
insert into partners (slug, name, status) values ('rascunho-parceiro', 'Parceiro em preparo', 'draft');
update posts set partner_id = (select id from partners where slug = 'padaria-do-ze') where slug = 'publicada';
do $$ begin
  assert (select count(*) from partners) = 2, 'editor vê os 2 parceiros';
  assert (select published_at is not null from partners where slug = 'padaria-do-ze'), 'published_at automático';
  assert (select created_by from partners where slug = 'padaria-do-ze') = '11111111-1111-1111-1111-111111111111', 'created_by';
  assert (select count(*) from partners where search @@ websearch_to_tsquery('portuguese', 'queijo')) = 1, 'busca no corpo';
  assert (select partner_id is not null from post_feed where slug = 'publicada'), 'post_feed traz partner_id';
end $$;

-- ===== anônimo =====
reset role; set role anon; select set_config('request.jwt.claim.sub','',false);
do $$ begin
  assert (select count(*) from partners) = 1, 'anon vê só o publicado';
  assert not exists (select 1 from partners where slug = 'rascunho-parceiro'), 'rascunho escondido';
  assert (select count(*) from post_feed where partner_id is not null) = 1, 'matéria do parceiro no feed';
end $$;
do $$ begin
  begin insert into partners (slug, name) values ('hack', 'x'); raise exception 'anon inseriu parceiro!';
  exception when insufficient_privilege then null; end;
end $$;

-- ===== autenticado que não é editor =====
reset role; set role authenticated; select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
do $$ declare n int; begin
  assert (select count(*) from partners) = 1, 'intruso vê só o publicado';
  begin insert into partners (slug, name) values ('hack', 'x'); raise exception 'intruso inseriu parceiro!';
  exception when insufficient_privilege then null; end;
  update partners set name = 'hackeado'; get diagnostics n = row_count; assert n = 0, 'intruso editou parceiro';
  delete from partners; get diagnostics n = row_count; assert n = 0, 'intruso excluiu parceiro';
end $$;

-- ===== restrições =====
reset role;
do $$ begin
  begin insert into partners (slug, name, instagram) values ('a', 'x', '@com arroba'); raise exception 'instagram inválido aceito';
  exception when check_violation then null; end;
  begin insert into partners (slug, name, website) values ('b', 'x', 'javascript:alert(1)'); raise exception 'site js aceito';
  exception when check_violation then null; end;
  begin insert into partners (slug, name, whatsapp) values ('c', 'x', '(17) 9999-0000'); raise exception 'whatsapp com máscara aceito';
  exception when check_violation then null; end;
  begin insert into partners (slug, name, logo_bg) values ('d', 'x', 'red'); raise exception 'cor inválida aceita';
  exception when check_violation then null; end;
  begin insert into partners (slug, name, email) values ('e', 'x', 'sem-arroba'); raise exception 'e-mail inválido aceito';
  exception when check_violation then null; end;
  begin insert into partners (slug, name) values ('padaria-do-ze', 'dup'); raise exception 'slug duplicado aceito';
  exception when unique_violation then null; end;
end $$;
-- excluir o parceiro não apaga a matéria: só desliga
delete from partners where slug = 'padaria-do-ze';
do $$ begin
  assert (select partner_id is null from posts where slug = 'publicada'), 'partner_id vira null';
  assert (select count(*) from posts) = 4, 'matérias continuam';
end $$;
select 'TESTES DE PARCEIROS PASSARAM' as resultado;
