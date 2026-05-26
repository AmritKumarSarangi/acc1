/* ═══════════════════════════════════════════════════════════════
   NGO Accounting Suite — Income Module
   ═══════════════════════════════════════════════════════════════ */

const IncomeModule = window.IncomeModule = (() => {
    let container;
    
    // State
    const state = {
        page: 1,
        pageSize: 25,
        searchQuery: '',
        sortField: 'date',
        sortDir: 'desc',
        filters: { dateFrom: '', dateTo: '', source: '', paymentMethod: '' }
    };
    
    // Badge mapping for income sources
    const badgeMap = {
        'Donations': 'badge-success',
        'Grants': 'badge-primary',
        'Fundraising Events': 'badge-warning',
        'Interest Income': 'badge-info',
        'Membership Fees': 'badge-neutral',
        'Service Fees': 'badge-info',
        'Corporate Sponsorship': 'badge-primary',
        'Other': 'badge-neutral'
    };

    async function init() {
        // Nothing special
    }

    async function render() {
        container = document.getElementById('view-income');
        if (!container) return;
        
        const records = await DB.getAllRecords('income');
        
        // Donor analytics (top donor)
        const donorTotals = {};
        records.forEach(r => {
            if (!donorTotals[r.donorName]) donorTotals[r.donorName] = 0;
            donorTotals[r.donorName] += Number(r.amount || 0);
        });
        const topDonorName = Object.keys(donorTotals).sort((a, b) => donorTotals[b] - donorTotals[a])[0] || 'None';
        
        // Apply filters
        let filtered = records;
        if (state.searchQuery) {
            filtered = Utils.searchFilter(filtered, state.searchQuery, ['invoiceId', 'donorName', 'source', 'notes']);
        }
        filtered = Utils.filterByDateRange(filtered, 'date', state.filters.dateFrom, state.filters.dateTo);
        filtered = Utils.filterByField(filtered, 'source', state.filters.source);
        filtered = Utils.filterByField(filtered, 'paymentMethod', state.filters.paymentMethod);
        
        // Sort
        filtered = Utils.sortData(filtered, state.sortField, state.sortDir);
        
        // Summary Stats
        const currentMonth = new Date().toISOString().substring(0, 7);
        const totalAmount = records.reduce((s, r) => s + Number(r.amount || 0), 0);
        const thisMonthTotal = records.filter(r => r.date && r.date.startsWith(currentMonth)).reduce((s, r) => s + Number(r.amount || 0), 0);
        
        // Render Summary
        let html = `
            <div class="section-header">
                <div>
                    <h2 class="section-title">Income Management</h2>
                    <p class="section-description">Track incoming donations, grants, and other funds.</p>
                </div>
            </div>

            <!-- Mini Chart Card -->
            <div class="card mb-lg" style="padding:var(--space-md)">
                <div class="chart-container chart-sm" style="padding:0">
                    <canvas id="incomeTrendChart"></canvas>
                </div>
            </div>
            
            <div class="summary-row">
                <div class="summary-item">
                    <span class="summary-item-label">Total Income</span>
                    <span class="summary-item-value text-success">${Utils.formatCurrency(totalAmount)}</span>
                </div>
                <div class="summary-item">
                    <span class="summary-item-label">This Month</span>
                    <span class="summary-item-value">${Utils.formatCurrency(thisMonthTotal)}</span>
                </div>
                <div class="summary-item">
                    <span class="summary-item-label">Top Donor</span>
                    <span class="summary-item-value truncate" style="max-width:200px" title="${topDonorName}">${topDonorName}</span>
                </div>
                <div class="summary-item">
                    <span class="summary-item-label">Entries</span>
                    <span class="summary-item-value">${records.length}</span>
                </div>
            </div>
        `;
        
        // Settings dropdowns
        const sources = JSON.parse(await DB.getSetting('incomeSources', '[]'));
        const payMethods = JSON.parse(await DB.getSetting('paymentMethods', '[]'));

        // Filter Bar
        const extraToolbar = `
            <div class="filter-group">
                <label>From</label>
                <input type="date" id="inc-filter-from" value="${state.filters.dateFrom}">
            </div>
            <div class="filter-group">
                <label>To</label>
                <input type="date" id="inc-filter-to" value="${state.filters.dateTo}">
            </div>
            <div class="filter-group">
                <label>Source</label>
                ${Utils.renderSelect('filter-source', sources, state.filters.source, 'id="inc-filter-source"')}
            </div>
            <div class="filter-group">
                <label>Payment</label>
                ${Utils.renderSelect('filter-payment', payMethods, state.filters.paymentMethod, 'id="inc-filter-payment"')}
            </div>
            <button class="btn btn-ghost btn-sm" id="inc-filter-clear">Clear Filters</button>
        `;
        
        // Data Table
        html += Utils.renderDataTable({
            id: 'income-table',
            columns: [
                { field: 'invoiceId', label: 'Invoice #', width: '120px' },
                { field: 'date', label: 'Date', type: 'date', width: '120px' },
                { field: 'source', label: 'Source', type: 'badge', badgeMap, width: '150px' },
                { field: 'donorName', label: 'Donor', width: '180px' },
                { field: 'paymentMethod', label: 'Payment', width: '120px' },
                { field: 'amount', label: 'Amount', type: 'currency', width: '120px' },
                { field: 'notes', label: 'Notes', render: v => `<span class="truncate" style="display:inline-block;max-width:150px" title="${Utils.escapeHtml(v)}">${Utils.escapeHtml(v)}</span>` }
            ],
            data: filtered,
            page: state.page,
            pageSize: state.pageSize,
            searchQuery: state.searchQuery,
            sortField: state.sortField,
            sortDir: state.sortDir,
            onAdd: true,
            addLabel: 'Add Income',
            showFooterTotal: true,
            totalField: 'amount',
            extraToolbar
        });
        
        container.innerHTML = html;
        bindEvents();

        // Render trend chart
        setTimeout(async () => {
            const monthlyData = await DB.getMonthlyData('income', 6);
            renderTrendChart(monthlyData);
        }, 50);
    }

    function renderTrendChart(monthlyData) {
        const ctx = document.getElementById('incomeTrendChart');
        if (!ctx) return;

        const config = Utils.getChartDefaults();
        const chart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: monthlyData.map(d => Utils.getMonthLabel(d.month)),
                datasets: [{
                    label: 'Income',
                    data: monthlyData.map(d => d.total),
                    borderColor: '#10B981',
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    borderWidth: 2,
                    tension: 0.4,
                    fill: true,
                    pointBackgroundColor: '#10B981'
                }]
            },
            options: {
                ...config,
                plugins: {
                    ...config.plugins,
                    legend: { display: false }
                },
                scales: {
                    x: { ...config.scales.x, display: false },
                    y: { ...config.scales.y, display: false, min: 0 }
                }
            }
        });
        Utils.registerChart('incomeTrend', chart);
    }
    
    function bindEvents() {
        const tableContainer = document.getElementById('income-table');
        if (!tableContainer) return;

        // History button
        const tbody = tableContainer.querySelector('tbody');
        if (tbody) {
            tbody.querySelectorAll('tr').forEach(tr => {
                const id = tr.getAttribute('data-id');
                const actionsCell = tr.querySelector('.actions-cell');
                if (actionsCell && id) {
                    const histBtn = document.createElement('button');
                    histBtn.className = 'btn btn-ghost btn-sm btn-icon';
                    histBtn.title = 'History';
                    histBtn.setAttribute('data-action', 'history');
                    histBtn.setAttribute('data-id', id);
                    histBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`;
                    actionsCell.appendChild(histBtn);
                }
            });
        }

        tableContainer.addEventListener('click', async (e) => {
            const btn = e.target.closest('button');
            const th = e.target.closest('th');
            
            if (btn) {
                const action = btn.getAttribute('data-action');
                const id = btn.getAttribute('data-id');
                const page = btn.getAttribute('data-page');
                
                if (action === 'add') showAddModal();
                if (action === 'edit' && id) showEditModal(id);
                if (action === 'delete' && id) deleteRecord(id);
                if (action === 'history' && id) showHistoryModal(id);
                if (action === 'export-csv') Utils.exportToCSV(await DB.getAllRecords('income'), `income_${Utils.getToday()}`);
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

        // Search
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

        // Filters
        const bindFilter = (id, field) => {
            const el = document.getElementById(id);
            if (el) {
                el.addEventListener('change', (e) => {
                    state.filters[field] = e.target.value;
                    state.page = 1;
                    render();
                });
            }
        };
        bindFilter('inc-filter-from', 'dateFrom');
        bindFilter('inc-filter-to', 'dateTo');
        bindFilter('inc-filter-source', 'source');
        bindFilter('inc-filter-payment', 'paymentMethod');

        const clearBtn = document.getElementById('inc-filter-clear');
        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                state.filters = { dateFrom: '', dateTo: '', source: '', paymentMethod: '' };
                render();
            });
        }
    }

    async function showAddModal() {
        const sources = JSON.parse(await DB.getSetting('incomeSources', '[]'));
        const payMethods = JSON.parse(await DB.getSetting('paymentMethods', '[]'));
        
        const fields = [
            { name: 'invoiceId', label: 'Invoice ID', type: 'text', placeholder: 'Leave blank to auto-generate' },
            { name: 'date', label: 'Date', type: 'date', required: true, default: Utils.getToday() },
            { name: 'source', label: 'Source', type: 'select', options: sources, required: true },
            { name: 'donorName', label: 'Donor Name', required: true },
            { name: 'amount', label: 'Amount', type: 'number', required: true, min: '0', step: '0.01' },
            { name: 'paymentMethod', label: 'Payment Method', type: 'select', options: payMethods, required: true },
            { name: 'notes', label: 'Notes', type: 'textarea' }
        ];

        const body = `<div id="income-form-container">${Utils.renderForm(fields)}</div>`;
        const footer = `
            <button class="btn btn-ghost" onclick="Utils.hideModal()">Cancel</button>
            <button class="btn btn-primary" onclick="IncomeModule.saveRecord()">Save Income</button>
        `;

        Utils.showModal('Add Income', body, footer);
    }

    async function showEditModal(id) {
        const record = await DB.getRecord('income', Number(id));
        if (!record) return;

        // Try to lock
        const lock = await DB.lockRecord('income', record.id);
        if (lock.locked) {
            Utils.showToast('error', 'Record Locked', `This record is currently being edited by ${lock.lockedBy}`);
            return;
        }

        const sources = JSON.parse(await DB.getSetting('incomeSources', '[]'));
        const payMethods = JSON.parse(await DB.getSetting('paymentMethods', '[]'));
        
        const fields = [
            { name: 'invoiceId', label: 'Invoice ID', type: 'text', placeholder: 'Leave blank to auto-generate' },
            { name: 'date', label: 'Date', type: 'date', required: true },
            { name: 'source', label: 'Source', type: 'select', options: sources, required: true },
            { name: 'donorName', label: 'Donor Name', required: true },
            { name: 'amount', label: 'Amount', type: 'number', required: true, min: '0', step: '0.01' },
            { name: 'paymentMethod', label: 'Payment Method', type: 'select', options: payMethods, required: true },
            { name: 'notes', label: 'Notes', type: 'textarea' }
        ];

        const body = `<div id="income-form-container" data-edit-id="${id}">${Utils.renderForm(fields, record)}</div>`;
        const footer = `
            <button class="btn btn-ghost" onclick="IncomeModule.cancelEdit(${id})">Cancel</button>
            <button class="btn btn-primary" onclick="IncomeModule.saveRecord()">Update Income</button>
        `;

        Utils.showModal('Edit Income', body, footer, { persistent: true });
    }

    async function cancelEdit(id) {
        await DB.unlockRecord('income', id);
        Utils.hideModal();
    }

    async function saveRecord() {
        const container = document.getElementById('income-form-container');
        const data = Utils.getFormData(container);
        const editId = container.getAttribute('data-edit-id');
        
        // Validate
        const errors = DB.validateRecord('income', data);
        if (errors.length > 0) {
            Utils.showFormErrors(container, errors);
            Utils.showToast('error', 'Validation Error', 'Please check the highlighted fields.');
            return;
        }

        try {
            data.amount = Number(data.amount);
            
            if (editId) {
                // Update existing
                await DB.updateRecord('income', Number(editId), data);
                await DB.unlockRecord('income', Number(editId));
                Utils.showToast('success', 'Success', 'Income updated successfully.');
            } else {
                // Check duplicates before creating
                const dups = await DB.detectDuplicates('income', data, ['donorName', 'amount', 'date'], { amountRange: 10, dayRange: 1 });
                if (dups.length > 0) {
                    Utils.showToast('warning', 'Duplicate Warning', 'A similar income record was found, but it has been saved.');
                }
                
                if (!data.invoiceId || data.invoiceId.trim() === '') {
                    data.invoiceId = await DB.getNextId('INC');
                }
                data.time = new Date().toLocaleTimeString('en-IN');
                await DB.addRecord('income', data);
                Utils.showToast('success', 'Success', 'Income added successfully.');
            }
            
            Utils.hideModal();
            render();
            
        } catch (error) {
            console.error('Save failed:', error);
            if (error.message.includes('locked')) {
                Utils.showToast('error', 'Conflict', error.message);
            } else {
                Utils.showToast('error', 'Error', 'Failed to save record.');
            }
        }
    }

    function deleteRecord(id) {
        Utils.showConfirm(
            'Delete Income',
            'Are you sure you want to delete this income record? This action cannot be undone.',
            async () => {
                try {
                    await DB.deleteRecord('income', Number(id));
                    Utils.showToast('success', 'Deleted', 'Income record deleted successfully.');
                    render();
                } catch (e) {
                    Utils.showToast('error', 'Error', 'Failed to delete record.');
                }
            }
        );
    }
    
    async function showHistoryModal(id) {
        const versions = await DB.getVersionHistory('income', id);
        const body = Utils.renderVersionHistory(versions);
        
        window._restoreVersionInc = async (v) => {
            try {
                await DB.restoreVersion('income', id, v);
                Utils.showToast('success', 'Restored', `Restored to version ${v}`);
                Utils.hideModal();
                render();
            } catch(e) {
                Utils.showToast('error', 'Error', 'Failed to restore version');
            }
        };
        
        const modBody = body.replace(/data-action="restore-version" data-version="(\d+)"/g, 'onclick="window._restoreVersionInc($1)"');

        Utils.showModal(`Version History (Record #${id})`, modBody, '<button class="btn btn-ghost" onclick="Utils.hideModal()">Close</button>');
    }

    return { 
        init, 
        render,
        saveRecord,
        cancelEdit
    };
})();

App.registerModule('income', IncomeModule);
