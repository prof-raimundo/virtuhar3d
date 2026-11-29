# Validação Interna e Portão de Saída — Marco M3 (VIRTUHAR3D)

Documento de consolidação do **Marco M3 (Teste Interno do MVP)** conforme o Documento 13 (Seções 2, 4 e 6) e o Documento 14 (Seções 6, 7 e 8) de [`docs/especificacao-completa.md`](./especificacao-completa.md).

## 1. Auditoria Interna e Defeitos Corrigidos no M3

| ID    | Severidade | Defeito / Lacuna Identificada                                                                                                                                                                                                       | Correção Aplicada                                                                                                                                                                             | Teste de Regressão / Evidência                                                |
| ----- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| M3-01 | Alta       | Nota mínima de aprovação exibida como `70` em `RelatorioScreen.tsx`, divergindo de `regras.json` e Documento 7 §4 (`60`).                                                                                                           | Leitura direta de `regras.json` (`aprovacao.notaMinima = 60`) na tela de relatório.                                                                                                           | `e2e/virtuhar3d.e2e.spec.ts` (`mínimo 60`) e `rules/src/engine.test.ts`       |
| M3-02 | Alta       | Estado de liberação de missões (`M00`/`M01`) no `ProfessorPanelScreen.tsx` ficava apenas em memória local e não refletia o banco ao trocar de turma ou recarregar.                                                                  | `GET /api/professor/turmas/:turmaId/painel` passou a retornar `liberacoes` persistidas e a UI sincroniza automaticamente.                                                                     | `server/src/api.integration.test.ts` (`painelAposBloqueio`)                   |
| M3-03 | Alta       | `scripts/validate-assets.ts` buscava `estadoInicial.instaladas` em vez de `estadoInicial.pecasInstaladas`, omitindo bancada/monitor/placa-mãe do orçamento das missões, e não exigia a presença dos 15 `.glb` em `public/modelos/`. | Corrigido parser do orçamento de missões, exigida presença de todos os `.glb` do catálogo e criado `scripts/build-mvp-glbs.mjs` gerando os 15 GLBs base em escala real com nós `ponto_*`.     | `scripts/validate-assets.test.ts` (`glbFilesChecked >= 16`, `totalBytes > 0`) |
| M3-04 | Média      | Falta de painel de detalhes/especificações da peça selecionada dentro da Bancada 3D (US-03 / RF-07).                                                                                                                                | Adicionado cartão acessível de detalhes técnicos (nome, função, consumo em W e atributos de compatibilidade) em `BancadaWorkspace.tsx`.                                                       | `npm run typecheck`, `npm run lint` e `npm run build`                         |
| M3-05 | Média      | Ausência de tela/modal de Créditos e Licenças dos modelos 3D (Documento 12 §5 / RNF-14).                                                                                                                                            | Criado `CreditosLicencasModal.tsx` acessível via `TopNavBar` (`Créditos 3D`), listando peça, arquivo GLB, licença (`CC0`/`CC-BY`), autor e origem.                                            | `e2e/virtuhar3d.e2e.spec.ts` (auditoria `axe-core` no modal)                  |
| M3-06 | Média      | Contenção de escrita em `sessoes_login` (UPDATE a cada requisição) e inserts N+1 em lote de eventos e insígnias sob carga de 45 alunos.                                                                                             | Throttle de 1 min na renovação deslizante em `server/src/auth.ts` e `INSERT` multi-linha em `eventos_sessao` e `insignias_aluno`.                                                             | `npm run test:load` (`p95 = 48.02 ms <= 500 ms`, `0` falhas)                  |
| M3-07 | Baixa      | Versão hardcoded `'0.1.0'` em `GET /api/health`, warning de `__dirname` no Vite 8 e formatação de `package.json`.                                                                                                                   | Atualizado `API_VERSION = '0.3.1'`, migrado `vite.config.ts` para `import.meta.dirname` e padronizada formatação Prettier.                                                                    | `server/src/api.integration.test.ts` e `npm run ci`                           |
| M3-08 | Alta       | Na Bancada 3D (1366×768), abrir o painel de detalhes da peça expandia a coluna esquerda além de `h-screen`, fazendo o `<footer>` interceptar o botão `Encaixar (Espaço)`.                                                           | Aplicado `min-h-0 overflow-hidden` na grade e nas 3 colunas de `BancadaWorkspace.tsx` e `max-h-48 shrink-0 overflow-y-auto` no painel de detalhes.                                            | `e2e/virtuhar3d.e2e.spec.ts` (fluxos M00 e M01 completos no Chromium)         |
| M3-09 | Alta       | Violações WCAG 2.1.1 (`scrollable-region-focusable`) detectadas pelo `axe-core` em contêineres roláveis sem foco por teclado (modal Créditos 3D, lista de passos `<ol>` da M01 e tabela de credenciais).                            | Adicionados `tabIndex={0}`, `role="region"`/`aria-label` e anel de foco visível nos contêineres roláveis em `CreditosLicencasModal.tsx`, `BancadaWorkspace.tsx` e `ProfessorPanelScreen.tsx`. | `npm run test:e2e` (4/4 cenários aprovados, 0 violações críticas/sérias)      |

