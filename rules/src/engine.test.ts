import { describe, expect, it } from 'vitest';
import {
  aplicarDefeitoSorteado,
  calcularDetalhamentoEnergia,
  calcularNivel,
  calcularOrcamentoBancada,
  calcularPontuacao,
  criarEstadoInicial,
  diagnosticarLedDebug,
  executarAcaoBancada,
  gerarDiagnosticoAssistido,
  obterCodigoPostHex,
  simularTesteEstresseTermico,
} from './engine.js';
import type { EstadoBancada, MissaoDefinicao, PecaCatalogo, RegrasParametros } from './types.js';

const regrasPadrao: RegrasParametros = {
  fonte: { margemSegurancaPercentual: 20 },
  esd: {
    pontuacaoMaxima: 20,
    descontoPorViolacao: 10,
    tiposSensiveis: ['cpu', 'ram', 'placa_mae', 'gpu', 'armazenamento'],
  },
  ordem: { pontuacaoMaxima: 30, descontoPorErro: 5 },
  compatibilidade: { pontuacaoMaxima: 30, descontoPorErro: 5 },
  tempo: { pontuacaoMaxima: 20, multiplicadorLimiteZero: 2 },
  modoGuiado: { descontoPorDica: 2, descontoMaximoDicas: 10 },
  aprovacao: { notaMinima: 60 },
  niveis: [
    { nome: 'Aprendiz', pontosMinimos: 0 },
    { nome: 'Montador', pontosMinimos: 200 },
    { nome: 'Técnico', pontosMinimos: 500 },
    { nome: 'Técnico Sênior', pontosMinimos: 1000 },
    { nome: 'Mestre', pontosMinimos: 1800 },
  ],
};

const catalogoFixture: Record<string, PecaCatalogo> = {
  'placa-mae-lga1151': {
    id: 'placa-mae-lga1151',
    tipo: 'placa_mae',
    nome: 'Placa-Mãe ATX LGA1151 DDR4',
    modelo3d: 'modelos/placa_mae/placa-mae-lga1151.glb',
    pontosDeEncaixe: [
      'ponto_soquete',
      'ponto_ram1',
      'ponto_ram2',
      'ponto_pcie1',
      'ponto_24pinos',
      'ponto_eps',
      'ponto_hdmi_placa',
      'ponto_sata1',
    ],
    sensivelESD: true,
    consumoW: 35,
    descricao: 'Placa-mãe ATX',
    textoAlternativo: 'Placa-mãe escura ATX',
    atributos: {
      soquete: 'LGA1151',
      formato: 'ATX',
      tipoRam: 'DDR4',
      slotsRam: 2,
      slotsPcie: 1,
      interfacesArmazenamento: ['SATA'],
      saidaVideo: true,
      conectoresEnergia: ['ATX_24P', 'EPS_8P'],
    },
  },
  'gabinete-mini-itx': {
    id: 'gabinete-mini-itx',
    tipo: 'gabinete',
    nome: 'Gabinete Mini-ITX Compacto',
    modelo3d: 'modelos/gabinete/mini-itx.glb',
    pontosDeEncaixe: ['ponto_placa_mae'],
    sensivelESD: false,
    consumoW: 0,
    descricao: 'Gabinete pequeno',
    textoAlternativo: 'Gabinete Mini-ITX',
    atributos: {
      formatosAceitos: ['Mini-ITX'],
      alturaMaxCoolerMm: 65,
    },
  },
  'gabinete-atx': {
    id: 'gabinete-atx',
    tipo: 'gabinete',
    nome: 'Gabinete Torre ATX',
    modelo3d: 'modelos/gabinete/atx.glb',
    pontosDeEncaixe: ['ponto_placa_mae'],
    sensivelESD: false,
    consumoW: 0,
    descricao: 'Gabinete ATX',
    textoAlternativo: 'Gabinete ATX padrão',
    atributos: {
      formatosAceitos: ['ATX', 'Micro-ATX', 'Mini-ITX'],
      alturaMaxCoolerMm: 160,
    },
  },
  'cpu-lga1151': {
    id: 'cpu-lga1151',
    tipo: 'cpu',
    nome: 'Core i3 LGA1151',
    modelo3d: 'modelos/cpu/i3.glb',
    pontosDeEncaixe: ['ponto_soquete'],
    sensivelESD: true,
    consumoW: 65,
    descricao: 'CPU LGA1151',
    textoAlternativo: 'Processador LGA1151',
    atributos: { soquete: 'LGA1151' },
  },
  'cpu-am4': {
    id: 'cpu-am4',
    tipo: 'cpu',
    nome: 'Ryzen 5 AM4',
    modelo3d: 'modelos/cpu/ryzen.glb',
    pontosDeEncaixe: ['ponto_soquete'],
    sensivelESD: true,
    consumoW: 65,
    descricao: 'CPU AM4',
    textoAlternativo: 'Processador AM4',
    atributos: { soquete: 'AM4' },
  },
  'cooler-1151': {
    id: 'cooler-1151',
    tipo: 'cooler',
    nome: 'Cooler Torre 70mm',
    modelo3d: 'modelos/cooler/cooler.glb',
    pontosDeEncaixe: ['ponto_soquete'],
    sensivelESD: false,
    consumoW: 5,
    descricao: 'Cooler LGA1151',
    textoAlternativo: 'Cooler com dissipador',
    atributos: { soquetesCompativeis: ['LGA1151'], alturaMm: 70, potenciaTermicaW: 95 },
  },
  'cooler-am4': {
    id: 'cooler-am4',
    tipo: 'cooler',
    nome: 'Cooler AM4',
    modelo3d: 'modelos/cooler/cooler-am4.glb',
    pontosDeEncaixe: ['ponto_soquete'],
    sensivelESD: false,
    consumoW: 5,
    descricao: 'Cooler apenas AM4',
    textoAlternativo: 'Cooler AM4',
    atributos: { soquetesCompativeis: ['AM4'], alturaMm: 60, potenciaTermicaW: 95 },
  },
  'ram-ddr4': {
    id: 'ram-ddr4',
    tipo: 'ram',
    nome: 'RAM DDR4 8GB',
    modelo3d: 'modelos/ram/ddr4.glb',
    pontosDeEncaixe: ['ponto_ram1', 'ponto_ram2'],
    sensivelESD: true,
    consumoW: 4,
    descricao: 'DDR4',
    textoAlternativo: 'Módulo DDR4',
    atributos: { tipo: 'DDR4', capacidadeGB: 8 },
  },
  'ram-ddr3': {
    id: 'ram-ddr3',
    tipo: 'ram',
    nome: 'RAM DDR3 4GB',
    modelo3d: 'modelos/ram/ddr3.glb',
    pontosDeEncaixe: ['ponto_ram1', 'ponto_ram2'],
    sensivelESD: true,
    consumoW: 5,
    descricao: 'DDR3',
    textoAlternativo: 'Módulo DDR3',
    atributos: { tipo: 'DDR3', capacidadeGB: 4 },
  },
  'ssd-nvme': {
    id: 'ssd-nvme',
    tipo: 'armazenamento',
    nome: 'SSD M.2 NVMe',
    modelo3d: 'modelos/armazenamento/m2.glb',
    pontosDeEncaixe: ['ponto_m2'],
    sensivelESD: true,
    consumoW: 5,
    descricao: 'SSD M.2',
    textoAlternativo: 'SSD M.2 compacto',
    atributos: { interface: 'M.2' },
  },
  'ssd-sata': {
    id: 'ssd-sata',
    tipo: 'armazenamento',
    nome: 'SSD SATA 2.5',
    modelo3d: 'modelos/armazenamento/sata.glb',
    pontosDeEncaixe: ['ponto_sata1'],
    sensivelESD: true,
    consumoW: 4,
    descricao: 'SSD SATA',
    textoAlternativo: 'SSD SATA',
    atributos: { interface: 'SATA' },
  },
  'gpu-dedicada': {
    id: 'gpu-dedicada',
    tipo: 'gpu',
    nome: 'GPU PCIe x16 150W',
    modelo3d: 'modelos/gpu/gpu.glb',
    pontosDeEncaixe: ['ponto_pcie1'],
    sensivelESD: true,
    consumoW: 150,
    descricao: 'Placa de vídeo dedicada',
    textoAlternativo: 'Placa de vídeo PCIe',
    atributos: { exigeEnergiaPcie: true, conectorEnergiaPcie: 'PCIE_6P', slot: 'PCIe_x16' },
  },
  'fonte-500w': {
    id: 'fonte-500w',
    tipo: 'fonte',
    nome: 'Fonte 500W',
    modelo3d: 'modelos/fonte/500w.glb',
    pontosDeEncaixe: ['ponto_fonte'],
    sensivelESD: false,
    consumoW: 0,
    descricao: 'Fonte 500W completa',
    textoAlternativo: 'Fonte 500W',
    atributos: { potenciaW: 500, conectores: ['ATX_24P', 'EPS_8P', 'PCIE_6P', 'SATA'] },
  },
  'fonte-fraca-120w': {
    id: 'fonte-fraca-120w',
    tipo: 'fonte',
    nome: 'Fonte 120W sem EPS',
    modelo3d: 'modelos/fonte/120w.glb',
    pontosDeEncaixe: ['ponto_fonte'],
    sensivelESD: false,
    consumoW: 0,
    descricao: 'Fonte fraca',
    textoAlternativo: 'Fonte 120W básica',
    atributos: { potenciaW: 120, conectores: ['ATX_24P'] },
  },
  'fonte-sem-eps-300w': {
    id: 'fonte-sem-eps-300w',
    tipo: 'fonte',
    nome: 'Fonte 300W sem EPS',
    modelo3d: 'modelos/fonte/300w.glb',
    pontosDeEncaixe: ['ponto_fonte'],
    sensivelESD: false,
    consumoW: 0,
    descricao: 'Fonte sem conector EPS',
    textoAlternativo: 'Fonte 300W sem EPS',
    atributos: { potenciaW: 300, conectores: ['ATX_24P'] },
  },
  'cabo-24p': {
    id: 'cabo-24p',
    tipo: 'cabo',
    nome: 'Cabo ATX 24 pinos',
    modelo3d: 'modelos/cabos/24p.glb',
    pontosDeEncaixe: ['ponto_24pinos'],
    sensivelESD: false,
    consumoW: 0,
    descricao: 'Cabo 24p',
    textoAlternativo: 'Cabo 24 pinos',
    atributos: { categoria: 'energia_atx24', interface: 'ATX_24P' },
  },
  'cabo-eps': {
    id: 'cabo-eps',
    tipo: 'cabo',
    nome: 'Cabo EPS 8 pinos',
    modelo3d: 'modelos/cabos/eps.glb',
    pontosDeEncaixe: ['ponto_eps'],
    sensivelESD: false,
    consumoW: 0,
    descricao: 'Cabo EPS',
    textoAlternativo: 'Cabo EPS 8 pinos',
    atributos: { categoria: 'energia_eps', interface: 'EPS_8P' },
  },
  'cabo-hdmi': {
    id: 'cabo-hdmi',
    tipo: 'cabo',
    nome: 'Cabo HDMI',
    modelo3d: 'modelos/cabos/hdmi.glb',
    pontosDeEncaixe: ['ponto_hdmi_placa'],
    sensivelESD: false,
    consumoW: 0,
    descricao: 'Cabo HDMI',
    textoAlternativo: 'Cabo de vídeo HDMI',
    atributos: { categoria: 'video', interface: 'HDMI' },
  },
};

const missaoBancadaFixture: MissaoDefinicao = {
  id: 'M01',
  titulo: 'Teste de bancada',
  tempoReferenciaSeg: 900,
  estadoInicial: {
    esdColocada: false,
    fonteLigada: false,
    pecasInstaladas: [{ pecaId: 'placa-mae-lga1151', ponto: 'ponto_placa_mae' }],
  },
  passos: [
    {
      id: 'vestir-esd',
      descricao: 'Vestir pulseira ESD',
      preRequisitos: [],
      acaoEsperada: { tipo: 'vestir_esd', peca: 'pulseira-esd', em: 'ponto_aterramento' },
    },
    {
      id: 'instalar-cpu',
      descricao: 'Instalar CPU',
      preRequisitos: ['vestir-esd'],
      acaoEsperada: { tipo: 'encaixar', peca: 'cpu-lga1151', em: 'ponto_soquete' },
    },
    {
      id: 'aplicar-pasta',
      descricao: 'Aplicar pasta térmica',
      preRequisitos: ['instalar-cpu'],
      acaoEsperada: { tipo: 'aplicar_pasta', peca: 'pasta-termica', em: 'ponto_soquete' },
    },
    {
      id: 'instalar-cooler',
      descricao: 'Instalar cooler',
      preRequisitos: ['instalar-cpu', 'aplicar-pasta'],
      acaoEsperada: { tipo: 'encaixar', peca: 'cooler-1151', em: 'ponto_soquete' },
    },
  ],
};

function estadoBaseComEsd(): EstadoBancada {
  const estado = criarEstadoInicial(missaoBancadaFixture, 'avaliacao');
  return executarAcaoBancada({ tipo: 'vestir_esd' }, estado, catalogoFixture, regrasPadrao)
    .novoEstado;
}

describe('Motor de Regras — Protocolo ESD (RN-11 a RN-13)', () => {
  it('RN-11: impede encaixar peça sensível (CPU/RAM) sem pulseira ESD colocada', () => {
    const estado = criarEstadoInicial(missaoBancadaFixture, 'avaliacao');
    const res = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cpu-lga1151', ponto: 'ponto_soquete' },
      estado,
      catalogoFixture,
      regrasPadrao,
    );
    expect(res.resultado.permitido).toBe(false);
    expect(res.resultado.regraId).toBe('RN-11');
    expect(res.resultado.tipoErro).toBe('esd');
    expect(res.novoEstado.violacoesEsd).toBe(1);
  });

  it('RN-12 e RN-13: retirar pulseira durante a prática e tocar peça sensível registra violação e desconta na nota', () => {
    let estado = estadoBaseComEsd();
    estado = executarAcaoBancada(
      { tipo: 'retirar_esd' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    const res = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'ram-ddr4', ponto: 'ponto_ram1' },
      estado,
      catalogoFixture,
      regrasPadrao,
    );
    expect(res.resultado.permitido).toBe(false);
    expect(res.resultado.regraId).toBe('RN-12');
    expect(res.novoEstado.violacoesEsd).toBe(1);

    const nota = calcularPontuacao(res.novoEstado, 300, 900, regrasPadrao);
    expect(nota.notaEsd).toBe(10);
  });
});

