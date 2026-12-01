# Segurança

## O que é público neste repositório

- O código do jogo e os arquivos publicados no GitHub Pages.
- `supabase-config.js`: URL do projeto Supabase e a chave **anon** (pública por definição).
  O acesso aos dados é protegido pelas regras RLS e por funções do banco
  (`supabase/schema.sql` e `supabase/migrations/`). Cada jogador só lê e grava os próprios dados.

## O que NUNCA entra no repositório

- Chave `service_role` do Supabase, segredo do TURN (Cloudflare), chaves de API (ElevenLabs, Kling etc.).
  Ficam só nos painéis dos serviços.
- Fotos originais e áudios originais da família (servem de referência para criar a arte e as vozes).
  Ficam guardados fora do GitHub.
- Arquivos `.env`, certificados e chaves privadas (bloqueados pelo `.gitignore`).

## Proteções ativas

- *Secret scanning* e *push protection* do GitHub ligados: um commit com chave conhecida é barrado.
- Workflow com permissão mínima: o build/teste só lê; só o job de publicação escreve na `main`.
- Dependências travadas pelo `package-lock.json` (`npm ci`) e `npm audit` no CI.
- Dependabot abre PR quando sai correção para alguma dependência.
- Site com CSP restrita (scripts só do próprio site; conexões só com Supabase e o servidor TURN).

## Encontrou um problema?

Abra uma *issue* sem detalhes sensíveis ou fale direto com o mantenedor (Carlos).

## Dados guardados no Supabase

- `family_fighter_profiles` e `family_fighter_match_events`: apelido, lutador e resultados das lutas.
- `family_fighter_saves`: progresso do jogo (JSON até 64 KB) — cada jogador só lê o próprio registro (RLS)
  e só grava pelo `save_family_fighter_progress`, que usa o usuário do token, nunca um parâmetro.
- O relatório de erros fica só no aparelho; nada é enviado sem o jogador copiar.
