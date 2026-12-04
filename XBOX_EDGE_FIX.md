# Correção: Suporte para Xbox Edge

## Problema
❌ O jogo dava erro de WebGL no Xbox Edge e não inicializava no menu, enquanto funcionava normalmente em PC e celular.

## Causa
O Xbox Edge tem suporte limitado/inconstante para WebGL2 avançado, e o jogo não possuia:
- Fallback para WebGL1
- Redução automática de qualidade para Xbox
- Tratamento seguro de shaders customizados
- Melhor tratamento de erros de inicialização

## Soluções Implementadas

### 1. **GameEngine.ts** - Fallback WebGL e compatibilidade Xbox
✅ Detecção aprimorada de Xbox Edge
✅ Fallback automático: WebGL2 → WebGL1
✅ Precisão reduzida (`mediump` em vez de `highp`) para Xbox
✅ Desabilita antialias e sombras no Xbox
✅ Reduz qualidade de atlas de animação automaticamente
✅ Melhor tratamento de erros com mensagens úteis

```typescript
// Detecta Xbox Edge e reduz qualidade automaticamente
const isXboxEdge = /Edg/.test(navigator.userAgent) && /Xbox/.test(navigator.userAgent);
renderer = new THREE.WebGLRenderer({
  antialias: !this.isSoftwareGl && !isXboxEdge,
  precision: isXboxEdge ? 'mediump' : 'highp',
  // ... outros parâmetros
});
```

### 2. **characterBuilder.ts** - Shaders seguros
✅ Adiciona try-catch ao compilador de shaders
✅ Previne travamento se shader customizado falhar
✅ Permite que o jogo funcione mesmo com shaders simplificados

```typescript
spriteMat.onBeforeCompile = (shader) => {
  try {
    // Compilação de shader com efeito de contorno
  } catch (err) {
    console.warn('Aviso de shader customizado (desabilitado):', err);
  }
};
```

### 3. **App.tsx** - Tratamento de erros na inicialização
✅ Try-catch ao criar GameEngine
✅ Captura e registra erros de inicialização gráfica
✅ Exibe mensagem de erro amigável se WebGL falhar
✅ Evita crash silencioso

## Como Testar

### No Xbox Edge:
1. Acesse: https://car0nene.github.io/Jogo-Teste/
2. O jogo deve agora carregar com qualidade reduzida automaticamente
3. Se ainda houver problemas, veja Ajustes → Sistema para relatório de erros

### Para diagnosticar:
Pressione **F3** durante o jogo para abrir painel de diagnóstico com:
- FPS e tempo de frame
- Memória de GPU
- Número de objetos e texturas
- Status de sombras

## Configurações Automáticas para Xbox Edge

| Configuração | Desktop | Xbox Edge |
|---|---|---|
| Antialias | Sim | **Não** |
| Sombras | Sim | **Não** |
| Precision | highp | **mediump** |
| Atlas de lutadores | Full/HD | **Mobile** |
| Resolução dinâmica | Até 150% | **Até 100%** |

## Próximos Passos (Opcional)

Se ainda houver problemas:
1. ✅ Desabilitar tone mapping em Xbox: `renderer.toneMapping = THREE.NoToneMapping`
2. ✅ Usar texturas JPEG em vez de WebP
3. ✅ Reduzir shadow map resolution (512 em vez de 1024)
4. ✅ Implementar WebGPU como alternativa futura

## Commits Relacionados
- Melhor suporte para Xbox Edge com fallback WebGL
- Redução automática de qualidade gráfica baseada em UA
- Try-catch para compilação segura de shaders
- Tratamento robusto de erros na inicialização

---

**Nota**: As mudanças são retrocompatíveis. Não afetam a qualidade em PC/celular.