## 2. Portão de Qualidade Automatizado (Documento 14 §6)

| Verificação                                 | Comando                                | Meta (Doc 14)                                             | Situação                                                                                   |
| ------------------------------------------- | -------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Formatação, ESLint e TypeScript `strict`    | `npm run format:check && npm run lint` | 0 erros                                                   | Aprovado                                                                                   |
| Schemas JSON (Zod)                          | `npm run validate:content`             | 100% válidos                                              | Aprovado (15 peças, 2 missões, 6 questões, 5 insígnias)                                    |
| Assets 3D e orçamento                       | `npm run validate:assets`              | `<= 1,5 MB`/peça, `<= 30 MB`/missão, `<= 100k` triângulos | Aprovado (17 GLBs via `assets:build`, 5.172 triângulos reais; M00: 70,3 KB, M01: 133,9 KB) |
| Rastreabilidade MVP                         | `npm run test:traceability`            | 0 critérios descobertos (`US-01..11`, `US-21`, `US-22`)   | Aprovado (17/17 critérios)                                                                 |
| Unitários, integração e cobertura           | `npm run test:coverage`                | `>= 90%` `/rules`, `>= 80%` API/lógica                    | Aprovado (49/49 testes; cobertura geral 87,6%, `/rules` 98,7%, `/server` 86,8%)            |
| Carga com 45 alunos simultâneos             | `npm run test:load`                    | `p95 <= 500 ms`, painel `<= 5 s`, 0 falhas                | Aprovado (`p95: 48,02 ms`, painel `40,43 ms`, 0 falhas)                                    |
| E2E + WCAG 2.1 AA (`axe-core`)              | `npm run test:e2e`                     | 0 violações críticas/sérias                               | Aprovado no Chromium local (4/4 cenários); Chromium + Firefox no CI                        |
| Benchmark 3D (1366×768)                     | `npm run test:benchmark`               | `>= 30 FPS`, `<= 100k` triângulos                         | Aprovado (`60 FPS` em SwiftShader, `464` triângulos, `24` draw calls, `4,2 s` abertura)    |
| CA interna e certificado HTTPS              | `infra/nginx/generate-local-ca.sh`     | Cadeia X.509 válida com SAN local                         | Aprovado (`openssl verify: OK`, SAN `localhost`, `virtuhar3d.local`, `127.0.0.1`)          |
| Operação (backup, restauração e smoke test) | `scripts/ops/*.sh`                     | Backup diário, restauração verificada e HTTPS             | Scripts validados sintaticamente (`bash -n`) em `scripts/ops/`                             |

## 3. Roteiro de Aceite Interno do Professor (Verificação Manual Assistida)

> **Status do Marco M3:** validação manual interna executada e aprovada pelo professor em 18/11/2026 (fluxos completos de autenticação, painel, M00, M01 e relatório validados manualmente além das suítes automatizadas).

Itens validados estão marcados com `[x]`; os 4 itens finais dependem exclusivamente do ambiente físico do laboratório da escola (**Ubuntu Server 26.04 LTS** + estações **Kubuntu 26.04** com Core i3 5ª gen, 4 GB RAM, NVIDIA GT 710):