describe('Motor de Regras — Compatibilidade (RN-01 a RN-09)', () => {
  it('RN-01: recusa CPU com soquete diferente da placa-mãe (AM4 em LGA1151)', () => {
    const estado = estadoBaseComEsd();
    const res = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cpu-am4', ponto: 'ponto_soquete' },
      estado,
      catalogoFixture,
      regrasPadrao,
    );
    expect(res.resultado.permitido).toBe(false);
    expect(res.resultado.regraId).toBe('RN-01');
    expect(res.resultado.tipoErro).toBe('compatibilidade');
    expect(res.novoEstado.pecasRecusadasCompatibilidade).toContain('cpu-am4');
  });

  it('RN-02: recusa RAM DDR3 em placa-mãe DDR4 e recusa slot já ocupado', () => {
    let estado = estadoBaseComEsd();
    const recusaTipo = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'ram-ddr3', ponto: 'ponto_ram1' },
      estado,
      catalogoFixture,
      regrasPadrao,
    );
    expect(recusaTipo.resultado.permitido).toBe(false);
    expect(recusaTipo.resultado.regraId).toBe('RN-02');

    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'ram-ddr4', ponto: 'ponto_ram1' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;

    const slotOcupado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'ram-ddr4', ponto: 'ponto_ram1' },
      estado,
      catalogoFixture,
      regrasPadrao,
    );
    expect(slotOcupado.resultado.permitido).toBe(false);
    expect(slotOcupado.resultado.regraId).toBe('RN-02');
  });

  it('RN-03: recusa placa-mãe ATX em gabinete que só aceita Mini-ITX', () => {
    let estado = estadoBaseComEsd();
    estado = {
      ...estado,
      espacadoresInstalados: true,
      instaladas: { ponto_gabinete: 'gabinete-mini-itx' },
    };
    const res = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'placa-mae-lga1151', ponto: 'ponto_placa_mae' },
      estado,
      catalogoFixture,
      regrasPadrao,
    );
    expect(res.resultado.permitido).toBe(false);
    expect(res.resultado.regraId).toBe('RN-03');
  });

  it('RN-04: recusa cooler incompatível com o soquete e cooler mais alto que o gabinete permite', () => {
    let estado = estadoBaseComEsd();
    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cpu-lga1151', ponto: 'ponto_soquete' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'aplicar_pasta' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;

    const coolerErrado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cooler-am4', ponto: 'ponto_soquete' },
      estado,
      catalogoFixture,
      regrasPadrao,
    );
    expect(coolerErrado.resultado.permitido).toBe(false);
    expect(coolerErrado.resultado.regraId).toBe('RN-04');

    const estadoGabineteBaixo: EstadoBancada = {
      ...estado,
      instaladas: {
        ...estado.instaladas,
        ponto_gabinete: 'gabinete-mini-itx',
      },
    };
    const coolerAlto = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cooler-1151', ponto: 'ponto_soquete' },
      estadoGabineteBaixo,
      catalogoFixture,
      regrasPadrao,
    );
    expect(coolerAlto.resultado.permitido).toBe(false);
    expect(coolerAlto.resultado.regraId).toBe('RN-04');
  });

  it('RN-07: recusa armazenamento M.2 em placa-mãe que só possui SATA', () => {
    const estado = estadoBaseComEsd();
    const res = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'ssd-nvme', ponto: 'ponto_m2' },
      estado,
      catalogoFixture,
      regrasPadrao,
    );
    expect(res.resultado.permitido).toBe(false);
    expect(res.resultado.regraId).toBe('RN-07');
  });

  it('RN-08: recusa segunda GPU quando placa-mãe só possui 1 slot PCIe x16', () => {
    let estado = estadoBaseComEsd();
    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'gpu-dedicada', ponto: 'ponto_pcie1' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    const res = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'gpu-dedicada', ponto: 'ponto_pcie2' },
      estado,
      catalogoFixture,
      regrasPadrao,
    );
    expect(res.resultado.permitido).toBe(false);
    expect(res.resultado.regraId).toBe('RN-08');
  });

  it('RN-09: recusa cabo conectado em ponto incompatível', () => {
    const estado = estadoBaseComEsd();
    const res = executarAcaoBancada(
      { tipo: 'conectar_cabo', pecaId: 'cabo-eps', ponto: 'ponto_24pinos' },
      estado,
      catalogoFixture,
      regrasPadrao,
    );
    expect(res.resultado.permitido).toBe(false);
    expect(res.resultado.regraId).toBe('RN-09');
  });
});

describe('Motor de Regras — Ordem de montagem, Energia e POST (RN-05, RN-06, RN-10)', () => {
  it('Ordem: recusa instalar cooler sem pasta térmica ou aplicar pasta sem CPU', () => {
    let estado = estadoBaseComEsd();
    const pastaSemCpu = executarAcaoBancada(
      { tipo: 'aplicar_pasta' },
      estado,
      catalogoFixture,
      regrasPadrao,
    );
    expect(pastaSemCpu.resultado.permitido).toBe(false);
    expect(pastaSemCpu.resultado.tipoErro).toBe('ordem');

    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cpu-lga1151', ponto: 'ponto_soquete' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;

    const coolerSemPasta = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cooler-1151', ponto: 'ponto_soquete' },
      estado,
      catalogoFixture,
      regrasPadrao,
    );
    expect(coolerSemPasta.resultado.permitido).toBe(false);
    expect(coolerSemPasta.resultado.tipoErro).toBe('ordem');
    expect(coolerSemPasta.novoEstado.errosOrdem).toBe(1);
  });

  it('Ordem: exige fonte desligada ao conectar cabos de energia e placa-mãe exige espaçadores no gabinete', () => {
    let estado = estadoBaseComEsd();
    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'fonte-500w', ponto: 'ponto_fonte' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: true },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;

    const caboComFonteLigada = executarAcaoBancada(
      { tipo: 'conectar_cabo', pecaId: 'cabo-24p', ponto: 'ponto_24pinos' },
      estado,
      catalogoFixture,
      regrasPadrao,
    );
    expect(caboComFonteLigada.resultado.permitido).toBe(false);
    expect(caboComFonteLigada.resultado.tipoErro).toBe('ordem');

    const estadoSemEspacadores: EstadoBancada = {
      ...estadoBaseComEsd(),
      espacadoresInstalados: false,
      instaladas: { ponto_gabinete: 'gabinete-atx' },
    };
    const placaSemEspacador = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'placa-mae-lga1151', ponto: 'ponto_placa_mae' },
      estadoSemEspacadores,
      catalogoFixture,
      regrasPadrao,
    );
    expect(placaSemEspacador.resultado.permitido).toBe(false);
    expect(placaSemEspacador.resultado.tipoErro).toBe('ordem');
  });

  it('RN-05 e RN-06: recusa POST ao ligar se potência da fonte não tem +20% de margem ou falta conector EPS', () => {
    let estado = estadoBaseComEsd();
    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cpu-lga1151', ponto: 'ponto_soquete' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'aplicar_pasta' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cooler-1151', ponto: 'ponto_soquete' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'ram-ddr4', ponto: 'ponto_ram1' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'conectar_cabo', pecaId: 'cabo-hdmi', ponto: 'ponto_hdmi_placa' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;

    // 1. Fonte fraca 120W: consumo = 35 + 65 + 5 + 4 = 109W; com +20% = 130.8W > 120W
    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'fonte-fraca-120w', ponto: 'ponto_fonte' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'conectar_cabo', pecaId: 'cabo-24p', ponto: 'ponto_24pinos' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'conectar_cabo', pecaId: 'cabo-eps', ponto: 'ponto_eps' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: true },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;

    const falhaPotencia = executarAcaoBancada(
      { tipo: 'jump_power' },
      estado,
      catalogoFixture,
      regrasPadrao,
    );
    expect(falhaPotencia.resultado.permitido).toBe(false);
    expect(falhaPotencia.resultado.regraId).toBe('RN-05');

    // 2. Fonte 300W (potência ok), mas sem conector EPS_8P
    estado = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: false },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'fonte-sem-eps-300w', ponto: 'ponto_fonte' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: true },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;

    const falhaConector = executarAcaoBancada(
      { tipo: 'jump_power' },
      estado,
      catalogoFixture,
      regrasPadrao,
    );
    expect(falhaConector.resultado.permitido).toBe(false);
    expect(falhaConector.resultado.regraId).toBe('RN-06');
  });

  it('RN-10: exibe POST com sucesso quando todo o conjunto mínimo está montado e ligado', () => {
    let estado = estadoBaseComEsd();
    const acoes = [
      { tipo: 'encaixar', pecaId: 'cpu-lga1151', ponto: 'ponto_soquete' },
      { tipo: 'aplicar_pasta' },
      { tipo: 'encaixar', pecaId: 'cooler-1151', ponto: 'ponto_soquete' },
      { tipo: 'encaixar', pecaId: 'ram-ddr4', ponto: 'ponto_ram1' },
      { tipo: 'encaixar', pecaId: 'ram-ddr4', ponto: 'ponto_ram2' },
      { tipo: 'encaixar', pecaId: 'fonte-500w', ponto: 'ponto_fonte' },
      { tipo: 'conectar_cabo', pecaId: 'cabo-hdmi', ponto: 'ponto_hdmi_placa' },
      { tipo: 'conectar_cabo', pecaId: 'cabo-24p', ponto: 'ponto_24pinos' },
      { tipo: 'conectar_cabo', pecaId: 'cabo-eps', ponto: 'ponto_eps' },
      { tipo: 'alternar_fonte', ligada: true },
      { tipo: 'jump_power' },
    ] as const;

    let ultimoResultado;
    for (const acao of acoes) {
      const res = executarAcaoBancada(acao, estado, catalogoFixture, regrasPadrao);
      estado = res.novoEstado;
      ultimoResultado = res.resultado;
      expect(res.resultado.permitido).toBe(true);
    }

    expect(ultimoResultado?.postExibido).toBe(true);
    expect(estado.postExibido).toBe(true);
  });
});

