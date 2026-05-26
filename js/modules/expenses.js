/* ═══════════════════════════════════════════════════════════════
   NGO Accounting Suite — Expenses Module
   ═══════════════════════════════════════════════════════════════ */

const ExpensesModule = window.ExpensesModule = (() => {
    let container;
    
    // State
    const state = {
        page: 1,
        pageSize: 25,
        searchQuery: '',
        sortField: 'date',
        sortDir: 'desc',
        filters: { dateFrom: '', dateTo: '', category: '', paymentMethod: '' }
    };
    
    // Badge mapping for categories
    const badgeMap = {
        'Office Supplies': 'badge-info',
        'Travel & Transport': 'badge-warning',
        'Program Activities': 'badge-primary',
        'Utilities': 'badge-neutral',
        'Rent': 'badge-danger',
        'Salaries & Wages': 'badge-success',
        'Professional Services': 'badge-primary',
        'Communication': 'badge-info',
        'Maintenance': 'badge-warning',
        'Training & Workshops': 'badge-primary',
        'Printing & Publications': 'badge-info',
        'Miscellaneous': 'badge-neutral'
    };

    async function init() {
        // Nothing special to initialize
    }

    async function render() {
        container = document.getElementById('view-expenses');
        if (!container) return;
        
        const records = await DB.getAllRecords('expenses');
        
        // Apply filters
        let filtered = records;
        if (state.searchQuery) {
            filtered = Utils.searchFilter(filtered, state.searchQuery, ['invoiceId', 'vendorName', 'description', 'category']);
        }
        filtered = Utils.filterByDateRange(filtered, 'date', state.filters.dateFrom, state.filters.dateTo);
        filtered = Utils.filterByField(filtered, 'category', state.filters.category);
        filtered = Utils.filterByField(filtered, 'paymentMethod', state.filters.paymentMethod);
        
        // Sort
        filtered = Utils.sortData(filtered, state.sortField, state.sortDir);
        
        // Summary Stats
        const currentMonth = new Date().toISOString().substring(0, 7); // YYYY-MM
        const totalAmount = records.reduce((s, r) => s + Number(r.amount || 0), 0);
        const thisMonthTotal = records.filter(r => r.date && r.date.startsWith(currentMonth)).reduce((s, r) => s + Number(r.amount || 0), 0);
        
        // Render Summary
        let html = `
            <div class="section-header">
                <div>
                    <h2 class="section-title">Expense Management</h2>
                    <p class="section-description">Track and manage outgoing funds.</p>
                </div>
            </div>
            
            <div class="summary-row">
                <div class="summary-item">
                    <span class="summary-item-label">Total Expenses</span>
                    <span class="summary-item-value text-danger">${Utils.formatCurrency(totalAmount)}</span>
                </div>
                <div class="summary-item">
                    <span class="summary-item-label">This Month</span>
                    <span class="summary-item-value">${Utils.formatCurrency(thisMonthTotal)}</span>
                </div>
                <div class="summary-item">
                    <span class="summary-item-label">Entries</span>
                    <span class="summary-item-value">${records.length}</span>
                </div>
            </div>
        `;
        
        // Settings dropdowns
        const categories = JSON.parse(await DB.getSetting('expenseCategories', '[]'));
        const payMethods = JSON.parse(await DB.getSetting('paymentMethods', '[]'));

        // Filter Bar
        const extraToolbar = `
            <div class="filter-group">
                <label>From</label>
                <input type="date" id="exp-filter-from" value="${state.filters.dateFrom}">
            </div>
            <div class="filter-group">
                <label>To</label>
                <input type="date" id="exp-filter-to" value="${state.filters.dateTo}">
            </div>
            <div class="filter-group">
                <label>Category</label>
                ${Utils.renderSelect('filter-category', categories, state.filters.category, 'id="exp-filter-category"')}
            </div>
            <div class="filter-group">
                <label>Payment</label>
                ${Utils.renderSelect('filter-payment', payMethods, state.filters.paymentMethod, 'id="exp-filter-payment"')}
            </div>
            <button class="btn btn-ghost btn-sm" id="exp-filter-clear">Clear Filters</button>
        `;
        
        // Data Table
        html += Utils.renderDataTable({
            id: 'expenses-table',
            columns: [
                { field: 'invoiceId', label: 'Invoice #', width: '120px' },
                { field: 'date', label: 'Date', type: 'date', width: '120px' },
                { field: 'category', label: 'Category', type: 'badge', badgeMap, width: '150px' },
                { field: 'description', label: 'Description', render: v => `<span class="truncate" style="display:inline-block;max-width:200px" title="${Utils.escapeHtml(v)}">${Utils.escapeHtml(v)}</span>` },
                { field: 'vendorName', label: 'Vendor', width: '150px' },
                { field: 'paymentMethod', label: 'Payment', width: '120px' },
                { field: 'amount', label: 'Amount', type: 'currency', width: '120px' }
            ],
            data: filtered,
            page: state.page,
            pageSize: state.pageSize,
            searchQuery: state.searchQuery,
            sortField: state.sortField,
            sortDir: state.sortDir,
            onAdd: true,
            addLabel: 'Add Expense',
            showFooterTotal: true,
            totalField: 'amount',
            extraToolbar
        });
        
        container.innerHTML = html;
        bindEvents();
    }
    
    function bindEvents() {
        // Table interactions
        const tableContainer = document.getElementById('expenses-table');
        if (!tableContainer) return;

        // Add extra button to actions cell for History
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
                if (action === 'export-csv') Utils.exportToCSV(await DB.getAllRecords('expenses'), `expenses_${Utils.getToday()}`);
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
            
            // Move focus to end of input if re-rendering while typing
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
        bindFilter('exp-filter-from', 'dateFrom');
        bindFilter('exp-filter-to', 'dateTo');
        bindFilter('exp-filter-category', 'category');
        bindFilter('exp-filter-payment', 'paymentMethod');

        const clearBtn = document.getElementById('exp-filter-clear');
        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                state.filters = { dateFrom: '', dateTo: '', category: '', paymentMethod: '' };
                render();
            });
        }
    }

    async function showAddModal() {
        const categories = JSON.parse(await DB.getSetting('expenseCategories', '[]'));
        const payMethods = JSON.parse(await DB.getSetting('paymentMethods', '[]'));
        
        const fields = [
            { name: 'invoiceId', label: 'Invoice ID', type: 'text', placeholder: 'Leave blank to auto-generate' },
            { name: 'date', label: 'Date', type: 'date', required: true, default: Utils.getToday() },
            { name: 'category', label: 'Category', type: 'select', options: categories, required: true },
            { name: 'vendorName', label: 'Vendor Name', required: true },
            { name: 'amount', label: 'Amount', type: 'number', required: true, min: '0', step: '0.01' },
            { name: 'paymentMethod', label: 'Payment Method', type: 'select', options: payMethods, required: true },
            { name: 'description', label: 'Description', type: 'textarea', required: true },
            { name: 'notes', label: 'Notes', type: 'textarea' }
        ];

        const body = `<div id="expense-form-container">${Utils.renderForm(fields)}</div>`;
        const footer = `
            <button class="btn btn-ghost" onclick="Utils.hideModal()">Cancel</button>
            <button class="btn btn-primary" onclick="ExpensesModule.saveRecord()">Save Expense</button>
        `;

        Utils.showModal('Add Expense', body, footer);
    }

    async function showEditModal(id) {
        const record = await DB.getRecord('expenses', Number(id));
        if (!record) return;

        // Try to lock
        const lock = await DB.lockRecord('expenses', record.id);
        if (lock.locked) {
            Utils.showToast('error', 'Record Locked', `This record is currently being edited by ${lock.lockedBy}`);
            return;
        }

        const categories = JSON.parse(await DB.getSetting('expenseCategories', '[]'));
        const payMethods = JSON.parse(await DB.getSetting('paymentMethods', '[]'));
        
        const fields = [
            { name: 'invoiceId', label: 'Invoice ID', type: 'text', placeholder: 'Leave blank to auto-generate' },
            { name: 'date', label: 'Date', type: 'date', required: true },
            { name: 'category', label: 'Category', type: 'select', options: categories, required: true },
            { name: 'vendorName', label: 'Vendor Name', required: true },
            { name: 'amount', label: 'Amount', type: 'number', required: true, min: '0', step: '0.01' },
            { name: 'paymentMethod', label: 'Payment Method', type: 'select', options: payMethods, required: true },
            { name: 'description', label: 'Description', type: 'textarea', required: true },
            { name: 'notes', label: 'Notes', type: 'textarea' }
        ];

        const body = `<div id="expense-form-container" data-edit-id="${id}">${Utils.renderForm(fields, record)}</div>`;
        const footer = `
            <button class="btn btn-ghost" onclick="ExpensesModule.cancelEdit(${id})">Cancel</button>
            <button class="btn btn-primary" onclick="ExpensesModule.saveRecord()">Update Expense</button>
        `;

        Utils.showModal('Edit Expense', body, footer, { persistent: true });
    }

    async function cancelEdit(id) {
        await DB.unlockRecord('expenses', id);
        Utils.hideModal();
    }

    async function saveRecord() {
        const container = document.getElementById('expense-form-container');
        const data = Utils.getFormData(container);
        const editId = container.getAttribute('data-edit-id');
        
        // Validate
        const errors = DB.validateRecord('expenses', data);
        if (errors.length > 0) {
            Utils.showFormErrors(container, errors);
            Utils.showToast('error', 'Validation Error', 'Please check the highlighted fields.');
            return;
        }

        try {
            data.amount = Number(data.amount);
            
            if (editId) {
                // Update existing
                await DB.updateRecord('expenses', Number(editId), data);
                await DB.unlockRecord('expenses', Number(editId));
                Utils.showToast('success', 'Success', 'Expense updated successfully.');
            } else {
                // Check duplicates before creating
                const dups = await DB.detectDuplicates('expenses', data, ['vendorName', 'amount', 'date'], { amountRange: 100, dayRange: 1 });
                if (dups.length > 0) {
                    Utils.showToast('warning', 'Duplicate Warning', 'A similar expense was found, but it has been saved.');
                }
                
                if (!data.invoiceId || data.invoiceId.trim() === '') {
                    data.invoiceId = await DB.getNextId('EXP');
                }
                data.time = new Date().toLocaleTimeString('en-IN');
                await DB.addRecord('expenses', data);
                Utils.showToast('success', 'Success', 'Expense added successfully.');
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
            'Delete Expense',
            'Are you sure you want to delete this expense? This action cannot be undone.',
            async () => {
                try {
                    await DB.deleteRecord('expenses', Number(id));
                    Utils.showToast('success', 'Deleted', 'Expense deleted successfully.');
                    render();
                } catch (e) {
                    Utils.showToast('error', 'Error', 'Failed to delete record.');
                }
            }
        );
    }
    
    async function showHistoryModal(id) {
        const versions = await DB.getVersionHistory('expenses', id);
        const body = Utils.renderVersionHistory(versions);
        
        // Expose restore globally temporarily for inline click
        window._restoreVersionExp = async (v) => {
            try {
                await DB.restoreVersion('expenses', id, v);
                Utils.showToast('success', 'Restored', `Restored to version ${v}`);
                Utils.hideModal();
                render();
            } catch(e) {
                Utils.showToast('error', 'Error', 'Failed to restore version');
            }
        };
        
        // Add onclick to restore buttons
        const modBody = body.replace(/data-action="restore-version" data-version="(\d+)"/g, 'onclick="window._restoreVersionExp($1)"');

        Utils.showModal(`Version History (Record #${id})`, modBody, '<button class="btn btn-ghost" onclick="Utils.hideModal()">Close</button>');
    }

    return { 
        init, 
        render,
        saveRecord,
        cancelEdit
    };
})();

App.registerModule('expenses', ExpensesModule);
