/* ═══════════════════════════════════════════════════════════════
   NGO Accounting Suite — Dashboard Module
   ═══════════════════════════════════════════════════════════════ */

const DashboardModule = window.DashboardModule = (() => {
    let container;

    async function render() {
        container = document.getElementById('view-dashboard');
        
        // Fetch data
        const stats = await DB.getStats();
        const monthlyData = await DB.getMonthlyData('income', 12);
        const monthlyExpenses = await DB.getMonthlyData('expenses', 12);
        const expenseBreakdown = await DB.getCategoryBreakdown('expenses', 'category');
        const incomeBreakdown = await DB.getCategoryBreakdown('income', 'source');
        
        // Fetch recent transactions (combine income and expenses)
        const recentIncome = await DB.getAllRecords('income');
        const recentExpenses = await DB.getAllRecords('expenses');
        
        const combinedTransactions = [
            ...recentIncome.map(r => ({ ...r, _type: 'Income', _party: r.donorName, _badge: 'badge-success' })),
            ...recentExpenses.map(r => ({ ...r, _type: 'Expense', _party: r.vendorName, _badge: 'badge-danger' }))
        ];
        
        combinedTransactions.sort((a, b) => new Date(b.date) - new Date(a.date));
        const recentTrans = combinedTransactions.slice(0, 10);
        
        // Alerts
        const issues = await DB.runIntegrityCheck();

        const html = `
            <div class="section-header">
                <div>
                    <h2 class="section-title">Dashboard</h2>
                    <p class="section-description">Overview of your NGO's financial health.</p>
                </div>
                <div class="section-actions">
                    <button class="btn btn-primary" onclick="App.navigate('income')">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg> Add Income
                    </button>
                    <button class="btn btn-secondary" onclick="App.navigate('expenses')">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg> Add Expense
                    </button>
                </div>
            </div>

            <!-- KPIs -->
            <div class="kpi-grid">
                <div class="kpi-card" style="--kpi-color: var(--color-success)">
                    <div class="kpi-label">Total Income</div>
                    <div class="kpi-value text-success">${Utils.formatCurrency(stats.totalIncome)}</div>
                    <div class="kpi-change positive">↑ ${stats.incomeCount} records</div>
                </div>
                <div class="kpi-card" style="--kpi-color: var(--color-danger)">
                    <div class="kpi-label">Total Expenses</div>
                    <div class="kpi-value text-danger">${Utils.formatCurrency(stats.totalExpenses)}</div>
                    <div class="kpi-change negative">↓ ${stats.expenseCount} records</div>
                </div>
                <div class="kpi-card" style="--kpi-color: var(--color-primary-light)">
                    <div class="kpi-label">Net Balance</div>
                    <div class="kpi-value">${Utils.formatCurrency(stats.netBalance)}</div>
                </div>
                <div class="kpi-card" style="--kpi-color: var(--color-secondary)">
                    <div class="kpi-label">Fund Balance</div>
                    <div class="kpi-value text-warning">${Utils.formatCurrency(stats.netBalance + stats.totalAssetValue)}</div>
                </div>
                <div class="kpi-card" style="--kpi-color: var(--color-info)">
                    <div class="kpi-label">Total Assets</div>
                    <div class="kpi-value text-info">${Utils.formatCurrency(stats.totalAssetValue)}</div>
                    <div class="kpi-change positive">${stats.assetCount} assets</div>
                </div>
                <div class="kpi-card" style="--kpi-color: #8B5CF6">
                    <div class="kpi-label">Total Transactions</div>
                    <div class="kpi-value">${Utils.formatNumber(stats.incomeCount + stats.expenseCount + stats.purchaseCount + stats.saleCount)}</div>
                </div>
            </div>

            <!-- Charts -->
            <div class="charts-grid">
                <div class="card full-width">
                    <div class="chart-header">
                        <h3 class="chart-title">Cash Flow (Last 12 Months)</h3>
                    </div>
                    <div class="chart-container chart-lg">
                        <canvas id="cashFlowChart"></canvas>
                    </div>
                </div>
                <div class="card">
                    <div class="chart-header">
                        <h3 class="chart-title">Expenses by Category</h3>
                    </div>
                    <div class="chart-container chart-sm">
                        <canvas id="expenseCategoryChart"></canvas>
                    </div>
                </div>
                <div class="card">
                    <div class="chart-header">
                        <h3 class="chart-title">Income by Source</h3>
                    </div>
                    <div class="chart-container chart-sm">
                        <canvas id="incomeSourceChart"></canvas>
                    </div>
                </div>
            </div>

            <!-- Lower Section -->
            <div class="grid-2-1">
                <!-- Recent Transactions -->
                <div class="card">
                    <div class="card-header">
                        <h3 class="card-title">Recent Transactions</h3>
                        <button class="btn btn-ghost btn-sm" onclick="App.navigate('invoicelog')">View All</button>
                    </div>
                    <div class="table-wrapper">
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>Date</th>
                                    <th>Type</th>
                                    <th>Ref ID</th>
                                    <th>Party</th>
                                    <th class="text-right">Amount</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${recentTrans.length === 0 ? '<tr><td colspan="5" class="text-center">No recent transactions</td></tr>' : 
                                  recentTrans.map(r => `
                                    <tr>
                                        <td>${Utils.formatDate(r.date)}</td>
                                        <td><span class="badge ${r._badge}">${r._type}</span></td>
                                        <td class="font-mono text-muted">${r.invoiceId}</td>
                                        <td class="truncate" style="max-width:150px">${Utils.escapeHtml(r._party)}</td>
                                        <td class="text-right font-bold ${r._type === 'Income' ? 'text-success' : ''}">${Utils.formatCurrency(r.amount)}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Alerts -->
                <div class="card">
                    <div class="card-header">
                        <h3 class="card-title">System Alerts</h3>
                    </div>
                    <div style="max-height: 400px; overflow-y: auto;">
                        ${stats.netBalance < 0 ? `<div class="alert-item alert-warning mb-sm"><strong>Warning:</strong> Negative Net Balance (${Utils.formatCurrency(stats.netBalance)})</div>` : ''}
                        ${issues.length === 0 && stats.netBalance >= 0 ? 
                            '<div class="empty-state" style="padding:var(--space-md)"><div class="empty-state-icon" style="font-size:2rem;margin-bottom:var(--space-xs)">✅</div><p>System is healthy. No alerts.</p></div>' : 
                            issues.map(issue => `
                                <div class="alert-item alert-${issue.type || 'warning'} mb-sm">
                                    <strong>${issue.sheet ? issue.sheet.toUpperCase() + ': ' : ''}</strong>
                                    ${Utils.escapeHtml(issue.message)}
                                </div>
                            `).join('')
                        }
                    </div>
                </div>
            </div>
        `;

        container.innerHTML = html;
        
        setTimeout(() => {
            renderCashFlowChart(monthlyData, monthlyExpenses);
            renderPieChart('expenseCategoryChart', expenseBreakdown, 'category');
            renderPieChart('incomeSourceChart', incomeBreakdown, 'source');
        }, 50);
    }

    function renderCashFlowChart(incomeData, expenseData) {
        const ctx = document.getElementById('cashFlowChart');
        if (!ctx) return;

        // Ensure both arrays have the same months, matching up correctly
        const monthsMap = {};
        incomeData.forEach(d => monthsMap[d.month] = { income: d.total, expense: 0 });
        expenseData.forEach(d => {
            if (!monthsMap[d.month]) monthsMap[d.month] = { income: 0, expense: 0 };
            monthsMap[d.month].expense = d.total;
        });

        const sortedMonths = Object.keys(monthsMap).sort();
        const labels = sortedMonths.map(m => Utils.getMonthLabel(m));
        const incomeTotals = sortedMonths.map(m => monthsMap[m].income);
        const expenseTotals = sortedMonths.map(m => monthsMap[m].expense);

        const config = Utils.getChartDefaults();
        
        const chart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'Income',
                        data: incomeTotals,
                        backgroundColor: '#10B981',
                        borderRadius: 4,
                        barPercentage: 0.6,
                        categoryPercentage: 0.8
                    },
                    {
                        label: 'Expenses',
                        data: expenseTotals,
                        backgroundColor: '#EF4444',
                        borderRadius: 4,
                        barPercentage: 0.6,
                        categoryPercentage: 0.8
                    }
                ]
            },
            options: {
                ...config,
                plugins: {
                    ...config.plugins,
                    legend: {
                        display: true,
                        position: 'top',
                        labels: { color: config.scales.x.ticks.color, usePointStyle: true, font: { family: 'Inter', size: 12 } }
                    },
                    tooltip: {
                        ...config.plugins.tooltip,
                        mode: 'index',
                        intersect: false
                    }
                }
            }
        });

        Utils.registerChart('cashflow', chart);
    }

    function renderPieChart(canvasId, data, labelField) {
        const ctx = document.getElementById(canvasId);
        if (!ctx || data.length === 0) {
            if (ctx) {
                const parent = ctx.parentElement;
                parent.innerHTML = '<div class="empty-state" style="padding:var(--space-md)"><p>Not enough data</p></div>';
            }
            return;
        }

        const labels = data.map(d => d[labelField]).slice(0, 8);
        const values = data.map(d => d.total).slice(0, 8);
        
        // Group remainder into 'Other'
        if (data.length > 8) {
            labels.push('Other');
            const otherTotal = data.slice(8).reduce((sum, d) => sum + d.total, 0);
            values.push(otherTotal);
        }

        const config = Utils.getChartDefaults();
        
        const chart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: values,
                    backgroundColor: Utils.chartColors.categorical,
                    borderWidth: 0,
                    hoverOffset: 4
                }]
            },
            options: {
                ...config,
                cutout: '70%',
                plugins: {
                    ...config.plugins,
                    legend: {
                        display: true,
                        position: 'right',
                        labels: { color: config.scales.x.ticks.color, usePointStyle: true, boxWidth: 8, font: { family: 'Inter', size: 11 } }
                    }
                },
                scales: { x: { display: false }, y: { display: false } }
            }
        });

        Utils.registerChart(canvasId, chart);
    }

    return { render };
})();

App.registerModule('dashboard', DashboardModule);