describe('Motor de Regras — Pontuação e Níveis (Doc 7 e Doc 8)', () => {
  it('calcula pontuação completa (100 pts) sem erros e dentro do tempo de referência', () => {
    const estado = estadoBaseComEsd();
    const rel = calcularPontuacao(estado, 450, 900, regrasPadrao);
    expect(rel.notaTotal).toBe(100);
    expect(rel.aprovado).toBe(true);
    expect(rel.entraNoRanking).toBe(true);
  });

  it('deduplica erro de compatibilidade repetido na mesma peça e aplica decaimento linear no tempo', () => {
    let estado = estadoBaseComEsd();
    // Tenta a mesma CPU incompatível duas vezes
    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cpu-am4', ponto: 'ponto_soquete' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cpu-am4', ponto: 'ponto_soquete' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;

    expect(estado.pecasRecusadasCompatibilidade).toHaveLength(1);

    // Tempo = 1.5x referência (1350s de 900s) -> metade dos 20 pontos de tempo = 10
    const rel = calcularPontuacao(estado, 1350, 900, regrasPadrao);
    expect(rel.notaCompatibilidade).toBe(25);
    expect(rel.notaTempo).toBe(10);
    expect(rel.notaTotal).toBe(85);
  });

  it('desconta dicas no modo guiado (até 10 pts) e marca que não entra no ranking', () => {
    let estado = criarEstadoInicial(missaoBancadaFixture, 'guiado');
    for (let i = 0; i < 7; i++) {
      estado = executarAcaoBancada(
        { tipo: 'usar_dica' },
        estado,
        catalogoFixture,
        regrasPadrao,
      ).novoEstado;
    }
    const rel = calcularPontuacao(estado, 500, 900, regrasPadrao);
    expect(rel.descontoDicas).toBe(10);
    expect(rel.notaTotal).toBe(90);
    expect(rel.entraNoRanking).toBe(false);
  });

  it('classifica níveis corretamente pelas faixas do Documento 8', () => {
    expect(calcularNivel(0, regrasPadrao)).toBe('Aprendiz');
    expect(calcularNivel(200, regrasPadrao)).toBe('Montador');
    expect(calcularNivel(750, regrasPadrao)).toBe('Técnico');
    expect(calcularNivel(1200, regrasPadrao)).toBe('Técnico Sênior');
    expect(calcularNivel(1900, regrasPadrao)).toBe('Mestre');
  });

  it('permite retirar peça instalada, inspecionar com ESD e valida pré-requisitos de missão', () => {
    let estado = criarEstadoInicial(missaoBancadaFixture, 'guiado');
    // Tentar aplicar pasta sem concluir passo de instalar CPU na missão
    const foraDeOrdem = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cpu-lga1151', ponto: 'ponto_soquete' },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoBancadaFixture,
    );
    expect(foraDeOrdem.resultado.permitido).toBe(false);

    estado = executarAcaoBancada(
      { tipo: 'vestir_esd' },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoBancadaFixture,
    ).novoEstado;

    const inspecao = executarAcaoBancada(
      { tipo: 'inspecionar', pecaId: 'placa-mae-lga1151', ponto: 'ponto_placa_mae' },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoBancadaFixture,
    );
    expect(inspecao.resultado.permitido).toBe(true);

    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'ram-ddr4', ponto: 'ponto_ram1' },
      inspecao.novoEstado,
      catalogoFixture,
      regrasPadrao,
      missaoBancadaFixture,
    ).novoEstado;
    expect(estado.instaladas['ponto_ram1']).toBe('ram-ddr4');

    const retirada = executarAcaoBancada(
      { tipo: 'retirar', ponto: 'ponto_ram1' },
      estado,
      catalogoFixture,
      regrasPadrao,
    );
    expect(retirada.resultado.permitido).toBe(true);
    expect(retirada.novoEstado.instaladas['ponto_ram1']).toBeUndefined();

    const retirarVazio = executarAcaoBancada(
      { tipo: 'retirar', ponto: 'ponto_ram1' },
      retirada.novoEstado,
      catalogoFixture,
      regrasPadrao,
    );
    expect(retirarVazio.resultado.permitido).toBe(false);
  });

  it('cobre casos de borda de catálogo ausente, ordem de cooler/espaçadores, slots cheios e pré-requisitos de missão', () => {
    const estadoInicial = criarEstadoInicial(missaoBancadaFixture, 'avaliacao');

    // Peça inexistente em encaixar / inspecionar / conectar_cabo
    expect(
      executarAcaoBancada(
        { tipo: 'encaixar', pecaId: 'nao-existe', ponto: 'ponto_soquete' },
        estadoInicial,
        catalogoFixture,
        regrasPadrao,
      ).resultado.permitido,
    ).toBe(false);

    expect(
      executarAcaoBancada(
        { tipo: 'inspecionar', pecaId: 'nao-existe', ponto: 'ponto_soquete' },
        estadoInicial,
        catalogoFixture,
        regrasPadrao,
      ).resultado.permitido,
    ).toBe(false);

    expect(
      executarAcaoBancada(
        { tipo: 'conectar_cabo', pecaId: 'ram-ddr4', ponto: 'ponto_24pinos' },
        estadoInicial,
        catalogoFixture,
        regrasPadrao,
      ).resultado.permitido,
    ).toBe(false);

    // Inspecionar peça sensível sem pulseira falha ESD
    expect(
      executarAcaoBancada(
        { tipo: 'inspecionar', pecaId: 'cpu-lga1151', ponto: 'ponto_soquete' },
        estadoInicial,
        catalogoFixture,
        regrasPadrao,
      ).resultado.regraId,
    ).toBe('RN-11');

    // Instalar espaçadores funciona e libera passo seguinte
    const comEspacadores = executarAcaoBancada(
      { tipo: 'instalar_espacadores' },
      estadoBaseComEsd(),
      catalogoFixture,
      regrasPadrao,
    );
    expect(comEspacadores.resultado.permitido).toBe(true);
    expect(comEspacadores.novoEstado.espacadoresInstalados).toBe(true);

    // Cooler antes da CPU retorna ORDEM / cooler_sem_cpu
    const coolerSemCpu = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cooler-1151', ponto: 'ponto_soquete' },
      comEspacadores.novoEstado,
      catalogoFixture,
      regrasPadrao,
    );
    expect(coolerSemCpu.resultado.regraId).toBe('ORDEM');
    expect(coolerSemCpu.resultado.subcodigo).toBe('cooler_sem_cpu');

    // Peça em ponto errado retorna RN-09 / ponto_invalido
    const pontoInvalido = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cpu-lga1151', ponto: 'ponto_ram1' },
      comEspacadores.novoEstado,
      catalogoFixture,
      regrasPadrao,
    );
    expect(pontoInvalido.resultado.regraId).toBe('RN-09');
    expect(pontoInvalido.resultado.subcodigo).toBe('ponto_invalido');

    // 2º pente de RAM em placa-mãe que só possui 1 slot RAM retorna RN-02
    const placa1Slot: PecaCatalogo = {
      ...(catalogoFixture['placa-mae-lga1151'] as Extract<PecaCatalogo, { tipo: 'placa_mae' }>),
      atributos: {
        ...(catalogoFixture['placa-mae-lga1151'] as Extract<PecaCatalogo, { tipo: 'placa_mae' }>)
          .atributos,
        slotsRam: 1,
      },
    };
    const catalogo1Slot: Record<string, PecaCatalogo> = {
      ...catalogoFixture,
      'placa-mae-lga1151': placa1Slot,
    };
    const estado1Ram = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'ram-ddr4', ponto: 'ponto_ram1' },
      comEspacadores.novoEstado,
      catalogo1Slot,
      regrasPadrao,
    ).novoEstado;
    const ramSemSlot = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'ram-ddr4', ponto: 'ponto_ram2' },
      estado1Ram,
      catalogo1Slot,
      regrasPadrao,
    );
    expect(ramSemSlot.resultado.regraId).toBe('RN-02');

    // Pré-requisitos em missão com conectar_cabo e jump_power
    const missaoComCabos: MissaoDefinicao = {
      ...missaoBancadaFixture,
      passos: [
        ...missaoBancadaFixture.passos,
        {
          id: 'cabo-24',
          descricao: 'Conectar 24 pinos',
          preRequisitos: ['instalar-cooler'],
          acaoEsperada: { tipo: 'conectar_cabo', peca: 'cabo-24p', em: 'ponto_24pinos' },
        },
        {
          id: 'jump',
          descricao: 'Executar jump',
          preRequisitos: ['cabo-24'],
          acaoEsperada: { tipo: 'jump_power', peca: 'painel', em: 'ponto_pwr_sw' },
        },
      ],
    };

    const caboAntes = executarAcaoBancada(
      { tipo: 'conectar_cabo', pecaId: 'cabo-24p', ponto: 'ponto_24pinos' },
      estadoBaseComEsd(),
      catalogoFixture,
      regrasPadrao,
      missaoComCabos,
    );
    expect(caboAntes.resultado.regraId).toBe('ORDEM');

    const jumpAntes = executarAcaoBancada(
      { tipo: 'jump_power' },
      estadoBaseComEsd(),
      catalogoFixture,
      regrasPadrao,
      missaoComCabos,
    );
    expect(jumpAntes.resultado.regraId).toBe('ORDEM');
  });

  it('valida todas as falhas de energia/POST (sem fonte, chave desligada, sem cabos, GPU PCIe, sem RAM, sem cooler, sem HDMI) e tempo zero', () => {
    let estado = estadoBaseComEsd();

    // 1. Sem fonte
    expect(
      executarAcaoBancada({ tipo: 'jump_power' }, estado, catalogoFixture, regrasPadrao).resultado
        .regraId,
    ).toBe('RN-10');

    // 2. Com fonte mas chave desligada
    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'fonte-500w', ponto: 'ponto_fonte' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    const fonteDesligada = executarAcaoBancada(
      { tipo: 'jump_power' },
      estado,
      catalogoFixture,
      regrasPadrao,
    );
    expect(fonteDesligada.resultado.regraId).toBe('RN-10');
    expect(fonteDesligada.novoEstado.errosOrdem).toBe(1);

    // 3. Chave ligada, sem cabos 24p/EPS
    estado = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: true },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    expect(
      executarAcaoBancada({ tipo: 'jump_power' }, estado, catalogoFixture, regrasPadrao).resultado
        .regraId,
    ).toBe('RN-06');

    // 4. Conectar cabos (desligando fonte antes) -> falha por ausência de CPU/RAM
    estado = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: false },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'conectar_cabo', pecaId: 'cabo-24p', ponto: 'ponto_24pinos' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'conectar_cabo', pecaId: 'cabo-eps', ponto: 'ponto_eps' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: true },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    expect(
      executarAcaoBancada({ tipo: 'jump_power' }, estado, catalogoFixture, regrasPadrao).resultado
        .regraId,
    ).toBe('RN-10');

    // 5. Instala CPU e RAM, mas sem cooler -> bloqueio térmico
    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cpu-lga1151', ponto: 'ponto_soquete' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'ram-ddr4', ponto: 'ponto_ram1' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    const semCoolerRes = executarAcaoBancada(
      { tipo: 'jump_power' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).resultado;
    expect(semCoolerRes.regraId).toBe('ORDEM');
    expect(semCoolerRes.subcodigo).toBe('cooler_ausente');

    // 6. Instala pasta e cooler, mas sem cabo HDMI -> monitor sem sinal
    estado = executarAcaoBancada(
      { tipo: 'aplicar_pasta' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cooler-1151', ponto: 'ponto_soquete' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).novoEstado;
    const semVideoRes = executarAcaoBancada(
      { tipo: 'jump_power' },
      estado,
      catalogoFixture,
      regrasPadrao,
    ).resultado;
    expect(semVideoRes.regraId).toBe('RN-10');
    expect(semVideoRes.subcodigo).toBe('sem_video');

    // 7. GPU que exige PCIE_6P com fonte sem PCIE_6P -> RN-08
    const catalogoFonteSemPcie: Record<string, PecaCatalogo> = {
      ...catalogoFixture,
      'fonte-sem-pcie': {
        id: 'fonte-sem-pcie',
        tipo: 'fonte',
        nome: 'Fonte 450W sem PCIe',
        modelo3d: 'modelos/fonte/450w.glb',
        pontosDeEncaixe: ['ponto_fonte'],
        sensivelESD: false,
        consumoW: 0,
        descricao: 'Fonte sem PCIe',
        textoAlternativo: 'Fonte 450W',
        atributos: { potenciaW: 450, conectores: ['ATX_24P', 'EPS_8P'] },
      },
    };
    let estadoGpu = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'gpu-dedicada', ponto: 'ponto_pcie1' },
      estado,
      catalogoFonteSemPcie,
      regrasPadrao,
    ).novoEstado;
    estadoGpu = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'fonte-sem-pcie', ponto: 'ponto_fonte' },
      estadoGpu,
      catalogoFonteSemPcie,
      regrasPadrao,
    ).novoEstado;
    expect(
      executarAcaoBancada({ tipo: 'jump_power' }, estadoGpu, catalogoFonteSemPcie, regrasPadrao)
        .resultado.regraId,
    ).toBe('RN-08');

    // 8. Tempo >= limiteZero zera nota de tempo
    const notaTempoZero = calcularPontuacao(estado, 2500, 900, regrasPadrao);
    expect(notaTempoZero.notaTempo).toBe(0);
  });

  it('valida orientação de CPU/RAM, ESD ao retirar, fonte em alternar_fonte, revogação de passos e pinos distratores', () => {
    let estado = criarEstadoInicial(missaoBancadaFixture, 'guiado');

    // Ligar fonte sem fonte instalada -> ORDEM / fonte_nao_posicionada
    const ligarSemFonte = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: true },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoBancadaFixture,
    );
    expect(ligarSemFonte.resultado.permitido).toBe(false);
    expect(ligarSemFonte.resultado.regraId).toBe('ORDEM');
    expect(ligarSemFonte.resultado.subcodigo).toBe('fonte_nao_posicionada');

    estado = executarAcaoBancada(
      { tipo: 'vestir_esd' },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoBancadaFixture,
    ).novoEstado;

    // CPU com orientação 90° -> RN-09 / orientacao_incorreta
    const cpuGirada = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cpu-lga1151', ponto: 'ponto_soquete', orientacao: 90 },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoBancadaFixture,
    );
    expect(cpuGirada.resultado.permitido).toBe(false);
    expect(cpuGirada.resultado.regraId).toBe('RN-09');
    expect(cpuGirada.resultado.subcodigo).toBe('orientacao_incorreta');

    // RAM com orientação 180° -> RN-09 / orientacao_incorreta
    const ramGirada = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'ram-ddr4', ponto: 'ponto_ram1', orientacao: 180 },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoBancadaFixture,
    );
    expect(ramGirada.resultado.permitido).toBe(false);
    expect(ramGirada.resultado.regraId).toBe('RN-09');
    expect(ramGirada.resultado.subcodigo).toBe('orientacao_incorreta');

    // Instalar CPU + pasta + cooler e tentar encaixar segunda CPU no mesmo soquete -> RN-09 / ponto_ocupado (não RN-08)
    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cpu-lga1151', ponto: 'ponto_soquete', orientacao: 0 },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoBancadaFixture,
    ).novoEstado;
    const soqueteOcupado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cpu-lga1151', ponto: 'ponto_soquete' },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoBancadaFixture,
    );
    expect(soqueteOcupado.resultado.permitido).toBe(false);
    expect(soqueteOcupado.resultado.regraId).toBe('RN-09');
    expect(soqueteOcupado.resultado.subcodigo).toBe('ponto_ocupado');

    estado = executarAcaoBancada(
      { tipo: 'aplicar_pasta' },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoBancadaFixture,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cooler-1151', ponto: 'ponto_soquete' },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoBancadaFixture,
    ).novoEstado;
    expect(estado.passosConcluidos).toContain('instalar-cpu');
    expect(estado.passosConcluidos).toContain('aplicar-pasta');
    expect(estado.passosConcluidos).toContain('instalar-cooler');

    // Retirar pulseira ESD e tentar retirar CPU -> RN-12 / pulseira_esd_retirada
    const semEsd = executarAcaoBancada(
      { tipo: 'retirar_esd' },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoBancadaFixture,
    ).novoEstado;
    const retirarCpuSemEsd = executarAcaoBancada(
      { tipo: 'retirar', ponto: 'ponto_soquete' },
      semEsd,
      catalogoFixture,
      regrasPadrao,
      missaoBancadaFixture,
    );
    expect(retirarCpuSemEsd.resultado.permitido).toBe(false);
    expect(retirarCpuSemEsd.resultado.regraId).toBe('RN-12');
    expect(retirarCpuSemEsd.resultado.subcodigo).toBe('pulseira_esd_retirada');
    expect(retirarCpuSemEsd.novoEstado.violacoesEsd).toBe(1);

    // Recolocar ESD e retirar CPU -> revoga passos dependentes e limpa pasta térmica
    const comEsdDeNovo = executarAcaoBancada(
      { tipo: 'vestir_esd' },
      semEsd,
      catalogoFixture,
      regrasPadrao,
      missaoBancadaFixture,
    ).novoEstado;
    const retiradaCpuOk = executarAcaoBancada(
      { tipo: 'retirar', ponto: 'ponto_soquete' },
      comEsdDeNovo,
      catalogoFixture,
      regrasPadrao,
      missaoBancadaFixture,
    );
    expect(retiradaCpuOk.resultado.permitido).toBe(true);
    expect(retiradaCpuOk.novoEstado.pastaTermicaAplicada).toBe(false);
    expect(retiradaCpuOk.novoEstado.passosConcluidos).not.toContain('instalar-cpu');
    expect(retiradaCpuOk.novoEstado.passosConcluidos).not.toContain('aplicar-pasta');
    expect(retiradaCpuOk.novoEstado.passosConcluidos).not.toContain('instalar-cooler');

    // Jump no pino distrator RESET_SW -> RN-09 / pino_painel_incorreto
    const jumpReset = executarAcaoBancada(
      { tipo: 'jump_power', ponto: 'ponto_f_panel_reset' },
      estado,
      catalogoFixture,
      regrasPadrao,
    );
    expect(jumpReset.resultado.permitido).toBe(false);
    expect(jumpReset.resultado.regraId).toBe('RN-09');
    expect(jumpReset.resultado.subcodigo).toBe('pino_painel_incorreto');

    // Jump com ferramenta inválida -> RN-09 / ferramenta_invalida
    const jumpFerramentaErrada = executarAcaoBancada(
      { tipo: 'jump_power', ponto: 'ponto_f_panel_power', ferramentaId: 'ram-ddr4' },
      estado,
      catalogoFixture,
      regrasPadrao,
    );
    expect(jumpFerramentaErrada.resultado.permitido).toBe(false);
    expect(jumpFerramentaErrada.resultado.regraId).toBe('RN-09');
    expect(jumpFerramentaErrada.resultado.subcodigo).toBe('ferramenta_invalida');

    // alternar_fonte respeita pré-requisitos da missão e revoga passo ao desligar
    const missaoComFonte: MissaoDefinicao = {
      ...missaoBancadaFixture,
      passos: [
        ...missaoBancadaFixture.passos,
        {
          id: 'ligar-fonte',
          descricao: 'Ligar fonte',
          preRequisitos: ['instalar-cooler'],
          acaoEsperada: { tipo: 'ligar_fonte', peca: 'fonte-500w', em: 'ponto_fonte' },
        },
      ],
    };
    const comFonte = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'fonte-500w', ponto: 'ponto_fonte' },
      retiradaCpuOk.novoEstado,
      catalogoFixture,
      regrasPadrao,
      missaoComFonte,
    ).novoEstado;
    const ligarAntesDoCooler = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: true },
      comFonte,
      catalogoFixture,
      regrasPadrao,
      missaoComFonte,
    );
    expect(ligarAntesDoCooler.resultado.permitido).toBe(false);
    expect(ligarAntesDoCooler.resultado.regraId).toBe('ORDEM');
    expect(ligarAntesDoCooler.resultado.subcodigo).toBe('pre_requisito');

    // Com pré-requisitos ok, ligar e depois desligar revoga 'ligar-fonte'
    const prontoComFonte = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'fonte-500w', ponto: 'ponto_fonte' },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoComFonte,
    ).novoEstado;
    const ligadoOk = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: true },
      prontoComFonte,
      catalogoFixture,
      regrasPadrao,
      missaoComFonte,
    );
    expect(ligadoOk.resultado.permitido).toBe(true);
    expect(ligadoOk.novoEstado.passosConcluidos).toContain('ligar-fonte');
    const desligadoOk = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: false },
      ligadoOk.novoEstado,
      catalogoFixture,
      regrasPadrao,
      missaoComFonte,
    );
    expect(desligadoOk.resultado.permitido).toBe(true);
    expect(desligadoOk.novoEstado.passosConcluidos).not.toContain('ligar-fonte');
  });
});

