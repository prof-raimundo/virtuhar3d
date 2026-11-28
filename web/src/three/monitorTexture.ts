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
      ctx.fillStyle = ehKubuntu || ehApps ? '#06201a' : '#071426';
      ctx.fillRect(0, 0, 512, 320);
      ctx.fillStyle = ehKubuntu || ehApps ? '#10b981' : '#38bdf8';
      ctx.fillRect(0, 0, 512, 42);
      ctx.fillStyle = '#06101f';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(
        ehKubuntu
          ? 'KUBUNTU 26.04 LTS — UEFI GPT'
          : ehApps
            ? 'CENTRAL DE SOFTWARE — VERIFICADO'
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