- [x] **Validação manual ponta a ponta pelo professor (`npm run dev` / `npm run dev:full`):** autenticação de contas, fluxo de missões, bancada 3D e relatório confirmados manualmente.

- [x] **Geração da CA interna e certificado HTTPS (`generate-local-ca.sh`):** cadeia validada com OpenSSL 3.5.5 (`openssl verify: OK`, SAN `localhost`/`virtuhar3d.local`/`127.0.0.1`).
- [x] **Contas, turmas, lote e troca obrigatória de senha (US-01 / US-02 / RN-19):** validado via E2E no Chromium (criação de turma, importação em lote, troca obrigatória de senha `>= 8` caracteres).
- [x] **Erro genérico e bloqueio após 5 falhas (RN-20):** validado via integração API e E2E no Chromium.
- [x] **Missão M00 (Aulas 10 e 36):** recusa `RN-11` sem ESD, ativação ESD, inspeção de placa-mãe, detalhes técnicos da CPU (`US-03`/`RF-07`), encaixe via teclado (`Tab`, `Enter`, `Espaço`), autoavaliação, relatório (`mínimo 60`) e modal **Créditos 3D** aprovados com 0 violações WCAG AA.
- [x] **Missão M01 (Aulas 51 e 60):** recusas `RN-01`, `RN-02` e `ORDEM-COOLER-PASTA`, montagem completa, chave da fonte, jump `PWR_SW`, POST no monitor virtual, legenda de áudio (`1 bipe curto`) e relatório final aprovados com 0 violações WCAG AA.
- [x] **Painel do Professor e persistência de liberações (`M3-02`):** bloqueio e liberação de `M01` validados após `reload()` no Chromium, além de acompanhamento da turma e erros frequentes.
- [x] **Benchmark 3D local (1366×768):** `60 FPS`, `464` triângulos, `24` draw calls (`npm run test:benchmark`).
- [ ] **Implantação HTTPS no servidor local (Ubuntu Server 26.04 LTS):** instalar `virtuhar3d-ca.crt` em uma estação Kubuntu 26.04 (Chromium 157.x e Firefox 160.x) e executar `./scripts/ops/smoke-test.sh https://virtuhar3d.local`.
- [ ] **Leitor de tela (Orca no Kubuntu 26.04):** percorrer Login, Trilha, Bancada e Relatório com síntese de voz ativa.
- [ ] **Benchmark 3D na estação física (GT 710):** executar `BASE_URL=https://virtuhar3d.local HEADLESS=false npm run test:benchmark` e registrar `fpsMedio >= 30`.
- [ ] **Carga em homologação (`k6`) e teste de backup/restauração no PostgreSQL real:** executar `k6 run -e BASE_URL=https://virtuhar3d.local scripts/load-test-45-alunos.k6.js`, `./scripts/ops/backup-db.sh` e `./scripts/ops/restore-db-test.sh <arquivo.dump>`.

## 4. Protocolo de Teste de Usabilidade com Alunos (3 a 5 Estudantes — Doc 13 §4 e Doc 14 §7)

### Tarefas Observadas (sem intervenção do professor, salvo travamento > 5 min)

1. Entrar com a senha provisória e definir uma nova senha pessoal.
2. Abrir **M00**, ler a ordem de serviço e concluir o protocolo ESD + inspeção + CPU.
3. Abrir **M01**, consultar os detalhes de ao menos uma peça na bancada, completar a montagem mínima até exibir o POST no monitor virtual e concluir a autoavaliação.
4. Consultar o relatório final e identificar qual critério teve menor pontuação (se houver).

### Métricas Registradas por Participante

| Participante | Concluiu M00 sem ajuda? | Tempo M00 (min) | Concluiu M01 sem ajuda? | Tempo M01 (min) | Erros / Travamentos Observados | Pontuação SUS (0–100) |
| ------------ | ----------------------- | --------------- | ----------------------- | --------------- | ------------------------------ | --------------------- |
| Aluno 1      | [ ] Sim / [ ] Não       |                 | [ ] Sim / [ ] Não       |                 |                                |                       |
| Aluno 2      | [ ] Sim / [ ] Não       |                 | [ ] Sim / [ ] Não       |                 |                                |                       |
| Aluno 3      | [ ] Sim / [ ] Não       |                 | [ ] Sim / [ ] Não       |                 |                                |                       |
| Aluno 4      | [ ] Sim / [ ] Não       |                 | [ ] Sim / [ ] Não       |                 |                                |                       |
| Aluno 5      | [ ] Sim / [ ] Não       |                 | [ ] Sim / [ ] Não       |                 |                                |                       |

