const DashCharts = (function () {
    function createLine(id, metaAltura, series) {
        const ctx = document.getElementById(id);
        if (!ctx) return null;
        const datasets = series.map(s => ({
            label: s.insumo,
            data: s.pontos.map(p => ({ x: p.diaCiclo, y: p.altura })),
            borderColor: randomColor(s.insumo),
            tension: 0.15,
            fill: false,
            borderDash: s.insumo.toLowerCase().includes('controle') ? [6, 6] : []
        }));

        const config = {
            type: 'line',
            data: { datasets },
            options: {
                parsing: false,
                scales: {
                    x: { type: 'linear', title: { display: true, text: 'Dia do ciclo' }, ticks: { stepSize: 1 } },
                    y: { title: { display: true, text: 'Altura (cm)' } }
                },
                plugins: {
                    legend: { position: 'top' },
                    tooltip: { callbacks: { label: ctx => `${ctx.dataset.label}: ${ctx.parsed.y} cm` } }
                }
            }
        };
        const chart = new Chart(ctx, config);
        // linha da meta
        if (metaAltura) {
            chart.options.plugins.annotation = chart.options.plugins.annotation || {};
        }
        return chart;
    }

    function createBar(id, labels, values) {
        const ctx = document.getElementById(id);
        if (!ctx) return null;
        return new Chart(ctx, { type: 'bar', data: { labels, datasets: [{ label: 'Altura média', data: values, backgroundColor: labels.map(() => '#07B875') }] }, options: { maintainAspectRatio: false, scales: { y: { beginAtZero: true, title: { display: true, text: 'Altura (cm)' } } } } });
    }

    function randomColor(seed) {
        // deterministic-ish color by string
        let h = 0; for (let i = 0; i < seed.length; i++) h = (h << 5) - h + seed.charCodeAt(i);
        const hue = Math.abs(h) % 360; return `hsl(${hue} 60% 40%)`;
    }

    return { createLine, createBar };
})();

window.DashCharts = DashCharts;