describe('Motor de Regras — V1 US-13 / M02 (Montagem Completa no Gabinete)', () => {
  const catalogoM02: Record<string, PecaCatalogo> = {
    ...catalogoFixture,
    'espelho-traseiro': {
      id: 'espelho-traseiro',
      tipo: 'ferramenta',
      nome: 'Espelho Traseiro',
      modelo3d: 'modelos/gabinete/espelho-traseiro.glb',
      pontosDeEncaixe: ['ponto_espelho_traseiro'],
      sensivelESD: false,
      consumoW: 0,
      descricao: 'I/O Shield',
      textoAlternativo: 'Espelho traseiro metálico',
      atributos: { funcao: 'espelho_traseiro' },
    },
    'espacadores-atx': {
      id: 'espacadores-atx',
      tipo: 'ferramenta',
      nome: 'Espaçadores ATX',
      modelo3d: 'modelos/gabinete/espacadores-atx.glb',
      pontosDeEncaixe: ['ponto_espacadores'],
      sensivelESD: false,
      consumoW: 0,
      descricao: 'Standoffs ATX',
      textoAlternativo: 'Espaçadores metálicos',
      atributos: { funcao: 'espacadores' },
    },
    'cooler-torre-170mm': {
      id: 'cooler-torre-170mm',
      tipo: 'cooler',
      nome: 'Cooler Torre 170mm',
      modelo3d: 'modelos/cooler/cooler-torre-170mm.glb',
      pontosDeEncaixe: ['ponto_soquete'],
      sensivelESD: false,
      consumoW: 8,
      descricao: 'Cooler alto',
      textoAlternativo: 'Cooler 170mm',
      atributos: { soquetesCompativeis: ['LGA1151'], alturaMm: 170, potenciaTermicaW: 150 },
    },
    'cabo-pcie-6p': {
      id: 'cabo-pcie-6p',
      tipo: 'cabo',
      nome: 'Cabo PCIe 6P',
      modelo3d: 'modelos/cabos/cabo-pcie-6p.glb',
      pontosDeEncaixe: ['ponto_pcie_energia'],
      sensivelESD: false,
      consumoW: 0,
      descricao: 'Cabo PCIe',
      textoAlternativo: 'Cabo PCIe 6 pinos',
      atributos: { categoria: 'energia_pcie', interface: 'PCIE_6P' },
    },
    'cabo-sata-dados': {
      id: 'cabo-sata-dados',
      tipo: 'cabo',
      nome: 'Cabo SATA',
      modelo3d: 'modelos/cabos/cabo-sata-dados.glb',
      pontosDeEncaixe: ['ponto_sata1'],
      sensivelESD: false,
      consumoW: 0,
      descricao: 'Cabo SATA',
      textoAlternativo: 'Cabo de dados SATA',
      atributos: { categoria: 'sata', interface: 'SATA' },
    },
    'cabo-painel-frontal': {
      id: 'cabo-painel-frontal',
      tipo: 'cabo',
      nome: 'Cabo Painel Frontal',
      modelo3d: 'modelos/cabos/cabo-painel-frontal.glb',
      pontosDeEncaixe: ['ponto_f_panel_power'],
      sensivelESD: false,
      consumoW: 0,
      descricao: 'Cabo PWR_SW',
      textoAlternativo: 'Cabo painel frontal',
      atributos: { categoria: 'painel_frontal', interface: 'F_PANEL' },
    },
  };

  const missaoM02Fixture: MissaoDefinicao = {
    id: 'M02',
    titulo: 'Montagem completa no gabinete',
    tempoReferenciaSeg: 1200,
    estadoInicial: {
      esdColocada: false,
      fonteLigada: false,
      pecasInstaladas: [{ pecaId: 'gabinete-atx', ponto: 'ponto_gabinete' }],
    },
    passos: [
      {
        id: 'vestir-esd',
        descricao: 'Vestir ESD',
        preRequisitos: [],
        acaoEsperada: { tipo: 'vestir_esd', peca: 'pulseira-esd', em: 'ponto_aterramento' },
      },
      {
        id: 'instalar-espelho',
        descricao: 'Instalar espelho',
        preRequisitos: [],
        acaoEsperada: {
          tipo: 'encaixar',
          peca: 'espelho-traseiro',
          em: 'ponto_espelho_traseiro',
        },
      },
      {
        id: 'instalar-espacadores',
        descricao: 'Instalar espaçadores',
        preRequisitos: ['instalar-espelho'],
        acaoEsperada: {
          tipo: 'instalar_espacadores',
          peca: 'espacadores-atx',
          em: 'ponto_espacadores',
        },
      },
      {
        id: 'instalar-placa-mae',
        descricao: 'Fixar placa-mãe',
        preRequisitos: ['vestir-esd', 'instalar-espelho', 'instalar-espacadores'],
        acaoEsperada: { tipo: 'encaixar', peca: 'placa-mae-lga1151', em: 'ponto_placa_mae' },
      },
      {
        id: 'acionar-power-gabinete',
        descricao: 'Ligar gabinete',
        preRequisitos: ['instalar-placa-mae'],
        acaoEsperada: {
          tipo: 'jump_power',
          peca: 'cabo-painel-frontal',
          em: 'ponto_f_panel_power',
        },
      },
    ],
  };

  it('US-13: exige espelho antes de espaçadores, espaçadores antes da placa-mãe, valida cooler 170mm (RN-04) e exige cabo PCIe 6p na GPU (RN-08)', () => {
    let estado = criarEstadoInicial(missaoM02Fixture, 'guiado');
    estado = executarAcaoBancada(
      { tipo: 'vestir_esd' },
      estado,
      catalogoM02,
      regrasPadrao,
      missaoM02Fixture,
    ).novoEstado;

    // 1. Espaçadores antes do espelho -> ORDEM / pre_requisito
    const espacadorAntesEspelho = executarAcaoBancada(
      { tipo: 'instalar_espacadores' },
      estado,
      catalogoM02,
      regrasPadrao,
      missaoM02Fixture,
    );
    expect(espacadorAntesEspelho.resultado.permitido).toBe(false);
    expect(espacadorAntesEspelho.resultado.regraId).toBe('ORDEM');
    expect(espacadorAntesEspelho.resultado.subcodigo).toBe('pre_requisito');

    // 2. Placa-mãe sem espaçadores -> ORDEM / espacadores_ausentes (US-06)
    const placaSemEspacador = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'placa-mae-lga1151', ponto: 'ponto_placa_mae' },
      estado,
      catalogoM02,
      regrasPadrao,
      missaoM02Fixture,
    );
    expect(placaSemEspacador.resultado.permitido).toBe(false);
    expect(placaSemEspacador.resultado.regraId).toBe('ORDEM');
    expect(placaSemEspacador.resultado.subcodigo).toBe('espacadores_ausentes');

    // 3. Sequência correta: espelho -> espaçadores -> placa-mãe -> CPU -> pasta
    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'espelho-traseiro', ponto: 'ponto_espelho_traseiro' },
      estado,
      catalogoM02,
      regrasPadrao,
      missaoM02Fixture,
    ).novoEstado;
    const espOk = executarAcaoBancada(
      { tipo: 'instalar_espacadores' },
      estado,
      catalogoM02,
      regrasPadrao,
      missaoM02Fixture,
    );
    expect(espOk.resultado.permitido).toBe(true);
    expect(espOk.novoEstado.espacadoresInstalados).toBe(true);
    expect(espOk.novoEstado.passosConcluidos).toContain('instalar-espacadores');
    estado = espOk.novoEstado;

    const moboOk = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'placa-mae-lga1151', ponto: 'ponto_placa_mae' },
      estado,
      catalogoM02,
      regrasPadrao,
      missaoM02Fixture,
    );
    expect(moboOk.resultado.permitido).toBe(true);
    estado = moboOk.novoEstado;

    // Regressão: placa-mãe não pode ser encaixada em ponto_soquete, nem fonte em ponto_energia_ac, nem GPU em ponto_pcie_energia
    const moboEmSoquete = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'placa-mae-lga1151', ponto: 'ponto_soquete' },
      estado,
      catalogoM02,
      regrasPadrao,
      missaoM02Fixture,
    );
    expect(moboEmSoquete.resultado.permitido).toBe(false);
    expect(moboEmSoquete.resultado.subcodigo).toBe('ponto_invalido');

    const fonteEmAc = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'fonte-500w', ponto: 'ponto_energia_ac' },
      estado,
      catalogoM02,
      regrasPadrao,
      missaoM02Fixture,
    );
    expect(fonteEmAc.resultado.permitido).toBe(false);
    expect(fonteEmAc.resultado.subcodigo).toBe('ponto_invalido');

    const gpuEmEnergia = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'gpu-dedicada', ponto: 'ponto_pcie_energia' },
      estado,
      catalogoM02,
      regrasPadrao,
      missaoM02Fixture,
    );
    expect(gpuEmEnergia.resultado.permitido).toBe(false);
    expect(gpuEmEnergia.resultado.subcodigo).toBe('ponto_invalido');

    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cpu-lga1151', ponto: 'ponto_soquete' },
      estado,
      catalogoM02,
      regrasPadrao,
      missaoM02Fixture,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'aplicar_pasta' },
      estado,
      catalogoM02,
      regrasPadrao,
      missaoM02Fixture,
    ).novoEstado;

    // 4. Cooler torre 170mm excede limite 160mm do gabinete-atx (RN-04)
    const coolerAlto = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cooler-torre-170mm', ponto: 'ponto_soquete' },
      estado,
      catalogoM02,
      regrasPadrao,
      missaoM02Fixture,
    );
    expect(coolerAlto.resultado.permitido).toBe(false);
    expect(coolerAlto.resultado.regraId).toBe('RN-04');
    expect(coolerAlto.resultado.subcodigo).toBe('altura_excedida');

    // 5. Monta cooler 70mm, RAM, fonte 500W, SSD SATA, GPU dedicada, cabos (sem cabo PCIe 6p ainda)
    for (const acao of [
      { tipo: 'encaixar', pecaId: 'cooler-1151', ponto: 'ponto_soquete' },
      { tipo: 'encaixar', pecaId: 'ram-ddr4', ponto: 'ponto_ram1' },
      { tipo: 'encaixar', pecaId: 'fonte-500w', ponto: 'ponto_fonte' },
      { tipo: 'encaixar', pecaId: 'ssd-sata', ponto: 'ponto_sata1' },
      { tipo: 'encaixar', pecaId: 'gpu-dedicada', ponto: 'ponto_pcie1' },
      { tipo: 'conectar_cabo', pecaId: 'cabo-24p', ponto: 'ponto_24pinos' },
      { tipo: 'conectar_cabo', pecaId: 'cabo-eps', ponto: 'ponto_eps' },
      { tipo: 'conectar_cabo', pecaId: 'cabo-sata-dados', ponto: 'ponto_sata1' },
      { tipo: 'conectar_cabo', pecaId: 'cabo-painel-frontal', ponto: 'ponto_f_panel_power' },
      { tipo: 'conectar_cabo', pecaId: 'cabo-hdmi', ponto: 'ponto_hdmi_placa' },
      { tipo: 'alternar_fonte', ligada: true },
    ] as const) {
      const r = executarAcaoBancada(acao, estado, catalogoM02, regrasPadrao, missaoM02Fixture);
      expect(r.resultado.permitido).toBe(true);
      estado = r.novoEstado;
    }

    // 6. Tentar ligar sem cabo PCIe 6p conectado à GPU -> RN-08 / energia_pcie_ausente
    const semCaboPcie = executarAcaoBancada(
      { tipo: 'jump_power', ponto: 'ponto_f_panel_power' },
      estado,
      catalogoM02,
      regrasPadrao,
      missaoM02Fixture,
    );
    expect(semCaboPcie.resultado.permitido).toBe(false);
    expect(semCaboPcie.resultado.regraId).toBe('RN-08');
    expect(semCaboPcie.resultado.subcodigo).toBe('energia_pcie_ausente');

    // 7. Desliga fonte, conecta cabo PCIe 6p, religa fonte e aciona Power -> POST OK!
    estado = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: false },
      estado,
      catalogoM02,
      regrasPadrao,
      missaoM02Fixture,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'conectar_cabo', pecaId: 'cabo-pcie-6p', ponto: 'ponto_pcie_energia' },
      estado,
      catalogoM02,
      regrasPadrao,
      missaoM02Fixture,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: true },
      estado,
      catalogoM02,
      regrasPadrao,
      missaoM02Fixture,
    ).novoEstado;

    const postGabinete = executarAcaoBancada(
      { tipo: 'jump_power', ponto: 'ponto_f_panel_power' },
      estado,
      catalogoM02,
      regrasPadrao,
      missaoM02Fixture,
    );
    expect(postGabinete.resultado.permitido).toBe(true);
    expect(postGabinete.resultado.postExibido).toBe(true);
    expect(postGabinete.novoEstado.postExibido).toBe(true);

    // 8. Configurar BIOS antes do POST é recusado e após o POST conclui o passo configurar_bios (US-18 / M05)
    const biosAntes = executarAcaoBancada(
      { tipo: 'configurar_bios', ordemBoot: ['UEFI: SSD'] },
      estado,
      catalogoM02,
      regrasPadrao,
    );
    expect(biosAntes.resultado.permitido).toBe(false);
    expect(biosAntes.resultado.subcodigo).toBe('pre_requisito');

    const missaoBiosFixture: MissaoDefinicao = {
      ...missaoM02Fixture,
      id: 'M05',
      passos: [
        {
          id: 'configurar-boot-bios',
          descricao: 'Salvar ordem de boot no Setup BIOS',
          preRequisitos: [],
          acaoEsperada: { tipo: 'configurar_bios', peca: 'monitor-virtual', em: 'ponto_monitor' },
        },
      ],
    };
    const biosOk = executarAcaoBancada(
      { tipo: 'configurar_bios', ordemBoot: ['UEFI: SSD 480 GB', 'USB'] },
      postGabinete.novoEstado,
      catalogoM02,
      regrasPadrao,
      missaoBiosFixture,
    );
    expect(biosOk.resultado.permitido).toBe(true);
    expect(biosOk.novoEstado.passosConcluidos).toContain('configurar-boot-bios');

    // 9. Retirar espaçadores limpa espacadoresInstalados
    const retEsp = executarAcaoBancada(
      { tipo: 'retirar', ponto: 'ponto_espacadores' },
      postGabinete.novoEstado,
      catalogoM02,
      regrasPadrao,
    );
    expect(retEsp.resultado.permitido).toBe(true);
    expect(retEsp.novoEstado.espacadoresInstalados).toBe(false);
  });

  it('valida padrões de tomada NBR 14136 vs NEMA, chave seletora 115V/230V (sobretensão/subtensão) e fonte automática 750W', () => {
    const catalogoEletrico: Record<string, PecaCatalogo> = {
      ...catalogoFixture,
      'fonte-500w': {
        id: 'fonte-500w',
        tipo: 'fonte',
        nome: 'Fonte ATX 500W (Manual 115V/230V)',
        modelo3d: 'modelos/fonte/fonte-500w.glb',
        pontosDeEncaixe: ['ponto_fonte', 'ponto_energia_ac'],
        sensivelESD: false,
        consumoW: 0,
        descricao: 'Fonte 500W manual',
        textoAlternativo: 'Fonte 500W com chave seletora',
        atributos: {
          potenciaW: 500,
          conectores: ['ATX_24P', 'EPS_8P', 'PCIE_6P', 'SATA'],
          tipoTensao: 'manual',
          tensaoPadraoV: 115,
        },
      },
      'fonte-250w-chave': {
        id: 'fonte-250w-chave',
        tipo: 'fonte',
        nome: 'Fonte ATX 250W (Manual 115V/230V · Sem PCIe)',
        modelo3d: 'modelos/fonte/fonte-250w-chave.glb',
        pontosDeEncaixe: ['ponto_fonte', 'ponto_energia_ac'],
        sensivelESD: false,
        consumoW: 0,
        descricao: 'Fonte 250W básica',
        textoAlternativo: 'Fonte 250W sem PCIe',
        atributos: {
          potenciaW: 250,
          conectores: ['ATX_24P', 'EPS_8P', 'SATA'],
          tipoTensao: 'manual',
          tensaoPadraoV: 115,
        },
      },
      'fonte-750w-bivolt': {
        id: 'fonte-750w-bivolt',
        tipo: 'fonte',
        nome: 'Fonte ATX 750W Automática (100-240V)',
        modelo3d: 'modelos/fonte/fonte-750w-bivolt.glb',
        pontosDeEncaixe: ['ponto_fonte', 'ponto_energia_ac'],
        sensivelESD: false,
        consumoW: 0,
        descricao: 'Fonte 750W PFC Ativo',
        textoAlternativo: 'Fonte 750W automática',
        atributos: {
          potenciaW: 750,
          conectores: ['ATX_24P', 'EPS_8P', 'PCIE_6P', 'PCIE_8P', 'SATA'],
          tipoTensao: 'automatica',
        },
      },
      'cabo-forca-ac': {
        id: 'cabo-forca-ac',
        tipo: 'cabo',
        nome: 'Cabo de Força NBR 14136',
        modelo3d: 'modelos/cabos/cabo-forca-ac.glb',
        pontosDeEncaixe: ['ponto_tomada_nbr_115', 'ponto_tomada_nbr_230'],
        sensivelESD: false,
        consumoW: 0,
        descricao: 'Cabo NBR 14136',
        textoAlternativo: 'Cabo de força NBR 14136',
        atributos: {
          categoria: 'energia_ac',
          interface: 'IEC_C13_NBR14136',
          padraoTomada: 'NBR14136',
        },
      },
      'cabo-forca-nema': {
        id: 'cabo-forca-nema',
        tipo: 'cabo',
        nome: 'Cabo de Força NEMA 5-15',
        modelo3d: 'modelos/cabos/cabo-forca-nema.glb',
        pontosDeEncaixe: ['ponto_tomada_nema_115', 'ponto_tomada_nema_230'],
        sensivelESD: false,
        consumoW: 0,
        descricao: 'Cabo NEMA 5-15',
        textoAlternativo: 'Cabo de força NEMA 5-15',
        atributos: {
          categoria: 'energia_ac',
          interface: 'IEC_C13_NEMA',
          padraoTomada: 'NEMA',
        },
      },
    };

    let estado: EstadoBancada = {
      esdColocada: true,
      fonteLigada: false,
      tensaoSeletorFonte: 115,
      tomadaConectadaPonto: null,
      fonteDanificadaSobretensao: false,
      pastaTermicaAplicada: true,
      espacadoresInstalados: true,
      instaladas: {
        ponto_placa_mae: 'placa-mae-lga1151',
        ponto_soquete: 'cpu-lga1151',
        ponto_cooler: 'cooler-1151',
        ponto_ram1: 'ram-ddr4',
        ponto_fonte: 'fonte-500w',
        ponto_24pinos: 'cabo-24p',
        ponto_eps: 'cabo-eps',
        ponto_hdmi_placa: 'cabo-hdmi',
      },
      passosConcluidos: [],
      violacoesEsd: 0,
      errosOrdem: 0,
      pecasRecusadasCompatibilidade: [],
      dicasUsadas: 0,
      modo: 'livre',
      postExibido: false,
    };

    // 1. Rejeita cabo NBR 14136 em tomada NEMA e cabo NEMA em tomada NBR 14136
    const nbrEmNema = executarAcaoBancada(
      { tipo: 'conectar_cabo', pecaId: 'cabo-forca-ac', ponto: 'ponto_tomada_nema_115' },
      estado,
      catalogoEletrico,
      regrasPadrao,
    );
    expect(nbrEmNema.resultado.permitido).toBe(false);
    expect(nbrEmNema.resultado.regraId).toBe('RN-09');
    expect(nbrEmNema.resultado.subcodigo).toBe('padrao_tomada_incompativel');

    const nemaEmNbr = executarAcaoBancada(
      { tipo: 'conectar_cabo', pecaId: 'cabo-forca-nema', ponto: 'ponto_tomada_nbr_230' },
      estado,
      catalogoEletrico,
      regrasPadrao,
    );
    expect(nemaEmNbr.resultado.permitido).toBe(false);
    expect(nemaEmNbr.resultado.regraId).toBe('RN-09');
    expect(nemaEmNbr.resultado.subcodigo).toBe('padrao_tomada_incompativel');

    // 2. Conecta cabo NBR na tomada NBR 230V mantendo chave da fonte em 115V -> SOBRETENSÃO ao ligar!
    estado = executarAcaoBancada(
      { tipo: 'conectar_cabo', pecaId: 'cabo-forca-ac', ponto: 'ponto_tomada_nbr_230' },
      estado,
      catalogoEletrico,
      regrasPadrao,
    ).novoEstado;
    expect(estado.tomadaConectadaPonto).toBe('ponto_tomada_nbr_230');

    const sobretensao = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: true },
      estado,
      catalogoEletrico,
      regrasPadrao,
    );
    expect(sobretensao.resultado.permitido).toBe(false);
    expect(sobretensao.resultado.regraId).toBe('RN-10');
    expect(sobretensao.resultado.subcodigo).toBe('sobretensao_fonte');
    expect(sobretensao.novoEstado.fonteLigada).toBe(false);
    expect(sobretensao.novoEstado.fonteDanificadaSobretensao).toBe(true);

    // 3. Ajusta chave seletora da fonte para 230V -> liga normalmente na tomada 230V!
    const sel230 = executarAcaoBancada(
      { tipo: 'selecionar_tensao_fonte', tensao: 230 },
      sobretensao.novoEstado,
      catalogoEletrico,
      regrasPadrao,
    );
    expect(sel230.resultado.permitido).toBe(true);
    expect(sel230.novoEstado.tensaoSeletorFonte).toBe(230);
    expect(sel230.novoEstado.fonteDanificadaSobretensao).toBe(false);

    const liga230 = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: true },
      sel230.novoEstado,
      catalogoEletrico,
      regrasPadrao,
    );
    expect(liga230.resultado.permitido).toBe(true);
    expect(liga230.novoEstado.fonteLigada).toBe(true);

    // 4. Não permite mudar chave seletora enquanto fonte estiver ligada
    const mudarLigada = executarAcaoBancada(
      { tipo: 'selecionar_tensao_fonte', tensao: 115 },
      liga230.novoEstado,
      catalogoEletrico,
      regrasPadrao,
    );
    expect(mudarLigada.resultado.permitido).toBe(false);
    expect(mudarLigada.resultado.subcodigo).toBe('fonte_ligada_ao_cabear');

    // 5. Desliga fonte, troca cabo para NEMA 115V mantendo chave em 230V -> SUBTENSÃO ao ligar!
    let estadoSub = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: false },
      liga230.novoEstado,
      catalogoEletrico,
      regrasPadrao,
    ).novoEstado;
    estadoSub = executarAcaoBancada(
      { tipo: 'conectar_cabo', pecaId: 'cabo-forca-nema', ponto: 'ponto_tomada_nema_115' },
      estadoSub,
      catalogoEletrico,
      regrasPadrao,
    ).novoEstado;
    expect(estadoSub.instaladas['ponto_tomada_nbr_230']).toBeUndefined();
    expect(estadoSub.instaladas['ponto_tomada_nema_115']).toBe('cabo-forca-nema');

    const subtensao = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: true },
      estadoSub,
      catalogoEletrico,
      regrasPadrao,
    );
    expect(subtensao.resultado.permitido).toBe(false);
    expect(subtensao.resultado.regraId).toBe('RN-10');
    expect(subtensao.resultado.subcodigo).toBe('subtensao_fonte');

    // 6. Instala fonte automática 750W Full-Range -> opera tanto em 115V quanto em 230V!
    let estadoAuto = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'fonte-750w-bivolt', ponto: 'ponto_fonte' },
      subtensao.novoEstado,
      catalogoEletrico,
      regrasPadrao,
    ).novoEstado;
    const ligaAuto115 = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: true },
      estadoAuto,
      catalogoEletrico,
      regrasPadrao,
    );
    expect(ligaAuto115.resultado.permitido).toBe(true);

    estadoAuto = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: false },
      ligaAuto115.novoEstado,
      catalogoEletrico,
      regrasPadrao,
    ).novoEstado;
    estadoAuto = executarAcaoBancada(
      { tipo: 'conectar_cabo', pecaId: 'cabo-forca-nema', ponto: 'ponto_tomada_nema_230' },
      estadoAuto,
      catalogoEletrico,
      regrasPadrao,
    ).novoEstado;
    const ligaAuto230 = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: true },
      estadoAuto,
      catalogoEletrico,
      regrasPadrao,
    );
    expect(ligaAuto230.resultado.permitido).toBe(true);
    const postAuto = executarAcaoBancada(
      { tipo: 'jump_power', ponto: 'ponto_f_panel_power' },
      ligaAuto230.novoEstado,
      catalogoEletrico,
      regrasPadrao,
    );
    expect(postAuto.resultado.permitido).toBe(true);
    expect(postAuto.resultado.postExibido).toBe(true);
  });

  it('valida trilha V2 (Instalação de Software M07 e Instalação de SO M08: RN-SW-01, RN-SO-01..03)', () => {
    const missaoM07Fixture: MissaoDefinicao = {
      id: 'M07',
      titulo: 'Instalação segura de softwares',
      tempoReferenciaSeg: 360,
      estadoInicial: {
        esdColocada: true,
        fonteLigada: true,
        pastaTermicaAplicada: true,
        espacadoresInstalados: true,
        pecasInstaladas: [
          { pecaId: 'placa-mae-lga1151', ponto: 'ponto_placa_mae' },
          { pecaId: 'cpu-lga1151', ponto: 'ponto_soquete' },
          { pecaId: 'cooler-1151', ponto: 'ponto_cooler' },
          { pecaId: 'ram-ddr4', ponto: 'ponto_ram1' },
          { pecaId: 'fonte-500w', ponto: 'ponto_fonte' },
          { pecaId: 'cabo-24p', ponto: 'ponto_24pinos' },
          { pecaId: 'cabo-eps', ponto: 'ponto_eps' },
          { pecaId: 'cabo-hdmi', ponto: 'ponto_hdmi_placa' },
        ],
      },
      passos: [
        {
          id: 'remover-adware',
          descricao: 'Desinstalar adware',
          preRequisitos: [],
          acaoEsperada: {
            tipo: 'desinstalar_software',
            peca: 'adware-fastsearch',
            em: 'ponto_monitor',
          },
        },
        {
          id: 'instalar-libreoffice',
          descricao: 'Instalar LibreOffice',
          preRequisitos: [],
          acaoEsperada: { tipo: 'instalar_software', peca: 'libreoffice-lts', em: 'ponto_monitor' },
        },
      ],
    };

    const estadoM07 = { ...criarEstadoInicial(missaoM07Fixture, 'guiado'), postExibido: true };

    // 1. Recusa software pirata/crackeado e adware (RN-SW-01)
    const pirata = executarAcaoBancada(
      {
        tipo: 'instalar_software',
        pacoteId: 'office-crack',
        nome: 'Office Crackeado',
        origem: 'pirata_crack',
      },
      estadoM07,
      catalogoFixture,
      regrasPadrao,
      missaoM07Fixture,
    );
    expect(pirata.resultado.permitido).toBe(false);
    expect(pirata.resultado.regraId).toBe('RN-SW-01');
    expect(pirata.resultado.subcodigo).toBe('origem_software_nao_confiavel');

    // 2. Desinstala adware e instala software livre oficial
    const remAdware = executarAcaoBancada(
      { tipo: 'desinstalar_software', pacoteId: 'adware-fastsearch', nome: 'FastSearch' },
      pirata.novoEstado,
      catalogoFixture,
      regrasPadrao,
      missaoM07Fixture,
    );
    expect(remAdware.resultado.permitido).toBe(true);
    expect(remAdware.novoEstado.passosConcluidos).toContain('remover-adware');

    const instLibre = executarAcaoBancada(
      {
        tipo: 'instalar_software',
        pacoteId: 'libreoffice-lts',
        nome: 'LibreOffice LTS',
        origem: 'oficial_livre',
      },
      remAdware.novoEstado,
      catalogoFixture,
      regrasPadrao,
      missaoM07Fixture,
    );
    expect(instLibre.resultado.permitido).toBe(true);
    expect(instLibre.novoEstado.passosConcluidos).toContain('instalar-libreoffice');

    // 3. M08 — Instalação de SO: exige backup antes de particionar, boot USB na BIOS, GPT+EFI+ext4 e boot SSD final
    const missaoM08Fixture: MissaoDefinicao = {
      id: 'M08',
      titulo: 'Backup, GPT e instalação de SO',
      tempoReferenciaSeg: 600,
      estadoInicial: missaoM07Fixture.estadoInicial,
      passos: [
        {
          id: 'executar-backup',
          descricao: 'Backup prévio',
          preRequisitos: [],
          acaoEsperada: { tipo: 'executar_backup', peca: 'ssd-sata', em: 'ponto_monitor' },
        },
        {
          id: 'configurar-boot-usb',
          descricao: 'Boot USB na BIOS',
          preRequisitos: ['executar-backup'],
          acaoEsperada: { tipo: 'configurar_bios', peca: 'monitor-virtual', em: 'ponto_boot_usb' },
        },
        {
          id: 'particionar-gpt',
          descricao: 'Particionar GPT',
          preRequisitos: ['executar-backup', 'configurar-boot-usb'],
          acaoEsperada: { tipo: 'particionar_disco', peca: 'ssd-sata', em: 'ponto_monitor' },
        },
        {
          id: 'instalar-kubuntu',
          descricao: 'Instalar Kubuntu',
          preRequisitos: ['particionar-gpt'],
          acaoEsperada: { tipo: 'instalar_so', peca: 'ssd-sata', em: 'ponto_monitor' },
        },
        {
          id: 'restaurar-boot-ssd',
          descricao: 'Boot SSD final',
          preRequisitos: ['instalar-kubuntu'],
          acaoEsperada: { tipo: 'configurar_bios', peca: 'monitor-virtual', em: 'ponto_boot_ssd' },
        },
      ],
    };

    let estadoM08 = { ...criarEstadoInicial(missaoM08Fixture, 'guiado'), postExibido: true };

    // Particionar sem backup -> RN-SO-01 / backup_ausente
    const semBackup = executarAcaoBancada(
      { tipo: 'particionar_disco', tabela: 'GPT', efiMb: 512, raizGb: 120, formatoRaiz: 'ext4' },
      estadoM08,
      catalogoFixture,
      regrasPadrao,
      missaoM08Fixture,
    );
    expect(semBackup.resultado.permitido).toBe(false);
    expect(semBackup.resultado.regraId).toBe('RN-SO-01');
    expect(semBackup.resultado.subcodigo).toBe('backup_ausente');

    // Executa backup
    estadoM08 = executarAcaoBancada(
      { tipo: 'executar_backup', destino: 'HD Externo USB (Backup_Escola)' },
      estadoM08,
      catalogoFixture,
      regrasPadrao,
      missaoM08Fixture,
    ).novoEstado;
    expect(estadoM08.backupRealizado).toBe(true);

    // BIOS sem USB em 1º -> RN-SO-02 / boot_usb_ausente
    const biosSemUsb = executarAcaoBancada(
      { tipo: 'configurar_bios', ordemBoot: ['UEFI: SSD 480 GB', 'USB Flash Drive'] },
      estadoM08,
      catalogoFixture,
      regrasPadrao,
      missaoM08Fixture,
    );
    expect(biosSemUsb.resultado.permitido).toBe(false);
    expect(biosSemUsb.resultado.subcodigo).toBe('boot_usb_ausente');

    // BIOS com USB em 1º -> OK
    estadoM08 = executarAcaoBancada(
      { tipo: 'configurar_bios', ordemBoot: ['USB Flash Drive (Instalador SO)', 'UEFI: SSD'] },
      estadoM08,
      catalogoFixture,
      regrasPadrao,
      missaoM08Fixture,
    ).novoEstado;
    expect(estadoM08.passosConcluidos).toContain('configurar-boot-usb');

    // Particionar com MBR -> RN-SO-03 / tabela_particao_invalida
    const mbrRecusado = executarAcaoBancada(
      { tipo: 'particionar_disco', tabela: 'MBR', efiMb: 512, raizGb: 120, formatoRaiz: 'ext4' },
      estadoM08,
      catalogoFixture,
      regrasPadrao,
      missaoM08Fixture,
    );
    expect(mbrRecusado.resultado.permitido).toBe(false);
    expect(mbrRecusado.resultado.subcodigo).toBe('tabela_particao_invalida');

    // Particionar em GPT válido -> OK
    estadoM08 = executarAcaoBancada(
      { tipo: 'particionar_disco', tabela: 'GPT', efiMb: 512, raizGb: 120, formatoRaiz: 'ext4' },
      estadoM08,
      catalogoFixture,
      regrasPadrao,
      missaoM08Fixture,
    ).novoEstado;
    expect(estadoM08.discoParticionado).toBe(true);

    // Instalar Kubuntu 26.04 LTS -> OK
    estadoM08 = executarAcaoBancada(
      {
        tipo: 'instalar_so',
        sistema: 'Kubuntu 26.04 LTS',
        usuario: 'tecnico.lab',
        fuso: 'America/Fortaleza',
      },
      estadoM08,
      catalogoFixture,
      regrasPadrao,
      missaoM08Fixture,
    ).novoEstado;
    expect(estadoM08.soInstalado).toBe('Kubuntu 26.04 LTS');

    // Retornar SSD em 1º na BIOS -> conclui todos os 5 passos
    const bootFinal = executarAcaoBancada(
      { tipo: 'configurar_bios', ordemBoot: ['UEFI: SSD 2,5" SATA III 480 GB', 'USB Flash Drive'] },
      estadoM08,
      catalogoFixture,
      regrasPadrao,
      missaoM08Fixture,
    );
    expect(bootFinal.resultado.permitido).toBe(true);
    expect(bootFinal.novoEstado.passosConcluidos).toHaveLength(5);
  });

  it('valida trilha V3 (Configuração M09/M10: BIOS avançada AHCI/VT-x/XMP/Secure Boot, drivers 64-bit e segurança RN-CFG-01..03)', () => {
    const missaoV3Fixture: MissaoDefinicao = {
      id: 'M10',
      titulo: 'Configuração de BIOS, Drivers e Segurança',
      tempoReferenciaSeg: 480,
      estadoInicial: {
        esdColocada: true,
        fonteLigada: true,
        pastaTermicaAplicada: true,
        espacadoresInstalados: true,
        pecasInstaladas: [
          { pecaId: 'placa-mae-lga1151', ponto: 'ponto_placa_mae' },
          { pecaId: 'cpu-lga1151', ponto: 'ponto_soquete' },
          { pecaId: 'cooler-1151', ponto: 'ponto_cooler' },
          { pecaId: 'ram-ddr4', ponto: 'ponto_ram1' },
          { pecaId: 'fonte-500w', ponto: 'ponto_fonte' },
          { pecaId: 'cabo-24p', ponto: 'ponto_24pinos' },
          { pecaId: 'cabo-eps', ponto: 'ponto_eps' },
          { pecaId: 'cabo-hdmi', ponto: 'ponto_hdmi_placa' },
        ],
      },
      passos: [
        {
          id: 'configurar-bios-avancada',
          descricao: 'Configurar BIOS avançada',
          preRequisitos: [],
          acaoEsperada: {
            tipo: 'configurar_bios_avancada',
            peca: 'monitor-virtual',
            em: 'ponto_monitor',
          },
        },
        {
          id: 'instalar-driver-chipset',
          descricao: 'Instalar chipset',
          preRequisitos: [],
          acaoEsperada: {
            tipo: 'instalar_driver',
            peca: 'driver-chipset-intel-64',
            em: 'ponto_monitor',
          },
        },
        {
          id: 'instalar-driver-gpu',
          descricao: 'Instalar GPU',
          preRequisitos: ['instalar-driver-chipset'],
          acaoEsperada: {
            tipo: 'instalar_driver',
            peca: 'driver-gpu-gtx-64',
            em: 'ponto_monitor',
          },
        },
        {
          id: 'configurar-permissoes-firewall',
          descricao: 'Configurar segurança',
          preRequisitos: ['instalar-driver-gpu'],
          acaoEsperada: {
            tipo: 'configurar_seguranca_sistema',
            peca: 'monitor-virtual',
            em: 'ponto_monitor',
          },
        },
      ],
    };

    let estado = { ...criarEstadoInicial(missaoV3Fixture, 'guiado'), postExibido: true };

    // 1. BIOS avançada: IDE legado recusado (RN-CFG-01) e recursos faltando recusados
    const sataIde = executarAcaoBancada(
      {
        tipo: 'configurar_bios_avancada',
        modoSata: 'IDE',
        virtualizacaoVtx: true,
        perfilXmp: true,
        secureBoot: true,
      },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoV3Fixture,
    );
    expect(sataIde.resultado.permitido).toBe(false);
    expect(sataIde.resultado.regraId).toBe('RN-CFG-01');
    expect(sataIde.resultado.subcodigo).toBe('bios_sata_modo_legado');

    const semVtx = executarAcaoBancada(
      {
        tipo: 'configurar_bios_avancada',
        modoSata: 'AHCI',
        virtualizacaoVtx: false,
        perfilXmp: true,
        secureBoot: true,
      },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoV3Fixture,
    );
    expect(semVtx.resultado.permitido).toBe(false);
    expect(semVtx.resultado.subcodigo).toBe('bios_recursos_desativados');

    const biosOk = executarAcaoBancada(
      {
        tipo: 'configurar_bios_avancada',
        modoSata: 'AHCI',
        virtualizacaoVtx: true,
        perfilXmp: true,
        secureBoot: true,
      },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoV3Fixture,
    );
    expect(biosOk.resultado.permitido).toBe(true);
    estado = biosOk.novoEstado;

    // 2. Drivers: recusa booster não oficial, recusa 32-bit, recusa GPU antes do chipset
    const boosterRecusado = executarAcaoBancada(
      {
        tipo: 'instalar_driver',
        driverId: 'driver-booster',
        nome: 'Super Driver Booster',
        dispositivo: 'chipset',
        arquitetura: '64-bit',
        oficial: false,
        compativelHardware: true,
      },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoV3Fixture,
    );
    expect(boosterRecusado.resultado.permitido).toBe(false);
    expect(boosterRecusado.resultado.subcodigo).toBe('driver_origem_insegura');

    const drv32Recusado = executarAcaoBancada(
      {
        tipo: 'instalar_driver',
        driverId: 'driver-gpu-32',
        nome: 'Driver GPU 32-bit',
        dispositivo: 'gpu',
        arquitetura: '32-bit',
        oficial: true,
        compativelHardware: true,
      },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoV3Fixture,
    );
    expect(drv32Recusado.resultado.permitido).toBe(false);
    expect(drv32Recusado.resultado.subcodigo).toBe('driver_incompativel');

    const gpuAntesChipset = executarAcaoBancada(
      {
        tipo: 'instalar_driver',
        driverId: 'driver-gpu-gtx-64',
        nome: 'Driver Oficial GTX 64-bit',
        dispositivo: 'gpu',
        arquitetura: '64-bit',
        oficial: true,
        compativelHardware: true,
      },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoV3Fixture,
    );
    expect(gpuAntesChipset.resultado.permitido).toBe(false);
    expect(gpuAntesChipset.resultado.subcodigo).toBe('pre_requisito');

    // Instala chipset 64-bit e depois GPU 64-bit -> OK
    estado = executarAcaoBancada(
      {
        tipo: 'instalar_driver',
        driverId: 'driver-chipset-intel-64',
        nome: 'Chipset Intel LGA1151',
        dispositivo: 'chipset',
        arquitetura: '64-bit',
        oficial: true,
        compativelHardware: true,
      },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoV3Fixture,
    ).novoEstado;
    estado = executarAcaoBancada(
      {
        tipo: 'instalar_driver',
        driverId: 'driver-gpu-gtx-64',
        nome: 'Driver Oficial GTX 64-bit',
        dispositivo: 'gpu',
        arquitetura: '64-bit',
        oficial: true,
        compativelHardware: true,
      },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoV3Fixture,
    ).novoEstado;
    expect(estado.driversInstalados).toEqual(['driver-chipset-intel-64', 'driver-gpu-gtx-64']);

    // 3. Segurança do sistema: recusa aluno como administrador e recusa firewall desligado (RN-CFG-03)
    const adminRecusado = executarAcaoBancada(
      {
        tipo: 'configurar_seguranca_sistema',
        perfilUsuarioAluno: 'administrador',
        firewallAtivo: true,
        atualizacoesAutomaticas: true,
      },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoV3Fixture,
    );
    expect(adminRecusado.resultado.permitido).toBe(false);
    expect(adminRecusado.resultado.subcodigo).toBe('privilegio_excessivo');

    const semFirewall = executarAcaoBancada(
      {
        tipo: 'configurar_seguranca_sistema',
        perfilUsuarioAluno: 'padrao',
        firewallAtivo: false,
        atualizacoesAutomaticas: true,
      },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoV3Fixture,
    );
    expect(semFirewall.resultado.permitido).toBe(false);
    expect(semFirewall.resultado.subcodigo).toBe('firewall_desativado');

    const segOk = executarAcaoBancada(
      {
        tipo: 'configurar_seguranca_sistema',
        perfilUsuarioAluno: 'padrao',
        firewallAtivo: true,
        atualizacoesAutomaticas: true,
      },
      estado,
      catalogoFixture,
      regrasPadrao,
      missaoV3Fixture,
    );
    expect(segOk.resultado.permitido).toBe(true);
    expect(segOk.novoEstado.passosConcluidos).toHaveLength(4);
  });
});

