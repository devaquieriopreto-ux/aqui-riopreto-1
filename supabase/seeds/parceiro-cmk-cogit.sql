-- Primeiro parceiro: CMK Cogit (quem desenvolve o Aqui é Rio Preto).
--
-- Como usar: depois de rodar o supabase/schema.sql, cole este arquivo no
-- SQL Editor do Supabase do site e rode. Pode rodar de novo: se o parceiro
-- já existir (mesmo endereço "cmk-cogit"), nada é alterado, então o que for
-- editado depois pelo painel não se perde.
--
-- Fonte das informações: site oficial www.cmkcogit.com.br (início, sobre,
-- como trabalhamos e contato). Sem benefício/cupom: a CMK Cogit não anuncia
-- um desconto exclusivo para seguidores; dá para incluir depois pelo painel.

insert into public.partners (
  slug, name, segment, tagline,
  logo_url, logo_bg,
  body,
  instagram, website, whatsapp, phone, email,
  status, is_featured
)
values (
  'cmk-cogit',
  'CMK Cogit',
  'Tecnologia',
  'Sites, sistemas, automações e MVPs sob medida para empresas de Rio Preto que precisam evoluir.',
  'https://www.cmkcogit.com.br/assets/images/icone-cogit.svg',
  null, -- ícone escuro: fundo branco
  jsonb_build_array(
    jsonb_build_object('type', 'text', 'html',
      '<p>A <strong>CMK Cogit</strong> é uma empresa de tecnologia de São José do Rio Preto que cria sites, sistemas, automações e produtos digitais sob medida. O lema é <em>pensar antes de construir</em>: antes de falar em ferramentas, a equipe entende a rotina, os gargalos e o objetivo de quem está do outro lado.</p>'
      '<p>Atende pequenas e médias empresas, startups, profissionais autônomos e quem ainda está validando uma ideia. Não precisa chegar com a tecnologia definida: a primeira conversa serve justamente para organizar o caminho.</p>'
      '<h2>O que a CMK Cogit faz</h2>'
      '<ul>'
      '<li><strong>Sites e landing pages</strong>: modelos prontos para sair rápido ou projetos com estrutura e visual personalizados.</li>'
      '<li><strong>Sistemas de gestão</strong> para organizar a operação da empresa.</li>'
      '<li><strong>Automações e integrações</strong> que reduzem tarefas manuais.</li>'
      '<li><strong>Plataformas web, MVPs e produtos digitais</strong> para tirar uma ideia do papel.</li>'
      '</ul>'
      '<h2>Como trabalha</h2>'
      '<ul>'
      '<li><strong>Pensar</strong>: entender o problema e o contexto do negócio.</li>'
      '<li><strong>Estruturar</strong>: definir escopo, prioridades e viabilidade antes de escrever código.</li>'
      '<li><strong>Construir</strong>: desenvolver, acompanhar o uso real e evoluir a solução.</li>'
      '</ul>'
      '<p>Todo projeto tem <strong>1 mês de suporte gratuito</strong>. O cliente acompanha o andamento pela plataforma da CMK Cogit e, no site, dá para montar a solução e ver o investimento na hora.</p>'
      '<h2>Alguns projetos</h2>'
      '<ul>'
      '<li><strong>Aqui é Rio Preto</strong>: este site e o painel de notícias.</li>'
      '<li><strong>WaveType</strong>: plataforma de digitação para escolas e estudantes.</li>'
      '<li><strong>Artenós</strong>: marketplace de artesanato com pagamento por Pix ou cartão.</li>'
      '<li><strong>Nutri.Kevin</strong>: site profissional de nutricionista.</li>'
      '</ul>'
      '<p>Atendimento remoto, com base em São José do Rio Preto (SP).</p>'
    ),
    jsonb_build_object('type', 'link', 'url', 'https://www.cmkcogit.com.br/monte-sua-solucao.html', 'label', 'Monte sua solução e veja o investimento')
  ),
  'cmkcogit',
  'https://www.cmkcogit.com.br/',
  '551731983769',
  '(17) 3198-3769',
  'contato@cmkcogit.com.br',
  'published',
  true
)
on conflict (slug) do nothing;
