/* ═══════════════════════════════════════════════════════════════
   NGO Accounting Suite — Analytics Module
   ═══════════════════════════════════════════════════════════════ */

const AnalyticsModule = window.AnalyticsModule = (() => {
    let container;
    let currentPeriod = 6; // months

    async function render() {
        container = document.getElementById('view-analytics');
        if (!container) return;

        let html = `
            <div class="section-header">
                <div>
                    <h2 class="section-title">Advanced Analytics</h2>
                    <p class="section-description">Deep insights into organizational performance.</p>
                </div>
            </div>

            <div class="chart-period-selector mb-lg" id="analytics-period">
                <button class="chart-period-btn ${currentPeriod === 3 ? 'active' : ''}" data-period="3">3M</button>
                <button class="chart-period-btn ${currentPeriod === 6 ? 'active' : ''}" data-period="6">6M</button>
                <button class="chart-period-btn ${currentPeriod === 12 ? 'active' : ''}" data-period="12">1Y</button>
            </div>

            <div class="card mb-lg">
                <div class="card-header">
                    <h3 class="card-title">Trend Analysis & Forecast</h3>
                </div>
                <div class="chart-container chart-lg">
                    <canvas id="trendChart"></canvas>
                </div>
            </div>

            <div class="grid-2 gap-lg mb-lg">
                <div class="card">
                    <div class="card-header">
                        <h3 class="card-title">Top Expense Categories</h3>
                    </div>
                    <div class="chart-container">
                        <canvas id="expenseBarChart"></canvas>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <h3 class="card-title">Expense Distribution</h3>
                    </div>
                    <div class="chart-container">
                        <canvas id="expensePieChart"></canvas>
                    </div>
                </div>
            </div>
            
            <div class="grid-2 gap-lg">
                <div class="card">
                    <div class="card-header">
                        <h3 class="card-title">Month-over-Month Growth</h3>
                    </div>
                    <div class="table-wrapper">
                        <table class="data-table" id="mom-table">
                            <thead>
                                <tr>
                                    <th>Month</th>
                                    <th class="text-right">Income</th>
                                    <th class="text-right">Growth</th>
                                </tr>
                            </thead>
                            <tbody>
                                <!-- Rendered dynamically -->
                            </tbody>
                        </table>
                    </div>
                </div>
                
                <div class="card">
                    <div class="card-header">
                        <h3 class="card-title">Top Donors</h3>
                    </div>
                    <div class="table-wrapper">
                        <table class="data-table" id="donor-table">
                            <thead>
                                <tr>
                                    <th>Donor Name</th>
                                    <th class="text-right">Total Contrib.</th>
                                    <th class="text-right">Freq.</th>
                                </tr>
                            </thead>
                            <tbody>
                                <!-- Rendered dynamically -->
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;

        container.innerHTML = html;
        bindEvents();
        
        setTimeout(() => loadData(currentPeriod), 50);
    }

    function bindEvents() {
        document.getElementById('analytics-period').addEventListener('click', (e) => {
            if (e.target.classList.contains('chart-period-btn')) {
                document.querySelectorAll('#analytics-period .chart-period-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                currentPeriod = parseInt(e.target.getAttribute('data-period'));
                loadData(currentPeriod);
            }
        });
    }

    async function loadData(months) {
        // Clear old charts
        Utils.destroyChart('trendChart');
        Utils.destroyChart('expenseBarChart');
        Utils.destroyChart('expensePieChart');
        
        const incData = await DB.getMonthlyData('income', months);
        const expData = await DB.getMonthlyData('expenses', months);
        const expenseBreakdown = await DB.getCategoryBreakdown('expenses', 'category');
        
        renderTrendChart(incData, expData);
        renderExpenseCharts(expenseBreakdown);
        
        renderMoM(incData);
        
        const allInc = await DB.getAllRecords('income');
        renderTopDonors(allInc);
    }
    
    function renderTrendChart(incData, expData) {
        const ctx = document.getElementById('trendChart');
        if (!ctx) return;
        
        const monthsMap = {};
        incData.forEach(d => monthsMap[d.month] = { income: d.total, expense: 0 });
        expData.forEach(d => {
            if (!monthsMap[d.month]) monthsMap[d.month] = { income: 0, expense: 0 };
            monthsMap[d.month].expense = d.total;
        });

        const sortedMonths = Object.keys(monthsMap).sort();
        let labels = sortedMonths.map(m => Utils.getMonthLabel(m));
        const incomeTotals = sortedMonths.map(m => monthsMap[m].income);
        const expenseTotals = sortedMonths.map(m => monthsMap[m].expense);
        const netTotals = sortedMonths.map(m => monthsMap[m].income - monthsMap[m].expense);

        // Simple forecast: avg of last 3 months
        if (incomeTotals.length >= 3) {
            const avgInc = incomeTotals.slice(-3).reduce((a,b)=>a+b,0)/3;
            const avgExp = expenseTotals.slice(-3).reduce((a,b)=>a+b,0)/3;
            labels.push('Forecast (Next M)');
            incomeTotals.push(avgInc);
            expenseTotals.push(avgExp);
            netTotals.push(avgInc - avgExp);
        }

        const config = Utils.getChartDefaults();
        const chart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'Income',
                        data: incomeTotals,
                        borderColor: '#10B981',
                        backgroundColor: '#10B981',
                        tension: 0.3,
                        borderDash: (ctx) => ctx.dataIndex === incomeTotals.length - 1 ? [5, 5] : []
                    },
                    {
                        label: 'Expenses',
                        data: expenseTotals,
                        borderColor: '#EF4444',
                        backgroundColor: '#EF4444',
                        tension: 0.3,
                        borderDash: (ctx) => ctx.dataIndex === expenseTotals.length - 1 ? [5, 5] : []
                    },
                    {
                        label: 'Net Balance',
                        data: netTotals,
                        borderColor: 'var(--color-primary)',
                        backgroundColor: 'var(--color-primary)',
                        tension: 0.3,
                        borderDash: (ctx) => ctx.dataIndex === netTotals.length - 1 ? [5, 5] : []
                    }
                ]
            },
            options: {
                ...config,
                plugins: { ...config.plugins }
            }
        });
        Utils.registerChart('trendChart', chart);
    }
    
    function renderExpenseCharts(breakdown) {
        const sorted = [...breakdown].sort((a,b) => b.total - a.total).slice(0, 8);
        const labels = sorted.map(d => d.category);
        const data = sorted.map(d => d.total);
        const config = Utils.getChartDefaults();
        
        // Bar
        const barCtx = document.getElementById('expenseBarChart');
        if (barCtx && labels.length > 0) {
            const barChart = new Chart(barCtx, {
                type: 'bar',
                data: {
                    labels,
                    datasets: [{
                        label: 'Expenses',
                        data,
                        backgroundColor: Utils.chartColors.categorical
                    }]
                },
                options: {
                    ...config,
                    indexAxis: 'y',
                    plugins: { legend: { display: false } }
                }
            });
            Utils.registerChart('expenseBarChart', barChart);
        }
        
        // Pie
        const pieCtx = document.getElementById('expensePieChart');
        if (pieCtx && labels.length > 0) {
            const pieChart = new Chart(pieCtx, {
                type: 'doughnut',
                data: {
                    labels,
                    datasets: [{
                        data,
                        backgroundColor: Utils.chartColors.categorical,
                        borderWidth: 0
                    }]
                },
                options: {
                    ...config,
                    plugins: {
                        legend: { position: 'right', labels: { boxWidth: 8, font: { size: 10 } } }
                    },
                    scales: { x: { display: false }, y: { display: false } }
                }
            });
            Utils.registerChart('expensePieChart', pieChart);
        }
    }
    
    function renderMoM(incData) {
        const tbody = document.querySelector('#mom-table tbody');
        if (!tbody) return;
        
        let html = '';
        const sorted = [...incData].sort((a,b) => a.month.localeCompare(b.month));
        
        for(let i = sorted.length - 1; i >= 0; i--) {
            const curr = sorted[i];
            const prev = i > 0 ? sorted[i-1] : null;
            
            let growth = '-';
            let gClass = 'text-muted';
            if (prev && prev.total > 0) {
                const pct = ((curr.total - prev.total) / prev.total) * 100;
                growth = (pct > 0 ? '+' : '') + pct.toFixed(1) + '%';
                gClass = pct >= 0 ? 'text-success' : 'text-danger';
            }
            
            html += `
                <tr>
                    <td><strong>${Utils.getMonthLabel(curr.month)}</strong></td>
                    <td class="text-right font-mono">${Utils.formatCurrency(curr.total)}</td>
                    <td class="text-right font-mono ${gClass}">${growth}</td>
                </tr>
            `;
        }
        
        if (html === '') html = '<tr><td colspan="3" class="text-center">No data</td></tr>';
        tbody.innerHTML = html;
    }
    
    function renderTopDonors(allInc) {
        const tbody = document.querySelector('#donor-table tbody');
        if (!tbody) return;
        
        const donors = {};
        allInc.forEach(r => {
            if (!donors[r.donorName]) donors[r.donorName] = { total: 0, count: 0 };
            donors[r.donorName].total += Number(r.amount);
            donors[r.donorName].count++;
        });
        
        const sorted = Object.entries(donors).sort((a,b) => b[1].total - a[1].total).slice(0, 5);
        
        let html = '';
        sorted.forEach(([name, data]) => {
            html += `
                <tr>
                    <td class="truncate" style="max-width:150px" title="${Utils.escapeHtml(name)}"><strong>${Utils.escapeHtml(name)}</strong></td>
                    <td class="text-right font-mono text-success">${Utils.formatCurrency(data.total)}</td>
                    <td class="text-right">${data.count}</td>
                </tr>
            `;
        });
        
        if (html === '') html = '<tr><td colspan="3" class="text-center">No data</td></tr>';
        tbody.innerHTML = html;
    }

    return { render };
})();

App.registerModule('analytics', AnalyticsModule);
