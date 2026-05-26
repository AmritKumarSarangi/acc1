/* ═══════════════════════════════════════════════════════════════
   NGO Accounting Suite — Purchases Module
   ═══════════════════════════════════════════════════════════════ */

const PurchasesModule = window.PurchasesModule = (() => {
    let container;
    
    // State
    const state = {
        page: 1,
        pageSize: 25,
        searchQuery: '',
        sortField: 'date',
        sortDir: 'desc',
        filters: { dateFrom: '', dateTo: '', vendor: '' }
    };

    async function render() {
        container = document.getElementById('view-purchases');
        if (!container) return;
        
        const records = await DB.getAllRecords('purchases');
        
        // Build unique vendors for filter
        const vendors = [...new Set(records.map(r => r.vendor).filter(Boolean))].sort();
        
        // Calculate inventory summary
        const inventory = {};
        records.forEach(r => {
            if (!inventory[r.itemName]) inventory[r.itemName] = 0;
            inventory[r.itemName] += Number(r.quantity || 0);
        });
        
        // Apply filters
        let filtered = records;
        if (state.searchQuery) {
            filtered = Utils.searchFilter(filtered, state.searchQuery, ['purchaseId', 'itemName', 'vendor']);
        }
        filtered = Utils.filterByDateRange(filtered, 'date', state.filters.dateFrom, state.filters.dateTo);
        filtered = Utils.filterByField(filtered, 'vendor', state.filters.vendor);
        
        // Sort
        filtered = Utils.sortData(filtered, state.sortField, state.sortDir);
        
        // Summary Stats
        const currentMonth = new Date().toISOString().substring(0, 7);
        const totalAmount = records.reduce((s, r) => s + Number(r.totalCost || 0), 0);
        const totalItems = Object.keys(inventory).length;
        const thisMonthTotal = records.filter(r => r.date && r.date.startsWith(currentMonth)).reduce((s, r) => s + Number(r.totalCost || 0), 0);
        
        // Render Summary
        let html = `
            <div class="section-header">
                <div>
                    <h2 class="section-title">Purchase Management</h2>
                    <p class="section-description">Track purchased items, inventory, and vendor payments.</p>
                </div>
            </div>

            <div class="summary-row">
                <div class="summary-item">
                    <span class="summary-item-label">Total Purchases</span>
                    <span class="summary-item-value">${Utils.formatCurrency(totalAmount)}</span>
                </div>
                <div class="summary-item">
                    <span class="summary-item-label">This Month</span>
                    <span class="summary-item-value">${Utils.formatCurrency(thisMonthTotal)}</span>
                </div>
                <div class="summary-item">
                    <span class="summary-item-label">Unique Items</span>
                    <span class="summary-item-value">${totalItems}</span>
                </div>
                <div class="summary-item">
                    <span class="summary-item-label">Vendors</span>
                    <span class="summary-item-value">${vendors.length}</span>
                </div>
            </div>
        `;
        
        // Filter Bar
        const extraToolbar = `
            <div class="filter-group">
                <label>From</label>
                <input type="date" id="pur-filter-from" value="${state.filters.dateFrom}">
            </div>
            <div class="filter-group">
                <label>To</label>
                <input type="date" id="pur-filter-to" value="${state.filters.dateTo}">
            </div>
            <div class="filter-group">
                <label>Vendor</label>
                ${Utils.renderSelect('filter-vendor', vendors, state.filters.vendor, 'id="pur-filter-vendor"')}
            </div>
            <button class="btn btn-ghost btn-sm" id="pur-filter-clear">Clear Filters</button>
        `;
        
        // Data Table
        html += Utils.renderDataTable({
            id: 'purchases-table',
            columns: [
                { field: 'purchaseId', label: 'Purchase ID', width: '120px' },
                { field: 'date', label: 'Date', type: 'date', width: '120px' },
                { field: 'itemName', label: 'Item Name', width: '200px' },
                { field: 'vendor', label: 'Vendor', width: '150px' },
                { field: 'quantity', label: 'Qty', width: '80px' },
                { field: 'unitCost', label: 'Unit Cost', type: 'currency', width: '120px' },
                { field: 'totalCost', label: 'Total Cost', type: 'currency', width: '120px' }
            ],
            data: filtered,
            page: state.page,
            pageSize: state.pageSize,
            searchQuery: state.searchQuery,
            sortField: state.sortField,
            sortDir: state.sortDir,
            onAdd: true,
            addLabel: 'Add Purchase',
            showFooterTotal: true,
            totalField: 'totalCost',
            extraToolbar
        });
        
        container.innerHTML = html;
        bindEvents();
    }
    
    function bindEvents() {
        const tableContainer = document.getElementById('purchases-table');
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
                if (action === 'export-csv') Utils.exportToCSV(await DB.getAllRecords('purchases'), `purchases_${Utils.getToday()}`);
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
        bindFilter('pur-filter-from', 'dateFrom');
        bindFilter('pur-filter-to', 'dateTo');
        bindFilter('pur-filter-vendor', 'vendor');

        const clearBtn = document.getElementById('pur-filter-clear');
        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                state.filters = { dateFrom: '', dateTo: '', vendor: '' };
                render();
            });
        }
    }

    async function showAddModal() {
        const fields = [
            { name: 'purchaseId', label: 'Purchase ID', type: 'text', placeholder: 'Leave blank to auto-generate' },
            { name: 'date', label: 'Date', type: 'date', required: true, default: Utils.getToday() },
            { name: 'itemName', label: 'Item Name', required: true },
            { name: 'vendor', label: 'Vendor Name', required: true },
            { name: 'quantity', label: 'Quantity', type: 'number', required: true, min: '1' },
            { name: 'unitCost', label: 'Unit Cost', type: 'number', required: true, min: '0', step: '0.01' },
            { name: 'totalCost', label: 'Total Cost (Auto)', type: 'readonly' },
            { name: 'notes', label: 'Notes', type: 'textarea' }
        ];

        const body = `<div id="purchase-form-container">${Utils.renderForm(fields)}</div>`;
        const footer = `
            <button class="btn btn-ghost" onclick="Utils.hideModal()">Cancel</button>
            <button class="btn btn-primary" onclick="PurchasesModule.saveRecord()">Save Purchase</button>
        `;

        Utils.showModal('Add Purchase', body, footer);
        bindAutoCalc('purchase-form-container');
    }

    async function showEditModal(id) {
        const record = await DB.getRecord('purchases', Number(id));
        if (!record) return;

        const lock = await DB.lockRecord('purchases', record.id);
        if (lock.locked) {
            Utils.showToast('error', 'Record Locked', `This record is currently being edited by ${lock.lockedBy}`);
            return;
        }

        const fields = [
            { name: 'purchaseId', label: 'Purchase ID', type: 'text', placeholder: 'Leave blank to auto-generate' },
            { name: 'date', label: 'Date', type: 'date', required: true },
            { name: 'itemName', label: 'Item Name', required: true },
            { name: 'vendor', label: 'Vendor Name', required: true },
            { name: 'quantity', label: 'Quantity', type: 'number', required: true, min: '1' },
            { name: 'unitCost', label: 'Unit Cost', type: 'number', required: true, min: '0', step: '0.01' },
            { name: 'totalCost', label: 'Total Cost', type: 'readonly' },
            { name: 'notes', label: 'Notes', type: 'textarea' }
        ];

        const body = `<div id="purchase-form-container" data-edit-id="${id}">${Utils.renderForm(fields, record)}</div>`;
        const footer = `
            <button class="btn btn-ghost" onclick="PurchasesModule.cancelEdit(${id})">Cancel</button>
            <button class="btn btn-primary" onclick="PurchasesModule.saveRecord()">Update Purchase</button>
        `;

        Utils.showModal('Edit Purchase', body, footer, { persistent: true });
        bindAutoCalc('purchase-form-container');
    }
    
    function bindAutoCalc(containerId) {
        const container = document.getElementById(containerId);
        if (!container) return;
        
        const qtyInput = container.querySelector('[name="quantity"]');
        const costInput = container.querySelector('[name="unitCost"]');
        const totalInput = container.querySelector('[name="totalCost"]');
        
        const calc = () => {
            const qty = Number(qtyInput.value) || 0;
            const cost = Number(costInput.value) || 0;
            totalInput.value = (qty * cost).toFixed(2);
        };
        
        if (qtyInput && costInput && totalInput) {
            qtyInput.addEventListener('input', calc);
            costInput.addEventListener('input', calc);
        }
    }

    async function cancelEdit(id) {
        await DB.unlockRecord('purchases', id);
        Utils.hideModal();
    }

    async function saveRecord() {
        const container = document.getElementById('purchase-form-container');
        const data = Utils.getFormData(container);
        const editId = container.getAttribute('data-edit-id');
        
        data.quantity = Number(data.quantity);
        data.unitCost = Number(data.unitCost);
        data.totalCost = data.quantity * data.unitCost; // Recalc server side
        
        const errors = DB.validateRecord('purchases', data);
        if (errors.length > 0) {
            Utils.showFormErrors(container, errors);
            Utils.showToast('error', 'Validation Error', 'Please check the highlighted fields.');
            return;
        }

        try {
            if (editId) {
                await DB.updateRecord('purchases', Number(editId), data);
                await DB.unlockRecord('purchases', Number(editId));
                Utils.showToast('success', 'Success', 'Purchase updated successfully.');
            } else {
                const dups = await DB.detectDuplicates('purchases', data, ['itemName', 'vendor', 'date'], { dayRange: 1 });
                if (dups.length > 0) {
                    Utils.showToast('warning', 'Duplicate Warning', 'Similar purchase saved.');
                }
                
                if (!data.purchaseId || data.purchaseId.trim() === '') {
                    data.purchaseId = await DB.getNextId('PUR');
                }
                await DB.addRecord('purchases', data);
                Utils.showToast('success', 'Success', 'Purchase added successfully.');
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
            'Delete Purchase',
            'Are you sure you want to delete this purchase?',
            async () => {
                await DB.deleteRecord('purchases', Number(id));
                Utils.showToast('success', 'Deleted', 'Purchase deleted successfully.');
                render();
            }
        );
    }
    
    async function showHistoryModal(id) {
        const versions = await DB.getVersionHistory('purchases', id);
        const body = Utils.renderVersionHistory(versions);
        
        window._restoreVersionPur = async (v) => {
            await DB.restoreVersion('purchases', id, v);
            Utils.showToast('success', 'Restored', `Restored to version ${v}`);
            Utils.hideModal();
            render();
        };
        
        const modBody = body.replace(/data-action="restore-version" data-version="(\d+)"/g, 'onclick="window._restoreVersionPur($1)"');
        Utils.showModal(`Version History (Record #${id})`, modBody, '<button class="btn btn-ghost" onclick="Utils.hideModal()">Close</button>');
    }

    return { render, saveRecord, cancelEdit };
})();

App.registerModule('purchases', PurchasesModule);
