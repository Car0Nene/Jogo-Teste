# 🎮 Guia de Debug para Xbox Edge

## Problema
O jogo trava antes de abrir o menu inicial no **Xbox Edge** enquanto funciona normalmente em PC/celular.

## Passos para Capturar o Erro

### 1. Abrir o Console do Xbox Edge
- Pressione **F12** enquanto o jogo está carregando
- Ou: Clique no ícone de engrenagem (⚙️) → **Ferramentas de desenvolvedor** → **Console**

### 2. Recarregar o jogo
- Acesse https://car0nene.github.io/Jogo-Teste/
- Observe a **aba "Console"** enquanto o jogo carrega

### 3. Procurar por mensagens de erro
Você verá mensagens como:
- `[engine] ...` (mensagens do motor)
- `[stageBuilder] ...` (mensagens do carregamento de cenários)
- Mensagens vermelhas com `Error` ou `Uncaught`

### 4. Capturar a mensagem completa
- **Clique direito** na mensagem de erro
- Selecione **Copiar mensagem**
- **Cole aqui na issue** ou envie como print/screenshot

## Exemplo de Erro Esperado
```
[stageBuilder] iniciando carregamento do stage: bar
[stageBuilder] ERRO ao construir stage bar: TypeError: Cannot read property 'x' of undefined
```

---

## Checklist de Debug

Se você conseguir capturar o erro, forneça:

- [ ] **Mensagem de erro completa** do console
- [ ] **Screenshot** mostrando o erro (se possível)
- [ ] **Horário aproximado** de quando isso acontece
- [ ] **Xbox Edge versão**: (vá em Ajustes > Sobre para ver)
- [ ] **Capacidade da rede**: (conexão rápida/lenta)

---

## Dicas Adicionais

### Ver Relatório de Diagnóstico (Painel de FPS)
1. Abra o jogo
2. Pressione **F3** quando o menu aparecer
3. Veja o painel inferior esquerdo com:
   - FPS
   - Memória GPU usada
   - Número de objetos 3D
   - Status de sombras

### Se o Menu Abrir mas a Luta Travar
- Vá em **Ajustes** → **Sistema**
- Procure por mensagens de erro
- Clique em **Relatório de Erros** se disponível

### Limpar Cache
Se nada funcionar, tente limpar o cache do navegador:
1. Pressione **Ctrl + Shift + Del** (ou menu → Privacidade)
2. Selecione "Dados de navegação em cache"
3. Clique em "Limpar"
4. Recarregue o jogo

---

## O Que Foi Corrigido Recentemente

✅ Referência a `scene` em vez de `group` no BuiltStage  
✅ Try-catch em volta de compilação de materiais  
✅ Try-catch em volta de carregamento do stage  
✅ Logging detalhado para identificar erro exato  

**Versão em teste**: commit `0d63bb6`

---

## Contato
Se conseguir capturar o erro, **copie a mensagem do console e crie uma issue** com o erro exato. Isso vai permitir corrigir rápido! 🚀
