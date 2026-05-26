/* ═══════════════════════════════════════════════════════════════
   NGO Accounting Suite — Assets Module
   ═══════════════════════════════════════════════════════════════ */

const AssetsModule = window.AssetsModule = (() => {
    let container;
    
    // State
    const state = {
        page: 1,
        pageSize: 25,
        searchQuery: '',
        sortField: 'assetId',
        sortDir: 'desc',
        filters: { type: '', status: '', method: '' }
    };
    
    const badgeMap = {
        'Active': 'badge-success',
        'Fully Depreciated': 'badge-warning',
        'Disposed': 'badge-danger',
        'Furniture': 'badge-primary',
        'Electronics': 'badge-info',
        'Vehicles': 'badge-warning',
        'Office Equipment': 'badge-neutral',
        'Software': 'badge-info',
        'Land & Building': 'badge-primary',
        'Other': 'badge-neutral'
    };

    async function render() {
        container = document.getElementById('view-assets');
        if (!container) return;
        
        const records = await DB.getAllRecords('assets');
        
        // Settings dropdowns
        const assetTypes = JSON.parse(await DB.getSetting('assetTypes', '[]'));
        
        // Apply filters
        let filtered = records;
        if (state.searchQuery) {
            filtered = Utils.searchFilter(filtered, state.searchQuery, ['assetId', 'assetName', 'assetType']);
        }
        filtered = Utils.filterByField(filtered, 'assetType', state.filters.type);
        filtered = Utils.filterByField(filtered, 'status', state.filters.status);
        filtered = Utils.filterByField(filtered, 'depreciationMethod', state.filters.method);
        
        // Sort
        filtered = Utils.sortData(filtered, state.sortField, state.sortDir);
        
        // Summary Stats
        const totalInitial = records.reduce((s, r) => s + Number(r.initialValue || 0), 0);
        const totalCurrent = records.reduce((s, r) => s + Number(r.currentValue || 0), 0);
        const totalDep = totalInitial - totalCurrent;
        const activeCount = records.filter(r => r.status === 'Active').length;
        
        // Render Summary
        let html = `
            <div class="section-header">
                <div>
                    <h2 class="section-title">Asset Management</h2>
                    <p class="section-description">Track fixed assets and calculate depreciation.</p>
                </div>
                <div class="section-actions">
                    <button class="btn btn-secondary" onclick="AssetsModule.recalculateAll()">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.59-9.21l5.64 5.64"/></svg> Recalculate All
                    </button>
                </div>
            </div>

            <div class="summary-row">
                <div class="summary-item">
                    <span class="summary-item-label">Total Assets (Initial)</span>
                    <span class="summary-item-value">${Utils.formatCurrency(totalInitial)}</span>
                </div>
                <div class="summary-item">
                    <span class="summary-item-label">Current Value</span>
                    <span class="summary-item-value text-info">${Utils.formatCurrency(totalCurrent)}</span>
                </div>
                <div class="summary-item">
                    <span class="summary-item-label">Total Depreciation</span>
                    <span class="summary-item-value text-danger">${Utils.formatCurrency(totalDep)}</span>
                </div>
                <div class="summary-item">
                    <span class="summary-item-label">Active Assets</span>
                    <span class="summary-item-value">${activeCount} / ${records.length}</span>
                </div>
            </div>
        `;
        
        // Filter Bar
        const extraToolbar = `
            <div class="filter-group">
                <label>Type</label>
                ${Utils.renderSelect('filter-type', assetTypes, state.filters.type, 'id="ast-filter-type"')}
            </div>
            <div class="filter-group">
                <label>Status</label>
                <select id="ast-filter-status" class="form-select">
                    <option value="">All</option>
                    <option value="Active" ${state.filters.status === 'Active' ? 'selected' : ''}>Active</option>
                    <option value="Fully Depreciated" ${state.filters.status === 'Fully Depreciated' ? 'selected' : ''}>Fully Depreciated</option>
                    <option value="Disposed" ${state.filters.status === 'Disposed' ? 'selected' : ''}>Disposed</option>
                </select>
            </div>
            <div class="filter-group">
                <label>Method</label>
                <select id="ast-filter-method" class="form-select">
                    <option value="">All</option>
                    <option value="Straight Line" ${state.filters.method === 'Straight Line' ? 'selected' : ''}>Straight Line</option>
                    <option value="Reducing Balance" ${state.filters.method === 'Reducing Balance' ? 'selected' : ''}>Reducing Balance</option>
                </select>
            </div>
            <button class="btn btn-ghost btn-sm" id="ast-filter-clear">Clear Filters</button>
        `;
        
        // Data Table
        html += Utils.renderDataTable({
            id: 'assets-table',
            columns: [
                { field: 'assetId', label: 'Asset ID', width: '100px' },
                { field: 'assetName', label: 'Asset Name', width: '180px', render: (v, r) => `<a href="#" onclick="AssetsModule.showSchedule(${r.id}); return false;" class="text-primary">${Utils.escapeHtml(v)}</a>` },
                { field: 'assetType', label: 'Type', type: 'badge', badgeMap, width: '120px' },
                { field: 'purchaseDate', label: 'Purchase Date', type: 'date', width: '110px' },
                { field: 'initialValue', label: 'Initial Value', type: 'currency', width: '110px' },
                { field: 'currentValue', label: 'Current Value', type: 'currency', width: '110px' },
                { field: 'depreciationMethod', label: 'Method', width: '120px', render: v => `<span style="font-size:11px">${v}</span>` },
                { field: 'status', label: 'Status', type: 'badge', badgeMap, width: '120px' }
            ],
            data: filtered,
            page: state.page,
            pageSize: state.pageSize,
            searchQuery: state.searchQuery,
            sortField: state.sortField,
            sortDir: state.sortDir,
            onAdd: true,
            addLabel: 'Add Asset',
            showFooterTotal: true,
            totalField: 'currentValue',
            extraToolbar
        });
        
        container.innerHTML = html;
        bindEvents();
    }
    
    function bindEvents() {
        const tableContainer = document.getElementById('assets-table');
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
                if (action === 'export-csv') Utils.exportToCSV(await DB.getAllRecords('assets'), `assets_${Utils.getToday()}`);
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
        bindFilter('ast-filter-type', 'type');
        bindFilter('ast-filter-status', 'status');
        bindFilter('ast-filter-method', 'method');

        const clearBtn = document.getElementById('ast-filter-clear');
        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                state.filters = { type: '', status: '', method: '' };
                render();
            });
        }
    }

    async function showAddModal() {
        const assetTypes = JSON.parse(await DB.getSetting('assetTypes', '[]'));
        const fields = [
            { name: 'assetId', label: 'Asset ID', type: 'text', placeholder: 'Leave blank to auto-generate' },
            { name: 'assetName', label: 'Asset Name', required: true },
            { name: 'assetType', label: 'Type', type: 'select', options: assetTypes, required: true },
            { name: 'purchaseDate', label: 'Purchase Date', type: 'date', required: true, default: Utils.getToday() },
            { name: 'initialValue', label: 'Initial Value', type: 'number', required: true, min: '0', step: '0.01' },
            { name: 'salvageValue', label: 'Salvage Value', type: 'number', required: true, min: '0', step: '0.01' },
            { name: 'usefulLife', label: 'Useful Life (Years)', type: 'number', required: true, min: '1' },
            { name: 'depreciationMethod', label: 'Depreciation Method', type: 'select', options: ['Straight Line', 'Reducing Balance'], required: true },
            { name: 'depreciationRate', label: 'Depreciation Rate (%)', type: 'number', min: '0', max: '100', step: '0.01' },
            { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Fully Depreciated', 'Disposed'], default: 'Active' },
            { name: 'notes', label: 'Notes', type: 'textarea' }
        ];

        const body = `<div id="asset-form-container">${Utils.renderForm(fields)}</div>`;
        const footer = `
            <button class="btn btn-ghost" onclick="Utils.hideModal()">Cancel</button>
            <button class="btn btn-primary" onclick="AssetsModule.saveRecord()">Save Asset</button>
        `;

        Utils.showModal('Add Asset', body, footer);
        bindInitValueCalc();
    }

    async function showEditModal(id) {
        const record = await DB.getRecord('assets', Number(id));
        if (!record) return;

        const lock = await DB.lockRecord('assets', record.id);
        if (lock.locked) {
            Utils.showToast('error', 'Record Locked', `This record is currently being edited by ${lock.lockedBy}`);
            return;
        }

        const assetTypes = JSON.parse(await DB.getSetting('assetTypes', '[]'));
        const fields = [
            { name: 'assetId', label: 'Asset ID', type: 'text', placeholder: 'Leave blank to auto-generate' },
            { name: 'assetName', label: 'Asset Name', required: true },
            { name: 'assetType', label: 'Type', type: 'select', options: assetTypes, required: true },
            { name: 'purchaseDate', label: 'Purchase Date', type: 'date', required: true },
            { name: 'initialValue', label: 'Initial Value', type: 'number', required: true, min: '0', step: '0.01' },
            { name: 'salvageValue', label: 'Salvage Value', type: 'number', required: true, min: '0', step: '0.01' },
            { name: 'usefulLife', label: 'Useful Life (Years)', type: 'number', required: true, min: '1' },
            { name: 'depreciationMethod', label: 'Depreciation Method', type: 'select', options: ['Straight Line', 'Reducing Balance'], required: true },
            { name: 'depreciationRate', label: 'Depreciation Rate (%)', type: 'number', min: '0', max: '100', step: '0.01' },
            { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Fully Depreciated', 'Disposed'] },
            { name: 'notes', label: 'Notes', type: 'textarea' }
        ];

        const body = `<div id="asset-form-container" data-edit-id="${id}">${Utils.renderForm(fields, record)}</div>`;
        const footer = `
            <button class="btn btn-ghost" onclick="AssetsModule.cancelEdit(${id})">Cancel</button>
            <button class="btn btn-primary" onclick="AssetsModule.saveRecord()">Update Asset</button>
        `;

        Utils.showModal('Edit Asset', body, footer, { persistent: true });
        bindInitValueCalc();
    }
    
    function bindInitValueCalc() {
        const container = document.getElementById('asset-form-container');
        if (!container) return;
        
        const initInput = container.querySelector('[name="initialValue"]');
        const salInput = container.querySelector('[name="salvageValue"]');
        const methodSelect = container.querySelector('[name="depreciationMethod"]');
        const rateInput = container.querySelector('[name="depreciationRate"]');
        
        const calcSal = () => {
            if (!salInput.value || salInput.value === '0') {
                const init = Number(initInput.value) || 0;
                salInput.value = (init * 0.05).toFixed(2); // Default 5% salvage
            }
        };
        
        const checkMethod = () => {
            if (methodSelect.value === 'Reducing Balance') {
                rateInput.closest('.form-group').style.display = 'block';
            } else {
                rateInput.closest('.form-group').style.display = 'none';
            }
        };
        
        if (initInput && salInput) {
            initInput.addEventListener('change', calcSal);
        }
        if (methodSelect && rateInput) {
            methodSelect.addEventListener('change', checkMethod);
            checkMethod(); // init
        }
    }

    function calculateCurrentValue(asset) {
        if (asset.status === 'Disposed') return 0;
        
        const purchaseDate = new Date(asset.purchaseDate);
        const now = new Date();
        const yearsOwned = Math.max(0, (now.getTime() - purchaseDate.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
        
        let currentValue = asset.initialValue;
        
        if (asset.depreciationMethod === 'Straight Line') {
            const annualDep = (asset.initialValue - asset.salvageValue) / asset.usefulLife;
            currentValue = asset.initialValue - (annualDep * yearsOwned);
        } else if (asset.depreciationMethod === 'Reducing Balance') {
            const rate = (asset.depreciationRate || 10) / 100;
            currentValue = asset.initialValue * Math.pow(1 - rate, yearsOwned);
        }
        
        return Math.max(asset.salvageValue, Math.round(currentValue * 100) / 100);
    }

    async function cancelEdit(id) {
        await DB.unlockRecord('assets', id);
        Utils.hideModal();
    }

    async function saveRecord() {
        const container = document.getElementById('asset-form-container');
        const data = Utils.getFormData(container);
        const editId = container.getAttribute('data-edit-id');
        
        data.initialValue = Number(data.initialValue);
        data.salvageValue = Number(data.salvageValue);
        data.usefulLife = Number(data.usefulLife);
        data.depreciationRate = Number(data.depreciationRate) || 0;
        
        data.currentValue = calculateCurrentValue(data);
        if (data.status !== 'Disposed') {
            data.status = data.currentValue <= data.salvageValue ? 'Fully Depreciated' : 'Active';
        }
        
        const errors = DB.validateRecord('assets', data);
        if (errors.length > 0) {
            Utils.showFormErrors(container, errors);
            Utils.showToast('error', 'Validation Error', 'Please check fields.');
            return;
        }

        try {
            if (editId) {
                await DB.updateRecord('assets', Number(editId), data);
                await DB.unlockRecord('assets', Number(editId));
                Utils.showToast('success', 'Success', 'Asset updated successfully.');
            } else {
                if (!data.assetId || data.assetId.trim() === '') {
                    data.assetId = await DB.getNextId('AST');
                }
                await DB.addRecord('assets', data);
                Utils.showToast('success', 'Success', 'Asset added successfully.');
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
            'Delete Asset',
            'Are you sure you want to delete this asset?',
            async () => {
                await DB.deleteRecord('assets', Number(id));
                Utils.showToast('success', 'Deleted', 'Asset deleted successfully.');
                render();
            }
        );
    }
    
    async function showHistoryModal(id) {
        const versions = await DB.getVersionHistory('assets', id);
        const body = Utils.renderVersionHistory(versions);
        window._restoreVersionAst = async (v) => {
            await DB.restoreVersion('assets', id, v);
            Utils.showToast('success', 'Restored', `Restored to version ${v}`);
            Utils.hideModal();
            render();
        };
        const modBody = body.replace(/data-action="restore-version" data-version="(\d+)"/g, 'onclick="window._restoreVersionAst($1)"');
        Utils.showModal(`Version History (Record #${id})`, modBody, '<button class="btn btn-ghost" onclick="Utils.hideModal()">Close</button>');
    }
    
    async function recalculateAll() {
        const records = await DB.getAllRecords('assets');
        let updated = 0;
        for (const r of records) {
            if (r.status === 'Disposed') continue;
            const newVal = calculateCurrentValue(r);
            if (Math.abs(newVal - r.currentValue) > 0.01) {
                r.currentValue = newVal;
                r.status = r.currentValue <= r.salvageValue ? 'Fully Depreciated' : 'Active';
                await DB.updateRecord('assets', r.id, r);
                updated++;
            }
        }
        Utils.showToast('success', 'Recalculated', `Updated depreciation for ${updated} assets.`);
        render();
    }
    
    async function showSchedule(id) {
        const r = await DB.getRecord('assets', Number(id));
        if (!r) return;
        
        let html = `
            <div style="margin-bottom: var(--space-md)">
                <div class="grid-2 gap-sm">
                    <div><strong>Asset:</strong> ${Utils.escapeHtml(r.assetName)}</div>
                    <div><strong>Purchase Date:</strong> ${Utils.formatDate(r.purchaseDate)}</div>
                    <div><strong>Initial Value:</strong> ${Utils.formatCurrency(r.initialValue)}</div>
                    <div><strong>Method:</strong> ${r.depreciationMethod}</div>
                </div>
            </div>
            <table class="data-table">
                <thead>
                    <tr><th>Year</th><th class="text-right">Opening</th><th class="text-right">Depreciation</th><th class="text-right">Closing</th></tr>
                </thead>
                <tbody>
        `;
        
        let val = r.initialValue;
        for (let i = 1; i <= Math.min(r.usefulLife, 50); i++) {
            if (val <= r.salvageValue) break;
            
            let dep = 0;
            if (r.depreciationMethod === 'Straight Line') {
                dep = (r.initialValue - r.salvageValue) / r.usefulLife;
            } else {
                const rate = (r.depreciationRate || 10) / 100;
                dep = val * rate;
            }
            
            // Adjust final year if it dips below salvage
            if (val - dep < r.salvageValue) {
                dep = val - r.salvageValue;
            }
            
            html += `
                <tr>
                    <td>Year ${i}</td>
                    <td class="text-right">${Utils.formatCurrency(val)}</td>
                    <td class="text-right text-danger">${Utils.formatCurrency(dep)}</td>
                    <td class="text-right">${Utils.formatCurrency(val - dep)}</td>
                </tr>
            `;
            val -= dep;
            if (val <= r.salvageValue) {
                html += `<tr><td colspan="4" class="text-center text-muted" style="font-size:12px">Fully Depreciated (Salvage Value: ${Utils.formatCurrency(r.salvageValue)})</td></tr>`;
                break;
            }
        }
        
        html += `</tbody></table>`;
        Utils.showModal(`Depreciation Schedule - ${r.assetId}`, html, '<button class="btn btn-primary" onclick="Utils.hideModal()">Close</button>', { size: 'lg' });
    }

    return { render, saveRecord, cancelEdit, recalculateAll, showSchedule };
})();

App.registerModule('assets', AssetsModule);
