/* =====================================================================
   DPDORE — Registo do service worker (instalação e uso sem rede)
   Só actua em http(s). Abrindo index.html directamente do disco (file://),
   a aplicação funciona normalmente, mas não pode ser «instalada».
   ===================================================================== */
'use strict';

(() => {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;

  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('sw.js');
      // Quando existe uma versão nova, avisa o utilizador (a página actual continua a funcionar).
      reg.addEventListener('updatefound', () => {
        const sw = reg.installing;
        sw?.addEventListener('statechange', () => {
          if (sw.state === 'installed' && navigator.serviceWorker.controller && typeof UI !== 'undefined') {
            UI.toast('Há uma nova versão do DPDORE. Feche e volte a abrir a aplicação para a usar.', 'ok', 9000);
          }
        });
      });
    } catch (err) {
      console.warn('DPDORE: não foi possível registar o service worker.', err);
    }
  });
})();