**Critério de sucesso (Documento 4 §2):** pelo menos **80%** conclui sem ajuda do professor, `>= 30 FPS` em pelo menos 90% das máquinas e média SUS `>= 70`.

### Questionário SUS (Escala de 1 = Discordo totalmente a 5 = Concordo totalmente)

1. Acho que gostaria de usar este simulador com frequência nas aulas.
2. Achei o simulador desnecessariamente complexo.
3. Achei o simulador fácil de usar.
4. Acho que precisaria de ajuda de uma pessoa técnica para conseguir usar o simulador.
5. Achei que as várias funções do simulador estavam bem integradas.
6. Achei que havia muita inconsistência neste simulador.
7. Imagino que a maioria dos colegas aprenderia a usar este simulador rapidamente.
8. Achei o simulador muito complicado de usar.
9. Senti-me muito confiante usando o simulador.
10. Precisei aprender muitas coisas antes de conseguir usar o simulador.

_(Cálculo SUS: para itens ímpares some `resposta - 1`; para itens pares some `5 - resposta`; multiplique a soma total por `2,5`.)_

## 5. Backlog Registrado para a Próxima Fase (V1 — `v0.5.0`)

Itens já mapeados durante o M3 para entrar no planejamento da **V1 (Montagem Completa)**:

- Substituição progressiva dos `.glb` base low-poly por modelos finais refinados no Blender (com texturas WebP baked `<= 1024 px` e compressão Meshopt) mantendo os mesmos nomes `ponto_*` e o orçamento do Documento 12.
- **US-12:** Tela de exercícios graduados pós-prática integrados à tabela `respostas`.
- **US-13 (M02):** Montagem completa no gabinete (espelho, espaçadores, SSD/HD/M.2, GPU dedicada, cabos SATA e painel frontal).
- **US-14 e US-17:** Modo **Avaliação** oficial, tela **Meu Progresso** e ranking opcional por turma (sem expor erros individuais).
- **US-18 (M05):** Tela de setup da BIOS (ordem de boot e hardware detectado) e padrões de bipes por tipo de falha.
- **US-15 / US-16 / M03 / M04 / M06:** Sinais automáticos de alerta no painel (aluno parado > 5 min, 3 erros repetidos), detalhe completo do aluno e demais missões da V1.

---

## 6. Consolidação de Validação — V1, V2, V3 e Integração de Base Pré-V4 (`3.1.0-alpha`)

Todos os marcos abaixo foram validados em CI automatizado (`npm run ci`, `npm run build`, `npm run test:e2e` com `@axe-core/playwright` WCAG 2.1 AA e `./scripts/ops/smoke-test.sh https://localhost`):

- **Catálogo e Conteúdo (`validate:content` / `validate:assets`):** 28 peças com `precoBrl` (`R$`), **12 missões (`M00`–`M11`)**, **33 questões graduadas**, **7 insígnias** (`primeira-missao`, `montador-preciso`, `agil`, `tecnico-esd-safe`, `cacador-de-defeitos`, `instalador-seguro`, `especialista-configuracao`) e **30 GLBs** (Meshopt + WebP, 0 erros no `gltf-validator`), incluindo os 4 nós **EZ Debug LEDs** (`led_cpu`, `led_dram`, `led_vga`, `led_boot`) na `placa-mae-lga1151.glb`.
- **Validação Manual Concluída:** V1 (`M00`–`M06` em todos os modos), V2 (`M07` e `M08`), V3 (`M09` e `M10`) e Base Pré-V4 (`M04` Orçamento, `M11` Oficina de Reparos e regressão visual) aprovadas manualmente em `aluno.teste` e painel do professor.
- **Roteiro de Reteste Manual Concluído (V3 + Base Pré-V4):**
  - [x] **M04 (Orçamento `R$` + Dual-Channel):** preços na bandeja, painel de orçamento/Dual-Channel e bloqueio `RN-ORC-01` validados manualmente.
  - [x] **M09 e M10 (V3 — Configuração):** aba `4. Configuração Avançada` da BIOS (`AHCI`, `VT-x`, `XMP`, `Secure Boot`) e modal `Configuração do Sistema` (Drivers 64-bit + conta `aluno.lab` Padrão + UFW + Atualizações) validados manualmente.
  - [x] **M11 (Oficina de Reparos — Base Pré-V4):** **EZ Debug LEDs 3D**, botão **Diagnosticar Sintoma**, `RN-TERM-01` na aba `5. Teste Térmico & Benchmark`, retirada do cooler + reaplicação de pasta e insígnia `cacador-de-defeitos` validados manualmente.
  - [x] **Regressão visual rápida (`M01` / `M02`):** `placa-mae-lga1151.glb` com os 4 EZ Debug LEDs validada sem colisões.

