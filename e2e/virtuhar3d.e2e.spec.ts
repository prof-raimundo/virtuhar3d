import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function assertNoSeriousA11yViolations(page: Page, screenLabel: string): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();

  const blocking = results.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious',
  );

  expect(
    blocking,
    `Violações WCAG AA críticas/graves em ${screenLabel}: ${JSON.stringify(blocking, null, 2)}`,
  ).toEqual([]);
}

async function loginAs(page: Page, usuario: string, senha: string): Promise<void> {
  await page.goto('/');
  await page.locator('#login-usuario').fill(usuario);
  await page.locator('#login-senha').fill(senha);
  await page.getByRole('button', { name: 'Entrar no laboratório' }).click();
}

test.describe.serial('VIRTUHAR3D — E2E MVP e Auditoria WCAG AA', () => {
  test('US-01 e US-21: Login, erro genérico e auditoria WCAG AA na entrada', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', {
        name: 'Laboratório Virtual de Montagem e Manutenção de Computadores',
      }),
    ).toBeVisible();

    await assertNoSeriousA11yViolations(page, 'Login');

    // Tentativa inválida retorna mensagem genérica sem revelar qual campo errou
    await page.locator('#login-usuario').fill('aluno.teste');
    await page.locator('#login-senha').fill('SenhaErrada999');
    await page.getByRole('button', { name: 'Entrar no laboratório' }).click();

    const alert = page.getByRole('alert');
    await expect(alert).toBeVisible();
    await expect(alert).toContainText(/inválid|incorret/i);
  });

  test('US-07, US-09, US-11 e US-21: Fluxo completo da missão M00 (ESD, inspeção e teclado)', async ({
    page,
  }) => {
    await loginAs(page, 'aluno.teste', 'Aluno@Virtuhar2026');
    await expect(
      page.getByRole('heading', { name: 'Ordens de Serviço do Laboratório' }),
    ).toBeVisible();

    await assertNoSeriousA11yViolations(page, 'Trilha de Missões');

    // Abrir M00
    await page.locator('article', { hasText: 'M00' }).getByRole('button').click();
    await expect(page.getByRole('heading', { name: /M00 —/ })).toBeVisible();

    await assertNoSeriousA11yViolations(page, 'Ordem de Serviço M00');

    await page.getByRole('button', { name: 'Abrir Bancada 3D' }).click();
    await expect(page.getByRole('button', { name: /ESD: Desconectada/i })).toBeVisible();

    // Tentar manusear CPU sensível sem pulseira ESD -> deve recusar (US-07)
    const esdGate = await page.evaluate(() => {
      return window.__VIRTUHAR3D_TEST__?.snapPart('cpu-lga1151-i3', 'ponto_soquete');
    });
    expect(esdGate?.permitido).toBe(false);
    expect(esdGate?.regraId).toBe('RN-11');

    // Equipar pulseira ESD usando botão acessível na barra superior
    await page.getByRole('button', { name: /ESD: Desconectada/i }).click();
    await expect(page.getByRole('button', { name: /ESD: Conectada/i })).toBeVisible();

    // Passo 2 (M00): inspecionar placa-mãe via seleção na bandeja usando teclado (Tab + Enter)
    const placaBtn = page.getByRole('button', { name: /Placa-Mãe ATX LGA1151 DDR4/i });
    await placaBtn.focus();
    await page.keyboard.press('Enter');

    // Passo 3 (M00): selecionar CPU na bandeja via teclado e confirmar encaixe pelo botão acessível
    const cpuBtn = page.getByRole('button', { name: /Processador Core i3-8100/i });
    await cpuBtn.focus();
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: /Encaixar \(Espaço\)/i }).click();

    await expect(page.getByRole('button', { name: 'Concluir Missão' })).toBeVisible();
    await page.getByRole('button', { name: 'Concluir Missão' }).click();

    await expect(
      page.getByRole('heading', { name: 'Concluir Ordem de Serviço e Autoavaliação' }),
    ).toBeVisible();
    await page.locator('#auto-explica').fill('A pulseira ESD evita descarga na placa-mãe e CPU.');
    await page.locator('#auto-executa').fill('Vesti a pulseira ESD e alinhei a CPU no soquete.');
    await page.locator('#auto-revisar').fill('Revisar leitura do chanfro do soquete.');
    await page.getByRole('button', { name: 'Finalizar e ver relatório' }).click();

    await expect(page.getByRole('heading', { name: /Relatório da Sessão — M00/ })).toBeVisible();
    await expect(page.getByText(/100\/100|\/100/)).toBeVisible();
    await assertNoSeriousA11yViolations(page, 'Relatório Final M00');

    // Abrir modal de Créditos e Licenças 3D (Doc 12 §5 / RNF-14)
    await page.getByRole('button', { name: /Créditos 3D/i }).click();
    await expect(
      page.getByRole('heading', { name: /Créditos e Licenças dos Modelos 3D/i }),
    ).toBeVisible();
    await assertNoSeriousA11yViolations(page, 'Modal Créditos 3D');
    await page.getByRole('button', { name: 'Fechar', exact: true }).click();
  });

  test('US-03 a US-11 e US-21: Fluxo completo da missão M01 (regras, bancada 3D, jump e POST)', async ({
    page,
  }) => {
    await loginAs(page, 'aluno.teste', 'Aluno@Virtuhar2026');
    await expect(
      page.getByRole('heading', { name: 'Ordens de Serviço do Laboratório' }),
    ).toBeVisible();

    // Abrir M01
    await page.locator('article', { hasText: 'M01' }).getByRole('button').click();
    await expect(page.getByRole('heading', { name: /M01 —/ })).toBeVisible();

    // Checar aba de Micro-aula e Peças
    await page.getByRole('tab', { name: /2\. Micro-aula e Peças/i }).click();
    await expect(
      page.getByRole('heading', { name: /Peças e Ferramentas na Bancada/i }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Abrir Bancada 3D' }).click();

    // Aguardar bridge 3D estar pronta
    await page.waitForFunction(() => Boolean(window.__VIRTUHAR3D_TEST__?.enabled));

    // Auditar acessibilidade da Bancada 3D com o canvas ativo
    await assertNoSeriousA11yViolations(page, 'Bancada 3D M01');

    // Verificar cena 3D/GLB e regras de compatibilidade/ordem + fluxo completo até POST
    const resultadoM01 = await page.evaluate(() => {
      const api = window.__VIRTUHAR3D_TEST__;
      if (!api) {
        throw new Error('Test mode bridge ausente');
      }

      const esdOk = api.equipEsd();

      // US-05: CPU AM4 incompatível com placa LGA1151 (RN-01)
      const cpuIncomp = api.snapPart('cpu-am4-ryzen', 'ponto_soquete');

      // US-05: RAM DDR3 incompatível com placa DDR4 (RN-02)
      const ramIncomp = api.snapPart('ram-ddr3-4gb', 'ponto_ram1');

      // Orientação incorreta na CPU (RN-09 / orientacao_incorreta)
      const cpuGirada = api.snapPart('cpu-lga1151-i3', 'ponto_soquete', 90);

      // US-06: Cooler antes da pasta térmica (ORDEM / cooler_sem_pasta)
      const cpuOk = api.snapPart('cpu-lga1151-i3', 'ponto_soquete', 0);
      const coolerSemPasta = api.snapPart('cooler-lga1151', 'ponto_soquete');

      const pastaOk = api.applyThermalPaste();
      const coolerOk = api.snapPart('cooler-lga1151', 'ponto_soquete');
      const ram1Ok = api.snapPart('ram-ddr4-8gb', 'ponto_ram1', 0);
      const ram2Ok = api.snapPart('ram-ddr4-8gb', 'ponto_ram2', 0);
      const fonteOk = api.snapPart('fonte-500w', 'ponto_fonte');
      const atx24Ok = api.snapPart('cabo-atx-24p', 'ponto_24pinos');
      const epsOk = api.snapPart('cabo-eps-8p', 'ponto_eps');
      const nbrEmNemaRecusado = api.snapPart('cabo-forca-ac', 'ponto_tomada_nema_115');
      const forcaAcOk = api.snapPart('cabo-forca-ac', 'ponto_tomada_nbr_115');
      const hdmiOk = api.snapPart('cabo-video-hdmi', 'ponto_hdmi_placa');
      const chaveOk = api.toggleFonte(true);
      const jumpResetErrado = api.triggerJumpPower('ponto_f_panel_reset');
      const jumpOk = api.triggerJumpPower('ponto_f_panel_power');

      return {
        esdOk,
        cpuIncomp,
        ramIncomp,
        cpuGirada,
        cpuOk,
        coolerSemPasta,
        pastaOk,
        coolerOk,
        ram1Ok,
        ram2Ok,
        fonteOk,
        atx24Ok,
        epsOk,
        nbrEmNemaRecusado,
        forcaAcOk,
        hdmiOk,
        chaveOk,
        jumpResetErrado,
        jumpOk,
        state: api.getState(),
      };
    });

    expect(resultadoM01.esdOk.permitido).toBe(true);
    expect(resultadoM01.cpuIncomp.permitido).toBe(false);
    expect(resultadoM01.cpuIncomp.regraId).toBe('RN-01');
    expect(resultadoM01.ramIncomp.permitido).toBe(false);
    expect(resultadoM01.ramIncomp.regraId).toBe('RN-02');
    expect(resultadoM01.cpuGirada.permitido).toBe(false);
    expect(resultadoM01.cpuGirada.regraId).toBe('RN-09');
    expect(resultadoM01.cpuGirada.subcodigo).toBe('orientacao_incorreta');
    expect(resultadoM01.cpuOk.permitido).toBe(true);
    expect(resultadoM01.coolerSemPasta.permitido).toBe(false);
    expect(resultadoM01.coolerSemPasta.regraId).toBe('ORDEM');
    expect(resultadoM01.coolerSemPasta.subcodigo).toBe('cooler_sem_pasta');
    expect(resultadoM01.pastaOk.permitido).toBe(true);
    expect(resultadoM01.coolerOk.permitido).toBe(true);
    expect(resultadoM01.ram1Ok.permitido).toBe(true);
    expect(resultadoM01.ram2Ok.permitido).toBe(true);
    expect(resultadoM01.fonteOk.permitido).toBe(true);
    expect(resultadoM01.atx24Ok.permitido).toBe(true);
    expect(resultadoM01.epsOk.permitido).toBe(true);
    expect(resultadoM01.nbrEmNemaRecusado.permitido).toBe(false);
    expect(resultadoM01.nbrEmNemaRecusado.subcodigo).toBe('padrao_tomada_incompativel');
    expect(resultadoM01.forcaAcOk.permitido).toBe(true);
    expect(resultadoM01.hdmiOk.permitido).toBe(true);
    expect(resultadoM01.chaveOk.permitido).toBe(true);
    expect(resultadoM01.jumpResetErrado.permitido).toBe(false);
    expect(resultadoM01.jumpResetErrado.subcodigo).toBe('pino_painel_incorreto');
    expect(resultadoM01.jumpOk.permitido).toBe(true);
    expect(resultadoM01.state.estado.postExibido).toBe(true);

    // Legenda visual obrigatória para o bipe de POST (RNF-09 / ADR-14)
    await expect(page.getByText(/Legenda de áudio: 1 bipe curto/i)).toBeVisible();

    // Concluir missão e verificar persistência de erros e notas no relatório (US-05, US-06, US-11)
    await page.getByRole('button', { name: 'Concluir Missão' }).click();
    await page.getByRole('button', { name: 'Finalizar e ver relatório' }).click();

    await expect(page.getByRole('heading', { name: /Relatório da Sessão — M01/ })).toBeVisible();
    await expect(page.getByText('Pontuação por Critério Técnico')).toBeVisible();
    await expect(page.getByText(/Regra RN-01/)).toBeVisible();
    await expect(page.getByText(/Regra ORDEM:cooler_sem_pasta/)).toBeVisible();
  });

  test('US-02, US-15, US-16 e US-21: Painel do professor, importação em lote, troca de senha e WCAG AA', async ({
    page,
  }) => {
    await loginAs(page, 'prof.raimundo', 'Prof@Virtuhar2026');
    await expect(
      page.getByRole('heading', { name: 'Contas, Turmas e Painel de Desempenho' }),
    ).toBeVisible();

    await assertNoSeriousA11yViolations(page, 'Painel do Professor');

    // Criar nova turma e importar alunos em lote
    await page.locator('#turma-nome').fill('3º Info E2E');
    await page.getByRole('button', { name: /Criar turma/i }).click();
    await expect(page.getByText(/Turma "3º Info E2E" criada/)).toBeVisible();

    await page
      .locator('#lote-alunos')
      .fill('Lucas E2E Silva;lucas.e2e\nMariana E2E Costa;mariana.e2e');
    await page.getByRole('button', { name: 'Importar alunos para a turma' }).click();

    await expect(page.getByText('Credenciais geradas (2)')).toBeVisible();
    const firstRowCells = page.locator('table tbody tr').first().locator('td');
    const usuarioGerado = (await firstRowCells.nth(1).innerText()).trim();
    const senhaProvisoria = (await firstRowCells.nth(2).innerText()).trim();

    // Sair como professor e entrar como novo aluno -> troca obrigatória de senha (US-02 / RN-19)
    await page.getByRole('button', { name: 'Sair' }).click();
    await loginAs(page, usuarioGerado, senhaProvisoria);

    await expect(page.getByRole('heading', { name: 'Troca obrigatória de senha' })).toBeVisible();
    await assertNoSeriousA11yViolations(page, 'Troca Obrigatória de Senha');

    await page.locator('#troca-atual').fill(senhaProvisoria);
    await page.locator('#troca-nova').fill('NovaSenhaE2E@2026');
    await page.locator('#troca-confirma').fill('NovaSenhaE2E@2026');
    await page.getByRole('button', { name: 'Salvar senha e continuar' }).click();

    await expect(
      page.getByRole('heading', { name: 'Ordens de Serviço do Laboratório' }),
    ).toBeVisible();
  });

  test('US-13 (V1): Liberação de M02 pelo professor e montagem completa no gabinete com validação WCAG AA', async ({
    page,
  }) => {
    // 1. Professor libera a missão V1 M02 para a turma 2º Info A
    await loginAs(page, 'prof.raimundo', 'Prof@Virtuhar2026');
    await expect(
      page.getByRole('heading', { name: 'Contas, Turmas e Painel de Desempenho' }),
    ).toBeVisible();

    const m02Toggle = page.getByRole('button', { name: /M02:/i });
    await expect(m02Toggle).toBeVisible();
    await m02Toggle.click();
    await expect(page.getByRole('button', { name: /M02: Liberada/i })).toBeVisible();
    await page.getByRole('button', { name: 'Sair' }).click();

    // 2. Aluno entra, abre M02 e executa a montagem completa no gabinete
    await loginAs(page, 'aluno.teste', 'Aluno@Virtuhar2026');
    await expect(
      page.getByRole('heading', { name: 'Ordens de Serviço do Laboratório' }),
    ).toBeVisible();

    await page.locator('article', { hasText: 'M02' }).getByRole('button').click();
    await expect(page.getByRole('heading', { name: /M02 —/ })).toBeVisible();
    await assertNoSeriousA11yViolations(page, 'Ordem de Serviço M02');

    await page.getByRole('button', { name: 'Abrir Bancada 3D' }).click();
    await page.waitForFunction(() => Boolean(window.__VIRTUHAR3D_TEST__?.enabled));
    await assertNoSeriousA11yViolations(page, 'Bancada 3D M02 Gabinete');

    const resultadoM02Pre = await page.evaluate(() => {
      const api = window.__VIRTUHAR3D_TEST__;
      if (!api) {
        throw new Error('Test mode bridge ausente');
      }
      const esdOk = api.equipEsd();
      // US-06: tentar fixar placa-mãe no gabinete sem espaçadores -> ORDEM / espacadores_ausentes
      const moboSemEsp = api.snapPart('placa-mae-lga1151', 'ponto_placa_mae');
      const espelhoOk = api.snapPart('espelho-traseiro', 'ponto_espelho_traseiro');
      const espacadoresOk = api.installSpacers();
      return { esdOk, moboSemEsp, espelhoOk, espacadoresOk };
    });

    // Regressão M02 passo 4 via UI real: selecionar placa-mãe na bandeja e clicar Encaixar (Espaço)
    // deve instalar em ponto_placa_mae (nunca ocupar ponto_soquete antes da CPU!)
    await page.getByRole('button', { name: /Placa-Mãe ATX LGA1151 DDR4/i }).click();
    await page.getByRole('button', { name: /Encaixar \(Espaço\)/i }).click();

    const resultadoM02 = await page.evaluate(() => {
      const api = window.__VIRTUHAR3D_TEST__;
      if (!api) {
        throw new Error('Test mode bridge ausente');
      }

      const moboInstaladaEmPontoCerto =
        api.getState().estado.instaladas['ponto_placa_mae'] === 'placa-mae-lga1151' &&
        api.getState().estado.instaladas['ponto_soquete'] === undefined;
      const cpuOk = api.snapPart('cpu-lga1151-i3', 'ponto_soquete', 0);
      const pastaOk = api.applyThermalPaste();

      // RN-04: cooler torre 170mm > limite 160mm do gabinete
      const coolerAlto = api.snapPart('cooler-torre-170mm', 'ponto_soquete');

      const coolerOk = api.snapPart('cooler-lga1151', 'ponto_soquete');
      const ram1Ok = api.snapPart('ram-ddr4-8gb', 'ponto_ram1', 0);
      const ram2Ok = api.snapPart('ram-ddr4-8gb', 'ponto_ram2', 0);
      const fonteOk = api.snapPart('fonte-500w', 'ponto_fonte');
      const ssdOk = api.snapPart('ssd-sata-480gb', 'ponto_armazenamento');
      const gpuOk = api.snapPart('gpu-gtx-pcie', 'ponto_pcie1');
      const atx24Ok = api.snapPart('cabo-atx-24p', 'ponto_24pinos');
      const epsOk = api.snapPart('cabo-eps-8p', 'ponto_eps');
      const pcieOk = api.snapPart('cabo-pcie-6p', 'ponto_pcie_energia');
      const sataOk = api.snapPart('cabo-sata-dados', 'ponto_sata1');
      const fpanelOk = api.snapPart('cabo-painel-frontal', 'ponto_f_panel_power');
      const forcaAcOk = api.snapPart('cabo-forca-nema', 'ponto_tomada_nema_230');
      const hdmiOk = api.snapPart('cabo-video-hdmi', 'ponto_hdmi_placa');
      // Chave em 115V na tomada 230V -> bloqueia por SOBRETENSÃO (RN-10)
      const sobretensaoBloqueada = api.toggleFonte(true);
      const seletor230Ok = api.setFonteTensao(230);
      const fonteLigada = api.toggleFonte(true);

      return {
        moboInstaladaEmPontoCerto,
        cpuOk,
        pastaOk,
        coolerAlto,
        coolerOk,
        ram1Ok,
        ram2Ok,
        fonteOk,
        ssdOk,
        gpuOk,
        atx24Ok,
        epsOk,
        pcieOk,
        sataOk,
        fpanelOk,
        forcaAcOk,
        hdmiOk,
        sobretensaoBloqueada,
        seletor230Ok,
        fonteLigada,
      };
    });

    expect(resultadoM02Pre.esdOk.permitido).toBe(true);
    expect(resultadoM02Pre.moboSemEsp.permitido).toBe(false);
    expect(resultadoM02Pre.moboSemEsp.subcodigo).toBe('espacadores_ausentes');
    expect(resultadoM02Pre.espelhoOk.permitido).toBe(true);
    expect(resultadoM02Pre.espacadoresOk.permitido).toBe(true);
    expect(resultadoM02.moboInstaladaEmPontoCerto).toBe(true);
    expect(resultadoM02.cpuOk.permitido).toBe(true);
    expect(resultadoM02.pastaOk.permitido).toBe(true);
    expect(resultadoM02.coolerAlto.permitido).toBe(false);
    expect(resultadoM02.coolerAlto.regraId).toBe('RN-04');
    expect(resultadoM02.coolerAlto.subcodigo).toBe('altura_excedida');
    expect(resultadoM02.coolerOk.permitido).toBe(true);
    expect(resultadoM02.ram1Ok.permitido).toBe(true);
    expect(resultadoM02.ram2Ok.permitido).toBe(true);
    expect(resultadoM02.fonteOk.permitido).toBe(true);
    expect(resultadoM02.ssdOk.permitido).toBe(true);
    expect(resultadoM02.gpuOk.permitido).toBe(true);
    expect(resultadoM02.atx24Ok.permitido).toBe(true);
    expect(resultadoM02.epsOk.permitido).toBe(true);
    expect(resultadoM02.pcieOk.permitido).toBe(true);
    expect(resultadoM02.sataOk.permitido).toBe(true);
    expect(resultadoM02.fpanelOk.permitido).toBe(true);
    expect(resultadoM02.forcaAcOk.permitido).toBe(true);
    expect(resultadoM02.hdmiOk.permitido).toBe(true);
    expect(resultadoM02.sobretensaoBloqueada.permitido).toBe(false);
    expect(resultadoM02.sobretensaoBloqueada.subcodigo).toBe('sobretensao_fonte');
    expect(resultadoM02.seletor230Ok.permitido).toBe(true);
    expect(resultadoM02.fonteLigada.permitido).toBe(true);

    // 3. Pressionar botão acessível "Ligar PC (Power)" na barra superior -> POST OK!
    await page.getByRole('button', { name: /Ligar PC \(Power\)/i }).click();
    await expect(page.getByText(/Legenda de áudio: 1 bipe curto/i)).toBeVisible();

    // 4. US-18: Abrir Setup da BIOS após o POST, verificar hardware, reordenar boot e testar guia de bipes
    await page.getByRole('button', { name: /Setup BIOS/i }).click();
    await expect(
      page.getByRole('heading', { name: /Diagnóstico de Hardware, Bipes POST e Ordem de Boot/i }),
    ).toBeVisible();
    await expect(
      page
        .getByRole('region', { name: /Resumo do hardware detectado/i })
        .getByText(/SSD 2,5" SATA III 480 GB/i),
    ).toBeVisible();
    await assertNoSeriousA11yViolations(page, 'Modal Setup BIOS M02');

    await page.getByRole('tab', { name: /2\. Ordem de Boot/i }).click();
    await page.getByRole('button', { name: /Subir USB Flash Drive/i }).click();
    await page.getByRole('tab', { name: /3\. Guia de Bipes POST/i }).click();
    await page
      .getByRole('button', { name: /Ouvir bipe/i })
      .nth(1)
      .click();
    await expect(page.getByText(/3 bipes curtos/i).first()).toBeVisible();
    await page.getByRole('button', { name: /Salvar e Sair \(F10\)/i }).click();

    await page.getByRole('button', { name: 'Concluir Missão' }).click();
    await page.getByRole('button', { name: 'Finalizar e ver relatório' }).click();

    await expect(page.getByRole('heading', { name: /Relatório da Sessão — M02/ })).toBeVisible();
    await expect(page.getByText(/Modo: Guiado/i)).toBeVisible();
    await expect(page.getByText(/Regra RN-04:altura_excedida/)).toBeVisible();
    await expect(page.getByText(/Regra ORDEM:espacadores_ausentes/)).toBeVisible();
    await assertNoSeriousA11yViolations(page, 'Relatório Final M02');
  });

  test('US-14 e US-17 (V1): Modo Avaliação sem dicas, ativação do Ranking da Turma e Tela Meu Progresso', async ({
    page,
  }) => {
    // 1. Professor ativa o ranking opcional da turma 2º Info A
    await loginAs(page, 'prof.raimundo', 'Prof@Virtuhar2026');
    const rankingToggle = page.getByRole('button', { name: /Ranking:/i });
    await expect(rankingToggle).toBeVisible();
    await rankingToggle.click();
    await expect(page.getByRole('button', { name: /Ranking: Ativo/i })).toBeVisible();
    await page.getByRole('button', { name: 'Sair' }).click();

    // 2. Aluno abre "Meu Progresso" e confirma nível, insígnias e ranking sem exposição de erros (RN-16)
    await loginAs(page, 'aluno.teste', 'Aluno@Virtuhar2026');
    await page.getByRole('button', { name: 'Meu Progresso' }).click();
    await expect(page.getByRole('heading', { name: 'Meu Progresso e Insígnias' })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Ranking da Turma/i })).toBeVisible();
    await expect(page.getByText(/\(Você\)/)).toBeVisible();
    await assertNoSeriousA11yViolations(page, 'Meu Progresso e Ranking');

    // 3. Aluno volta para Missões, seleciona Modo Avaliação (US-14) e abre M00 sem botão de Dica
    await page.getByRole('button', { name: 'Missões', exact: true }).click();
    await page.getByRole('button', { name: 'Avaliação', exact: true }).click();
    await page.locator('article', { hasText: 'M00' }).getByRole('button').click();
    await page.getByRole('button', { name: 'Abrir Bancada 3D' }).click();

    await expect(page.getByLabel('Cronômetro do Modo Avaliação')).toBeVisible();
    await expect(page.getByRole('button', { name: /Dica/i })).toHaveCount(0);
    await assertNoSeriousA11yViolations(page, 'Bancada 3D Modo Avaliação');
  });

  test('V2 (Trilha de Instalação): Professor libera M08, aluno executa Backup -> BIOS USB -> GPT -> Kubuntu -> BIOS SSD com WCAG AA', async ({
    page,
  }) => {
    // 1. Professor libera M08 para a turma 2º Info A
    await loginAs(page, 'prof.raimundo', 'Prof@Virtuhar2026');
    const m08Toggle = page.getByRole('button', { name: /M08:/i });
    await expect(m08Toggle).toBeVisible();
    await m08Toggle.click();
    await expect(page.getByRole('button', { name: /M08: Liberada/i })).toBeVisible();
    await page.getByRole('button', { name: 'Sair' }).click();

    // 2. Aluno abre M08, energiza a estação e executa o fluxo completo de instalação de SO
    await loginAs(page, 'aluno.teste', 'Aluno@Virtuhar2026');
    await page.locator('article', { hasText: 'M08' }).getByRole('button').click();
    await expect(page.getByRole('heading', { name: /M08 —/ })).toBeVisible();
    await page.getByRole('button', { name: 'Abrir Bancada 3D' }).click();
    await page.waitForFunction(() => Boolean(window.__VIRTUHAR3D_TEST__?.enabled));

    await page.getByRole('button', { name: /Fonte: Desligada \(0\)/i }).click();
    await page.getByRole('button', { name: /Ligar PC \(Power\)/i }).click();
    await expect(
      page.getByRole('button', { name: 'Sistema / Instalador', exact: true }),
    ).toBeEnabled();

    // Abre Sistema / Instalador pelo banner contextual V2 e valida bloqueio de particionamento sem backup (RN-SO-01)
    await page.getByRole('button', { name: 'Abrir Sistema / Instalador', exact: true }).click();
    await assertNoSeriousA11yViolations(page, 'Modal Sistema Virtual M08');

    await page.getByRole('tab', { name: /2\. Particionamento GPT/i }).click();
    await page.getByRole('button', { name: /Aplicar Particionamento e Formatar SSD/i }).click();
    await expect(
      page.getByText(/Formatação bloqueada por segurança de dados/i).first(),
    ).toBeVisible();

    // Etapa 1: Executa backup prévio
    await page.getByRole('tab', { name: /1\. Backup Prévio/i }).click();
    await page.getByRole('button', { name: /Executar Backup Completo/i }).click();
    await expect(page.getByText(/Backup concluído com segurança/i).first()).toBeVisible();
    await page.getByRole('button', { name: /Fechar Sistema Virtual/i }).click();

    // Etapa 2: Setup BIOS -> coloca USB Flash Drive em 1º lugar (RN-SO-02)
    await page.getByRole('button', { name: 'Abrir Setup BIOS', exact: true }).click();
    await page.getByRole('tab', { name: /2\. Ordem de Boot/i }).click();
    await page.getByRole('button', { name: /Subir USB Flash Drive/i }).click();
    await page.getByRole('button', { name: /Salvar e Sair \(F10\)/i }).click();

    // Etapa 3 e 4: Particionamento GPT e instalação do Kubuntu 26.04 LTS
    await page.getByRole('button', { name: 'Sistema / Instalador', exact: true }).click();
    await page.getByRole('tab', { name: /2\. Particionamento GPT/i }).click();
    await page.getByRole('button', { name: /Aplicar Particionamento e Formatar SSD/i }).click();
    await expect(page.getByText(/SSD particionado em GPT/i).first()).toBeVisible();

    await page.getByRole('tab', { name: /3\. Instalar Kubuntu/i }).click();
    await page.getByRole('button', { name: /Instalar Kubuntu 26\.04 LTS no SSD/i }).click();
    await expect(page.getByText(/Kubuntu 26\.04 LTS instalado com sucesso/i).first()).toBeVisible();
    await page.getByRole('button', { name: /Fechar Sistema Virtual/i }).click();

    // Etapa 5: Setup BIOS -> retorna SSD SATA para 1º lugar
    await page.getByRole('button', { name: 'Setup BIOS', exact: true }).click();
    await page.getByRole('tab', { name: /2\. Ordem de Boot/i }).click();
    await page.getByRole('button', { name: /Subir UEFI: SSD/i }).click();
    await page.getByRole('button', { name: /Salvar e Sair \(F10\)/i }).click();

    // Conclui M08 e valida relatório final
    await expect(page.getByRole('button', { name: 'Concluir Missão' })).toBeVisible();
    await page.getByRole('button', { name: 'Concluir Missão' }).click();
    await page.getByRole('button', { name: 'Finalizar e ver relatório' }).click();
    await expect(page.getByRole('heading', { name: /Relatório da Sessão — M08/ })).toBeVisible();
  });

  test('V3 (Trilha de Configuração): Professor libera M09/M10, aluno executa BIOS Avançada (M09) e Drivers 64-bit + Segurança (M10) com WCAG AA', async ({
    page,
  }) => {
    // 1. Professor libera M09 e M10 para a turma 2º Info A
    await loginAs(page, 'prof.raimundo', 'Prof@Virtuhar2026');
    await page.getByRole('button', { name: /M09:/i }).click();
    await expect(page.getByRole('button', { name: /M09: Liberada/i })).toBeVisible();
    await page.getByRole('button', { name: /M10:/i }).click();
    await expect(page.getByRole('button', { name: /M10: Liberada/i })).toBeVisible();
    await page.getByRole('button', { name: 'Sair' }).click();

    // 2. Aluno abre M09 e valida BIOS Avançada (RN-CFG-01) + Política de Segurança (RN-CFG-03)
    await loginAs(page, 'aluno.teste', 'Aluno@Virtuhar2026');
    await page.locator('article', { hasText: 'M09' }).getByRole('button').click();
    await expect(page.getByRole('heading', { name: /M09 —/ })).toBeVisible();
    await page.getByRole('button', { name: 'Abrir Bancada 3D' }).click();
    await page.waitForFunction(() => Boolean(window.__VIRTUHAR3D_TEST__?.enabled));

    await page.getByRole('button', { name: /Fonte: Desligada \(0\)/i }).click();
    await page.getByRole('button', { name: /Ligar PC \(Power\)/i }).click();

    await page.getByRole('button', { name: 'Abrir Setup BIOS (Avançado)', exact: true }).click();
    await assertNoSeriousA11yViolations(page, 'Modal BIOS Avançada M09');

    // Tenta aplicar mantendo modo IDE -> deve ser bloqueado por RN-CFG-01
    await page.getByRole('button', { name: 'Aplicar Configuração Avançada' }).click();
    await expect(page.getByText(/Modo SATA IDE \(Legado\)/i).first()).toBeVisible();

    // Ajusta para AHCI + VT-x + XMP + Secure Boot e salva (F10)
    await page.getByLabel('Modo do Controlador SATA').selectOption('AHCI');
    await page.getByLabel(/Intel VT-x/i).check();
    await page.getByLabel(/Perfil XMP/i).check();
    await page.getByLabel(/Secure Boot UEFI/i).check();
    await page.getByRole('button', { name: /Salvar e Sair \(F10\)/i }).click();

    // Volta à trilha e conclui M10 (Drivers 64-bit + Segurança + Relatório)
    await page.getByRole('button', { name: 'Trilha' }).click();
    await page.locator('article', { hasText: 'M10' }).getByRole('button').click();
    await expect(page.getByRole('heading', { name: /M10 —/ })).toBeVisible();
    await page.getByRole('button', { name: 'Abrir Bancada 3D' }).click();
    await page.waitForFunction(() => Boolean(window.__VIRTUHAR3D_TEST__?.enabled));

    await page.getByRole('button', { name: /Fonte: Desligada \(0\)/i }).click();
    await page.getByRole('button', { name: /Ligar PC \(Power\)/i }).click();
    await expect(
      page.getByRole('button', { name: 'Configuração do Sistema', exact: true }),
    ).toBeEnabled();

    await page.getByRole('button', { name: 'Abrir Configuração do Sistema', exact: true }).click();
    await assertNoSeriousA11yViolations(page, 'Modal Configuração do Sistema M10');

    // Distrator não oficial bloqueado por RN-CFG-02
    await page.getByRole('button', { name: /Instalar Auto Driver Booster Pro Free/i }).click();
    await expect(page.getByText(/Driver recusado:/i).first()).toBeVisible();

    // Instala Chipset 64-bit e depois GPU 64-bit
    await page
      .getByRole('button', { name: /Instalar Driver Oficial Chipset Intel LGA1151/i })
      .click();
    await page
      .getByRole('button', { name: /Instalar Driver Oficial Placa de Vídeo GTX PCIe/i })
      .click();

    // Aba 2: Permissões e Segurança -> bloqueio RN-CFG-03 com Administrador, depois aplica Usuário Padrão + UFW + Atualizações
    await page.getByRole('tab', { name: /2\. Permissões e Segurança/i }).click();
    await page.getByRole('button', { name: 'Aplicar Política de Segurança' }).click();
    await expect(page.getByText(/Princípio do Menor Privilégio violado/i).first()).toBeVisible();

    await page.locator('#perfil-usuario-aluno').selectOption('padrao');
    await page.getByLabel(/Firewall UFW/i).check();
    await page.getByLabel(/Atualizações Automáticas de Segurança/i).check();
    await page.getByRole('button', { name: 'Aplicar Política de Segurança' }).click();
    await expect(page.getByText(/Segurança aplicada:/i).first()).toBeVisible();

    await page.getByRole('button', { name: /Fechar Configuração do Sistema/i }).click();

    await expect(page.getByRole('button', { name: 'Concluir Missão' })).toBeVisible();
    await page.getByRole('button', { name: 'Concluir Missão' }).click();
    await page.getByRole('button', { name: 'Finalizar e ver relatório' }).click();
    await expect(page.getByRole('heading', { name: /Relatório da Sessão — M10/ })).toBeVisible();
  });

  test('V3.1 (Base Pré-V4): Orçamento R$ em M04 e Oficina de Reparos M11 (EZ Debug LEDs, Assistente Guiado e Teste Térmico) com WCAG AA', async ({
    page,
  }) => {
    // 1. Professor libera M04 e M11 para a turma 2º Info A
    await loginAs(page, 'prof.raimundo', 'Prof@Virtuhar2026');
    await page.getByRole('button', { name: /M04:/i }).click();
    await expect(page.getByRole('button', { name: /M04: Liberada/i })).toBeVisible();
    await page.getByRole('button', { name: /M11:/i }).click();
    await expect(page.getByRole('button', { name: /M11: Liberada/i })).toBeVisible();
    await page.getByRole('button', { name: 'Sair' }).click();

    // 2. Aluno abre M04 e confirma painel de Orçamento (R$) + Dual-Channel + preços na bandeja
    await loginAs(page, 'aluno.teste', 'Aluno@Virtuhar2026');
    await page.locator('article', { hasText: 'M04' }).getByRole('button').click();
    await page.getByRole('button', { name: 'Abrir Bancada 3D' }).click();
    await page.waitForFunction(() => Boolean(window.__VIRTUHAR3D_TEST__?.enabled));
    await expect(page.getByText(/Teto: R\$ 2450/i)).toBeVisible();
    await expect(page.getByText(/R\$ 520/i).first()).toBeVisible();
    await assertNoSeriousA11yViolations(page, 'Bancada 3D M04 com Orçamento');

    // 3. Aluno volta à trilha e executa M11 (Oficina de Reparos)
    await page.getByRole('button', { name: 'Trilha' }).click();
    await page.locator('article', { hasText: 'M11' }).getByRole('button').click();
    await expect(page.getByRole('heading', { name: /M11 —/ })).toBeVisible();
    await page.getByRole('button', { name: 'Abrir Bancada 3D' }).click();
    await page.waitForFunction(() => Boolean(window.__VIRTUHAR3D_TEST__?.enabled));

    // Abre Assistente de Diagnóstico Guiado e audita WCAG AA
    await page.getByRole('button', { name: 'Diagnosticar Sintoma' }).click();
    await expect(
      page.getByRole('region', { name: 'Assistente de Diagnóstico Guiado' }),
    ).toBeVisible();
    await expect(page.getByText(/EZ Debug LED DRAM/i).first()).toBeVisible();
    await assertNoSeriousA11yViolations(page, 'Bancada 3D M11 com Assistente de Diagnóstico');

    // Corrige RAM Dual-Channel e cabo PCIe 6p com ESD, liga e verifica POST + thermal throttling no Teste Térmico
    await page.evaluate(() => {
      const api = window.__VIRTUHAR3D_TEST__;
      if (!api) throw new Error('Bridge indisponível');
      api.equipEsd();
      api.snapPart('ram-ddr4-8gb', 'ponto_ram1');
      api.snapPart('ram-ddr4-8gb', 'ponto_ram2');
      api.snapPart('cabo-pcie-6p', 'ponto_pcie_energia');
      api.toggleFonte(true);
      api.triggerJumpPower('ponto_f_panel_power');
    });

    await expect(page.getByText(/EZ Debug LED: POST OK/i)).toBeVisible();
    await page.getByRole('button', { name: /Abrir Teste Térmico & Benchmark/i }).click();
    await assertNoSeriousA11yViolations(page, 'Modal Teste Térmico M11');

    // Sem pasta térmica -> reprova RN-TERM-01 com thermal throttling (96 °C)
    await page.getByRole('button', { name: /Executar Teste de Estresse Térmico/i }).click();
    await expect(page.getByText(/Thermal Throttling crítico/i).first()).toBeVisible();
    await page.getByRole('button', { name: /Fechar Setup da BIOS/i }).click();

    // Desliga fonte, retira cooler, aplica pasta térmica, reinstala cooler, liga e aprova no Teste Térmico
    await page.evaluate(() => {
      const api = window.__VIRTUHAR3D_TEST__;
      if (!api) throw new Error('Bridge indisponível');
      api.toggleFonte(false);
      api.removePart('ponto_cooler');
      api.applyThermalPaste();
      api.snapPart('cooler-lga1151', 'ponto_soquete');
      api.toggleFonte(true);
      api.triggerJumpPower('ponto_f_panel_power');
    });

    await page.getByRole('button', { name: /Abrir Teste Térmico & Benchmark/i }).click();
    await page.getByRole('button', { name: /Executar Teste de Estresse Térmico/i }).click();
    await expect(page.getByText(/Teste de estresse aprovado/i).first()).toBeVisible();
    await page.getByRole('button', { name: /Fechar Setup da BIOS/i }).click();

    // Conclui M11 e valida relatório final
    await expect(page.getByRole('button', { name: 'Concluir Missão' })).toBeVisible();
    await page.getByRole('button', { name: 'Concluir Missão' }).click();
    await page.getByRole('button', { name: 'Finalizar e ver relatório' }).click();
    await expect(page.getByRole('heading', { name: /Relatório da Sessão — M11/ })).toBeVisible();
  });

  test('V4 (Diagnóstico Avançado): M12 (LED CPU, Airflow 120mm e BIOS Flash USB) e M13 (LED BOOT, Reparo UEFI e Monitor de Processos) com WCAG AA', async ({
    page,
  }) => {
    // 1. Professor libera M12 e M13 para a turma 2º Info A
    await loginAs(page, 'prof.raimundo', 'Prof@Virtuhar2026');
    await page.getByRole('button', { name: /M12:/i }).click();
    await expect(page.getByRole('button', { name: /M12: Liberada/i })).toBeVisible();
    await page.getByRole('button', { name: /M13:/i }).click();
    await expect(page.getByRole('button', { name: /M13: Liberada/i })).toBeVisible();
    await page.getByRole('button', { name: 'Sair' }).click();

    // 2. Aluno abre M12 (LED CPU + Fan 120mm + BIOS Flash USB + Teste Térmico)
    await loginAs(page, 'aluno.teste', 'Aluno@Virtuhar2026');
    await page.locator('article', { hasText: 'M12' }).getByRole('button').click();
    await expect(page.getByRole('heading', { name: /M12 —/ })).toBeVisible();
    await page.getByRole('button', { name: 'Abrir Bancada 3D' }).click();
    await page.waitForFunction(() => Boolean(window.__VIRTUHAR3D_TEST__?.enabled));

    // Corrige EPS 8p, instala fan-120mm em exaustão (0°), conecta pendrive-usb e liga
    await page.evaluate(() => {
      const api = window.__VIRTUHAR3D_TEST__;
      if (!api) throw new Error('Bridge indisponível');
      api.equipEsd();
      api.snapPart('cabo-eps-8p', 'ponto_eps');
      api.snapPart('fan-120mm', 'ponto_fan_traseiro');
      api.snapPart('pendrive-usb', 'ponto_usb_traseiro');
      api.toggleFonte(true);
      api.triggerJumpPower('ponto_f_panel_power');
    });

    await expect(page.getByText(/EZ Debug LED: POST OK/i)).toBeVisible();
    await page.getByRole('button', { name: 'Fluxo de Ar' }).click();

    // Abre BIOS Flash & Reparo UEFI, valida WCAG AA, testa recusa RN-DIAG-01 e grava imagem oficial
    await page.getByRole('button', { name: 'Abrir BIOS Flash & Reparo UEFI' }).click();
    await assertNoSeriousA11yViolations(page, 'Modal BIOS Flash M12');

    await page.locator('#bios-flash-arquivo').selectOption('BIOS-GENERICA-AM4-NAO-VERIFICADA.bin');
    await page.getByRole('button', { name: /Atualizar Firmware UEFI \(Flash\)/i }).click();
    await expect(page.getByText(/Atualização abortada:/i).first()).toBeVisible();

    await page.locator('#bios-flash-arquivo').selectOption('VH3D-LGA1151-v2.4-OFICIAL.bin');
    await page.getByRole('button', { name: /Atualizar Firmware UEFI \(Flash\)/i }).click();
    await expect(
      page.getByText(/Firmware UEFI atualizado com sucesso via USB/i).first(),
    ).toBeVisible();

    // Aba 5: Teste Térmico aprovado com fan-120mm
    await page.getByRole('tab', { name: /5\. Teste Térmico/i }).click();
    await page.getByRole('button', { name: /Executar Teste de Estresse Térmico/i }).click();
    await expect(page.getByText(/Teste de estresse aprovado/i).first()).toBeVisible();
    await page.getByRole('button', { name: /Fechar Setup da BIOS/i }).click();

    await expect(page.getByRole('button', { name: 'Concluir Missão' })).toBeVisible();

    // 3. Aluno volta à trilha e conclui M13 (EZ Debug LED BOOT -> Reparo UEFI -> Monitor de Processos -> Relatório)
    await page.getByRole('button', { name: 'Trilha' }).click();
    await page.locator('article', { hasText: 'M13' }).getByRole('button').click();
    await expect(page.getByRole('heading', { name: /M13 —/ })).toBeVisible();
    await page.getByRole('button', { name: 'Abrir Bancada 3D' }).click();
    await page.waitForFunction(() => Boolean(window.__VIRTUHAR3D_TEST__?.enabled));

    await page.getByRole('button', { name: /Fonte: Desligada \(0\)/i }).click();
    await page.getByRole('button', { name: /Ligar PC \(Power\)/i }).click();
    await expect(page.getByText(/EZ Debug LED: BOOT/i)).toBeVisible();

    // Reparo UEFI na aba 6 normaliza LED BOOT -> POST OK
    await page.getByRole('button', { name: 'Abrir BIOS Flash & Reparo UEFI' }).click();
    await page.getByRole('button', { name: /Reparar Bootloader UEFI \(GRUB\)/i }).click();
    await expect(page.getByText(/Bootloader UEFI \(GRUB\) restaurado/i).first()).toBeVisible();
    await page.getByRole('button', { name: /Fechar Setup da BIOS/i }).click();
    await expect(page.getByText(/EZ Debug LED: POST OK/i)).toBeVisible();

    // Abre Diagnóstico de Software, audita WCAG AA, testa bloqueio RN-DIAG-03 em systemd e encerra cripto-miner-oculto
    await page.getByRole('button', { name: 'Abrir Diagnóstico de Software' }).click();
    await assertNoSeriousA11yViolations(page, 'Modal Diagnóstico de Software M13');

    await page.getByRole('button', { name: 'Encerrar systemd-journald' }).click();
    await expect(page.getByText(/Ação bloqueada:/i).first()).toBeVisible();

    await page.getByRole('button', { name: 'Encerrar cripto-miner-oculto' }).click();
    await expect(
      page.getByText(/Processo anômalo .* encerrado e bloqueado/i).first(),
    ).toBeVisible();
    await page.getByRole('button', { name: /Fechar Diagnóstico de Software/i }).click();

    // Teste Térmico final e conclusão de M13 com relatório
    await page.getByRole('button', { name: /Abrir Teste Térmico & Benchmark/i }).click();
    await page.getByRole('button', { name: /Executar Teste de Estresse Térmico/i }).click();
    await expect(page.getByText(/Teste de estresse aprovado/i).first()).toBeVisible();
    await page.getByRole('button', { name: /Fechar Setup da BIOS/i }).click();

    await expect(page.getByRole('button', { name: 'Concluir Missão' })).toBeVisible();
    await page.getByRole('button', { name: 'Concluir Missão' }).click();
    await page.getByRole('button', { name: 'Finalizar e ver relatório' }).click();
    await expect(page.getByRole('heading', { name: /Relatório da Sessão — M13/ })).toBeVisible();
  });

  test('V5 (Bancada de Reparo): M14 (Placa POST Hex, Multímetro CR2032, Clear CMOS) e M15 (MemTest, S.M.A.R.T. e Laudo Técnico) com Vista Explodida e WCAG AA', async ({
    page,
  }) => {
    // 1. Professor libera M14 e M15 para a turma 2º Info A
    await loginAs(page, 'prof.raimundo', 'Prof@Virtuhar2026');
    await page.getByRole('button', { name: /M14:/i }).click();
    await expect(page.getByRole('button', { name: /M14: Liberada/i })).toBeVisible();
    await page.getByRole('button', { name: /M15:/i }).click();
    await expect(page.getByRole('button', { name: /M15: Liberada/i })).toBeVisible();
    await page.getByRole('button', { name: 'Sair' }).click();

    // 2. Aluno abre M14 (POST Hex D0 -> Multímetro 1.80 V -> Clear CMOS -> CR2032 -> POST AA -> Laudo)
    await loginAs(page, 'aluno.teste', 'Aluno@Virtuhar2026');
    await page.locator('article', { hasText: 'M14' }).getByRole('button').click();
    await expect(page.getByRole('heading', { name: /M14 —/ })).toBeVisible();
    await page.getByRole('button', { name: 'Abrir Bancada 3D' }).click();
    await page.waitForFunction(() => Boolean(window.__VIRTUHAR3D_TEST__?.enabled));

    // Testa Vista Explodida, Power Breakdown e Árvore de Triagem Clínica
    await page.getByRole('button', { name: 'Vista Explodida' }).click();
    await page.getByRole('button', { name: 'Diagnosticar Sintoma' }).click();
    await expect(page.getByText(/Árvore de Triagem Clínica/i)).toBeVisible();

    // Veste ESD, instala Placa POST em ponto_pcie1, mede CR2032 (1.80 V), executa Clear CMOS, troca CR2032 e liga -> POST AA
    await page.evaluate(() => {
      const api = window.__VIRTUHAR3D_TEST__;
      if (!api) throw new Error('Bridge indisponível');
      api.equipEsd();
      api.snapPart('placa-diagnostico-post', 'ponto_pcie1');
    });

    await page.getByRole('button', { name: /Medir CR2032 \(Multímetro\)/i }).click();
    await expect(page.getByText(/1\.80 V/i).first()).toBeVisible();

    await page.getByRole('button', { name: /Clear CMOS \(Jumper\)/i }).click();
    await expect(page.getByText(/Clear CMOS executado/i).first()).toBeVisible();

    await page.evaluate(() => {
      const api = window.__VIRTUHAR3D_TEST__;
      if (!api) throw new Error('Bridge indisponível');
      api.snapPart('bateria-cr2032', 'ponto_bateria_cmos');
      api.toggleFonte(true);
      api.triggerJumpPower('ponto_f_panel_power');
    });

    await expect(page.getByText(/POST HEX: AA/i)).toBeVisible();

    // Confere tabela comparativa AMI / Award / Phoenix / Intel na aba 3 do Setup BIOS
    await page.getByRole('button', { name: 'Setup BIOS', exact: true }).click();
    await page.getByRole('tab', { name: /3\. Guia de Bipes POST/i }).click();
    await expect(page.getByText(/AMI · Award · Phoenix · Intel/i)).toBeVisible();
    await page.getByRole('button', { name: /Fechar Setup da BIOS/i }).click();

    // Emite Laudo Técnico com validação WCAG AA
    await page.getByRole('button', { name: 'Emitir Laudo Técnico' }).click();
    await assertNoSeriousA11yViolations(page, 'Modal Laudo Técnico M14');
    await page.getByRole('button', { name: /Preencher Rascunho/i }).click();
    await page.getByRole('button', { name: /Assinar e Emitir Laudo Técnico/i }).click();
    await expect(page.getByText(/Laudo Técnico oficial emitido/i).first()).toBeVisible();
    await page.getByRole('button', { name: /Fechar Laudo Técnico/i }).click();

    await expect(page.getByRole('button', { name: 'Concluir Missão' })).toBeVisible();

    // 3. Aluno volta à trilha e conclui M15 (MemTest falha/troca -> S.M.A.R.T. falha/troca -> Laudo -> Relatório com Laudo)
    await page.getByRole('button', { name: 'Trilha' }).click();
    await page.locator('article', { hasText: 'M15' }).getByRole('button').click();
    await expect(page.getByRole('heading', { name: /M15 —/ })).toBeVisible();
    await page.getByRole('button', { name: 'Abrir Bancada 3D' }).click();
    await page.waitForFunction(() => Boolean(window.__VIRTUHAR3D_TEST__?.enabled));

    await page.evaluate(() => {
      const api = window.__VIRTUHAR3D_TEST__;
      if (!api) throw new Error('Bridge indisponível');
      api.equipEsd();
      api.toggleFonte(true);
      api.triggerJumpPower('ponto_f_panel_power');
    });

    await page.getByRole('button', { name: /Abrir MemTest & S\.M\.A\.R\.T\./i }).click();
    await assertNoSeriousA11yViolations(page, 'Modal MemTest e SMART M15');
    await page.getByRole('button', { name: /Executar MemTest \(RAM\)/i }).click();
    await expect(page.getByText(/MemTest REPROVADO:/i).first()).toBeVisible();
    await page.getByRole('button', { name: /Executar Diagnóstico S\.M\.A\.R\.T\./i }).click();
    await expect(page.getByText(/S\.M\.A\.R\.T\. CRÍTICO/i).first()).toBeVisible();
    await page.getByRole('button', { name: /Fechar Setup da BIOS/i }).click();

    // Desliga fonte, troca RAM defeituosa em ponto_ram2 e SSD degradado em ponto_armazenamento, religa e aprova
    await page.evaluate(() => {
      const api = window.__VIRTUHAR3D_TEST__;
      if (!api) throw new Error('Bridge indisponível');
      api.toggleFonte(false);
      api.removePart('ponto_ram2');
      api.snapPart('ram-ddr4-8gb', 'ponto_ram2');
      api.removePart('ponto_armazenamento');
      api.snapPart('ssd-sata-480gb', 'ponto_armazenamento');
      api.toggleFonte(true);
      api.triggerJumpPower('ponto_f_panel_power');
    });

    await page.getByRole('button', { name: /Abrir MemTest & S\.M\.A\.R\.T\./i }).click();
    await page.getByRole('button', { name: /Executar MemTest \(RAM\)/i }).click();
    await expect(page.getByText(/MemTest APROVADO:/i).first()).toBeVisible();
    await page.getByRole('button', { name: /Executar Diagnóstico S\.M\.A\.R\.T\./i }).click();
    await expect(page.getByText(/S\.M\.A\.R\.T\. APROVADO/i).first()).toBeVisible();
    await page.getByRole('button', { name: /Fechar Setup da BIOS/i }).click();

    await page.getByRole('button', { name: /Abrir Laudo Técnico/i }).click();
    await page.getByRole('button', { name: /Preencher Rascunho/i }).click();
    await page.getByRole('button', { name: /Assinar e Emitir Laudo Técnico/i }).click();
    await expect(page.getByText(/Laudo Técnico oficial emitido/i).first()).toBeVisible();
    await page.getByRole('button', { name: /Fechar Laudo Técnico/i }).click();

    await expect(page.getByRole('button', { name: 'Concluir Missão' })).toBeVisible();
    await page.getByRole('button', { name: 'Concluir Missão' }).click();
    await page.getByRole('button', { name: 'Finalizar e ver relatório' }).click();
    await expect(page.getByRole('heading', { name: /Relatório da Sessão — M15/ })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Laudo Técnico Oficial' })).toBeVisible();
  });
});
