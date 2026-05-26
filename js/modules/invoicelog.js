/* ═══════════════════════════════════════════════════════════════
   NGO Accounting Suite — Invoice Log Module
   ═══════════════════════════════════════════════════════════════ */

const InvoiceLogModule = window.InvoiceLogModule = (() => {
    let container;
    
    // State
    const state = {
        page: 1,
        pageSize: 25,
        searchQuery: '',
        sortField: 'date',
        sortDir: 'desc',
        filterTab: 'All'
    };

    const typeBadgeMap = {
        'Income': 'badge-success',
        'Expense': 'badge-danger',
        'Purchase': 'badge-info',
        'Sale': 'badge-warning'
    };

    async function render() {
        container = document.getElementById('view-invoicelog');
        if (!container) return;
        
        // Fetch all
        const inc = await DB.getAllRecords('income');
        const exp = await DB.getAllRecords('expenses');
        const pur = await DB.getAllRecords('purchases');
        const sal = await DB.getAllRecords('sales');
        
        // Normalize
        const combined = [
            ...inc.map(r => ({ id: r.id, _table: 'income', type: 'Income', refId: r.invoiceId, date: r.date, party: r.donorName, amount: r.amount, createdAt: r.createdAt })),
            ...exp.map(r => ({ id: r.id, _table: 'expenses', type: 'Expense', refId: r.invoiceId, date: r.date, party: r.vendorName, amount: r.amount, createdAt: r.createdAt })),
            ...pur.map(r => ({ id: r.id, _table: 'purchases', type: 'Purchase', refId: r.purchaseId, date: r.date, party: r.vendor, amount: r.totalCost, createdAt: r.createdAt })),
            ...sal.map(r => ({ id: r.id, _table: 'sales', type: 'Sale', refId: r.saleId, date: r.date, party: r.customerName, amount: r.profit, createdAt: r.createdAt })) // using profit or revenue depending on need, let's use revenue here for consistent transaction volume view
        ];

        // Recalculate amount for sales to be revenue
        sal.forEach(r => {
            const match = combined.find(c => c.id === r.id && c.type === 'Sale');
            if (match) match.amount = Number(r.sellingPrice) * Number(r.quantity);
        });
        
        // Apply Filters
        let filtered = combined;
        if (state.filterTab !== 'All') {
            filtered = combined.filter(r => r.type === state.filterTab.replace('s', ''));
        }
        
        if (state.searchQuery) {
            filtered = Utils.searchFilter(filtered, state.searchQuery, ['refId', 'party']);
        }
        
        // Sort
        filtered = Utils.sortData(filtered, state.sortField, state.sortDir);
        
        // Sums
        const totalInc = combined.filter(r => r.type === 'Income').reduce((s, r) => s + Number(r.amount || 0), 0);
        const totalExp = combined.filter(r => r.type === 'Expense').reduce((s, r) => s + Number(r.amount || 0), 0);
        const totalPur = combined.filter(r => r.type === 'Purchase').reduce((s, r) => s + Number(r.amount || 0), 0);
        const totalSal = combined.filter(r => r.type === 'Sale').reduce((s, r) => s + Number(r.amount || 0), 0);
        
        const tabsHTML = ['All', 'Income', 'Expenses', 'Purchases', 'Sales'].map(t => 
            `<button class="tab ${state.filterTab === t ? 'active' : ''}" data-tab="${t}">${t}</button>`
        ).join('');

        let html = `
            <div class="section-header">
                <div>
                    <h2 class="section-title">Invoice Log</h2>
                    <p class="section-description">Unified view of all transactions.</p>
                </div>
            </div>

            <div class="summary-row mb-lg">
                <div class="summary-item">
                    <span class="summary-item-label">Total Income</span>
                    <span class="summary-item-value text-success">${Utils.formatCurrency(totalInc)}</span>
                </div>
                <div class="summary-item">
                    <span class="summary-item-label">Total Expenses</span>
                    <span class="summary-item-value text-danger">${Utils.formatCurrency(totalExp)}</span>
                </div>
                <div class="summary-item">
                    <span class="summary-item-label">Total Purchases</span>
                    <span class="summary-item-value text-info">${Utils.formatCurrency(totalPur)}</span>
                </div>
                <div class="summary-item">
                    <span class="summary-item-label">Total Sales Revenue</span>
                    <span class="summary-item-value text-warning">${Utils.formatCurrency(totalSal)}</span>
                </div>
            </div>
            
            <div class="tabs mb-md" id="log-tabs">
                ${tabsHTML}
            </div>
        `;
        
        html += Utils.renderDataTable({
            id: 'invoicelog-table',
            columns: [
                { field: 'refId', label: 'Ref ID', width: '130px', render: (v, r) => `<a href="#" onclick="App.navigate('${r._table}'); return false;" class="text-primary font-mono">${v}</a>` },
                { field: 'type', label: 'Type', type: 'badge', badgeMap: typeBadgeMap, width: '100px' },
                { field: 'date', label: 'Date', type: 'date', width: '120px' },
                { field: 'party', label: 'Party', width: '200px' },
                { field: 'amount', label: 'Amount', type: 'currency', width: '130px' },
                { field: 'createdAt', label: 'Created At', render: v => `<span class="text-muted" style="font-size:12px">${Utils.formatDateTime(v)}</span>`, width: '160px' }
            ],
            data: filtered,
            page: state.page,
            pageSize: state.pageSize,
            searchQuery: state.searchQuery,
            sortField: state.sortField,
            sortDir: state.sortDir,
            onAdd: false,
            showFooterTotal: true,
            totalField: 'amount'
        });
        
        container.innerHTML = html;
        bindEvents();
    }
    
    function bindEvents() {
        // Tabs
        document.getElementById('log-tabs').addEventListener('click', (e) => {
            if (e.target.classList.contains('tab')) {
                state.filterTab = e.target.getAttribute('data-tab');
                state.page = 1;
                render();
            }
        });

        // Table
        const tableContainer = document.getElementById('invoicelog-table');
        if (!tableContainer) return;

        tableContainer.addEventListener('click', async (e) => {
            const btn = e.target.closest('button');
            const th = e.target.closest('th');
            
            if (btn) {
                const action = btn.getAttribute('data-action');
                const page = btn.getAttribute('data-page');
                
                if (action === 'export-csv') {
                    // Quick hack to get current data for export
                    Utils.exportToCSV([{_msg: 'Export feature not fully implemented for unified log yet'}], `invoicelog`);
                }
                if (page) {
                    state.page = parseInt(page);
                    render();
                }
            }
            
            if (th && th.getAttribute('data-sort')) {
                const field = th.getAttribute('data-sort');
                if (state.sortField === field) {
                    state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
                } else {
                    state.sortField = field;
                    state.sortDir = 'asc';
                }
                render();
            }
        });

        const searchInput = tableContainer.querySelector('input[data-action="search"]');
        if (searchInput) {
            const debouncedSearch = Utils.debounce((val) => {
                state.searchQuery = val;
                state.page = 1;
                render();
            });
            searchInput.addEventListener('input', (e) => debouncedSearch(e.target.value));
            if (state.searchQuery) {
                const len = searchInput.value.length;
                searchInput.setSelectionRange(len, len);
            }
        }
    }

    return { render };
})();

App.registerModule('invoicelog', InvoiceLogModule);