describe('Motor de Regras — Diagnóstico EZ Debug LEDs, Orçamento R$, Teste Térmico e Assistente (V3.1)', () => {
  const precosFixture: Record<string, number> = {
    'placa-mae-lga1151': 520,
    'cpu-lga1151': 480,
    'cooler-1151': 90,
    'ram-ddr4': 170,
    'fonte-500w': 290,
  };
  const catalogoComPrecos: Record<string, PecaCatalogo> = {
    ...Object.fromEntries(
      Object.entries(catalogoFixture).map(([id, peca]) => [
        id,
        precosFixture[id] !== undefined ? { ...peca, precoBrl: precosFixture[id] } : peca,
      ]),
    ),
    'fonte-cara-750w': {
      ...(catalogoFixture['fonte-500w'] as Extract<PecaCatalogo, { tipo: 'fonte' }>),
      id: 'fonte-cara-750w',
      nome: 'Fonte 750W Gold',
      precoBrl: 640,
      atributos: {
        potenciaW: 750,
        conectores: ['ATX_24P', 'EPS_8P', 'PCIE_6P', 'SATA'],
        tipoTensao: 'automatica',
      },
    },
  };

  it('calcula orçamento BOM em R$, detecta Dual-Channel e bloqueia teto excedido (RN-ORC-01)', () => {
    const estadoBase: EstadoBancada = {
      esdColocada: true,
      fonteLigada: true,
      pastaTermicaAplicada: true,
      espacadoresInstalados: true,
      instaladas: {
        ponto_placa_mae: 'placa-mae-lga1151',
        ponto_soquete: 'cpu-lga1151',
        ponto_cooler: 'cooler-1151',
        ponto_ram1: 'ram-ddr4',
        ponto_ram2: 'ram-ddr4',
        ponto_fonte: 'fonte-cara-750w',
        ponto_24pinos: 'cabo-24p',
        ponto_eps: 'cabo-eps',
        ponto_hdmi_placa: 'cabo-hdmi',
      },
      passosConcluidos: [],
      violacoesEsd: 0,
      errosOrdem: 0,
      pecasRecusadasCompatibilidade: [],
      dicasUsadas: 0,
      modo: 'guiado',
      postExibido: false,
    };

    const resumo = calcularOrcamentoBancada(estadoBase, catalogoComPrecos, regrasPadrao);
    expect(resumo.dualChannelAtivo).toBe(true);
    expect(resumo.ramTotalGb).toBe(16);
    expect(resumo.totalBrl).toBe(520 + 480 + 90 + 170 + 170 + 640);
    expect(resumo.margemFonteOk).toBe(true);

    // Missão com teto R$ 1.800 bloqueia POST quando fonte cara estoura orçamento (RN-ORC-01)
    const missaoOrcamento: MissaoDefinicao = {
      id: 'M04',
      titulo: 'Orçamento',
      tempoReferenciaSeg: 600,
      orcamentoMaxBrl: 1800,
      estadoInicial: { esdColocada: true, fonteLigada: true, pecasInstaladas: [] },
      passos: [],
    };
    const estoura = executarAcaoBancada(
      { tipo: 'jump_power', ponto: 'ponto_f_panel_power' },
      estadoBase,
      catalogoComPrecos,
      regrasPadrao,
      missaoOrcamento,
    );
    expect(estoura.resultado.permitido).toBe(false);
    expect(estoura.resultado.regraId).toBe('RN-ORC-01');
    expect(estoura.resultado.subcodigo).toBe('orcamento_excedido');

    // Trocando para fonte-500w (total R$ 1.720 <= R$ 1.800) passa no POST
    const dentro = executarAcaoBancada(
      { tipo: 'jump_power', ponto: 'ponto_f_panel_power' },
      { ...estadoBase, instaladas: { ...estadoBase.instaladas, ponto_fonte: 'fonte-500w' } },
      catalogoComPrecos,
      regrasPadrao,
      missaoOrcamento,
    );
    expect(dentro.resultado.permitido).toBe(true);
    expect(dentro.novoEstado.postExibido).toBe(true);
  });

  it('diagnostica EZ Debug LEDs (DRAM/VGA/CPU/OK), assistente guiado e teste térmico (RN-TERM-01)', () => {
    const estadoSemRam: EstadoBancada = {
      esdColocada: true,
      fonteLigada: true,
      pastaTermicaAplicada: false,
      espacadoresInstalados: true,
      instaladas: {
        ponto_placa_mae: 'placa-mae-lga1151',
        ponto_soquete: 'cpu-lga1151',
        ponto_cooler: 'cooler-1151',
        ponto_fonte: 'fonte-500w',
        ponto_24pinos: 'cabo-24p',
        ponto_eps: 'cabo-eps',
        ponto_hdmi_placa: 'cabo-hdmi',
      },
      passosConcluidos: [],
      violacoesEsd: 0,
      errosOrdem: 0,
      pecasRecusadasCompatibilidade: [],
      dicasUsadas: 0,
      modo: 'guiado',
      postExibido: false,
    };

    const tentativaSemRam = executarAcaoBancada(
      { tipo: 'jump_power', ponto: 'ponto_f_panel_power' },
      estadoSemRam,
      catalogoComPrecos,
      regrasPadrao,
    );
    expect(tentativaSemRam.resultado.permitido).toBe(false);
    expect(diagnosticarLedDebug(estadoSemRam, tentativaSemRam.resultado, catalogoComPrecos)).toBe(
      'dram',
    );
    const guiaSemRam = gerarDiagnosticoAssistido(
      estadoSemRam,
      tentativaSemRam.resultado,
      catalogoComPrecos,
    );
    expect(guiaSemRam.ledDebug).toBe('dram');
    expect(guiaSemRam.perguntasTecnicas.length).toBeGreaterThanOrEqual(2);

    // Com RAM instalada, mas sem pasta térmica: POST passa (LED ok), mas Teste Térmico reprova RN-TERM-01
    const estadoSemPasta: EstadoBancada = {
      ...estadoSemRam,
      instaladas: { ...estadoSemRam.instaladas, ponto_ram1: 'ram-ddr4', ponto_ram2: 'ram-ddr4' },
      postExibido: true,
    };
    expect(diagnosticarLedDebug(estadoSemPasta, null, catalogoComPrecos)).toBe('ok');

    const simThrottling = simularTesteEstresseTermico(estadoSemPasta, catalogoComPrecos);
    expect(simThrottling.aprovado).toBe(false);
    expect(simThrottling.throttling).toBe(true);
    expect(simThrottling.temperaturaLoadC).toBeGreaterThanOrEqual(90);

    const estresseFalho = executarAcaoBancada(
      { tipo: 'executar_teste_estresse' },
      estadoSemPasta,
      catalogoComPrecos,
      regrasPadrao,
    );
    expect(estresseFalho.resultado.permitido).toBe(false);
    expect(estresseFalho.resultado.regraId).toBe('RN-TERM-01');
    expect(estresseFalho.resultado.subcodigo).toBe('superaquecimento_throttling');

    // Tentar aplicar pasta com cooler ainda montado é recusado orientando a retirar o cooler
    const pastaComCooler = executarAcaoBancada(
      { tipo: 'aplicar_pasta' },
      estadoSemPasta,
      catalogoComPrecos,
      regrasPadrao,
    );
    expect(pastaComCooler.resultado.permitido).toBe(false);
    expect(pastaComCooler.resultado.subcodigo).toBe('ponto_ocupado');

    // Retira cooler -> aplica pasta -> reinstala cooler -> POST -> Teste Térmico aprovado!
    const semCooler = executarAcaoBancada(
      { tipo: 'retirar', ponto: 'ponto_cooler' },
      { ...estadoSemPasta, fonteLigada: false },
      catalogoComPrecos,
      regrasPadrao,
    ).novoEstado;
    const comPasta = executarAcaoBancada(
      { tipo: 'aplicar_pasta' },
      semCooler,
      catalogoComPrecos,
      regrasPadrao,
    ).novoEstado;
    const comCoolerOk = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'cooler-1151', ponto: 'ponto_soquete' },
      comPasta,
      catalogoComPrecos,
      regrasPadrao,
    ).novoEstado;
    const estresseOk = executarAcaoBancada(
      { tipo: 'executar_teste_estresse' },
      { ...comCoolerOk, fonteLigada: true, postExibido: true },
      catalogoComPrecos,
      regrasPadrao,
    );
    expect(estresseOk.resultado.permitido).toBe(true);
    expect(estresseOk.novoEstado.testeEstresseAprovado).toBe(true);
  });

  it('V4 (Diagnóstico Avançado): valida fluxo de ar 120mm (RN-AIR-01), BIOS Flash USB (RN-DIAG-01), reparo UEFI/LED BOOT (RN-DIAG-02) e processos (RN-DIAG-03)', () => {
    const catalogoV4: Record<string, PecaCatalogo> = {
      ...catalogoComPrecos,
      'fan-120mm': {
        id: 'fan-120mm',
        tipo: 'cooler',
        nome: 'Ventoinha 120mm PWM',
        modelo3d: 'modelos/cooler/fan-120mm.glb',
        pontosDeEncaixe: ['ponto_fan_traseiro'],
        sensivelESD: false,
        consumoW: 3,
        precoBrl: 45,
        descricao: 'Fan exaustão',
        textoAlternativo: 'Ventoinha 120mm',
        atributos: {
          soquetesCompativeis: ['GABINETE_120MM'],
          alturaMm: 25,
          potenciaTermicaW: 35,
          conector: 'SYS_FAN',
        },
      },
      'pendrive-usb': {
        id: 'pendrive-usb',
        tipo: 'armazenamento',
        nome: 'Pendrive USB Técnico',
        modelo3d: 'modelos/armazenamento/pendrive-usb.glb',
        pontosDeEncaixe: ['ponto_usb_traseiro'],
        sensivelESD: false,
        consumoW: 2,
        precoBrl: 35,
        descricao: 'Pendrive USB',
        textoAlternativo: 'Pendrive USB 3.0',
        atributos: { interface: 'USB', capacidadeGB: 32 },
      },
    };

    const missaoV4: MissaoDefinicao = {
      id: 'M13',
      titulo: 'Diagnóstico V4',
      tempoReferenciaSeg: 480,
      estadoInicial: { esdColocada: true, fonteLigada: true, pecasInstaladas: [] },
      passos: [
        {
          id: 'instalar-fan',
          descricao: 'Fan 120mm exaustão',
          preRequisitos: [],
          acaoEsperada: { tipo: 'encaixar', peca: 'fan-120mm', em: 'ponto_fan_traseiro' },
        },
        {
          id: 'flash-bios',
          descricao: 'Flash BIOS USB',
          preRequisitos: [],
          acaoEsperada: {
            tipo: 'atualizar_bios_usb',
            peca: 'pendrive-usb',
            em: 'ponto_usb_traseiro',
          },
        },
        {
          id: 'reparar-boot',
          descricao: 'Reparar Boot UEFI',
          preRequisitos: [],
          acaoEsperada: { tipo: 'reparar_boot_uefi', peca: 'monitor-virtual', em: 'ponto_monitor' },
        },
        {
          id: 'matar-miner',
          descricao: 'Encerrar minerador',
          preRequisitos: ['reparar-boot'],
          acaoEsperada: {
            tipo: 'diagnosticar_servico_sistema',
            peca: 'cripto-miner-oculto',
            em: 'ponto_monitor',
          },
        },
      ],
    };

    let estado: EstadoBancada = {
      esdColocada: true,
      fonteLigada: true,
      pastaTermicaAplicada: true,
      espacadoresInstalados: true,
      instaladas: {
        ponto_gabinete: 'gabinete-atx',
        ponto_placa_mae: 'placa-mae-lga1151',
        ponto_soquete: 'cpu-lga1151',
        ponto_cooler: 'cooler-1151',
        ponto_ram1: 'ram-ddr4',
        ponto_ram2: 'ram-ddr4',
        ponto_fonte: 'fonte-500w',
        ponto_24pinos: 'cabo-24p',
        ponto_eps: 'cabo-eps',
        ponto_hdmi_placa: 'cabo-hdmi',
      },
      passosConcluidos: [],
      violacoesEsd: 0,
      errosOrdem: 0,
      pecasRecusadasCompatibilidade: [],
      dicasUsadas: 0,
      modo: 'guiado',
      postExibido: true,
      biosAtualizada: false,
      bootUefiReparado: false,
      processosEncerrados: [],
    };

    // EZ Debug LED BOOT aceso enquanto reparar_boot_uefi está pendente
    expect(diagnosticarLedDebug(estado, null, catalogoV4, missaoV4)).toBe('boot');

    // RN-AIR-01: recusa fan-120mm invertida (180°) e aceita exaustão (0°) reduzindo carga térmica
    const tempSemFan = simularTesteEstresseTermico(estado, catalogoV4).temperaturaLoadC;
    const fanInvertida = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'fan-120mm', ponto: 'ponto_fan_traseiro', orientacao: 180 },
      estado,
      catalogoV4,
      regrasPadrao,
      missaoV4,
    );
    expect(fanInvertida.resultado.permitido).toBe(false);
    expect(fanInvertida.resultado.regraId).toBe('RN-AIR-01');
    expect(fanInvertida.resultado.subcodigo).toBe('fluxo_ar_invertido');

    const fanOk = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'fan-120mm', ponto: 'ponto_fan_traseiro', orientacao: 0 },
      estado,
      catalogoV4,
      regrasPadrao,
      missaoV4,
    );
    expect(fanOk.resultado.permitido).toBe(true);
    estado = fanOk.novoEstado;
    expect(simularTesteEstresseTermico(estado, catalogoV4).temperaturaLoadC).toBeLessThan(
      tempSemFan,
    );

    // RN-DIAG-01: BIOS Flash exige pendrive conectado e imagem oficial
    const flashSemUsb = executarAcaoBancada(
      {
        tipo: 'atualizar_bios_usb',
        arquivoBios: 'VH3D-LGA1151-v2.4-OFICIAL.bin',
        imagemOficial: true,
        compativelPlaca: true,
      },
      estado,
      catalogoV4,
      regrasPadrao,
      missaoV4,
    );
    expect(flashSemUsb.resultado.permitido).toBe(false);
    expect(flashSemUsb.resultado.subcodigo).toBe('usb_ausente');

    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'pendrive-usb', ponto: 'ponto_usb_traseiro' },
      estado,
      catalogoV4,
      regrasPadrao,
      missaoV4,
    ).novoEstado;

    const flashInvalido = executarAcaoBancada(
      {
        tipo: 'atualizar_bios_usb',
        arquivoBios: 'BIOS-AM4-NAO-VERIFICADA.bin',
        imagemOficial: false,
        compativelPlaca: false,
      },
      estado,
      catalogoV4,
      regrasPadrao,
      missaoV4,
    );
    expect(flashInvalido.resultado.permitido).toBe(false);
    expect(flashInvalido.resultado.subcodigo).toBe('bios_arquivo_invalido');

    const flashOk = executarAcaoBancada(
      {
        tipo: 'atualizar_bios_usb',
        arquivoBios: 'VH3D-LGA1151-v2.4-OFICIAL.bin',
        imagemOficial: true,
        compativelPlaca: true,
      },
      estado,
      catalogoV4,
      regrasPadrao,
      missaoV4,
    );
    expect(flashOk.resultado.permitido).toBe(true);
    estado = flashOk.novoEstado;

    // RN-DIAG-02: Reparo UEFI normaliza EZ Debug LED BOOT -> ok
    const bootOk = executarAcaoBancada(
      { tipo: 'reparar_boot_uefi', particaoEfiSelecionada: '/dev/sda1', reinstalarGrub: true },
      estado,
      catalogoV4,
      regrasPadrao,
      missaoV4,
    );
    expect(bootOk.resultado.permitido).toBe(true);
    estado = bootOk.novoEstado;
    expect(diagnosticarLedDebug(estado, null, catalogoV4, missaoV4)).toBe('ok');

    // RN-DIAG-03: bloqueia encerrar serviço crítico e permite encerrar processo anômalo
    const mataSystemd = executarAcaoBancada(
      {
        tipo: 'diagnosticar_servico_sistema',
        processoId: 'systemd-journald',
        nome: 'systemd-journald',
        criticoSistema: true,
        anomalo: false,
      },
      estado,
      catalogoV4,
      regrasPadrao,
      missaoV4,
    );
    expect(mataSystemd.resultado.permitido).toBe(false);
    expect(mataSystemd.resultado.subcodigo).toBe('servico_critico_sistema');

    const mataMiner = executarAcaoBancada(
      {
        tipo: 'diagnosticar_servico_sistema',
        processoId: 'cripto-miner-oculto',
        nome: 'cripto-miner-oculto',
        criticoSistema: false,
        anomalo: true,
      },
      estado,
      catalogoV4,
      regrasPadrao,
      missaoV4,
    );
    expect(mataMiner.resultado.permitido).toBe(true);
    expect(mataMiner.novoEstado.passosConcluidos).toHaveLength(4);
  });

  it('V5 (Bancada de Reparo): valida Clear CMOS/CR2032 (RN-REP-01), POST Hex (RN-REP-02), MemTest/SMART (RN-REP-03), Laudo (RN-REP-04), Power Breakdown e Sorteio', () => {
    const catalogoV5: Record<string, PecaCatalogo> = {
      ...catalogoComPrecos,
      'bateria-cr2032': {
        id: 'bateria-cr2032',
        tipo: 'ferramenta',
        nome: 'Bateria CR2032 3V Nova',
        modelo3d: 'modelos/placa_mae/bateria-cr2032.glb',
        pontosDeEncaixe: ['ponto_bateria_cmos'],
        sensivelESD: false,
        consumoW: 0,
        precoBrl: 12,
        descricao: 'Bateria CR2032',
        textoAlternativo: 'Bateria CR2032',
        atributos: { funcao: 'bateria_cmos' },
      },
      'ram-ddr4-defeituosa': {
        id: 'ram-ddr4-defeituosa',
        tipo: 'ram',
        nome: 'Memória DDR4 8 GB (Com Falha)',
        modelo3d: 'modelos/ram/ram-ddr4-8gb.glb',
        pontosDeEncaixe: ['ponto_ram1', 'ponto_ram2'],
        sensivelESD: true,
        consumoW: 5,
        precoBrl: 0,
        descricao: 'RAM defeituosa',
        textoAlternativo: 'RAM DDR4 defeituosa',
        atributos: { tipo: 'DDR4', capacidadeGB: 8, frequenciaMhz: 2666 },
      },
      'ssd-sata-defeituoso': {
        id: 'ssd-sata-defeituoso',
        tipo: 'armazenamento',
        nome: 'SSD SATA 480 GB (S.M.A.R.T. Crítico)',
        modelo3d: 'modelos/armazenamento/ssd-sata-480gb.glb',
        pontosDeEncaixe: ['ponto_armazenamento'],
        sensivelESD: true,
        consumoW: 4,
        precoBrl: 0,
        descricao: 'SSD degradado',
        textoAlternativo: 'SSD degradado',
        atributos: { interface: 'SATA', capacidadeGB: 480 },
      },
      'ssd-sata-480gb': {
        id: 'ssd-sata-480gb',
        tipo: 'armazenamento',
        nome: 'SSD SATA 480 GB Saudável',
        modelo3d: 'modelos/armazenamento/ssd-sata-480gb.glb',
        pontosDeEncaixe: ['ponto_armazenamento'],
        sensivelESD: true,
        consumoW: 4,
        precoBrl: 210,
        descricao: 'SSD novo',
        textoAlternativo: 'SSD novo',
        atributos: { interface: 'SATA', capacidadeGB: 480 },
      },
    };

    const missaoBaseV5: MissaoDefinicao = {
      id: 'M14',
      titulo: 'Bancada de Reparo V5',
      tempoReferenciaSeg: 540,
      estadoInicial: {
        esdColocada: true,
        fonteLigada: true,
        pastaTermicaAplicada: true,
        espacadoresInstalados: true,
        cmosCorrompido: true,
        tensaoCmosV: 1.8,
        pecasInstaladas: [
          { pecaId: 'placa-mae-lga1151', ponto: 'ponto_placa_mae' },
          { pecaId: 'cpu-lga1151', ponto: 'ponto_soquete' },
          { pecaId: 'cooler-1151', ponto: 'ponto_cooler' },
          { pecaId: 'ram-ddr4', ponto: 'ponto_ram1' },
          { pecaId: 'ram-ddr4-defeituosa', ponto: 'ponto_ram2' },
          { pecaId: 'ssd-sata-defeituoso', ponto: 'ponto_armazenamento' },
          { pecaId: 'fonte-500w', ponto: 'ponto_fonte' },
          { pecaId: 'cabo-24p', ponto: 'ponto_24pinos' },
          { pecaId: 'cabo-eps', ponto: 'ponto_eps' },
          { pecaId: 'cabo-hdmi', ponto: 'ponto_hdmi_placa' },
        ],
      },
      passos: [],
    };

    let estado = criarEstadoInicial(missaoBaseV5, 'livre');
    // Código POST Hex deve acusar D0 com CMOS corrompido / bateria 1.8V
    expect(obterCodigoPostHex(estado, null, catalogoV5, missaoBaseV5).codigo).toBe('D0');

    // Multímetro mede 1.80 V crítica
    const medicao = executarAcaoBancada(
      { tipo: 'medir_multimetro', alvo: 'bateria_cmos' },
      estado,
      catalogoV5,
      regrasPadrao,
    );
    expect(medicao.resultado.permitido).toBe(true);
    expect(medicao.resultado.mensagem).toContain('1.80 V');
    estado = medicao.novoEstado;

    // Clear CMOS bloqueado com fonte ligada
    const cmosLigada = executarAcaoBancada(
      { tipo: 'executar_clear_cmos' },
      estado,
      catalogoV5,
      regrasPadrao,
    );
    expect(cmosLigada.resultado.permitido).toBe(false);
    expect(cmosLigada.resultado.subcodigo).toBe('clear_cmos_fonte_ligada');

    // Desliga fonte, executa Clear CMOS, troca bateria CR2032 -> liga e conclui POST AA
    estado = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: false },
      estado,
      catalogoV5,
      regrasPadrao,
    ).novoEstado;
    const cmosOk = executarAcaoBancada(
      { tipo: 'executar_clear_cmos' },
      estado,
      catalogoV5,
      regrasPadrao,
    );
    expect(cmosOk.resultado.permitido).toBe(true);
    estado = cmosOk.novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'bateria-cr2032', ponto: 'ponto_bateria_cmos' },
      estado,
      catalogoV5,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: true },
      estado,
      catalogoV5,
      regrasPadrao,
    ).novoEstado;
    const post = executarAcaoBancada({ tipo: 'jump_power' }, estado, catalogoV5, regrasPadrao);
    expect(post.resultado.permitido).toBe(true);
    estado = post.novoEstado;

    // MemTest reprova pente defeituoso em ponto_ram2; após troca aprova
    const memFail = executarAcaoBancada(
      { tipo: 'executar_memtest' },
      estado,
      catalogoV5,
      regrasPadrao,
    );
    expect(memFail.resultado.permitido).toBe(false);
    expect(memFail.resultado.subcodigo).toBe('ram_defeituosa_memtest');

    // S.M.A.R.T. reprova SSD defeituoso; após troca aprova
    const smartFail = executarAcaoBancada(
      { tipo: 'executar_smart' },
      estado,
      catalogoV5,
      regrasPadrao,
    );
    expect(smartFail.resultado.permitido).toBe(false);
    expect(smartFail.resultado.subcodigo).toBe('ssd_falha_smart');

    // Laudo bloqueado enquanto reparo pendente ou texto curto
    const laudoCurto = executarAcaoBancada(
      {
        tipo: 'emitir_laudo_tecnico',
        causaRaiz: 'curto',
        solucaoAplicada: 'ok',
        parecerFinal: 'aprovado_entrega',
      },
      estado,
      catalogoV5,
      regrasPadrao,
    );
    expect(laudoCurto.resultado.subcodigo).toBe('laudo_incompleto');

    const laudoPendente = executarAcaoBancada(
      {
        tipo: 'emitir_laudo_tecnico',
        causaRaiz: 'RAM e SSD defeituosos detectados na bancada',
        solucaoAplicada: 'Aguardando troca física na bancada',
        parecerFinal: 'aprovado_entrega',
      },
      estado,
      catalogoV5,
      regrasPadrao,
    );
    expect(laudoPendente.resultado.subcodigo).toBe('reparo_pendente_laudo');

    // Troca RAM defeituosa e SSD degradado -> aprova MemTest, S.M.A.R.T., POST AA e Laudo Técnico
    estado = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: false },
      estado,
      catalogoV5,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'retirar', ponto: 'ponto_ram2' },
      estado,
      catalogoV5,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'ram-ddr4', ponto: 'ponto_ram2' },
      estado,
      catalogoV5,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'retirar', ponto: 'ponto_armazenamento' },
      estado,
      catalogoV5,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'ssd-sata-480gb', ponto: 'ponto_armazenamento' },
      estado,
      catalogoV5,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'alternar_fonte', ligada: true },
      estado,
      catalogoV5,
      regrasPadrao,
    ).novoEstado;
    estado = executarAcaoBancada(
      { tipo: 'jump_power' },
      estado,
      catalogoV5,
      regrasPadrao,
    ).novoEstado;

    expect(obterCodigoPostHex(estado, null, catalogoV5, missaoBaseV5).codigo).toBe('AA');
    expect(
      executarAcaoBancada({ tipo: 'executar_memtest' }, estado, catalogoV5, regrasPadrao).resultado
        .permitido,
    ).toBe(true);
    expect(
      executarAcaoBancada({ tipo: 'executar_smart' }, estado, catalogoV5, regrasPadrao).resultado
        .permitido,
    ).toBe(true);
    const laudoOk = executarAcaoBancada(
      {
        tipo: 'emitir_laudo_tecnico',
        causaRaiz:
          'Bateria CMOS descarregada (1,8V), módulo RAM slot 2 com falhas e SSD S.M.A.R.T. 14%.',
        solucaoAplicada:
          'Executado Clear CMOS, trocada bateria CR2032, substituídos pente DDR4 e SSD 480 GB.',
        parecerFinal: 'aprovado_entrega',
      },
      estado,
      catalogoV5,
      regrasPadrao,
    );
    expect(laudoOk.resultado.permitido).toBe(true);
    expect(laudoOk.novoEstado.laudoEmitido).toBe(true);

    // Power Breakdown e Sorteio de defeitos (todos os 4 cenários)
    const breakdown = calcularDetalhamentoEnergia(estado, catalogoV5);
    expect(breakdown.length).toBeGreaterThanOrEqual(4);
    expect(breakdown[0]?.consumoW).toBeGreaterThanOrEqual(breakdown[1]?.consumoW ?? 0);

    const med12v = executarAcaoBancada(
      { tipo: 'medir_multimetro', alvo: 'fonte_12v' },
      estado,
      catalogoV5,
      regrasPadrao,
    );
    expect(med12v.resultado.permitido).toBe(true);
    expect(med12v.resultado.mensagem).toContain('12.04 V');

    // Clear CMOS sem ESD bloqueado por RN-11
    const cmosSemEsd = executarAcaoBancada(
      { tipo: 'executar_clear_cmos' },
      { ...estado, fonteLigada: false, esdColocada: false },
      catalogoV5,
      regrasPadrao,
    );
    expect(cmosSemEsd.resultado.subcodigo).toBe('sem_pulseira_esd');

    // Diagnóstico assistido e códigos POST Hex para falhas de bancada
    expect(
      gerarDiagnosticoAssistido(
        criarEstadoInicial(missaoBaseV5, 'livre'),
        null,
        catalogoV5,
        missaoBaseV5,
      ).causaRaizResumo,
    ).toContain('RN-REP-01');
    expect(
      gerarDiagnosticoAssistido(
        { ...estado, cmosCorrompido: false, tensaoCmosV: 1.8 },
        null,
        catalogoV5,
        missaoBaseV5,
      ).causaRaizResumo,
    ).toContain('RN-REP-01');
    expect(
      gerarDiagnosticoAssistido(
        {
          ...estado,
          instaladas: { ...estado.instaladas, ponto_ram2: 'ram-ddr4-defeituosa' },
        },
        null,
        catalogoV5,
      ).causaRaizResumo,
    ).toContain('RN-REP-03');
    expect(
      gerarDiagnosticoAssistido(
        {
          ...estado,
          instaladas: { ...estado.instaladas, ponto_armazenamento: 'ssd-sata-defeituoso' },
        },
        null,
        catalogoV5,
      ).causaRaizResumo,
    ).toContain('RN-REP-03');

    expect(obterCodigoPostHex({ ...estado, fonteLigada: false }, null, catalogoV5).codigo).toBe(
      '--',
    );
    expect(
      obterCodigoPostHex(
        { ...estado, instaladas: { ...estado.instaladas, ponto_ram2: 'ram-ddr4-defeituosa' } },
        null,
        catalogoV5,
      ).codigo,
    ).toBe('C1');
    expect(
      obterCodigoPostHex(
        {
          ...estado,
          instaladas: { ...estado.instaladas, ponto_armazenamento: 'ssd-sata-defeituoso' },
        },
        null,
        catalogoV5,
      ).codigo,
    ).toBe('B4');

    // Folga física de comprimento de GPU no gabinete (RN-04)
    const catalogoGpuLonga: Record<string, PecaCatalogo> = {
      ...catalogoV5,
      'gab-mini': {
        id: 'gab-mini',
        tipo: 'gabinete',
        nome: 'Gabinete Compacto',
        modelo3d: 'modelos/gabinete/gabinete-atx.glb',
        pontosDeEncaixe: ['ponto_gabinete'],
        sensivelESD: false,
        consumoW: 0,
        descricao: 'Gabinete compacto',
        textoAlternativo: 'Gabinete compacto',
        atributos: {
          formatosAceitos: ['ATX'],
          alturaMaxCoolerMm: 160,
          comprimentoMaxGpuMm: 220,
        },
      },
      'gpu-300mm': {
        id: 'gpu-300mm',
        tipo: 'gpu',
        nome: 'GPU Triple-Fan 300mm',
        modelo3d: 'modelos/gpu/gpu-gtx-pcie.glb',
        pontosDeEncaixe: ['ponto_pcie1'],
        sensivelESD: true,
        consumoW: 180,
        descricao: 'GPU longa',
        textoAlternativo: 'GPU longa',
        atributos: { exigeEnergiaPcie: true, slot: 'PCIe_x16', comprimentoMm: 300 },
      },
    };
    const gpuLongaRes = executarAcaoBancada(
      { tipo: 'encaixar', pecaId: 'gpu-300mm', ponto: 'ponto_pcie1' },
      {
        ...estado,
        fonteLigada: false,
        instaladas: { ...estado.instaladas, ponto_gabinete: 'gab-mini' },
      },
      catalogoGpuLonga,
      regrasPadrao,
    );
    expect(gpuLongaRes.resultado.permitido).toBe(false);
    expect(gpuLongaRes.resultado.subcodigo).toBe('comprimento_gpu_excedido');

    // Todos os 4 defeitos sorteáveis
    const sortEps = aplicarDefeitoSorteado(missaoBaseV5, 'sem_eps');
    expect(sortEps.passos.some((p) => p.id === 'corrigir-eps')).toBe(true);

    const sortCmos = aplicarDefeitoSorteado(missaoBaseV5, 'cmos_fraca');
    expect(sortCmos.estadoInicial.cmosCorrompido).toBe(true);
    expect(sortCmos.estadoInicial.tensaoCmosV).toBe(1.8);
    expect(sortCmos.passos.some((p) => p.acaoEsperada.tipo === 'emitir_laudo_tecnico')).toBe(true);

    const sortRam = aplicarDefeitoSorteado(missaoBaseV5, 'ram_defeituosa');
    expect(
      sortRam.estadoInicial.pecasInstaladas.some((p) => p.pecaId === 'ram-ddr4-defeituosa'),
    ).toBe(true);

    const sortSsd = aplicarDefeitoSorteado(missaoBaseV5, 'ssd_smart');
    expect(
      sortSsd.estadoInicial.pecasInstaladas.some((p) => p.pecaId === 'ssd-sata-defeituoso'),
    ).toBe(true);
  });
});
