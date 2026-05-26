/* ═══════════════════════════════════════════════════════════════
   NGO Accounting Suite — Backup Module
   ═══════════════════════════════════════════════════════════════ */

const BackupModule = window.BackupModule = (() => {
    let container;
    let state = {
        page: 1,
        pageSize: 15,
        logPage: 1
    };

    async function render() {
        container = document.getElementById('view-backup');
        if (!container) return;

        const backups = await DB.getBackups();
        const autoInterval = await DB.getSetting('autoBackupInterval', '30');
        
        let lastManual = 'Never';
        let lastAuto = 'Never';
        backups.forEach(b => {
            if (b.type === 'manual' && (lastManual === 'Never' || b.timestamp > lastManual)) lastManual = b.timestamp;
            if (b.type === 'auto' && (lastAuto === 'Never' || b.timestamp > lastAuto)) lastAuto = b.timestamp;
        });

        let html = `
            <div class="section-header">
                <div>
                    <h2 class="section-title">Backup & Recovery</h2>
                    <p class="section-description">Manage snapshots and view system audit logs.</p>
                </div>
                <div class="section-actions">
                    <button class="btn btn-primary" onclick="BackupModule.createBackup()">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg> Create Backup Now
                    </button>
                </div>
            </div>

            <div class="summary-row mb-lg">
                <div class="summary-item">
                    <span class="summary-item-label">Total Backups</span>
                    <span class="summary-item-value">${backups.length}</span>
                </div>
                <div class="summary-item">
                    <span class="summary-item-label">Last Manual Backup</span>
                    <span class="summary-item-value text-sm">${lastManual !== 'Never' ? Utils.formatDateTime(lastManual) : 'Never'}</span>
                </div>
                <div class="summary-item">
                    <span class="summary-item-label">Last Auto-Backup</span>
                    <span class="summary-item-value text-sm">${lastAuto !== 'Never' ? Utils.formatDateTime(lastAuto) : 'Never'}</span>
                </div>
                <div class="summary-item">
                    <span class="summary-item-label">Auto-Backup</span>
                    <span class="summary-item-value text-success">Every ${autoInterval} mins</span>
                </div>
            </div>

            <div class="grid-2 gap-lg">
                <!-- Backups List -->
                <div class="card">
                    <div class="card-header">
                        <h3 class="card-title">Backup History</h3>
                    </div>
                    <div class="table-wrapper">
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>Date/Time</th>
                                    <th>Type</th>
                                    <th class="text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${backups.sort((a,b) => b.timestamp.localeCompare(a.timestamp)).slice((state.page-1)*state.pageSize, state.page*state.pageSize).map(b => `
                                    <tr>
                                        <td>${Utils.formatDateTime(b.timestamp)}</td>
                                        <td><span class="badge ${b.type === 'manual' ? 'badge-primary' : 'badge-info'}">${b.type}</span></td>
                                        <td class="text-right">
                                            <button class="btn btn-ghost btn-sm" onclick="BackupModule.restoreBackup(${b.id})">Restore</button>
                                            <button class="btn btn-danger btn-sm" onclick="BackupModule.deleteBackup(${b.id})">Delete</button>
                                        </td>
                                    </tr>
                                `).join('') || '<tr><td colspan="3" class="text-center">No backups found</td></tr>'}
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Audit Log -->
                <div class="card">
                    <div class="card-header">
                        <h3 class="card-title">Recent Audit Log</h3>
                    </div>
                    <div class="table-wrapper">
                        <table class="data-table" id="audit-table">
                            <thead>
                                <tr>
                                    <th>Time</th>
                                    <th>User</th>
                                    <th>Action</th>
                                    <th>Record</th>
                                </tr>
                            </thead>
                            <tbody>
                                <!-- Rendered async -->
                                <tr><td colspan="4" class="text-center">Loading...</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;

        container.innerHTML = html;
        loadAuditLog();
    }
    
    async function loadAuditLog() {
        const logs = await DB.getAuditLog({ limit: 20 });
        const tbody = document.querySelector('#audit-table tbody');
        if (!tbody) return;
        
        const badgeMap = {
            'CREATE': 'badge-success',
            'UPDATE': 'badge-warning',
            'DELETE': 'badge-danger'
        };
        
        tbody.innerHTML = logs.map(l => `
            <tr>
                <td style="font-size:12px">${Utils.formatDateTime(l.timestamp)}</td>
                <td>${l.user}</td>
                <td><span class="badge ${badgeMap[l.action]}">${l.action}</span></td>
                <td><span class="text-muted">${l.sheetName}</span> #${l.recordId}</td>
            </tr>
        `).join('') || '<tr><td colspan="4" class="text-center">No audit logs</td></tr>';
    }

    async function createBackup() {
        try {
            await DB.createBackup('manual');
            Utils.showToast('success', 'Backup Created', 'Manual backup completed successfully.');
            render();
        } catch (e) {
            Utils.showToast('error', 'Error', e.message);
        }
    }

    async function restoreBackup(id) {
        Utils.showConfirm(
            'Restore Backup',
            'WARNING: Restoring this backup will overwrite ALL current data in the application. Ensure you have exported recent changes.',
            async () => {
                try {
                    await DB.restoreBackup(id);
                    Utils.showToast('success', 'Restored', 'Database restored successfully.');
                    setTimeout(() => location.reload(), 1500);
                } catch (e) {
                    Utils.showToast('error', 'Error', e.message);
                }
            }
        );
    }

    async function deleteBackup(id) {
        Utils.showConfirm(
            'Delete Backup',
            'Delete this backup permanently?',
            async () => {
                await DB.deleteBackup(id);
                Utils.showToast('success', 'Deleted', 'Backup removed.');
                render();
            }
        );
    }

    return { render, createBackup, restoreBackup, deleteBackup };
})();

App.registerModule('backup', BackupModule);
