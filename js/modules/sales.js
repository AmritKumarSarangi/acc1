/* ═══════════════════════════════════════════════════════════════
   NGO Accounting Suite — Sales Module
   ═══════════════════════════════════════════════════════════════ */

const SalesModule = window.SalesModule = (() => {
    let container;
    
    // State
    const state = {
        page: 1,
        pageSize: 25,
        searchQuery: '',
        sortField: 'date',
        sortDir: 'desc',
        filters: { dateFrom: '', dateTo: '', customer: '' }
    };

    async function render() {
        container = document.getElementById('view-sales');
        if (!container) return;
        
        const records = await DB.getAllRecords('sales');
        
        // Build unique customers
        const customers = [...new Set(records.map(r => r.customerName).filter(Boolean))].sort();
        
        // Item profit aggregation
        const itemProfits = {};
        records.forEach(r => {
            if (!itemProfits[r.itemName]) itemProfits[r.itemName] = 0;
            itemProfits[r.itemName] += Number(r.profit || 0);
        });
        
        // Apply filters
        let filtered = records;
        if (state.searchQuery) {
            filtered = Utils.searchFilter(filtered, state.searchQuery, ['saleId', 'customerName', 'itemName']);
        }
        filtered = Utils.filterByDateRange(filtered, 'date', state.filters.dateFrom, state.filters.dateTo);
        filtered = Utils.filterByField(filtered, 'customerName', state.filters.customer);
        
        // Sort
        filtered = Utils.sortData(filtered, state.sortField, state.sortDir);
        
        // Summary Stats
        const totalRevenue = records.reduce((s, r) => s + (Number(r.sellingPrice) * Number(r.quantity)), 0);
        const totalProfit = records.reduce((s, r) => s + Number(r.profit || 0), 0);
        const totalCost = totalRevenue - totalProfit;
        const avgMargin = totalRevenue > 0 ? ((totalProfit / totalRevenue) * 100).toFixed(1) : 0;
        
        // Render Summary
        let html = `
            <div class="section-header">
                <div>
                    <h2 class="section-title">Sales Management</h2>
                    <p class="section-description">Track sales of goods and calculate profitability.</p>
                </div>
            </div>

            <div class="grid-3-1 mb-lg">
                <div class="summary-row" style="margin-bottom:0">
                    <div class="summary-item">
                        <span class="summary-item-label">Total Revenue</span>
                        <span class="summary-item-value">${Utils.formatCurrency(totalRevenue)}</span>
                    </div>
                    <div class="summary-item">
                        <span class="summary-item-label">Total Profit</span>
                        <span class="summary-item-value text-success">${Utils.formatCurrency(totalProfit)}</span>
                    </div>
                    <div class="summary-item">
                        <span class="summary-item-label">Avg Margin</span>
                        <span class="summary-item-value">${avgMargin}%</span>
                    </div>
                    <div class="summary-item">
                        <span class="summary-item-label">Sales Count</span>
                        <span class="summary-item-value">${records.length}</span>
                    </div>
                </div>
                
                <div class="card" style="padding:var(--space-sm)">
                    <div class="chart-container chart-sm" style="padding:0; min-height: 120px">
                        <canvas id="profitabilityChart"></canvas>
                    </div>
                </div>
            </div>
            
        `;
        
        // Filter Bar
        const extraToolbar = `
            <div class="filter-group">
                <label>From</label>
                <input type="date" id="sal-filter-from" value="${state.filters.dateFrom}">
            </div>
            <div class="filter-group">
                <label>To</label>
                <input type="date" id="sal-filter-to" value="${state.filters.dateTo}">
            </div>
            <div class="filter-group">
                <label>Customer</label>
                ${Utils.renderSelect('filter-customer', customers, state.filters.customer, 'id="sal-filter-customer"')}
            </div>
            <button class="btn btn-ghost btn-sm" id="sal-filter-clear">Clear Filters</button>
        `;
        
        // Data Table
        html += Utils.renderDataTable({
            id: 'sales-table',
            columns: [
                { field: 'saleId', label: 'Sale ID', width: '120px' },
                { field: 'date', label: 'Date', type: 'date', width: '120px' },
                { field: 'customerName', label: 'Customer', width: '150px' },
                { field: 'itemName', label: 'Item Name', width: '180px' },
                { field: 'quantity', label: 'Qty', width: '80px' },
                { field: 'costPrice', label: 'Cost Price', type: 'currency', width: '120px' },
                { field: 'sellingPrice', label: 'Sell Price', type: 'currency', width: '120px' },
                { field: 'profit', label: 'Profit', render: v => {
                    const num = Number(v);
                    const color = num >= 0 ? 'text-success' : 'text-danger';
                    return `<span class="font-mono ${color}">${Utils.formatCurrency(num)}</span>`;
                }}
            ],
            data: filtered,
            page: state.page,
            pageSize: state.pageSize,
            searchQuery: state.searchQuery,
            sortField: state.sortField,
            sortDir: state.sortDir,
            onAdd: true,
            addLabel: 'Add Sale',
            showFooterTotal: true,
            totalField: 'profit',
            extraToolbar
        });
        
        container.innerHTML = html;
        bindEvents();
        
        setTimeout(() => {
            renderProfitChart(itemProfits);
        }, 50);
    }

    function renderProfitChart(itemProfits) {
        const ctx = document.getElementById('profitabilityChart');
        if (!ctx) return;
        
        const sortedItems = Object.entries(itemProfits)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);
            
        if (sortedItems.length === 0) return;

        const config = Utils.getChartDefaults();
        const chart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: sortedItems.map(i => i[0]),
                datasets: [{
                    data: sortedItems.map(i => i[1]),
                    backgroundColor: Utils.chartColors.categorical,
                    borderWidth: 0
                }]
            },
            options: {
                ...config,
                cutout: '60%',
                plugins: {
                    ...config.plugins,
                    legend: {
                        position: 'right',
                        labels: { boxWidth: 8, font: { size: 10 } }
                    }
                }
            }
        });
        Utils.registerChart('profitabilityChart', chart);
    }
    
    function bindEvents() {
        const tableContainer = document.getElementById('sales-table');
        if (!tableContainer) return;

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
                if (action === 'export-csv') Utils.exportToCSV(await DB.getAllRecords('sales'), `sales_${Utils.getToday()}`);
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
        bindFilter('sal-filter-from', 'dateFrom');
        bindFilter('sal-filter-to', 'dateTo');
        bindFilter('sal-filter-customer', 'customer');

        const clearBtn = document.getElementById('sal-filter-clear');
        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                state.filters = { dateFrom: '', dateTo: '', customer: '' };
                render();
            });
        }
    }

    async function showAddModal() {
        const fields = [
            { name: 'saleId', label: 'Sale ID', type: 'text', placeholder: 'Leave blank to auto-generate' },
            { name: 'date', label: 'Date', type: 'date', required: true, default: Utils.getToday() },
            { name: 'customerName', label: 'Customer Name', required: true },
            { name: 'itemName', label: 'Item Name', required: true },
            { name: 'quantity', label: 'Quantity', type: 'number', required: true, min: '1' },
            { name: 'costPrice', label: 'Cost Price', type: 'number', required: true, min: '0', step: '0.01' },
            { name: 'sellingPrice', label: 'Selling Price', type: 'number', required: true, min: '0', step: '0.01' },
            { name: 'profit', label: 'Profit (Auto)', type: 'readonly' },
            { name: 'notes', label: 'Notes', type: 'textarea' }
        ];

        const body = `<div id="sale-form-container">${Utils.renderForm(fields)}</div>`;
        const footer = `
            <button class="btn btn-ghost" onclick="Utils.hideModal()">Cancel</button>
            <button class="btn btn-primary" onclick="SalesModule.saveRecord()">Save Sale</button>
        `;

        Utils.showModal('Add Sale', body, footer);
        bindAutoCalc('sale-form-container');
    }

    async function showEditModal(id) {
        const record = await DB.getRecord('sales', Number(id));
        if (!record) return;

        const lock = await DB.lockRecord('sales', record.id);
        if (lock.locked) {
            Utils.showToast('error', 'Record Locked', `This record is currently being edited by ${lock.lockedBy}`);
            return;
        }

        const fields = [
            { name: 'saleId', label: 'Sale ID', type: 'text', placeholder: 'Leave blank to auto-generate' },
            { name: 'date', label: 'Date', type: 'date', required: true },
            { name: 'customerName', label: 'Customer Name', required: true },
            { name: 'itemName', label: 'Item Name', required: true },
            { name: 'quantity', label: 'Quantity', type: 'number', required: true, min: '1' },
            { name: 'costPrice', label: 'Cost Price', type: 'number', required: true, min: '0', step: '0.01' },
            { name: 'sellingPrice', label: 'Selling Price', type: 'number', required: true, min: '0', step: '0.01' },
            { name: 'profit', label: 'Profit', type: 'readonly' },
            { name: 'notes', label: 'Notes', type: 'textarea' }
        ];

        const body = `<div id="sale-form-container" data-edit-id="${id}">${Utils.renderForm(fields, record)}</div>`;
        const footer = `
            <button class="btn btn-ghost" onclick="SalesModule.cancelEdit(${id})">Cancel</button>
            <button class="btn btn-primary" onclick="SalesModule.saveRecord()">Update Sale</button>
        `;

        Utils.showModal('Edit Sale', body, footer, { persistent: true });
        bindAutoCalc('sale-form-container');
    }
    
    function bindAutoCalc(containerId) {
        const container = document.getElementById(containerId);
        if (!container) return;
        
        const qtyInput = container.querySelector('[name="quantity"]');
        const costInput = container.querySelector('[name="costPrice"]');
        const sellInput = container.querySelector('[name="sellingPrice"]');
        const profitInput = container.querySelector('[name="profit"]');
        
        const calc = () => {
            const qty = Number(qtyInput.value) || 0;
            const cost = Number(costInput.value) || 0;
            const sell = Number(sellInput.value) || 0;
            profitInput.value = ((sell - cost) * qty).toFixed(2);
        };
        
        if (qtyInput && costInput && sellInput && profitInput) {
            qtyInput.addEventListener('input', calc);
            costInput.addEventListener('input', calc);
            sellInput.addEventListener('input', calc);
        }
    }

    async function cancelEdit(id) {
        await DB.unlockRecord('sales', id);
        Utils.hideModal();
    }

    async function saveRecord() {
        const container = document.getElementById('sale-form-container');
        const data = Utils.getFormData(container);
        const editId = container.getAttribute('data-edit-id');
        
        data.quantity = Number(data.quantity);
        data.costPrice = Number(data.costPrice);
        data.sellingPrice = Number(data.sellingPrice);
        data.profit = (data.sellingPrice - data.costPrice) * data.quantity;
        
        const errors = DB.validateRecord('sales', data);
        if (errors.length > 0) {
            Utils.showFormErrors(container, errors);
            Utils.showToast('error', 'Validation Error', 'Please check fields.');
            return;
        }

        try {
            if (editId) {
                await DB.updateRecord('sales', Number(editId), data);
                await DB.unlockRecord('sales', Number(editId));
                Utils.showToast('success', 'Success', 'Sale updated successfully.');
            } else {
                if (!data.saleId || data.saleId.trim() === '') {
                    data.saleId = await DB.getNextId('SAL');
                }
                await DB.addRecord('sales', data);
                Utils.showToast('success', 'Success', 'Sale added successfully.');
            }
            Utils.hideModal();
            render();
        } catch (error) {
            if (error.message.includes('locked')) {
                Utils.showToast('error', 'Conflict', error.message);
            } else {
                Utils.showToast('error', 'Error', 'Failed to save record.');
            }
        }
    }

    function deleteRecord(id) {
        Utils.showConfirm(
            'Delete Sale',
            'Are you sure you want to delete this sale?',
            async () => {
                await DB.deleteRecord('sales', Number(id));
                Utils.showToast('success', 'Deleted', 'Sale deleted successfully.');
                render();
            }
        );
    }
    
    async function showHistoryModal(id) {
        const versions = await DB.getVersionHistory('sales', id);
        const body = Utils.renderVersionHistory(versions);
        
        window._restoreVersionSal = async (v) => {
            await DB.restoreVersion('sales', id, v);
            Utils.showToast('success', 'Restored', `Restored to version ${v}`);
            Utils.hideModal();
            render();
        };
        
        const modBody = body.replace(/data-action="restore-version" data-version="(\d+)"/g, 'onclick="window._restoreVersionSal($1)"');
        Utils.showModal(`Version History (Record #${id})`, modBody, '<button class="btn btn-ghost" onclick="Utils.hideModal()">Close</button>');
    }

    return { render, saveRecord, cancelEdit };
})();

App.registerModule('sales', SalesModule);
