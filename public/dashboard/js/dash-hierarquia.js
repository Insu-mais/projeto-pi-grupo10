// Troca a camada de leitura sem alterar o cálculo nem os dados do painel.
(() => {
  function activate(button, attr) {
    const group = [...document.querySelectorAll(`button[data-${attr}]`)];
    for (const b of group) {
      const active = b === button;
      b.setAttribute('aria-pressed', String(active));
      document.getElementById(b.dataset[attr]).hidden = !active;
    }
    if (attr === 'chart') requestAnimationFrame(() => {
      const canvas = document.getElementById(button.dataset.chart).querySelector('canvas');
      if (typeof Chart !== 'undefined') Chart.getChart(canvas)?.resize();
    });
  }
  for (const attr of ['chart','info']) {
    document.querySelectorAll(`button[data-${attr}]`).forEach(b => b.addEventListener('click', () => activate(b, attr)));
  }
  document.getElementById('kpi-alertas-contexto').addEventListener('click', () => { const detalhes = document.getElementById('acompanhamento-expandivel'); if (detalhes) detalhes.open = true; activate(document.querySelector('[data-info="visao-alertas"]'),'info'); if (detalhes) detalhes.scrollIntoView({block:'nearest',behavior:'auto'}); });
})();
