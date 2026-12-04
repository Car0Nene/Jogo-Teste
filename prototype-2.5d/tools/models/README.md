# Modelos 3D (Tripo Studio)

Objetos de cenário, projéteis e troféu em `public/assets/models/*.glb`, carregados por `src/engine/models3d.ts`.

1. Gerar no Tripo Studio (Modelo HD, texto para 3D, estilo cartoon, sem logotipo).
2. Baixar o `.glb` (PBR) de cada projeto.
3. Otimizar (celular primeiro): `node optimize.mjs entrada.glb saida.glb <triângulos> <textura_px>`
   - projéteis: 5000 triângulos, 512 px · cenário e troféu: 9000/8000 triângulos, 512 px
   - deixa só a textura de cor (WebP), simplifica a malha, põe a base no chão e o maior lado = 1
   - **sem** compressão meshopt: o decodificador usa WebAssembly e a CSP do jogo não permite
4. Copiar para `public/assets/models/` e trocar `MODELS_VERSION` em `models3d.ts`.

Dependências da ferramenta (fora do jogo): `npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp`.
