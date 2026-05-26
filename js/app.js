/* ═══════════════════════════════════════════════════════════════
   NGO Accounting Suite — Application Controller
   SPA router, module registry, theme management, auto-save,
   global search, keyboard shortcuts, and initialization.
   ═══════════════════════════════════════════════════════════════ */

const App = window.App = (() => {
    // ─── State ───
    let currentView = 'dashboard';
    const modules = {};
    let autoSaveTimer = null;
    let autoBackupTimer = null;
    let lockCleanupTimer = null;

    // ─── Module Registry ───
    function registerModule(name, module) {
        modules[name] = module;
    }

    // ─── Navigation / Router ───
    function navigate(view) {
        if (!modules[view]) {
            console.warn(`Module "${view}" not found`);
            return;
        }

        // Permission check
        if (!DB.hasPermission('read', view)) {
            Utils.showToast('error', 'Access Denied', 'You do not have permission to view this section.');
            return;
        }

        currentView = view;

        // Update view visibility
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        const viewEl = document.getElementById(`view-${view}`);
        if (viewEl) viewEl.classList.add('active');

        // Update nav
        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
        const navItem = document.querySelector(`[data-view="${view}"]`);
        if (navItem) navItem.classList.add('active');

        // Update breadcrumb
        const titles = {
            dashboard: 'Dashboard',
            income: 'Income Management',
            expenses: 'Expense Management',
            purchases: 'Purchase Management',
            sales: 'Sales Management',
            assets: 'Asset Management',
            invoicelog: 'Invoice Log',
            reports: 'Reports',
            analytics: 'Analytics',
            settings: 'Settings',
            backup: 'Backup & Recovery'
        };
        document.getElementById('currentViewTitle').textContent = titles[view] || view;

        // Render module
        if (modules[view].render) {
            modules[view].render();
        }

        // Update URL hash
        history.replaceState(null, '', `#${view}`);

        // Close mobile sidebar
        document.getElementById('sidebar').classList.remove('mobile-open');
    }

    // ─── Theme Management ───
    function initTheme() {
        const saved = localStorage.getItem('ngo-theme') || 'dark';
        document.documentElement.setAttribute('data-theme', saved);

        document.getElementById('themeToggle').addEventListener('click', () => {
            const current = document.documentElement.getAttribute('data-theme');
            const next = current === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', next);
            localStorage.setItem('ngo-theme', next);

            // Update charts for theme
            Object.values(Utils.activeCharts).forEach(chart => chart.update());
        });
    }

    // ─── Sidebar Management ───
    function initSidebar() {
        const sidebar = document.getElementById('sidebar');
        const collapseBtn = document.getElementById('sidebarCollapseBtn');
        const menuToggle = document.getElementById('menuToggle');

        // Collapse/expand
        collapseBtn.addEventListener('click', () => {
            sidebar.classList.toggle('collapsed');
            localStorage.setItem('ngo-sidebar-collapsed', sidebar.classList.contains('collapsed'));
        });

        // Restore state
        if (localStorage.getItem('ngo-sidebar-collapsed') === 'true') {
            sidebar.classList.add('collapsed');
        }

        // Mobile toggle
        menuToggle.addEventListener('click', () => {
            sidebar.classList.toggle('mobile-open');
        });

        // Close on outside click (mobile)
        document.addEventListener('click', (e) => {
            if (window.innerWidth <= 768 && sidebar.classList.contains('mobile-open')) {
                if (!sidebar.contains(e.target) && e.target !== menuToggle) {
                    sidebar.classList.remove('mobile-open');
                }
            }
        });

        // Nav clicks
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const view = item.getAttribute('data-view');
                if (view) navigate(view);
            });
        });
    }

    // ─── Global Search ───
    function initGlobalSearch() {
        const searchInput = document.getElementById('globalSearch');
        const debouncedSearch = Utils.debounce(async (query) => {
            if (!query || query.length < 2) return;

            // Search across all modules
            const results = [];
            const tables = [
                { name: 'income', fields: ['invoiceId', 'donorName', 'source', 'notes'], view: 'income' },
                { name: 'expenses', fields: ['invoiceId', 'vendorName', 'description', 'category', 'notes'], view: 'expenses' },
                { name: 'purchases', fields: ['purchaseId', 'itemName', 'vendor'], view: 'purchases' },
                { name: 'sales', fields: ['saleId', 'customerName', 'itemName'], view: 'sales' },
                { name: 'assets', fields: ['assetId', 'assetName', 'assetType'], view: 'assets' }
            ];

            for (const table of tables) {
                const records = await DB.getAllRecords(table.name);
                const matches = Utils.searchFilter(records, query, table.fields);
                results.push(...matches.slice(0, 5).map(r => ({
                    ...r,
                    _table: table.name,
                    _view: table.view,
                    _label: r.invoiceId || r.purchaseId || r.saleId || r.assetId || r.assetName || `#${r.id}`
                })));
            }

            if (results.length > 0) {
                showSearchResults(results, query);
            }
        }, 400);

        searchInput.addEventListener('input', (e) => debouncedSearch(e.target.value));
        searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                searchInput.value = '';
                hideSearchResults();
            }
        });
    }

    function showSearchResults(results, query) {
        let existing = document.getElementById('globalSearchResults');
        if (existing) existing.remove();

        const container = document.createElement('div');
        container.id = 'globalSearchResults';
        container.style.cssText = `
            position: fixed; top: var(--topbar-height); left: 50%; transform: translateX(-50%);
            width: 480px; max-height: 400px; overflow-y: auto; z-index: 150;
            background: var(--bg-secondary); border: 1px solid var(--border-color);
            border-radius: var(--radius-lg); box-shadow: var(--shadow-lg); padding: var(--space-sm);
        `;

        container.innerHTML = results.map(r => `
            <div class="search-result-item" data-view="${r._view}" data-id="${r.id}" style="
                padding: var(--space-sm) var(--space-md); border-radius: var(--radius-md);
                cursor: pointer; display: flex; justify-content: space-between; align-items: center;
                transition: background 0.15s;
            " onmouseover="this.style.background='var(--bg-tertiary)'" onmouseout="this.style.background='transparent'">
                <div>
                    <strong style="font-size:var(--font-sm)">${Utils.escapeHtml(r._label)}</strong>
                    <span class="badge badge-neutral" style="margin-left:var(--space-sm);font-size:10px">${r._table}</span>
                    <div style="font-size:var(--font-xs);color:var(--text-tertiary);margin-top:2px">
                        ${r.amount ? Utils.formatCurrency(r.amount) : ''} ${r.date ? '· ' + Utils.formatDate(r.date) : ''}
                    </div>
                </div>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--text-tertiary)" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
            </div>
        `).join('');

        document.body.appendChild(container);

        container.querySelectorAll('.search-result-item').forEach(item => {
            item.addEventListener('click', () => {
                const view = item.getAttribute('data-view');
                navigate(view);
                hideSearchResults();
                document.getElementById('globalSearch').value = '';
            });
        });

        // Close on outside click
        const closeHandler = (e) => {
            if (!container.contains(e.target) && e.target.id !== 'globalSearch') {
                hideSearchResults();
                document.removeEventListener('click', closeHandler);
            }
        };
        setTimeout(() => document.addEventListener('click', closeHandler), 100);
    }

    function hideSearchResults() {
        const el = document.getElementById('globalSearchResults');
        if (el) el.remove();
    }

    // ─── Auto-Save System ───
    function startAutoSave(intervalSeconds = 10) {
        if (autoSaveTimer) clearInterval(autoSaveTimer);
        autoSaveTimer = setInterval(async () => {
            try {
                await DB.createAutoSave();
            } catch (e) {
                console.warn('Auto-save failed:', e);
            }
        }, intervalSeconds * 1000);
    }

    // ─── Auto-Backup System ───
    function startAutoBackup(intervalMinutes = 30) {
        if (autoBackupTimer) clearInterval(autoBackupTimer);
        autoBackupTimer = setInterval(async () => {
            try {
                await DB.createBackup('auto');
                Utils.showToast('info', 'Auto Backup', 'Automatic backup completed');
            } catch (e) {
                console.warn('Auto-backup failed:', e);
            }
        }, intervalMinutes * 60 * 1000);
    }

    // ─── Lock Cleanup ───
    function startLockCleanup() {
        if (lockCleanupTimer) clearInterval(lockCleanupTimer);
        lockCleanupTimer = setInterval(() => {
            DB.cleanExpiredLocks();
        }, 30000);
    }

    // ─── Notifications ───
    async function checkNotifications() {
        const alerts = [];

        // Check data integrity
        const issues = await DB.runIntegrityCheck();
        if (issues.length > 0) {
            alerts.push(...issues.slice(0, 5));
        }

        // Check negative balance
        const stats = await DB.getStats();
        if (stats.netBalance < 0) {
            alerts.push({ type: 'warning', message: `Net balance is negative: ${Utils.formatCurrency(stats.netBalance)}` });
        }

        // Update badge
        const badge = document.getElementById('notifBadge');
        if (alerts.length > 0) {
            badge.textContent = alerts.length;
            badge.style.display = 'flex';
        } else {
            badge.style.display = 'none';
        }

        return alerts;
    }

    // ─── Notifications Panel ───
    function initNotifications() {
        document.getElementById('notificationsBtn').addEventListener('click', async () => {
            const alerts = await checkNotifications();
            const body = alerts.length === 0
                ? '<div class="empty-state"><div class="empty-state-icon">✅</div><h3>All Clear</h3><p>No issues or alerts</p></div>'
                : alerts.map(a => `<div class="alert-item alert-${a.type || 'info'}">${Utils.escapeHtml(a.message)}</div>`).join('');
            Utils.showModal('Notifications & Alerts', body);
        });
    }

    // ─── Quick Export ───
    function initQuickExport() {
        document.getElementById('exportQuickBtn').addEventListener('click', () => {
            const body = `
                <div class="grid-2 gap-md">

                    <button class="btn btn-lg btn-secondary w-full" onclick="App.exportAll('excel')" style="flex-direction:column;padding:var(--space-xl);height:auto">
                        <span style="font-size:2rem;margin-bottom:var(--space-sm)">📊</span>
                        <strong>Export to Excel</strong>
                        <span style="font-size:var(--font-xs);color:var(--text-tertiary)">Full workbook with all sheets</span>
                    </button>
                    <button class="btn btn-lg btn-secondary w-full" onclick="App.exportAll('csv')" style="flex-direction:column;padding:var(--space-xl);height:auto">
                        <span style="font-size:2rem;margin-bottom:var(--space-sm)">📄</span>
                        <strong>Export to CSV</strong>
                        <span style="font-size:var(--font-xs);color:var(--text-tertiary)">Separate CSV for each section</span>
                    </button>
                </div>
            `;
            Utils.showModal('Quick Export', body);
        });
    }

    async function exportAll(format) {
        Utils.hideModal();
        if (format === 'excel') {
            if (typeof ExcelExport !== 'undefined') {
                await ExcelExport.generateWorkbook();
            } else {
                Utils.showToast('error', 'Error', 'Excel export module not loaded');
            }
        } else if (format === 'csv') {
            try {
                let combined = [];
                
                // Fetch and normalize Income
                const income = await DB.getAllRecords('income');
                income.forEach(r => combined.push({
                    Date: Utils.formatDateInput(r.date),
                    Type: 'Income',
                    ID: r.invoiceId || '',
                    Category: r.source || '',
                    Party: r.donorName || '',
                    PaymentMethod: r.paymentMethod || '',
                    Amount: r.amount || 0,
                    Notes: r.notes || ''
                }));
                
                // Fetch and normalize Expenses
                const expenses = await DB.getAllRecords('expenses');
                expenses.forEach(r => combined.push({
                    Date: Utils.formatDateInput(r.date),
                    Type: 'Expense',
                    ID: r.invoiceId || '',
                    Category: r.category || '',
                    Party: r.vendorName || '',
                    PaymentMethod: r.paymentMethod || '',
                    Amount: r.amount || 0,
                    Notes: r.notes || ''
                }));
                
                // Fetch and normalize Purchases
                const purchases = await DB.getAllRecords('purchases');
                purchases.forEach(r => combined.push({
                    Date: Utils.formatDateInput(r.date),
                    Type: 'Purchase',
                    ID: r.purchaseId || '',
                    Category: r.itemName || '',
                    Party: r.vendor || '',
                    PaymentMethod: '',
                    Amount: r.totalCost || 0,
                    Notes: r.notes || ''
                }));
                
                // Fetch and normalize Sales
                const sales = await DB.getAllRecords('sales');
                sales.forEach(r => combined.push({
                    Date: Utils.formatDateInput(r.date),
                    Type: 'Sale',
                    ID: r.saleId || '',
                    Category: r.itemName || '',
                    Party: r.customerName || '',
                    PaymentMethod: '',
                    Amount: r.sellingPrice ? r.sellingPrice * r.quantity : 0,
                    Notes: r.notes || ''
                }));
                
                // Sort by date descending
                combined.sort((a, b) => new Date(b.Date) - new Date(a.Date));
                
                Utils.exportToCSV(combined, `ngo_all_transactions_${Utils.getToday()}`);
            } catch (error) {
                console.error("Export failed", error);
                Utils.showToast('error', 'Export Failed', 'Could not generate CSV file.');
            }
        }
    }

    // ─── Keyboard Shortcuts ───
    function initKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            // Ctrl+K: Focus global search
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                document.getElementById('globalSearch').focus();
            }
            // Ctrl+S: Manual save/backup
            if ((e.ctrlKey || e.metaKey) && e.key === 's') {
                e.preventDefault();
                DB.createAutoSave();
                Utils.showToast('success', 'Saved', 'Data snapshot saved');
            }
            // Ctrl+E: Quick export
            if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
                e.preventDefault();
                document.getElementById('exportQuickBtn').click();
            }
        });
    }

    // ─── Initialization ───
    async function init() {
        try {
            console.log('🚀 NGO Accounting Suite — Initializing...');

            // Init theme
            initTheme();

            // Init sidebar
            initSidebar();

            // Seed sample data if empty
            const seeded = await SampleData.seed();
            if (seeded) {
                console.log('📦 Sample data loaded');
            }

            // Load settings
            const currencySymbol = await DB.getSetting('currencySymbol', '₹');
            const currencyLocale = await DB.getSetting('currencyLocale', 'en-IN');
            Utils.setCurrency(currencySymbol, currencyLocale);

            // Init modules
            for (const [name, mod] of Object.entries(modules)) {
                if (mod.init) {
                    try { await mod.init(); }
                    catch (e) { console.error(`Module init failed: ${name}`, e); }
                }
            }

            // Init features
            initGlobalSearch();
            initNotifications();
            initQuickExport();
            initKeyboardShortcuts();

            // Start auto systems
            const autoSaveInterval = await DB.getSetting('autoSaveInterval', 10);
            const autoBackupInterval = await DB.getSetting('autoBackupInterval', 30);
            startAutoSave(Number(autoSaveInterval));
            startAutoBackup(Number(autoBackupInterval));
            startLockCleanup();

            // Navigate to initial view
            const hash = window.location.hash.replace('#', '') || 'dashboard';
            navigate(hash);

            // Check notifications
            await checkNotifications();

            // Hash change handler
            window.addEventListener('hashchange', () => {
                const view = window.location.hash.replace('#', '') || 'dashboard';
                if (view !== currentView) navigate(view);
            });

            // Hide loading screen
            const loadingScreen = document.getElementById('loadingScreen');
            loadingScreen.classList.add('hidden');
            setTimeout(() => loadingScreen.remove(), 600);

            console.log('✅ NGO Accounting Suite — Ready');

        } catch (error) {
            console.error('❌ Initialization failed:', error);
            document.getElementById('loadingScreen').innerHTML = `
                <div class="loading-content">
                    <div style="font-size:3rem;margin-bottom:var(--space-md)">❌</div>
                    <h2>Initialization Error</h2>
                    <p style="color:var(--color-danger)">${error.message}</p>
                    <button class="btn btn-primary mt-lg" onclick="location.reload()">Retry</button>
                </div>
            `;
        }
    }

    // ─── Boot ───
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // ─── Public API ───
    return {
        navigate,
        registerModule,
        modules,
        exportAll,
        get currentView() { return currentView; }
    };
})();
