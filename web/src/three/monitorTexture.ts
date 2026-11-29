import * as THREE from 'three';

/**
 * Gera a textura dinâmica de 512x320 px para o nó `tela` do monitor-virtual.glb (D-07).
 * Usa `flipY = false` para respeitar a convenção UV glTF 2.0 (V=0 topo, V=1 base) exportada pelo mak3d.
 */
export function createMonitorScreenTexture(
  postAtivo: boolean,
  statusMensagem: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (!postAtivo) {
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, 512, 320);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.strokeRect(20, 20, 472, 280);
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('MONITOR DE BANCADA', 256, 138);
      ctx.fillStyle = '#64748b';
      ctx.font = '15px monospace';
      ctx.fillText(statusMensagem || 'Sem sinal de vídeo (aguardando POST)', 256, 174);
    } else {
      const ehKubuntu = statusMensagem.startsWith('SO INSTALADO:');
      const ehApps = statusMensagem.startsWith('APPS OFICIAIS:');
      const ehV3Seguranca = statusMensagem.startsWith('SISTEMA PROTEGIDO:');
      const ehV3Drivers = statusMensagem.startsWith('DRIVERS OFICIAIS:');
      const ehV3Bios = statusMensagem.startsWith('BIOS AVANÇADA:');
      const ehEstresseOk = statusMensagem.startsWith('ESTRESSE OK:');
      const ehBiosFlash = statusMensagem.startsWith('BIOS FLASH OK:');
      const ehBootOk = statusMensagem.startsWith('UEFI REPARADO:');
      const ehLaudoOk = statusMensagem.startsWith('LAUDO EMITIDO:');
      const ehBancadaOk = statusMensagem.startsWith('BANCADA OK:');
      const ehVerde =
        ehKubuntu ||
        ehApps ||
        ehV3Seguranca ||
        ehV3Drivers ||
        ehV3Bios ||
        ehEstresseOk ||
        ehBiosFlash ||
        ehBootOk ||
        ehLaudoOk ||
        ehBancadaOk;
      ctx.fillStyle = ehVerde ? '#06201a' : '#071426';
      ctx.fillRect(0, 0, 512, 320);
      ctx.fillStyle = ehVerde ? '#10b981' : '#38bdf8';
      ctx.fillRect(0, 0, 512, 42);
      ctx.fillStyle = '#06101f';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(
        ehKubuntu
          ? 'KUBUNTU 26.04 LTS — UEFI GPT'
          : ehApps
            ? 'CENTRAL DE SOFTWARE — VERIFICADO'
            : ehLaudoOk
              ? 'LAUDO TÉCNICO EMITIDO — POST AA'
              : ehBancadaOk
                ? 'MEMTEST & S.M.A.R.T. — APROVADO'
                : ehEstresseOk
                  ? 'TESTE TÉRMICO & BENCHMARK — OK'
                  : ehBiosFlash
                    ? 'UEFI BIOS FLASH v2.4 — ATUALIZADO'
                    : ehBootOk
                      ? 'GRUB UEFI RESTAURADO — KUBUNTU OK'
                      : ehV3Seguranca
                        ? 'SEGURANÇA E HARDENING — OK'
                        : ehV3Drivers
                          ? 'GERENCIADOR DE DRIVERS 64-BIT'
                          : ehV3Bios
                            ? 'UEFI AVANÇADO — OTIMIZADO'
                            : 'VIRTUHAR3D BIOS POST v1.0',
        18,
        27,
      );

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '14px monospace';
      const linhas = ehKubuntu
        ? [
            'Kernel : Linux 6.x LTS x86_64 [OK]',
            'Boot   : UEFI GPT /dev/sda1 (EFI 512M) [OK]',
            'Root   : /dev/sda2 ext4 mounted [OK]',
            'Backup : Documentos_Escola preservado [OK]',
            'User   : Conta técnica configurada [OK]',
            '',
            statusMensagem,
            'Sistema pronto para uso no laboratório.',
          ]
        : ehLaudoOk
          ? [
              'POST   : Código Hexadecimal AA [OK]',
              'CMOS   : Bateria CR2032 3,0V Nominal [OK]',
              'Bench  : MemTest & S.M.A.R.T. validados [OK]',
              'Laudo  : Assinado e registrado na OS [OK]',
              '',
              statusMensagem,
              'Equipamento aprovado para entrega ao cliente.',
            ]
          : ehBancadaOk
            ? [
                'MemTest: 0 erros em todos os slots [OK]',
                'SMART  : Saúde 99% · 0 setores realocados [OK]',
                'POST   : Código Hexadecimal AA [OK]',
                '',
                statusMensagem,
                'Prossiga para emissão do Laudo Técnico.',
              ]
            : ehApps
              ? [
                  'System : Kubuntu 26.04 LTS [OK]',
                  'Status : Repositório oficial verificado [OK]',
                  'Policy : Licenças livres / regulares [OK]',
                  'Clean  : Adware removido [OK]',
                  '',
                  statusMensagem,
                  'Estação pronta para entrega à secretaria.',
                ]
              : ehEstresseOk
                ? [
                    'CPU Load : 100% Estabilizada (< 85 C) [OK]',
                    'Thermal  : Sem Thermal Throttling [OK]',
                    'Cooling  : Pasta térmica + PWM OK [OK]',
                    'DebugLED : CPU/DRAM/VGA/BOOT OK [OK]',
                    '',
                    statusMensagem,
                    'Estação aprovada na Oficina de Reparos.',
                  ]
                : ehBiosFlash
                  ? [
                      'ROM    : VH3D-LGA1151-v2.4-OFICIAL [OK]',
                      'USB    : Pendrive Técnico Verificado [OK]',
                      'Check  : Assinatura SHA-256 válida [OK]',
                      '',
                      statusMensagem,
                      'Execute o Teste Térmico para concluir.',
                    ]
                  : ehBootOk
                    ? [
                        'EFI    : /dev/sda1 FAT32 GRUB UEFI [OK]',
                        'LED    : EZ Debug BOOT normalizado [OK]',
                        'OS     : Kubuntu 26.04 LTS ativo [OK]',
                        '',
                        statusMensagem,
                        'Verifique processos no Diagnóstico de Software.',
                      ]
                    : ehV3Seguranca
                      ? [
                          'Conta  : aluno.lab -> Usuário Padrão [OK]',
                          'Net    : Firewall UFW Ativo [OK]',
                          'Patch  : Atualizações Automáticas ON [OK]',
                          'Policy : Menor Privilégio aplicado [OK]',
                          '',
                          statusMensagem,
                          'Estação configurada e protegida.',
                        ]
                      : ehV3Drivers
                        ? [
                            'Arch   : Linux x86_64 (64-bit) [OK]',
                            'Origin : Repositório Oficial Assinado [OK]',
                            'Bus    : Chipset + PCIe configurados [OK]',
                            '',
                            statusMensagem,
                            'Prossiga para Permissões e Segurança.',
                          ]
                        : ehV3Bios
                          ? [
                              'SATA   : Modo AHCI (NCQ + TRIM) [OK]',
                              'CPU    : Intel VT-x Virtualização [OK]',
                              'Memory : Perfil XMP DDR4-2666 MHz [OK]',
                              'Boot   : UEFI Secure Boot Ativo [OK]',
                              '',
                              statusMensagem,
                              'Firmware UEFI pronto para o laboratório.',
                            ]
                          : [
                              'Board : VH3D-LGA1151 (ATX / DDR4)',
                              'CPU   : Core i3-8100 @ 3.60 GHz [OK]',
                              'Fan   : CPU_FAN 1480 RPM [OK]',
                              'RAM   : 16384 MB DDR4-2666 Dual-Channel [OK]',
                              'Power : Fonte 500W Nominal (+20% Margem) [OK]',
                              '',
                              'POST Concluído sem erros.',
                              'Pressione DEL para BIOS ou conclua a missão.',
                            ];
      linhas.forEach((linha, idx) => {
        ctx.fillStyle = linha.includes('[OK]') ? '#4ade80' : '#e2e8f0';
        ctx.fillText(linha, 20, 78 + idx * 28);
      });
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 4;
  tex.userData = { ownedByInstance: true };
  return tex;
}
