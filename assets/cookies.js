/* Згода на cookie через Customer Privacy API: вибір зберігає й застосовує Shopify */
(() => {
  const banner = document.querySelector('[data-cookies]');
  const dialog = document.getElementById('dlg-cookies');
  const form = document.querySelector('[data-cookie-form]');
  if (!banner || !window.Shopify?.loadFeatures) return;

  window.Shopify.loadFeatures([{ name: 'consent-tracking-api', version: '0.1' }], (error) => {
    if (error) {
      console.error('Customer Privacy API не завантажився', error);
      return;
    }
    const api = window.Shopify.customerPrivacy;
    banner.hidden = !api.shouldShowBanner();
    const saved = api.currentVisitorConsent();
    form.elements.analytics.checked = saved.analytics === 'yes';
    form.elements.marketing.checked = saved.marketing === 'yes';

    const save = (analytics, marketing) => {
      api.setTrackingConsent({ analytics, marketing, preferences: true, sale_of_data: marketing }, (problem) => {
        if (problem?.error) {
          console.error('Вибір cookie не збережено', problem.error);
          return;
        }
        form.elements.analytics.checked = analytics;
        form.elements.marketing.checked = marketing;
        banner.hidden = true;
        dialog.close();
      });
    };
    document.addEventListener('click', (event) => {
      const button = event.target.closest('[data-consent]');
      if (button) save(button.dataset.consent === 'all', button.dataset.consent === 'all');
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      save(form.elements.analytics.checked, form.elements.marketing.checked);
    });
  });
})();
