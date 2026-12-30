-- Esquema do banco. Idempotente: pode rodar varias vezes (npm run db:migrate).
create extension if not exists pgcrypto;

create table if not exists users (
  id                uuid primary key default gen_random_uuid(),
  name              text not null,
  email             text not null unique,
  password_hash     text not null,
  cpf               text,
  role              text not null default 'user' check (role in ('user', 'admin')),
  asaas_customer_id text unique,
  created_at        timestamptz not null default now()
);

-- Uma assinatura por usuario. access_until define ate quando o acesso esta liberado.
create table if not exists subscriptions (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null unique references users(id) on delete cascade,
  asaas_subscription_id text unique,
  billing_type          text not null check (billing_type in ('PIX', 'CREDIT_CARD')),
  status                text not null default 'pending'
                        check (status in ('pending', 'active', 'overdue', 'canceled')),
  access_until          timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create table if not exists payments (
  asaas_payment_id text primary key,
  user_id          uuid not null references users(id) on delete cascade,
  status           text not null,
  billing_type     text,
  value            numeric(10, 2) not null,
  due_date         date not null,
  invoice_url      text,
  updated_at       timestamptz not null default now()
);
create index if not exists payments_user_idx on payments (user_id, due_date desc);

-- Registro de eventos de webhook ja processados (evita processar duas vezes)
create table if not exists webhook_events (
  id          text primary key,
  event       text not null,
  received_at timestamptz not null default now()
);

create table if not exists books (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,
  title       text not null,
  author      text not null,
  narrator    text,
  description text not null default '',
  cover_key   text,
  published   boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists chapters (
  id               uuid primary key default gen_random_uuid(),
  book_id          uuid not null references books(id) on delete cascade,
  position         integer not null,
  title            text not null,
  audio_key        text not null,
  duration_seconds integer not null default 0,
  created_at       timestamptz not null default now()
);
create index if not exists chapters_book_idx on chapters (book_id, position);

-- Onde o ouvinte parou em cada livro
create table if not exists progress (
  user_id          uuid not null references users(id) on delete cascade,
  book_id          uuid not null references books(id) on delete cascade,
  chapter_id       uuid not null references chapters(id) on delete cascade,
  position_seconds integer not null default 0,
  updated_at       timestamptz not null default now(),
  primary key (user_id, book_id)
);

-- ===== Fase 1: descoberta e biblioteca pessoal =====

create table if not exists categories (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique,
  name       text not null,
  position   integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists book_categories (
  book_id     uuid not null references books(id) on delete cascade,
  category_id uuid not null references categories(id) on delete cascade,
  primary key (book_id, category_id)
);
create index if not exists book_categories_cat_idx on book_categories (category_id);

create table if not exists series (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique,
  name       text not null,
  created_at timestamptz not null default now()
);

alter table books add column if not exists series_id uuid references series(id) on delete set null;
alter table books add column if not exists series_position integer;

-- Estante pessoal: "quero ouvir" e "concluidos"
create table if not exists shelf (
  user_id    uuid not null references users(id) on delete cascade,
  book_id    uuid not null references books(id) on delete cascade,
  status     text not null check (status in ('want', 'finished')),
  updated_at timestamptz not null default now(),
  primary key (user_id, book_id)
);

create table if not exists ratings (
  user_id    uuid not null references users(id) on delete cascade,
  book_id    uuid not null references books(id) on delete cascade,
  stars      smallint not null check (stars between 1 and 5),
  updated_at timestamptz not null default now(),
  primary key (user_id, book_id)
);
create index if not exists ratings_book_idx on ratings (book_id);

-- ===== Visual =====
alter table books add column if not exists featured boolean not null default false;

create table if not exists site_settings (
  key        text primary key,
  value      text not null,
  updated_at timestamptz not null default now()
);

-- ===== Conta e seguranca =====
alter table users add column if not exists password_changed_at timestamptz;
alter table users add column if not exists terms_accepted_at timestamptz;
alter table users add column if not exists deleted_at timestamptz;

-- Tentativas de login e de recuperacao de senha (limite contra robos)
create table if not exists auth_attempts (
  id         bigserial primary key,
  kind       text not null,
  key        text not null,
  created_at timestamptz not null default now()
);
create index if not exists auth_attempts_idx on auth_attempts (kind, key, created_at desc);

create table if not exists password_resets (
  token_hash text primary key,
  user_id    uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  used_at    timestamptz,
  created_at timestamptz not null default now()
);

-- ===== Demonstracao =====
-- Quem pode ouvir o livro: so assinantes, amostra (1a faixa gratis) ou gratis (livro inteiro)
alter table books add column if not exists access text not null default 'subscribers';
do $$ begin
  alter table books add constraint books_access_check check (access in ('subscribers', 'sample', 'free'));
exception when duplicate_object then null; end $$;

-- ===== Planos =====
alter table subscriptions add column if not exists plan text not null default 'monthly';
do $$ begin
  alter table subscriptions add constraint subscriptions_plan_check check (plan in ('monthly', 'yearly'));
exception when duplicate_object then null; end $$;

-- ===== Missoes =====
-- Registro de quando alguem copia o codigo Pix ou a chave Pix na pagina de missoes
create table if not exists mission_events (
  id         bigserial primary key,
  kind       text not null check (kind in ('pix_code', 'pix_key')),
  user_id    uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists mission_events_created_idx on mission_events (created_at desc);

-- ===== Cortesia e cupons =====
-- Cortesia: acesso gratis liberado pelo Admin ate uma data (independe do Asaas)
alter table users add column if not exists courtesy_until timestamptz;
alter table users add column if not exists courtesy_note text;

-- Cupons de desconto digitados na tela de assinatura
create table if not exists coupons (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  kind        text not null check (kind in ('percent', 'fixed')),
  amount      numeric(10, 2) not null check (amount > 0),
  plans       text not null default 'all' check (plans in ('all', 'monthly', 'yearly')),
  duration    text not null default 'first' check (duration in ('first', 'forever')),
  valid_until date,
  max_uses    integer check (max_uses is null or max_uses > 0),
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- Uso de cupom: criado ao gerar a cobranca, marcado como pago quando o pagamento confirma
create table if not exists coupon_redemptions (
  id                    bigserial primary key,
  coupon_id             uuid not null references coupons(id) on delete cascade,
  user_id               uuid references users(id) on delete set null,
  asaas_subscription_id text,
  plan                  text not null,
  full_price            numeric(10, 2) not null,
  paid_price            numeric(10, 2) not null,
  paid_at               timestamptz,
  created_at            timestamptz not null default now()
);
create index if not exists coupon_redemptions_coupon_idx on coupon_redemptions (coupon_id);
create index if not exists coupon_redemptions_sub_idx on coupon_redemptions (asaas_subscription_id);

-- Desconto so na 1a cobranca: depois do pagamento, o valor da assinatura volta a full_price
alter table subscriptions add column if not exists coupon_code text;
alter table subscriptions add column if not exists full_price numeric(10, 2);
alter table subscriptions add column if not exists restore_price_pending boolean not null default false;

-- ===== Venda do livro fisico ou PDF (botoes na pagina do livro, ligados por livro no Admin) =====
alter table books add column if not exists author_sale boolean not null default false;
alter table books add column if not exists author_whatsapp text;
alter table books add column if not exists store_sale boolean not null default false;
alter table books add column if not exists store_url text;
-- Botao "Adquira a apostila do curso", pelo mesmo WhatsApp do autor
alter table books add column if not exists course_sale boolean not null default false;

-- ===== Estatisticas: escuta, conclusoes e cliques de venda =====
-- Uma sessao de escuta: do play ate pausar por muito tempo ou trocar de livro. seconds = audio tocado.
create table if not exists listen_sessions (
  id         uuid primary key,
  user_id    uuid references users(id) on delete set null,
  book_id    uuid not null references books(id) on delete cascade,
  seconds    integer not null default 0,
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists listen_sessions_started_idx on listen_sessions (started_at);
create index if not exists listen_sessions_book_idx on listen_sessions (book_id, started_at);

-- Quem ouviu ate o fim da ultima faixa (uma vez por pessoa e livro)
create table if not exists book_completions (
  user_id      uuid not null references users(id) on delete cascade,
  book_id      uuid not null references books(id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, book_id)
);

-- Cliques nos botoes de venda (loja, autor-livro, autor-apostila)
create table if not exists sale_clicks (
  id         bigserial primary key,
  book_id    uuid not null references books(id) on delete cascade,
  kind       text not null check (kind in ('store', 'author', 'course')),
  user_id    uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists sale_clicks_created_idx on sale_clicks (created_at);

-- ===== Hotmart: acesso liberado automaticamente pelo e-mail do comprador =====
-- Quem compra na Hotmart pode ainda nao ter conta: o acesso fica pelo e-mail e vale quando a pessoa entra com ele.
create table if not exists hotmart_access (
  email           text primary key,
  name            text,
  plan            text check (plan in ('monthly', 'yearly')),
  status          text not null,
  access_until    timestamptz,
  transaction     text,
  subscriber_code text,
  product_id      text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- Avisos recebidos da Hotmart (evita processar duas vezes e mostra no Admin o que chegou)
create table if not exists hotmart_events (
  id          text primary key,
  event       text not null,
  email       text,
  product_id  text,
  transaction text,
  result      text not null,
  received_at timestamptz not null default now()
);
create index if not exists hotmart_events_received_idx on hotmart_events (received_at desc);

-- ===== Video (Bunny Stream): faixa que e um video hospedado na Bunny, sem arquivo de audio =====
alter table chapters add column if not exists video_id text;

-- ===== Tipo do cadastro: livro (audio) ou video =====
alter table books add column if not exists kind text not null default 'audio' check (kind in ('audio', 'video'));
-- Cadastros que ja tem so episodios em video viram tipo video
update books b set kind = 'video'
 where b.kind = 'audio'
   and exists (select 1 from chapters c where c.book_id = b.id and c.video_id is not null)
   and not exists (select 1 from chapters c where c.book_id = b.id and c.video_id is null);

-- ===== Ordem manual dos livros dentro de cada categoria (vazia = mais recente primeiro) =====
alter table book_categories add column if not exists position integer;

-- Categorias separadas: de audiolivros ou de videos
alter table categories add column if not exists kind text not null default 'audio';
do $$ begin
  alter table categories add constraint categories_kind_chk check (kind in ('audio', 'video'));
exception when duplicate_object then null; end $$;

-- Nome opcional da temporada de uma serie em video (ex.: nome do entrevistado)
alter table books add column if not exists season_label text;

-- Avaliacao com comentario: o assinante escreve junto com a nota; o admin pode ocultar
alter table ratings add column if not exists comment text;
alter table ratings add column if not exists hidden boolean not null default false;
create index if not exists ratings_comment_idx on ratings (updated_at desc) where comment is not null and not hidden;

-- Endereco das temporadas 1 e 4 do Superbook (pedido do admin em 30/12/2026); so troca se o novo endereco estiver livre
update books set slug = 'superbook-temporada-1'
 where slug = 'rascunho' and kind = 'video' and not exists (select 1 from books where slug = 'superbook-temporada-1');
update books set slug = 'superbook-temporada-4'
 where slug = 'a-fuga-de-pedro-superbook-brasil-temporada-4-episodio-5-versao-hd-oficial' and kind = 'video'
   and not exists (select 1 from books where slug = 'superbook-temporada-4');

-- Correcao de titulo: "Torre de Babe" -> "Torre de Babel" (Superbook T3 Ep 2), a pedido do admin
update chapters set title = regexp_replace(title, 'Torre de Babe([^l]|$)', 'Torre de Babel\1')
 where title ~ 'Torre de Babe([^l]|$)';

-- Video: filme ou serie, marcado no Admin (vazio = automatico: um episodio e filme)
alter table books add column if not exists video_format text;
do $$ begin
  alter table books add constraint books_video_format_chk check (video_format in ('movie', 'series'));
exception when duplicate_object then null; end $$;

-- Acentos no titulo de A Forja, a pedido do admin
update books set title = replace(title, 'Transformacao', 'Transformação') where title like '%Poder da Transformacao%';

-- Teste pedido pelo admin (30/12/2026): botao "Adquira o livro fisico ou o PDF" so em Lealdade e deslealdade, com o WhatsApp dele.
-- So preenche se o livro ainda nao tiver venda configurada (nao sobrescreve o que for feito no Admin depois).
update books set author_sale = true, author_whatsapp = '5535997734256'
 where slug = 'lealdade-e-deslealdade' and not author_sale and author_whatsapp is null;

-- Botao "Adquira o livro fisico ou o PDF" com o WhatsApp do admin nos demais audiolivros (pedido de 30/12/2026).
-- Ficam de fora: livros do Pr. Marcio Vilas Boas, Maturidade e as Biblias em audio. Roda uma vez so (marcador em site_settings)
-- e nunca sobrescreve livro que ja tenha venda configurada.
do $$ begin
  if not exists (select 1 from site_settings where key = 'mig_whatsapp_livros_2026_12') then
    update books set author_sale = true, author_whatsapp = '5535997734256'
     where kind = 'audio' and not author_sale and author_whatsapp is null
       and author not ilike '%Vilas Boas%' and author not ilike '%Sociedade B%blica%' and title not ilike 'Maturidade%'
       and slug in ('a-divina-revelacao-do-inferno','a-formacao-de-um-discipulo','a-quarta-dimensao','a-raiz-de-rejeicao','alianca-de-sangue','amplie-o-seu-ministerio-com-milagres-e-manifestacoes-do-espirito-santo','ao-que-tem-ser-lhe-a-dado-e-ao-que-nao-tem-ate-o-que-tem-ser-lhe-a-tirado','aqueles-que-acusam-voce','aqueles-que-deixam-voce','aqueles-que-honram-voce','aqueles-que-nao-conhecem','aqueles-que-sao-filhos-perigosos','aqueles-que-sao-ofendidos','aqueles-que-sao-orgulhosos','aqueles-que-se-esquecem','bom-dia-espirito-santo','campo-de-batalha-da-mente','cartas-de-um-diabo-a-seu-aprendiz','celebracao-da-disciplina','como-comecar-uma-igreja','como-posso-dizer-obrigdo','como-se-tornar-um-cristao-inutil','como-viver-acima-da-mediocridade','ego-transformado','espiritos-sedutores-e-doutrinas-de-demonios','eu-meu-pavio-curto-e-deus','filha-voce-pode','guia-para-batalhas-espirituais','historia-do-avivamento-da-rua-azusa','nada-me-faltara','o-avivamento-no-pais-de-gales','o-deus-que-destroi-sonhos','o-esplendor-de-deus','o-peregrino','o-privilegio','o-tempo-esta-se-esgotando','o-vinho-novo-e-melhor','os-dez-principais-erros-que-os-pastores-cometem','os-dons-e-o-poder-do-espirito-santo-em-acao','paixao-pelas-almas','paulo-o-pastor','por-que-poucos-sao-escolhidos','pronto-aos-20','saqueando-o-inferno-volume-1','se-fiel-ate-a-morte','transforme-o-seu-ministerio-pastoral');
    insert into site_settings (key, value) values ('mig_whatsapp_livros_2026_12', 'feito');
  end if;
end $$;
