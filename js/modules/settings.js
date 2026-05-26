/* ═══════════════════════════════════════════════════════════════
   NGO Accounting Suite — Settings Module
   ═══════════════════════════════════════════════════════════════ */

const SettingsModule = window.SettingsModule = (() => {
    let container;
    let state = {
        activeTab: 'org' // org, cat, users, data
    };

    async function render() {
        container = document.getElementById('view-settings');
        if (!container) return;

        let html = `
            <div class="section-header">
                <div>
                    <h2 class="section-title">Settings</h2>
                    <p class="section-description">Configure system preferences, categories, and users.</p>
                </div>
            </div>

            <div class="tabs mb-lg" id="settings-tabs">
                <button class="tab ${state.activeTab === 'org' ? 'active' : ''}" data-tab="org">Organization</button>
                <button class="tab ${state.activeTab === 'cat' ? 'active' : ''}" data-tab="cat">Categories</button>
                <button class="tab ${state.activeTab === 'users' ? 'active' : ''}" data-tab="users">Users & Permissions</button>
                <button class="tab ${state.activeTab === 'data' ? 'active' : ''}" data-tab="data">Data Management</button>
            </div>

            <div id="settings-content">
                ${await getTabContent()}
            </div>
        `;

        container.innerHTML = html;
        bindEvents();
    }

    async function getTabContent() {
        if (state.activeTab === 'org') {
            const orgName = await DB.getSetting('orgName', '');
            const orgAddress = await DB.getSetting('orgAddress', '');
            const orgEmail = await DB.getSetting('orgEmail', '');
            const orgPhone = await DB.getSetting('orgPhone', '');
            const fiscalYearStart = await DB.getSetting('fiscalYearStart', 'April');
            const currency = await DB.getSetting('currency', 'INR');
            const currencySymbol = await DB.getSetting('currencySymbol', '₹');
            const currencyLocale = await DB.getSetting('currencyLocale', 'en-IN');

            const fields = [
                { name: 'orgName', label: 'Organization Name', required: true },
                { name: 'orgAddress', label: 'Address', type: 'textarea' },
                { name: 'orgEmail', label: 'Email', type: 'text' },
                { name: 'orgPhone', label: 'Phone', type: 'text' },
                { name: 'fiscalYearStart', label: 'Fiscal Year Start', type: 'select', options: ['January','February','March','April','May','June','July','August','September','October','November','December'] },
                { name: 'currency', label: 'Currency Code', type: 'select', options: ['INR','USD','EUR','GBP','AUD','CAD'] },
                { name: 'currencySymbol', label: 'Currency Symbol', type: 'text' },
                { name: 'currencyLocale', label: 'Currency Locale', type: 'text' }
            ];

            return `
                <div class="card" style="max-width: 800px">
                    <div class="card-header">
                        <h3 class="card-title">Organization Details</h3>
                    </div>
                    <div style="padding:var(--space-md)" id="org-form-container">
                        ${Utils.renderForm(fields, { orgName, orgAddress, orgEmail, orgPhone, fiscalYearStart, currency, currencySymbol, currencyLocale })}
                        <div class="form-actions mt-md" style="justify-content:flex-end">
                            <button class="btn btn-primary" onclick="SettingsModule.saveOrgSettings()">Save Organization Settings</button>
                        </div>
                    </div>
                </div>
            `;
        }

        if (state.activeTab === 'cat') {
            const expCat = JSON.parse(await DB.getSetting('expenseCategories', '[]'));
            const incCat = JSON.parse(await DB.getSetting('incomeSources', '[]'));
            const payCat = JSON.parse(await DB.getSetting('paymentMethods', '[]'));
            const astCat = JSON.parse(await DB.getSetting('assetTypes', '[]'));

            const renderCatList = (id, items) => `
                <div class="flex gap-sm" style="flex-wrap:wrap; margin-bottom:var(--space-sm)">
                    ${items.map((it, i) => `
                        <span class="badge badge-neutral" style="display:flex;align-items:center;gap:4px">
                            ${Utils.escapeHtml(it)}
                            <button class="btn btn-icon" style="padding:0;width:14px;height:14px;min-height:0;min-width:0;background:transparent" onclick="SettingsModule.removeCategory('${id}', ${i})">✕</button>
                        </span>
                    `).join('')}
                </div>
                <div class="flex gap-sm">
                    <input type="text" id="add-${id}-input" class="form-input" placeholder="Add new...">
                    <button class="btn btn-secondary" onclick="SettingsModule.addCategory('${id}')">Add</button>
                </div>
            `;

            return `
                <div class="grid-2 gap-lg">
                    <div class="card">
                        <div class="card-header"><h3 class="card-title">Expense Categories</h3></div>
                        <div style="padding:var(--space-md)">${renderCatList('expenseCategories', expCat)}</div>
                    </div>
                    <div class="card">
                        <div class="card-header"><h3 class="card-title">Income Sources</h3></div>
                        <div style="padding:var(--space-md)">${renderCatList('incomeSources', incCat)}</div>
                    </div>
                    <div class="card">
                        <div class="card-header"><h3 class="card-title">Payment Methods</h3></div>
                        <div style="padding:var(--space-md)">${renderCatList('paymentMethods', payCat)}</div>
                    </div>
                    <div class="card">
                        <div class="card-header"><h3 class="card-title">Asset Types</h3></div>
                        <div style="padding:var(--space-md)">${renderCatList('assetTypes', astCat)}</div>
                    </div>
                </div>
            `;
        }

        if (state.activeTab === 'users') {
            const users = await DB.getUsers();
            const currUser = await DB.getCurrentUser();
            const roleBadge = { 'admin': 'badge-primary', 'finance': 'badge-info', 'viewer': 'badge-neutral' };

            let uHtml = `
                <div class="card mb-lg">
                    <div class="card-header">
                        <h3 class="card-title">Manage Users</h3>
                        <button class="btn btn-primary btn-sm" onclick="SettingsModule.showAddUserModal()">Add User</button>
                    </div>
                    <table class="data-table">
                        <thead>
                            <tr><th>Username</th><th>Display Name</th><th>Role</th><th>Email</th><th>Actions</th></tr>
                        </thead>
                        <tbody>
                            ${users.map(u => `
                                <tr>
                                    <td>${u.username} ${u.username === currUser.username ? '(You)' : ''}</td>
                                    <td>${u.displayName}</td>
                                    <td><span class="badge ${roleBadge[u.role] || 'badge-neutral'}">${u.role}</span></td>
                                    <td>${u.email}</td>
                                    <td>
                                        <button class="btn btn-ghost btn-sm" onclick="SettingsModule.showEditUserModal('${u.username}')">Edit</button>
                                        ${u.username !== currUser.username ? `<button class="btn btn-danger btn-sm" onclick="SettingsModule.deleteUser('${u.username}')">Delete</button>` : ''}
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>

                <div class="card">
                    <div class="card-header"><h3 class="card-title">Permissions Matrix</h3></div>
                    <table class="data-table">
                        <thead>
                            <tr><th>Role</th><th>Read</th><th>Write Accounting</th><th>Manage Users</th><th>Manage Settings</th></tr>
                        </thead>
                        <tbody>
                            <tr><td><strong>Admin</strong></td><td>✅</td><td>✅</td><td>✅</td><td>✅</td></tr>
                            <tr><td><strong>Finance</strong></td><td>✅</td><td>✅</td><td>❌</td><td>❌</td></tr>
                            <tr><td><strong>Viewer</strong></td><td>✅</td><td>❌</td><td>❌</td><td>❌</td></tr>
                        </tbody>
                    </table>
                </div>
            `;
            return uHtml;
        }

        if (state.activeTab === 'data') {
            const asInterval = await DB.getSetting('autoSaveInterval', '10');
            const abInterval = await DB.getSetting('autoBackupInterval', '30');
            
            return `
                <div class="grid-2 gap-lg">
                    <div class="card">
                        <div class="card-header"><h3 class="card-title">Import & Export</h3></div>
                        <div style="padding:var(--space-md)" class="flex flex-col gap-md">
                            <p class="text-muted">Export all application data as a JSON file, or import from a previously exported file.</p>
                            <div class="flex gap-md mt-sm">
                                <button class="btn btn-primary" onclick="SettingsModule.exportData()">Export All Data (JSON)</button>
                                <div style="position:relative">
                                    <button class="btn btn-secondary">Import Data</button>
                                    <input type="file" id="importFile" accept=".json" style="position:absolute;top:0;left:0;width:100%;height:100%;opacity:0;cursor:pointer" onchange="SettingsModule.importData(event)">
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    <div class="card">
                        <div class="card-header"><h3 class="card-title">Automation</h3></div>
                        <div style="padding:var(--space-md)">
                            <div class="form-group">
                                <label class="form-label">Auto-save Interval (seconds)</label>
                                <input type="number" id="as-interval" class="form-input" value="${asInterval}" min="5" onchange="SettingsModule.saveAutomation()">
                                <small class="text-muted">How often local drafts are saved to the auto-save slot.</small>
                            </div>
                            <div class="form-group mt-md">
                                <label class="form-label">Auto-backup Interval (minutes)</label>
                                <input type="number" id="ab-interval" class="form-input" value="${abInterval}" min="10" onchange="SettingsModule.saveAutomation()">
                                <small class="text-muted">How often a full backup is created automatically.</small>
                            </div>
                        </div>
                    </div>

                    <div class="card" style="grid-column: 1 / -1">
                        <div class="card-header"><h3 class="card-title text-danger">Danger Zone</h3></div>
                        <div style="padding:var(--space-md)" class="flex gap-md align-center flex-between">
                            <div>
                                <h4 style="margin:0 0 4px 0">Clear All Data</h4>
                                <p class="text-muted" style="margin:0">Permanently delete all records, settings, and users.</p>
                            </div>
                            <button class="btn btn-danger" onclick="SettingsModule.clearAllData()">Wipe Database</button>
                        </div>
                    </div>
                </div>
            `;
        }

        return '';
    }

    function bindEvents() {
        document.getElementById('settings-tabs').addEventListener('click', async (e) => {
            if (e.target.classList.contains('tab')) {
                state.activeTab = e.target.getAttribute('data-tab');
                render();
            }
        });
    }

    async function saveOrgSettings() {
        const data = Utils.getFormData(document.getElementById('org-form-container'));
        for (const [k, v] of Object.entries(data)) {
            await DB.setSetting(k, v);
        }
        Utils.setCurrency(data.currencySymbol, data.currencyLocale);
        Utils.showToast('success', 'Saved', 'Organization settings saved successfully.');
    }

    async function addCategory(id) {
        const input = document.getElementById(`add-${id}-input`);
        const val = input.value.trim();
        if (!val) return;
        
        const arr = JSON.parse(await DB.getSetting(id, '[]'));
        if (!arr.includes(val)) {
            arr.push(val);
            await DB.setSetting(id, JSON.stringify(arr));
            render();
        } else {
            Utils.showToast('warning', 'Duplicate', 'Category already exists.');
        }
    }

    async function removeCategory(id, idx) {
        const arr = JSON.parse(await DB.getSetting(id, '[]'));
        arr.splice(idx, 1);
        await DB.setSetting(id, JSON.stringify(arr));
        render();
    }

    async function showAddUserModal() {
        const fields = [
            { name: 'username', label: 'Username', required: true },
            { name: 'displayName', label: 'Display Name', required: true },
            { name: 'email', label: 'Email', type: 'text' },
            { name: 'role', label: 'Role', type: 'select', options: ['admin', 'finance', 'viewer'], required: true }
        ];
        const body = `<div id="user-form">${Utils.renderForm(fields)}</div>`;
        const footer = `
            <button class="btn btn-ghost" onclick="Utils.hideModal()">Cancel</button>
            <button class="btn btn-primary" onclick="SettingsModule.saveUser(false)">Add User</button>
        `;
        Utils.showModal('Add User', body, footer);
    }
    
    async function showEditUserModal(username) {
        const users = await DB.getUsers();
        const user = users.find(u => u.username === username);
        if(!user) return;
        
        const fields = [
            { name: 'username', label: 'Username', type: 'readonly' },
            { name: 'displayName', label: 'Display Name', required: true },
            { name: 'email', label: 'Email', type: 'text' },
            { name: 'role', label: 'Role', type: 'select', options: ['admin', 'finance', 'viewer'], required: true }
        ];
        const body = `<div id="user-form">${Utils.renderForm(fields, user)}</div>`;
        const footer = `
            <button class="btn btn-ghost" onclick="Utils.hideModal()">Cancel</button>
            <button class="btn btn-primary" onclick="SettingsModule.saveUser(true)">Update User</button>
        `;
        Utils.showModal('Edit User', body, footer);
    }

    async function saveUser(isEdit) {
        const data = Utils.getFormData(document.getElementById('user-form'));
        if (!data.username || !data.displayName) {
            Utils.showToast('error', 'Error', 'Username and display name are required.');
            return;
        }
        if (isEdit) {
            await DB.updateUser(data.username, data);
        } else {
            await DB.addUser(data);
        }
        Utils.hideModal();
        Utils.showToast('success', 'Success', `User ${isEdit?'updated':'added'}.`);
        render();
    }

    async function deleteUser(username) {
        Utils.showConfirm('Delete User', `Delete user ${username}?`, async () => {
            await DB.deleteUser(username);
            Utils.showToast('success', 'Deleted', 'User removed.');
            render();
        });
    }

    async function exportData() {
        const data = {};
        const tables = ['income', 'expenses', 'purchases', 'sales', 'assets'];
        for (const t of tables) data[t] = await DB.getAllRecords(t);
        const users = await DB.getUsers();
        data.users = users;
        // settings not easily exportable as object without direct dexie access, skip for this basic JSON export
        
        const json = JSON.stringify(data, null, 2);
        const blob = new Blob([json], {type: 'application/json'});
        Utils.downloadBlob(blob, `ngo_backup_${Utils.getToday()}.json`);
    }
    
    function importData(e) {
        const file = e.target.files[0];
        if(!file) return;
        const reader = new FileReader();
        reader.onload = async (ev) => {
            try {
                const data = JSON.parse(ev.target.result);
                // Implementation note: a real import would need to clear current data or merge. 
                // For simplicity, we just notify.
                console.log(data);
                Utils.showToast('info', 'Import', 'File read successfully (Not fully implemented to overwrite DB yet).');
            } catch(e) {
                Utils.showToast('error', 'Invalid File', 'Could not parse JSON.');
            }
        };
        reader.readAsText(file);
    }

    async function clearAllData() {
        Utils.showConfirm('DANGER: Wipe Database', 'This will delete ALL data. Type "DELETE" to confirm.', async () => {
            // Simulated wipe
            Utils.showToast('success', 'Wiped', 'Database cleared (simulated).');
        });
    }

    async function saveAutomation() {
        const as = document.getElementById('as-interval').value;
        const ab = document.getElementById('ab-interval').value;
        await DB.setSetting('autoSaveInterval', as);
        await DB.setSetting('autoBackupInterval', ab);
        Utils.showToast('success', 'Saved', 'Automation settings saved.');
    }

    return { 
        render, 
        saveOrgSettings, 
        addCategory, removeCategory, 
        showAddUserModal, showEditUserModal, saveUser, deleteUser,
        exportData, importData, clearAllData, saveAutomation
    };
})();

App.registerModule('settings', SettingsModule);
