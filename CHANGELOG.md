# Changelog — VIRTUHAR3D

Todas as mudanças notáveis deste projeto serão documentadas neste arquivo seguindo o padrão [Conventional Commits](https://www.conventionalcommits.org/).

## [5.0.0-alpha] - V5 — Bancada de Reparo, Diagnóstico Avançado de Componentes e Laudo Técnico (`M14`–`M16`)

### Adicionado

- **Novos ativos 3D V5 (`mak3d` + `virtuhar3d`)**: `ferramentas/placa-diagnostico-post.glb` (cartão PCIe com `display_hex`), `placa_mae/bateria-cr2032.glb`, `ferramentas/multimetro-digital.glb` e novos pontos `ponto_bateria_cmos` / `ponto_clear_cmos` em `placa-mae-lga1151.glb` (total **35 GLBs** Meshopt+WebP com 0 erros/avisos no `gltf-validator`).
- **Novas missões da Bancada de Reparo (`trilha: reparo_hardware`)** com 9 novas questões graduadas (`q-m14-01..03`, `q-m15-01..03`, `q-m16-01..03`, total **48 questões**) e nova insígnia `mestre-reparo` (total **9 insígnias**):
  - **M14 (`m14-reparo-cmos-multimetro-post.json`)**: Placa de Diagnóstico POST Hexadecimal (`D0` → `AA`), aferição de bateria CR2032 no Multímetro Digital (`1,80 V` crítica → `3,0 V` nova), Clear CMOS seguro (`RN-REP-01`/`RN-REP-02`) e emissão de Laudo Técnico.
  - **M15 (`m15-reparo-memtest-smart-laudo.json`)**: isolamento de módulo de RAM defeituoso via **MemTest** por slot, detecção de degradação de SSD via **S.M.A.R.T.** (`RN-REP-03`) e emissão de Laudo Técnico com orçamento discriminado em `R$`.
  - **M16 (`m16-bancada-reparo-sorteio.json`)**: Bancada de Reparo Livre com **Defeito Sorteado** (`sem_eps`, `cmos_fraca`, `ram_defeituosa`, `ssd_smart`) e atendimento completo da Aula 80.
- **Melhorias transversais de visualização e diagnóstico**: **Vista Explodida 3D** (`Exploded View`), **Detalhamento de Consumo por Peça (`Power Breakdown`)**, folga física de comprimento de GPU (`RN-04`), **Tabela Comparativa de Bipes POST (AMI / Award / Phoenix / Intel)** na aba 3 da BIOS, **Árvore de Triagem Clínica** no Assistente de Diagnóstico, nova aba **7. MemTest & S.M.A.R.T.** e **Laudo Técnico Oficial** (`LaudoTecnicoModal.tsx`, migração `004_laudos_tecnicos.sql`, `POST /api/sessoes/:id/laudo` e impressão/PDF no relatório).

## [4.0.0-alpha] - V4 — Diagnóstico Avançado de Hardware & Software (M12 e M13, Fluxo de Ar 120 mm, BIOS Flash USB e Monitor de Processos)

### Adicionado

- **Novos ativos 3D V4 (`mak3d` + `virtuhar3d`)**: `cooler/fan-120mm.glb` (ventoinha 120 mm PWM com nó animável `ventoinha` no eixo X e `ponto_fan_traseiro`), `armazenamento/pendrive-usb.glb` (pendrive técnico 32 GB em `ponto_usb_traseiro`), atualização do gabinete (`ponto_fan_traseiro`) e da placa-mãe (`ponto_usb_traseiro`) — total **32 GLBs** Meshopt+WebP com 0 erros no `gltf-validator`.
- **Novas missões da Estante de Reparos (V4)** com 6 novas questões graduadas (`q-m12-01..03`, `q-m13-01..03`, total **39 questões**) e nova insígnia `diagnostico-avancado` (total **8 insígnias**):
  - **M12 (`m12-diagnostico-energia-airflow-bios.json`)**: diagnóstico de **EZ Debug LED CPU** (EPS 8 pinos), instalação de ventoinha traseira 120 mm em exaustão (`RN-AIR-01`, com bônus térmico de `-6 °C` e setas 3D de **Fluxo de Ar**), **BIOS Flash via Pendrive USB** (`RN-DIAG-01`) e Teste de Estresse Térmico.
  - **M13 (`m13-diagnostico-boot-software.json`)**: diagnóstico de **EZ Debug LED BOOT** (amarelo), reparo do carregador **GRUB UEFI** em `/dev/sda1` (`RN-DIAG-02`), inspeção e isolamento do processo anômalo `cripto-miner-oculto` no **Monitor de Processos/Serviços** (`RN-DIAG-03`) e Teste Térmico final.
- **Interface acessível V4**: botão 3D **Fluxo de Ar**, controle de orientação (`0° Exaustão` / `180° Invertido`) para `fan-120mm`, aba **6. BIOS Flash & Reparo UEFI** no `BiosSetupModal.tsx`, novo modal `DiagnosticoSoftwareModal.tsx`, telas dinâmicas V4 em `monitorTexture.ts` e cobertura completa de testes unitários, validação de assets e Playwright E2E + WCAG 2.1 AA.

## [3.1.0-alpha] - Integração de Base Pré-V4 (EZ Debug LEDs 3D, Orçamento R$, Teste Térmico & Oficina de Reparos M11)

### Adicionado

- **EZ Debug LEDs 3D na placa-mãe (`mak3d` + `virtuhar3d`)**: 4 sub-malhas emissivas (`led_cpu`, `led_dram`, `led_vga`, `led_boot`) adicionadas à `placa-mae-lga1151.glb` (AC-16 validado, 30,8 KiB Meshopt+WebP) com acendimento dinâmico em `BancadaScene.tsx` e indicador textual acessível no rodapé da bancada.
- **Orçamento Real em Reais (`RN-ORC-01`) e Detecção de Dual-Channel**: campo `precoBrl` em todas as 28 peças (`content/data/pecas.json`), teto orçamentário `orcamentoMaxBrl: 2450` na `M04`, resumo ao vivo de orçamento/consumo/Dual-Channel na bancada e bloqueio educativo ao exceder o orçamento.
- **Teste de Estresse Térmico & Benchmark (`RN-TERM-01`)**: ação pura `executar_teste_estresse` e aba **5. Teste Térmico & Benchmark** no `BiosSetupModal.tsx`, evidenciando _thermal throttling_ (96 °C) sem pasta térmica e validando estabilidade térmica pós-reparo.
- **Assistente de Diagnóstico Guiado e Missão `M11` (`m11-oficina-reparos-diagnostico.json`)**: botão **Diagnosticar Sintoma** (`M03`, `M05` e `M11`) com perguntas investigativas de técnico, 3 novas questões graduadas (`q-m11-01..03`, total 33 questões) e concessão automática da insígnia `cacador-de-defeitos`.
- **Documentação e Rastreabilidade atualizadas**: `docs/especificacao-completa.md` (Docs 7, 12 e 13), `scripts/traceability-report.ts` + `docs/rastreabilidade-mvp.md` (cobrindo MVP + V1 + V2 + V3 + V3.1) e `docs/validacao-m3.md` com roteiro atualizado de reteste manual.

## [3.0.0-alpha] - V3 — Trilha de Configuração (BIOS Avançada, Drivers Oficiais 64-bit e Segurança: M09 e M10)

### Adicionado

- **Novas missões V3 do Documento 1 §14 e Documento 13 §2** com 6 novas questões graduadas (`content/data/questoes.json`, total 30 questões) e nova insígnia `especialista-configuracao` (`content/data/insignias.json`, total 7 insígnias):
  - **M09 (`m09-bios-seguranca-desempenho.json`, trilha `configuracao`)**: configuração avançada do firmware UEFI — troca de SATA IDE legado para **AHCI**, habilitação de **Intel VT-x**, **Perfil XMP DDR4-2666 MHz** e **Secure Boot UEFI** (`RN-CFG-01`), seguida de política de menor privilégio e proteção do sistema (`RN-CFG-03`).
  - **M10 (`m10-drivers-permissoes-sistema.json`, trilha `configuracao`)**: instalação de drivers oficiais 64-bit na ordem técnica (**Chipset Intel LGA1151** → **Placa de Vídeo GTX PCIe**) recusando atualizadores não oficiais ("Driver Booster") e drivers 32-bit incompatíveis (`RN-CFG-02`), seguida da restrição da conta `aluno.lab` para Usuário Padrão com **Firewall UFW** e **Atualizações Automáticas** (`RN-CFG-03`).
- **Interface acessível V3**: aba **4. Configuração Avançada** no `BiosSetupModal.tsx`, novo modal `ConfiguracaoSistemaModal.tsx` (Gerenciador de Drivers e Permissões/Segurança), banner contextual e clique no monitor 3D em `BancadaWorkspace.tsx`, além de telas dinâmicas de status V3 em `monitorTexture.ts`.
- **Regras puras V3 em `@virtuhar3d/rules`**: ações `configurar_bios_avancada`, `instalar_driver` e `configurar_seguranca_sistema`, concessão automática da insígnia `especialista-configuracao` na API, cobertura unitária e fluxo E2E + WCAG 2.1 AA para `M09` e `M10`.

## [2.0.0-alpha] - V2 — Trilha de Instalação (Software e Sistema Operacional: M07 e M08)

### Adicionado

- **Novas missões V2 do Documento 1 §14 e Documento 13 §2** com 6 novas questões graduadas (`content/data/questoes.json`, total 24 questões) e nova insígnia `instalador-seguro` (`content/data/insignias.json`):
  - **M07 (`m07-instalacao-software.json`, trilha `instalacao_software`)**: Central de Aplicativos e Gerenciador de Programas virtuais — verificação de licenças/origens oficiais (bloqueio `RN-SW-01` para instaladores piratas/crackeados e adware), instalação de software livre (`LibreOffice LTS`, `Mozilla Firefox ESR`) e desinstalação limpa de adware pré-instalado.
  - **M08 (`m08-instalacao-so.json`, trilha `instalacao_so`)**: fluxo completo UEFI de instalação do **Kubuntu 26.04 LTS** — backup obrigatório antes de formatar (`RN-SO-01`), boot via USB no Setup BIOS (`RN-SO-02`), particionamento GPT com EFI FAT32 + raiz ext4 (`RN-SO-03`), configuração do sistema e retorno do SSD SATA para 1º lugar na ordem de boot.
- **Assistente Virtual acessível `SistemaVirtualModal.tsx`** integrado à `BancadaWorkspace.tsx` e textura dinâmica do monitor 3D (`monitorTexture.ts`) refletindo Kubuntu instalado e aplicativos verificados.
- **Regras puras V2 em `@virtuhar3d/rules`**: ações `executar_backup`, `particionar_disco`, `instalar_so`, `instalar_software` e `desinstalar_software`, com cobertura unitária e fluxo E2E + WCAG 2.1 AA para `M08`.

## [1.0.0] - V1 Concluída e Validada (Roteamento Dinâmico 3D, 4 Tomadas NBR/NEMA e Fontes 250W/500W/750W)

### Adicionado e Corrigido

- **Bancada com 4 tomadas etiquetadas e 2 padrões de cabo AC** (`mak3d` + `virtuhar3d`): 2 tomadas NBR 14136 (`115V`/`230V`), 2 tomadas NEMA 5-15 (`115V`/`230V`), `cabo-forca-ac.glb` (NBR) e `cabo-forca-nema.glb` (NEMA) com validação estrita `RN-09:padrao_tomada_incompativel`.
- **3 modelos de fonte ATX e física de tensão (`RN-10`)**: `fonte-250w-chave.glb` (250W manual sem PCIe), `fonte-500w.glb` (500W manual) e `fonte-750w-bivolt.glb` (750W automática Full-Range 100–240V), seletor manual `115V/230V` animado em 3D e detecção de sobretensão (`115V→230V`) e subtensão (`230V→115V`) com bipes/legendas dedicados.
- **Roteamento 3D dinâmico completo (`cableRouting.ts`)**: correção 1:1 de todos os 8 cabos nas cenas `M01`–`M06` (fonte rotacionada `+90°` dentro do gabinete, HDMI contornando por trás do monitor deslocado/rotacionado e cabo SATA III entrando horizontalmente pela traseira `-Z` do SSD 2,5").
- **Correção de encaixe da placa-mãe em `M02`/`M04`**: garantia de encaixe exclusivo em `ponto_placa_mae` sem ocupar `ponto_soquete`.

## [0.7.0-alpha] - V1 Completa (Catálogo M00–M06: Falhas Comuns, Orçamento, BIOS/Bipes e Cronometrada)

### Adicionado

- **4 novas missões V1 do Documento 8 §9** com ordens de serviço, micro-aulas, glossários, cartões pedagógicos e **8 novas questões graduadas** em `content/data/questoes.json` (total: 7 missões `M00`–`M06` e 18 questões):
  - **M03 (`m03-falhas-comuns.json`)**: diagnóstico e reparo de gabinete pré-montado com falhas reais de alimentação (EPS 8p, PCIe 6p e cabo AC ausentes).
  - **M04 (`m04-orcamento-compatibilidade.json`)**: triagem técnica em estoque misto com todos os distratores físicos (`cpu-am4-ryzen`, `ram-ddr3-4gb`, `cooler-torre-170mm`).
  - **M05 (`m05-bios-bipes-boot.json`)**: estação sem RAM (3 bipes curtos no POST), instalação de dual-channel DDR4 e salvamento da ordem de boot no Setup da BIOS (`configurar_bios`).
  - **M06 (`m06-montagem-cronometrada.json`)**: prova prática cronometrada (360 s) na bancada preservando segurança ESD e ordem técnica.
- **Ação `configurar_bios` e estado inicial pré-montado (`pastaTermicaAplicada`, `espacadoresInstalados`)** em `@virtuhar3d/rules` e `content/src/schemas.ts`, integrada ao salvamento `F10` do `BiosSetupModal.tsx`.
- **Liberação dinâmica de todas as missões (`M00`–`M06`)** no endpoint `/api/professor/turmas/:turmaId/painel` e no `ProfessorPanelScreen.tsx` (iniciando `M02`–`M06` bloqueadas por padrão conforme `RN-22`).

## [0.6.0-alpha] - V1 (US-14 Modo Avaliação, US-17 Meu Progresso & Ranking Opcional, US-18 Bipes & Setup BIOS, 26 GLBs 1:1 `mak3d`)

### Adicionado

- **US-14 / RF-22 (Modo Avaliação)**: seletor de 3 modos (`Modo Guiado`, `Prática Livre` e `Avaliação`) na trilha de missões, cronômetro explícito sem dicas na bancada 3D e exibição clara do modo utilizado no relatório da sessão.
- **US-17 / RF-25 (Meu Progresso e Ranking Opcional da Turma)**: migração `003_ranking_turma.sql`, endpoints `GET /api/progresso` e `PATCH /api/professor/turmas/:turmaId/ranking`, nova tela acessível `MeuProgressoScreen.tsx` (nível técnico, barra de evolução, galeria completa de insígnias e ranking opcional da turma sem exposição de erros individuais conforme `RN-16`) e controle de ativação no painel do professor.
- **US-18 / RF-26 (Diagnóstico por Bipes POST e Setup da BIOS)**: códigos sonoros autênticos em `biosAudio.ts` (`post_ok`, `bipe_sem_ram`, `bipe_sem_video`, `bipe_energia`) com legendas visuais acessíveis obrigatórias e modal interativo `BiosSetupModal.tsx` (hardware detectado em tempo real, reordenação de prioridade de boot salva em telemetria `bios_configurada` e guia interativo de bipes POST).
- **Fábrica 3D 100% `mak3d` (26 GLBs 1:1 Meshopt + WebP)**: migração completa de `BancadaScene.tsx` para consumir diretamente os 26 modelos `.glb` em escala real 1:1 (incluindo régua de tomadas NBR 14136 na bancada, cabo de força AC `cabo-forca-ac.glb` no inventário e regras de M01/M02, e roteamento traseiro do cabo HDMI por trás do monitor).

## [0.5.0-alpha] - Início da V1 (US-13 / M02 — Montagem Completa no Gabinete)

### Adicionado

- **Missão V1 M02 (`content/data/missoes/m02-montagem-gabinete.json`)**: Ordem de serviço, conhecimentos prévios, micro-aula, glossário, 20 passos com árvore de pré-requisitos, 4 cartões pedagógicos e 4 questões em `content/data/questoes.json` cobrindo a sequência completa no gabinete (espelho traseiro → espaçadores ATX → placa-mãe → CPU/pasta/cooler/RAM → fonte → SSD SATA → GPU PCIe x16 → cabos ATX 24p, EPS 8p, PCIe 6p, SATA, painel frontal `PWR_SW` e HDMI → botão Power/POST).
- **9 novas peças no catálogo (`content/data/pecas.json`) e 9 novos modelos `.glb` low-poly** gerados por `scripts/generate-v1-assets.mjs` (0 erros no `gltf-validator` e dentro dos orçamentos de 100k triângulos e 30 MB/missão): `gabinete-atx`, `espelho-traseiro`, `espacadores-atx`, `cooler-torre-170mm` (distrator de altura RN-04), `ssd-sata-480gb`, `gpu-gtx-pcie`, `cabo-pcie-6p`, `cabo-sata-dados` e `cabo-painel-frontal`.
- **Regras de negócio V1 no motor (`/rules`)**: passo `instalar_espacadores` integrado à árvore de pré-requisitos da missão, validação de cabo auxiliar PCIe 6/8 pinos conectado em GPU dedicada (`RN-08`/`RN-06`), suporte a cabo `painel_frontal` (`F_PANEL`) e revogação de espaçadores na retirada.
- **Cena 3D, Bancada e Painel do Professor (`/web` e `/server`)**: renderização 3D das peças do gabinete M02, botão acessível `Ligar PC (Power)` na barra superior, sincronização de `liberacoes` no endpoint `/api/professor/turmas/:turmaId/painel` e controle de liberação `M00`/`M01`/`M02` (iniciando `M02` bloqueada por padrão conforme `RN-22`).
- **Cobertura completa de testes**: testes unitários US-13 em `rules/src/engine.test.ts`, teste de integração RN-22/M02 em `server/src/api.integration.test.ts`, fluxo E2E + auditoria WCAG 2.1 AA em `e2e/virtuhar3d.e2e.spec.ts` e atualização da matriz de rastreabilidade (`scripts/traceability-report.ts` e `docs/rastreabilidade-mvp.md`).

## [0.3.0] - Fase 5 (MVP Verificado: E2E, WCAG 2.1 AA, Orçamento 3D e Rastreabilidade)

### Adicionado

- Suíte E2E automatizada (`/e2e/virtuhar3d.e2e.spec.ts`, `playwright.config.ts`) cobrindo login, bloqueio e mensagens genéricas, painel do professor (criação de turma e importação em lote), troca obrigatória de senha, missões M00 e M01 completas via bridge de teste 3D e navegação por teclado.
- Auditoria de acessibilidade WCAG 2.1 AA (`@axe-core/playwright`) integrada a todas as telas do MVP com zero violações críticas ou sérias.
- Validador de assets 3D (`/scripts/validate-assets.ts` e `validate-assets.test.ts`) auditando binários GLB, limite de `<= 1,5 MB` por peça, `<= 30 MB` por missão, `<= 100.000` triângulos visíveis, texturas WebP `<= 1024 px`, pontos `ponto_*`, licenças CC0/CC-BY e `textoAlternativo`.
- Matriz e verificador automatizado de rastreabilidade (`scripts/traceability-report.ts` e `docs/rastreabilidade-mvp.md`) para `US-01` a `US-11`, `US-21` e `US-22`.
- Testes unitários complementares no cliente HTTP (`/web/src/api/client.test.ts`), áudio acessível (`/web/src/audio/biosAudio.test.ts`), carregador GLB (`/web/src/three/gltfLoader.test.ts`) e motor de regras (`/rules/src/engine.test.ts`) com limiares de cobertura configurados no Vitest (`>= 90%` em `/rules`, `>= 80%` na API e lógica front).
- Pipeline `.github/workflows/ci.yml` ampliado com `validate:assets`, `test:traceability`, `test:coverage`, `npm audit --omit=dev --audit-level=high` e job Playwright (`chromium` e `firefox`).
- Roteiro operacional completo de servidor local, CA interna, backup `pg_dump`/restauração e rollback em `/docs/operacao/README.md`.

### Corrigido

- Contraste WCAG AA (`>= 4.5:1`) em botões primários (`bg-sky-700`/`bg-emerald-700`) e textos auxiliares das telas do MVP, marcos `<main>`, atributos `role="status"`/`role="img"` em ícones/indicadores e alinhamento de `aria-label` com texto visível no controle de áudio (SC 2.5.3).

## [0.1.0] - Marco M1 (Fases 1 e 2)

### Adicionado

- Estrutura inicial do monorepo (`/web`, `/server`, `/rules`, `/content`, `/docs`, `/infra`).
- Configuração de TypeScript em modo `strict`, ESLint, Prettier e Vitest.
- Docker Compose (`db` PostgreSQL 16, `api`, `nginx` com HTTPS/TLS e cache agressivo) e script de CA interna.
- Schemas Zod do Documento 11 (`pecas.json`, `regras.json`, `missoes/*.json`, `questoes.json`, `insignias.json`) e dados iniciais para a bancada do MVP (M00 e M01).
- Pipeline inicial do GitHub Actions (`.github/workflows/ci.yml`).
- Motor de regras puro (`/rules`) implementado em TDD cobrindo RN-01 a RN-13, árvore de dependências, protocolo ESD e pontuação/níveis.
- Protótipo técnico 3D (`/web`) com R3F/Three.js, `RoomEnvironment`, carregador GLB + `MeshoptDecoder`, realce, encaixe por proximidade (`ponto_*`), mouse + teclado, monitor leve de FPS/triângulos e Modo de Teste 3D (`window.__VIRTUHAR3D_TEST__`).

## [0.2.0-alpha] - Fase 3 (Back-end, Autenticação Segura e Persistência - M2)

### Adicionado

- Migração relacional PostgreSQL (`/server/migrations/001_init.sql`) com versionamento em `schema_migrations`, cobrindo `usuarios`, `turmas`, `matriculas`, `liberacoes`, `sessoes_login`, `sessoes_missao`, `eventos_sessao`, `erros_sessao`, `respostas`, `autoavaliacoes`, `pontuacao_aluno`, `insignias_aluno` e `auditoria`.
- API Fastify (`/server/src/app.ts`, `/server/src/index.ts`) com `GET /api/health`, CORS com credenciais e logger estruturado.
- Autenticação segura (`/server/src/auth.ts`, `/server/src/routes/authRoutes.ts`) com Argon2id, tokens opacos em cookies `HttpOnly`/`Secure`/`SameSite=Lax`, renovação deslizante em 30 min, bloqueio temporário após 5 falhas (`RN-20`) e troca obrigatória de senha provisória (`RN-19`).
- Gestão de contas e turmas (`/server/src/routes/adminProfessorRoutes.ts`): criação de professores (`admin`), criação de turmas com M00/M01 liberadas por padrão, importação em lote de alunos, controle de liberação de missões e painel da turma.
- Motor de sessões e relatórios (`/server/src/routes/missoesSessoesRoutes.ts`): listagem/detalhe de missões, abertura de sessão, ingestão de eventos em lote, cálculo autoritativo de pontuação via `@virtuhar3d/rules`, concessão de insígnias e RBAC estrito (`aluno`, `professor`, `admin`).
- Script de seed idempotente (`/server/src/seed.ts`) e suíte de testes de integração (`/server/src/api.integration.test.ts`).

## [0.3.0-alpha] - Fase 4 (Fluxo Completo do MVP — M00, M01 e Interface Acessível)

### Adicionado

- Telas completas do MVP em HTML/Tailwind sobre o canvas (`LoginScreen`, `TrocaSenhaScreen`, `TopNavBar`, `TrilhaMissoesScreen`, `OrdemServicoScreen`, `BancadaWorkspace`, `RelatorioScreen`, `ProfessorPanelScreen`).
- Integração ponta a ponta das missões M00 (Protocolo ESD, inspeção de placa-mãe e instalação inicial de CPU) e M01 (CPU, pasta térmica, cooler, 2x RAM DDR4, fonte ATX, HDMI, ATX 24P, EPS 8P, chave da fonte, jump PWR_SW e POST no monitor virtual) com a API (`/api/sessoes`, lotes de eventos a cada 5s e conclusão autoritativa com autoavaliação).
- Síntese de bipes via Web Audio API com legendas visuais obrigatórias (`/web/src/audio/biosAudio.ts`) e suporte completo a navegação por teclado e leitores de tela.
- Servidor unificado de desenvolvimento (`/server/src/devPreview.ts`) na porta 3000 servindo Vite + Fastify API na mesma origem.