---

## 7. Validação V4 — Diagnóstico Avançado de Hardware & Software (`4.0.0-alpha`)

Todos os marcos da **V4** foram validados em CI automatizado (`pytest` no `mak3d`, `npm run ci`, `npm run build`, `npm run test:e2e` com `@axe-core/playwright` WCAG 2.1 AA e `./scripts/ops/smoke-test.sh https://localhost`):

- **Fábrica 3D (`mak3d` + `public/modelos/`):** 31 modelos no manifesto `virtuhar3d_v1.yaml` (**32 GLBs** no projeto somando `cpu-teste.glb`), todos Meshopt + WebP com 0 erros/avisos no `gltf-validator`:
  - `cooler/fan-120mm.glb` (`10,5 KiB`, 212 tris, nó animável `ventoinha` em eixo X e `ponto_fan_traseiro`).
  - `armazenamento/pendrive-usb.glb` (`4,3 KiB`, 24 tris, `ponto_usb_traseiro`).
  - `gabinete/gabinete-atx.glb` atualizado com `ponto_fan_traseiro` e `placa_mae/placa-mae-lga1151.glb` atualizada com `ponto_usb_traseiro`.
- **Catálogo, Conteúdo e Regras (`@virtuhar3d/rules` + `@virtuhar3d/content`):** **30 peças** (`pecas.json`), **14 missões (`M00`–`M13`)**, **39 questões graduadas** (`q-m12-01..03`, `q-m13-01..03`), **8 insígnias** (incluindo `diagnostico-avancado`) e regras puras `RN-AIR-01`, `RN-DIAG-01`, `RN-DIAG-02` e `RN-DIAG-03`.
- **Roteiro de Validação Manual Concluído (V4 — aprovado em `https://localhost`):**
  - [x] **Painel do Professor:** liberação de **M12** e **M13** na turma validada manualmente como `prof.raimundo`.
  - [x] **M12 (Estante de Reparos #02 — LED CPU, Airflow 120 mm e BIOS Flash USB):**
    - EZ Debug LED CPU (vermelho) e Assistente de Diagnóstico Guiado validados ao ligar inicialmente sem EPS 8 pinos.
    - Bloqueio `RN-AIR-01` na `fan-120mm` (`180°`) e encaixe em `0° Exaustão` (`ponto_fan_traseiro`), `pendrive-usb` em `ponto_usb_traseiro`, setas 3D de **Fluxo de Ar**, recusa `RN-DIAG-01` + gravação oficial `VH3D-LGA1151-v2.4-OFICIAL.bin`, Teste Térmico e insígnia `diagnostico-avancado` validados manualmente.
  - [x] **M13 (Estante de Reparos #03 — EZ Debug LED BOOT, Reparo UEFI e Monitor de Processos):**
    - EZ Debug LED BOOT (amarelo), reparo GRUB UEFI em `/dev/sda1` (`RN-DIAG-02`) normalizando para **POST OK**, bloqueio `RN-DIAG-03` em `systemd-journald` + encerramento de `cripto-miner-oculto` (99% → 4% CPU), Teste Térmico final e relatório no painel do professor validados manualmente.

---

## 8. Validação V5 — Bancada de Reparo, Diagnóstico de Componentes e Laudo Técnico (`5.0.0-alpha`)

Todos os marcos da **V5** foram validados em CI automatizado (`pytest` no `mak3d`, `npm run ci`, `npm run build`, `npm run test:e2e` com `@axe-core/playwright` WCAG 2.1 AA e `./scripts/ops/smoke-test.sh https://localhost`):

- **Fábrica 3D (`mak3d` + `public/modelos/`):** 34 modelos no manifesto `virtuhar3d_v1.yaml` (**35 GLBs** no projeto somando `cpu-teste.glb`, todos Meshopt + WebP em `345,9 KiB`, 0 erros/avisos no `gltf-validator`):
  - `ferramentas/placa-diagnostico-post.glb` (`11,4 KiB`, nós `placa_post` e `display_hex`, `ponto_pcie1`).
  - `placa_mae/bateria-cr2032.glb` (`3,8 KiB`, `ponto_bateria_cmos`).
  - `ferramentas/multimetro-digital.glb` (`5,9 KiB`, `ponto_multimetro`).
  - `placa_mae/placa-mae-lga1151.glb` atualizada com `ponto_bateria_cmos` e `ponto_clear_cmos` (`16` pontos).
- **Catálogo, Conteúdo, API e Regras:** **35 peças** (`pecas.json`), **17 missões (`M00`–`M16`)**, **48 questões graduadas**, **9 insígnias** (incluindo `mestre-reparo`), migração `004_laudos_tecnicos.sql` (`POST /api/sessoes/:id/laudo` + laudo anexado em `GET /api/relatorios/:id`) e regras puras `RN-REP-01..04`.
- **Melhorias transversais integradas:** **Vista Explodida 3D**, **Power Breakdown (Watts por peça)**, **Guia Comparativo de Bipes POST (AMI / Award / Phoenix / Intel)** e **Árvore de Triagem Clínica**.
- **Roteiro de Validação Manual Pendente (V5 — testar em `https://localhost` antes do `git push`):**
  - [ ] **Painel do Professor (`prof.raimundo`):** liberar **M14**, **M15** e **M16** na turma desejada.
  - [ ] **M14 (Bancada de Reparo #01 — Placa POST Hex, Multímetro CR2032 e Clear CMOS):**
    - Ativar **Vista Explodida** e **Consumo por Peça (Detalhes)** na barra/painel lateral.
    - Vestir ESD, encaixar `placa-diagnostico-post` em `ponto_pcie1` (observar `POST HEX: D0`), clicar em **Medir CR2032 (Multímetro)** (`1,80 V` crítica), executar **Clear CMOS (Jumper)** com fonte desligada (`0`), instalar `bateria-cr2032` nova (`3,0 V`), ligar e confirmar `POST HEX: AA`.
    - Abrir **Setup BIOS → aba 3** e conferir a tabela comparativa **AMI / Award / Phoenix / Intel**.
    - Abrir **Emitir Laudo Técnico**, preencher Causa Raiz e Solução Aplicada, assinar e concluir `M14` (conferindo o **Laudo Técnico Oficial** e a insígnia `mestre-reparo` na tela de Relatório).
  - [ ] **M15 (Bancada de Reparo #02 — MemTest, S.M.A.R.T. e Laudo com Orçamento):**
    - Ligar o PC, abrir **Setup BIOS → aba 7 (MemTest & S.M.A.R.T.)**, observar reprovação de `ponto_ram2` (148 erros) e `ssd-sata-defeituoso` (14% saúde / 128 setores).
    - Desligar fonte (`0`), vestir ESD, trocar apenas o módulo de `ponto_ram2` e o SSD em `ponto_armazenamento`, religar, aprovar MemTest e S.M.A.R.T., emitir o Laudo Técnico (verificando orçamento discriminado em `R$`) e concluir `M15`.
  - [ ] **M16 (Bancada de Reparo Livre — Defeito Sorteado & Árvore de Triagem):**
    - Abrir `M16`, testar o botão **Sortear Defeito** e a **Árvore de Triagem Clínica** (`Diagnosticar Sintoma`), reparar o defeito sorteado e emitir o Laudo Técnico.
