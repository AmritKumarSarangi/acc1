/* ═══════════════════════════════════════════════════════════════
   NGO Accounting Suite — Reports Module
   ═══════════════════════════════════════════════════════════════ */

const ReportsModule = window.ReportsModule = (() => {
    let container;
    let state = {
        activeTab: 'monthly',
        periodStart: Utils.getToday().substring(0, 7), // YYYY-MM
        year: new Date().getFullYear().toString()
    };

    async function render() {
        container = document.getElementById('view-reports');
        if (!container) return;

        const tabs = [
            { id: 'monthly', label: 'Monthly' },
            { id: 'quarterly', label: 'Quarterly' },
            { id: 'annual', label: 'Annual' },
            { id: 'inc_exp', label: 'Income vs Expense' },
            { id: 'assets', label: 'Asset Depreciation' },
            { id: 'donations', label: 'Donations' },
            { id: 'purchases', label: 'Purchase/Sales' }
        ];

        let html = `
            <div class="section-header">
                <div>
                    <h2 class="section-title">Reports</h2>
                    <p class="section-description">Generate, view, and export financial reports.</p>
                </div>
                <div class="section-actions">
                    <button class="btn btn-primary" onclick="window.print()">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg> Print PDF
                    </button>
                </div>
            </div>

            <div class="tabs mb-lg" id="reports-tabs">
                ${tabs.map(t => `<button class="tab ${state.activeTab === t.id ? 'active' : ''}" data-tab="${t.id}">${t.label}</button>`).join('')}
            </div>

            <div class="card mb-lg print-hide">
                <div class="card-header">
                    <h3 class="card-title">Report Parameters</h3>
                </div>
                <div class="flex gap-md" style="padding:var(--space-md); align-items:flex-end">
                    ${getFilterHTML(state.activeTab)}
                    <button class="btn btn-secondary" onclick="ReportsModule.generateReport()">Generate</button>
                </div>
            </div>

            <div id="report-output" class="print-area">
                <div class="empty-state">
                    <div class="empty-state-icon">📊</div>
                    <p>Select parameters and click Generate to view report</p>
                </div>
            </div>
        `;

        container.innerHTML = html;
        bindEvents();
    }

    function getFilterHTML(tab) {
        if (['monthly', 'inc_exp'].includes(tab)) {
            return `
                <div class="form-group" style="margin:0">
                    <label class="form-label">Month</label>
                    <input type="month" id="rep-month" class="form-input" value="${state.periodStart}">
                </div>
            `;
        }
        if (['annual', 'quarterly', 'assets', 'donations', 'purchases'].includes(tab)) {
            return `
                <div class="form-group" style="margin:0">
                    <label class="form-label">Year</label>
                    <select id="rep-year" class="form-select">
                        <option value="2026" ${state.year === '2026' ? 'selected' : ''}>2026</option>
                        <option value="2025" ${state.year === '2025' ? 'selected' : ''}>2025</option>
                        <option value="2024" ${state.year === '2024' ? 'selected' : ''}>2024</option>
                    </select>
                </div>
            `;
        }
        return '';
    }

    function bindEvents() {
        document.getElementById('reports-tabs').addEventListener('click', (e) => {
            if (e.target.classList.contains('tab')) {
                state.activeTab = e.target.getAttribute('data-tab');
                render();
            }
        });
    }

    async function generateReport() {
        const out = document.getElementById('report-output');
        out.innerHTML = '<div class="flex-center" style="padding:4rem"><div class="loading-spinner"></div></div>';
        
        // Update state from inputs
        const mInput = document.getElementById('rep-month');
        if (mInput) state.periodStart = mInput.value;
        const yInput = document.getElementById('rep-year');
        if (yInput) state.year = yInput.value;

        try {
            let html = '';
            if (state.activeTab === 'monthly') html = await genMonthly();
            else if (state.activeTab === 'annual') html = await genAnnual();
            else if (state.activeTab === 'inc_exp') html = await genIncExp();
            else if (state.activeTab === 'donations') html = await genDonations();
            else if (state.activeTab === 'assets') html = await genAssets();
            else if (state.activeTab === 'purchases') html = await genPurchases();
            else html = '<div class="empty-state"><p>Report type not fully implemented yet.</p></div>';
            
            // Wrap in styled paper
            out.innerHTML = `
                <div style="background:var(--bg-primary); padding:var(--space-2xl); border-radius:var(--radius-lg); box-shadow:var(--shadow-md)">
                    <div style="text-align:center; margin-bottom:var(--space-xl); padding-bottom:var(--space-md); border-bottom:2px solid var(--border-color)">
                        <h1 style="margin-bottom:var(--space-xs)">${await DB.getSetting('orgName', 'NGO Accounting')}</h1>
                        <h2 style="color:var(--text-secondary); margin-bottom:var(--space-sm)">${getReportTitle()}</h2>
                        <div style="color:var(--text-tertiary); font-size:var(--font-sm)">Generated on ${Utils.formatDateTime(new Date().toISOString())}</div>
                    </div>
                    ${html}
                </div>
            `;
        } catch(e) {
            out.innerHTML = `<div class="alert-item alert-danger">Error generating report: ${e.message}</div>`;
        }
    }
    
    function getReportTitle() {
        if (state.activeTab === 'monthly') return `Monthly Financial Report - ${Utils.getMonthLabel(state.periodStart)}`;
        if (state.activeTab === 'annual') return `Annual Financial Report - ${state.year}`;
        if (state.activeTab === 'inc_exp') return `Income vs Expense Analysis - ${Utils.getMonthLabel(state.periodStart)}`;
        if (state.activeTab === 'donations') return `Donor Contribution Report - ${state.year}`;
        if (state.activeTab === 'assets') return `Asset Depreciation Schedule - ${state.year}`;
        if (state.activeTab === 'purchases') return `Purchases & Sales Report - ${state.year}`;
        return 'Financial Report';
    }

    // --- Generators ---

    async function genMonthly() {
        const month = state.periodStart; // YYYY-MM
        const incAll = await DB.getAllRecords('income');
        const expAll = await DB.getAllRecords('expenses');
        
        const inc = incAll.filter(r => r.date && r.date.startsWith(month));
        const exp = expAll.filter(r => r.date && r.date.startsWith(month));
        
        const totalInc = inc.reduce((s, r) => s + Number(r.amount), 0);
        const totalExp = exp.reduce((s, r) => s + Number(r.amount), 0);
        const net = totalInc - totalExp;
        
        let html = `
            <div class="grid-3 gap-lg mb-xl">
                <div style="padding:var(--space-lg); background:var(--bg-secondary); border-radius:var(--radius-md); text-align:center">
                    <div style="color:var(--text-secondary); margin-bottom:var(--space-sm)">Total Income</div>
                    <div style="font-size:2rem; font-weight:bold; color:var(--color-success)">${Utils.formatCurrency(totalInc)}</div>
                </div>
                <div style="padding:var(--space-lg); background:var(--bg-secondary); border-radius:var(--radius-md); text-align:center">
                    <div style="color:var(--text-secondary); margin-bottom:var(--space-sm)">Total Expenses</div>
                    <div style="font-size:2rem; font-weight:bold; color:var(--color-danger)">${Utils.formatCurrency(totalExp)}</div>
                </div>
                <div style="padding:var(--space-lg); background:var(--bg-secondary); border-radius:var(--radius-md); text-align:center">
                    <div style="color:var(--text-secondary); margin-bottom:var(--space-sm)">Net Balance</div>
                    <div style="font-size:2rem; font-weight:bold; color:${net >= 0 ? 'var(--text-primary)' : 'var(--color-danger)'}">${Utils.formatCurrency(net)}</div>
                </div>
            </div>
            
            <div class="grid-2 gap-xl mb-xl">
                <div>
                    <h3 style="margin-bottom:var(--space-md); border-bottom:1px solid var(--border-color); padding-bottom:var(--space-xs)">Income Summary</h3>
                    <table class="data-table" style="width:100%">
                        <tbody>
                            ${aggregateByCategory(inc, 'source').map(c => `
                                <tr>
                                    <td>${c.name}</td>
                                    <td class="text-right font-mono">${Utils.formatCurrency(c.total)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                        <tfoot>
                            <tr>
                                <th>Total</th>
                                <th class="text-right text-success font-mono">${Utils.formatCurrency(totalInc)}</th>
                            </tr>
                        </tfoot>
                    </table>
                </div>
                <div>
                    <h3 style="margin-bottom:var(--space-md); border-bottom:1px solid var(--border-color); padding-bottom:var(--space-xs)">Expense Summary</h3>
                    <table class="data-table" style="width:100%">
                        <tbody>
                            ${aggregateByCategory(exp, 'category').map(c => `
                                <tr>
                                    <td>${c.name}</td>
                                    <td class="text-right font-mono">${Utils.formatCurrency(c.total)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                        <tfoot>
                            <tr>
                                <th>Total</th>
                                <th class="text-right text-danger font-mono">${Utils.formatCurrency(totalExp)}</th>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>
        `;
        return html;
    }

    async function genAnnual() {
        const year = state.year;
        const incAll = await DB.getAllRecords('income');
        const expAll = await DB.getAllRecords('expenses');
        
        const inc = incAll.filter(r => r.date && r.date.startsWith(year));
        const exp = expAll.filter(r => r.date && r.date.startsWith(year));
        
        const totalInc = inc.reduce((s, r) => s + Number(r.amount), 0);
        const totalExp = exp.reduce((s, r) => s + Number(r.amount), 0);
        const net = totalInc - totalExp;
        
        // Month by month breakdown
        const monthly = [];
        for(let i=1; i<=12; i++) {
            const mStr = `${year}-${i.toString().padStart(2, '0')}`;
            const mInc = inc.filter(r => r.date && r.date.startsWith(mStr)).reduce((s,r) => s+Number(r.amount), 0);
            const mExp = exp.filter(r => r.date && r.date.startsWith(mStr)).reduce((s,r) => s+Number(r.amount), 0);
            monthly.push({
                month: Utils.getMonthName(i-1),
                income: mInc,
                expense: mExp,
                net: mInc - mExp
            });
        }
        
        let html = `
            <div class="grid-3 gap-lg mb-xl">
                <div style="padding:var(--space-lg); background:var(--bg-secondary); border-radius:var(--radius-md); text-align:center">
                    <div style="color:var(--text-secondary); margin-bottom:var(--space-sm)">Annual Income</div>
                    <div style="font-size:2rem; font-weight:bold; color:var(--color-success)">${Utils.formatCurrency(totalInc)}</div>
                </div>
                <div style="padding:var(--space-lg); background:var(--bg-secondary); border-radius:var(--radius-md); text-align:center">
                    <div style="color:var(--text-secondary); margin-bottom:var(--space-sm)">Annual Expenses</div>
                    <div style="font-size:2rem; font-weight:bold; color:var(--color-danger)">${Utils.formatCurrency(totalExp)}</div>
                </div>
                <div style="padding:var(--space-lg); background:var(--bg-secondary); border-radius:var(--radius-md); text-align:center">
                    <div style="color:var(--text-secondary); margin-bottom:var(--space-sm)">Net Surplus/Deficit</div>
                    <div style="font-size:2rem; font-weight:bold; color:${net >= 0 ? 'var(--text-primary)' : 'var(--color-danger)'}">${Utils.formatCurrency(net)}</div>
                </div>
            </div>
            
            <h3 style="margin-bottom:var(--space-md)">Monthly Breakdown</h3>
            <table class="data-table" style="width:100%; margin-bottom:var(--space-xl)">
                <thead>
                    <tr>
                        <th>Month</th>
                        <th class="text-right">Income</th>
                        <th class="text-right">Expense</th>
                        <th class="text-right">Net</th>
                    </tr>
                </thead>
                <tbody>
                    ${monthly.map(m => `
                        <tr>
                            <td><strong>${m.month}</strong></td>
                            <td class="text-right text-success">${Utils.formatCurrency(m.income)}</td>
                            <td class="text-right text-danger">${Utils.formatCurrency(m.expense)}</td>
                            <td class="text-right ${m.net >= 0 ? '' : 'text-danger'}">${Utils.formatCurrency(m.net)}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
        return html;
    }
    
    async function genDonations() {
        const year = state.year;
        const incAll = await DB.getAllRecords('income');
        const inc = incAll.filter(r => r.date && r.date.startsWith(year));
        
        const donors = {};
        inc.forEach(r => {
            if (!donors[r.donorName]) donors[r.donorName] = { total: 0, count: 0, lastDate: '' };
            donors[r.donorName].total += Number(r.amount);
            donors[r.donorName].count++;
            if (!donors[r.donorName].lastDate || r.date > donors[r.donorName].lastDate) {
                donors[r.donorName].lastDate = r.date;
            }
        });
        
        const sorted = Object.entries(donors).sort((a,b) => b[1].total - a[1].total);
        const totalDonations = inc.reduce((s,r) => s+Number(r.amount), 0);
        
        return `
            <div class="mb-lg"><strong>Total Contribution Received:</strong> <span class="text-success text-xl">${Utils.formatCurrency(totalDonations)}</span> from ${sorted.length} unique donors.</div>
            <table class="data-table" style="width:100%">
                <thead>
                    <tr>
                        <th>Donor Name</th>
                        <th class="text-center">Donations Count</th>
                        <th>Last Donation Date</th>
                        <th class="text-right">Total Amount</th>
                        <th class="text-right">% of Total</th>
                    </tr>
                </thead>
                <tbody>
                    ${sorted.map(([name, data]) => {
                        const pct = ((data.total / totalDonations) * 100).toFixed(1);
                        return `
                            <tr>
                                <td><strong>${Utils.escapeHtml(name)}</strong></td>
                                <td class="text-center">${data.count}</td>
                                <td>${Utils.formatDate(data.lastDate)}</td>
                                <td class="text-right text-success font-mono">${Utils.formatCurrency(data.total)}</td>
                                <td class="text-right text-muted">${pct}%</td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        `;
    }

    async function genAssets() {
        const ast = await DB.getAllRecords('assets');
        const active = ast.filter(r => r.status !== 'Disposed');
        
        const totalInit = active.reduce((s,r) => s+Number(r.initialValue), 0);
        const totalCur = active.reduce((s,r) => s+Number(r.currentValue), 0);
        
        return `
            <div class="grid-2 gap-lg mb-xl">
                <div style="padding:var(--space-md); background:var(--bg-secondary); border-radius:var(--radius-md);">
                    <div style="color:var(--text-secondary);">Total Initial Value</div>
                    <div style="font-size:1.5rem; font-weight:bold;">${Utils.formatCurrency(totalInit)}</div>
                </div>
                <div style="padding:var(--space-md); background:var(--bg-secondary); border-radius:var(--radius-md);">
                    <div style="color:var(--text-secondary);">Total Current Value</div>
                    <div style="font-size:1.5rem; font-weight:bold; color:var(--color-info)">${Utils.formatCurrency(totalCur)}</div>
                </div>
            </div>
            
            <table class="data-table" style="width:100%">
                <thead>
                    <tr>
                        <th>Asset Name</th>
                        <th>Type</th>
                        <th>Purchase Date</th>
                        <th>Method</th>
                        <th class="text-right">Initial Value</th>
                        <th class="text-right">Current Value</th>
                    </tr>
                </thead>
                <tbody>
                    ${active.sort((a,b) => b.initialValue - a.initialValue).map(r => `
                        <tr>
                            <td><strong>${Utils.escapeHtml(r.assetName)}</strong><br><small class="text-muted">${r.assetId}</small></td>
                            <td>${r.assetType}</td>
                            <td>${Utils.formatDate(r.purchaseDate)}</td>
                            <td>${r.depreciationMethod}</td>
                            <td class="text-right font-mono">${Utils.formatCurrency(r.initialValue)}</td>
                            <td class="text-right font-mono text-info">${Utils.formatCurrency(r.currentValue)}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    }

    async function genIncExp() {
        return genMonthly(); // Simplification for now, reuse monthly structure
    }
    
    async function genPurchases() {
        const year = state.year;
        const purAll = await DB.getAllRecords('purchases');
        const salAll = await DB.getAllRecords('sales');
        
        const pur = purAll.filter(r => r.date && r.date.startsWith(year));
        const sal = salAll.filter(r => r.date && r.date.startsWith(year));
        
        const totalPur = pur.reduce((s,r) => s+Number(r.totalCost), 0);
        const totalRev = sal.reduce((s,r) => s+(Number(r.sellingPrice)*Number(r.quantity)), 0);
        const totalProf = sal.reduce((s,r) => s+Number(r.profit), 0);
        
        return `
            <div class="grid-3 gap-lg mb-xl">
                <div style="padding:var(--space-lg); background:var(--bg-secondary); border-radius:var(--radius-md); text-align:center">
                    <div style="color:var(--text-secondary); margin-bottom:var(--space-sm)">Total Purchases</div>
                    <div style="font-size:2rem; font-weight:bold;">${Utils.formatCurrency(totalPur)}</div>
                </div>
                <div style="padding:var(--space-lg); background:var(--bg-secondary); border-radius:var(--radius-md); text-align:center">
                    <div style="color:var(--text-secondary); margin-bottom:var(--space-sm)">Sales Revenue</div>
                    <div style="font-size:2rem; font-weight:bold; color:var(--color-success)">${Utils.formatCurrency(totalRev)}</div>
                </div>
                <div style="padding:var(--space-lg); background:var(--bg-secondary); border-radius:var(--radius-md); text-align:center">
                    <div style="color:var(--text-secondary); margin-bottom:var(--space-sm)">Realized Profit</div>
                    <div style="font-size:2rem; font-weight:bold; color:${totalProf >= 0 ? 'var(--text-primary)' : 'var(--color-danger)'}">${Utils.formatCurrency(totalProf)}</div>
                </div>
            </div>
            
            <h3 style="margin-bottom:var(--space-md)">Top Selling Items</h3>
            <table class="data-table" style="width:100%">
                <thead>
                    <tr>
                        <th>Item</th>
                        <th class="text-right">Qty Sold</th>
                        <th class="text-right">Revenue</th>
                        <th class="text-right">Profit</th>
                    </tr>
                </thead>
                <tbody>
                    ${aggregateByCategory(sal, 'itemName', 'profit').map(c => {
                        const rev = sal.filter(r => r.itemName === c.name).reduce((s,r) => s+(Number(r.sellingPrice)*Number(r.quantity)), 0);
                        const qty = sal.filter(r => r.itemName === c.name).reduce((s,r) => s+Number(r.quantity), 0);
                        return `
                        <tr>
                            <td><strong>${c.name}</strong></td>
                            <td class="text-right">${qty}</td>
                            <td class="text-right font-mono">${Utils.formatCurrency(rev)}</td>
                            <td class="text-right font-mono text-success">${Utils.formatCurrency(c.total)}</td>
                        </tr>
                    `}).join('')}
                </tbody>
            </table>
        `;
    }

    function aggregateByCategory(records, categoryField, valueField = 'amount') {
        const cats = {};
        records.forEach(r => {
            const cat = r[categoryField] || 'Uncategorized';
            if (!cats[cat]) cats[cat] = 0;
            cats[cat] += Number(r[valueField] || 0);
        });
        return Object.entries(cats).map(([name, total]) => ({name, total})).sort((a,b) => b.total - a.total);
    }

    return { render, generateReport };
})();

App.registerModule('reports', ReportsModule);
