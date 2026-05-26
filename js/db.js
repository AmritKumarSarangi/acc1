/* ═══════════════════════════════════════════════════════════════
   NGO Accounting Suite — Database Layer (Dexie.js / IndexedDB)
   Enterprise-grade schema with audit logging, version history,
   record locking, and multi-user support.
   ═══════════════════════════════════════════════════════════════ */

const DB = window.DB = (() => {
    // Initialize Dexie database
    const db = new Dexie('NGOAccountingSuite');

    // Schema — version 2
    db.version(2).stores({
        income:          '++id, invoiceId, date, source, donorName, amount, paymentMethod, createdAt, isDeleted',
        expenses:        '++id, invoiceId, date, category, vendorName, amount, paymentMethod, createdAt, isDeleted',
        purchases:       '++id, purchaseId, date, itemName, vendor, createdAt, isDeleted',
        sales:           '++id, saleId, date, customerName, itemName, createdAt, isDeleted',
        assets:          '++id, assetId, assetName, assetType, purchaseDate, status, createdAt, isDeleted',
        invoices:        '++id, invoiceNumber, type, date, party, amount, createdAt',
        audit_log:       '++id, changeId, user, action, sheetName, recordId, timestamp',
        record_locks:    '++id, [sheetName+recordId], lockedBy, expiresAt',
        version_history: '++id, [sheetName+recordId], sheetName, recordId, version, user, timestamp',
        users:           '++id, username, role, createdAt',
        settings:        '++id, &key',
        backups:         '++id, name, timestamp, type',
        auto_save:       '++id, timestamp, sheetName'
    });

    // ─── Current User Context ───
    let currentUser = { id: 1, username: 'admin', displayName: 'Admin', role: 'admin' };

    function setCurrentUser(user) { currentUser = user; }
    function getCurrentUser() { return currentUser; }

    // ─── Counters for ID generation ───
    const counters = {};

    async function getNextId(prefix) {
        const year = new Date().getFullYear();
        const key = `${prefix}_${year}`;
        if (!counters[key]) {
            const setting = await getSetting(`counter_${key}`);
            counters[key] = setting ? parseInt(setting) : 0;
        }
        counters[key]++;
        await setSetting(`counter_${key}`, counters[key]);
        return `${prefix}-${year}-${String(counters[key]).padStart(4, '0')}`;
    }

    // ─── Generic CRUD with Audit Logging ───

    async function addRecord(tableName, data) {
        const now = new Date().toISOString();
        const record = {
            ...data,
            createdAt: now,
            updatedAt: now,
            createdBy: currentUser.username,
            isDeleted: 0
        };
        const id = await db[tableName].add(record);
        record.id = id;

        // Audit log
        await logAudit('CREATE', tableName, id, null, record);

        // Version history
        await saveVersion(tableName, id, record);

        return record;
    }

    async function updateRecord(tableName, id, changes) {
        const existing = await db[tableName].get(id);
        if (!existing) throw new Error(`Record ${id} not found in ${tableName}`);

        // Check lock
        const lock = await getRecordLock(tableName, id);
        if (lock && lock.lockedBy !== currentUser.username) {
            throw new Error(`Record is locked by ${lock.lockedBy}`);
        }

        const now = new Date().toISOString();
        const updated = { ...changes, updatedAt: now, updatedBy: currentUser.username };
        await db[tableName].update(id, updated);

        // Audit log
        await logAudit('UPDATE', tableName, id, existing, { ...existing, ...updated });

        // Version history
        await saveVersion(tableName, id, { ...existing, ...updated });

        return { ...existing, ...updated };
    }

    async function deleteRecord(tableName, id, hard = false) {
        const existing = await db[tableName].get(id);
        if (!existing) return;

        if (hard) {
            await db[tableName].delete(id);
        } else {
            await db[tableName].update(id, { isDeleted: 1, deletedAt: new Date().toISOString(), deletedBy: currentUser.username });
        }

        await logAudit('DELETE', tableName, id, existing, null);
    }

    async function getRecord(tableName, id) {
        const record = await db[tableName].get(id);
        if (record && record.isDeleted) return null;
        return record;
    }

    async function getAllRecords(tableName, includeDeleted = false) {
        let records = await db[tableName].toArray();
        if (!includeDeleted) {
            records = records.filter(r => !r.isDeleted);
        }
        return records;
    }

    async function queryRecords(tableName, filterFn) {
        const all = await getAllRecords(tableName);
        return filterFn ? all.filter(filterFn) : all;
    }

    async function countRecords(tableName) {
        const all = await getAllRecords(tableName);
        return all.length;
    }

    // ─── Audit Logging ───

    async function logAudit(action, sheetName, recordId, oldValue, newValue) {
        const changeId = `CHG-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
        await db.audit_log.add({
            changeId,
            user: currentUser.username,
            action,
            sheetName,
            recordId: String(recordId),
            timestamp: new Date().toISOString(),
            oldValue: oldValue ? JSON.stringify(oldValue) : null,
            newValue: newValue ? JSON.stringify(newValue) : null
        });
    }

    async function getAuditLog(filters = {}) {
        let logs = await db.audit_log.reverse().sortBy('timestamp');
        if (filters.sheetName) logs = logs.filter(l => l.sheetName === filters.sheetName);
        if (filters.user) logs = logs.filter(l => l.user === filters.user);
        if (filters.recordId) logs = logs.filter(l => l.recordId === filters.recordId);
        if (filters.action) logs = logs.filter(l => l.action === filters.action);
        if (filters.limit) logs = logs.slice(0, filters.limit);
        return logs;
    }

    // ─── Version History ───

    async function saveVersion(sheetName, recordId, data) {
        const versions = await db.version_history
            .where({ sheetName, recordId: String(recordId) })
            .toArray();
        const versionNum = versions.length + 1;

        await db.version_history.add({
            sheetName,
            recordId: String(recordId),
            version: versionNum,
            user: currentUser.username,
            timestamp: new Date().toISOString(),
            data: JSON.stringify(data)
        });
    }

    async function getVersionHistory(sheetName, recordId) {
        return await db.version_history
            .where({ sheetName, recordId: String(recordId) })
            .reverse()
            .sortBy('version');
    }

    async function restoreVersion(sheetName, recordId, version) {
        const hist = await db.version_history
            .where({ sheetName, recordId: String(recordId) })
            .toArray();
        const target = hist.find(v => v.version === version);
        if (!target) throw new Error('Version not found');

        const data = JSON.parse(target.data);
        delete data.id;
        await db[sheetName].update(Number(recordId), {
            ...data,
            updatedAt: new Date().toISOString(),
            restoredFrom: version,
            restoredBy: currentUser.username
        });

        await logAudit('RESTORE', sheetName, recordId, null, data);
        return data;
    }

    // ─── Record Locking ───

    async function lockRecord(sheetName, recordId, durationMs = 120000) {
        const key = `${sheetName}_${recordId}`;
        const existing = await db.record_locks
            .where('[sheetName+recordId]')
            .equals([sheetName, String(recordId)])
            .first();

        const now = Date.now();
        if (existing) {
            if (existing.lockedBy !== currentUser.username && existing.expiresAt > now) {
                return { locked: true, lockedBy: existing.lockedBy };
            }
            await db.record_locks.delete(existing.id);
        }

        await db.record_locks.add({
            sheetName,
            recordId: String(recordId),
            lockedBy: currentUser.username,
            lockedAt: now,
            expiresAt: now + durationMs
        });

        return { locked: false, lockedBy: currentUser.username };
    }

    async function unlockRecord(sheetName, recordId) {
        const existing = await db.record_locks
            .where('[sheetName+recordId]')
            .equals([sheetName, String(recordId)])
            .first();
        if (existing) await db.record_locks.delete(existing.id);
    }

    async function getRecordLock(sheetName, recordId) {
        const lock = await db.record_locks
            .where('[sheetName+recordId]')
            .equals([sheetName, String(recordId)])
            .first();
        if (lock && lock.expiresAt < Date.now()) {
            await db.record_locks.delete(lock.id);
            return null;
        }
        return lock;
    }

    async function cleanExpiredLocks() {
        const now = Date.now();
        const expired = await db.record_locks.filter(l => l.expiresAt < now).toArray();
        for (const lock of expired) {
            await db.record_locks.delete(lock.id);
        }
    }

    // ─── Duplicate Detection ───

    async function detectDuplicates(tableName, record, fields, tolerance = {}) {
        const all = await getAllRecords(tableName);
        const duplicates = [];

        for (const existing of all) {
            if (existing.id === record.id) continue;
            let matchScore = 0;
            let totalFields = fields.length;

            for (const field of fields) {
                const newVal = record[field];
                const existVal = existing[field];
                if (!newVal || !existVal) continue;

                if (field === 'amount' && tolerance.amountRange) {
                    if (Math.abs(Number(newVal) - Number(existVal)) <= tolerance.amountRange) matchScore++;
                } else if (field === 'date' && tolerance.dayRange) {
                    const diffDays = Math.abs(new Date(newVal) - new Date(existVal)) / (1000 * 60 * 60 * 24);
                    if (diffDays <= tolerance.dayRange) matchScore++;
                } else if (String(newVal).toLowerCase().trim() === String(existVal).toLowerCase().trim()) {
                    matchScore++;
                }
            }

            const similarity = matchScore / totalFields;
            if (similarity >= 0.75) {
                duplicates.push({ record: existing, similarity: Math.round(similarity * 100) });
            }
        }

        return duplicates.sort((a, b) => b.similarity - a.similarity);
    }

    // ─── Backup System ───

    async function createBackup(type = 'manual') {
        const tables = ['income', 'expenses', 'purchases', 'sales', 'assets', 'invoices', 'settings'];
        const data = {};
        for (const table of tables) {
            data[table] = await db[table].toArray();
        }

        const backup = {
            name: `backup_${type}_${new Date().toISOString().replace(/[:.]/g, '-')}`,
            timestamp: new Date().toISOString(),
            type,
            data: JSON.stringify(data),
            version: '1.0.0',
            recordCount: Object.values(data).reduce((sum, arr) => sum + arr.length, 0)
        };

        const id = await db.backups.add(backup);
        await logAudit('BACKUP', 'system', id, null, { type, recordCount: backup.recordCount });
        return { ...backup, id };
    }

    async function restoreBackup(backupId) {
        const backup = await db.backups.get(backupId);
        if (!backup) throw new Error('Backup not found');

        const data = JSON.parse(backup.data);
        for (const [table, records] of Object.entries(data)) {
            await db[table].clear();
            if (records.length > 0) {
                await db[table].bulkAdd(records);
            }
        }

        await logAudit('RESTORE_BACKUP', 'system', backupId, null, { timestamp: backup.timestamp });
        return true;
    }

    async function getBackups() {
        return await db.backups.orderBy('timestamp').reverse().toArray();
    }

    async function deleteBackup(backupId) {
        await db.backups.delete(backupId);
    }

    // ─── Auto-Save Snapshot ───

    async function createAutoSave() {
        const tables = ['income', 'expenses', 'purchases', 'sales', 'assets'];
        const data = {};
        for (const table of tables) {
            data[table] = await db[table].toArray();
        }
        await db.auto_save.add({
            timestamp: new Date().toISOString(),
            sheetName: 'all',
            data: JSON.stringify(data)
        });

        // Keep only last 50 auto-saves
        const all = await db.auto_save.orderBy('timestamp').toArray();
        if (all.length > 50) {
            const toDelete = all.slice(0, all.length - 50);
            for (const s of toDelete) await db.auto_save.delete(s.id);
        }
    }

    // ─── Permission Checks ───

    function hasPermission(action, sheetName) {
        const role = currentUser.role;
        if (role === 'admin') return true;

        const financeSheets = ['income', 'expenses', 'purchases', 'sales', 'assets', 'invoices'];
        if (role === 'finance') {
            if (action === 'read') return true;
            if (['create', 'update', 'delete'].includes(action)) return financeSheets.includes(sheetName);
            return false;
        }

        if (role === 'viewer') {
            return action === 'read';
        }

        return false;
    }

    // ─── Users Management ───

    async function getUsers() {
        return await db.users.toArray();
    }

    async function addUser(userData) {
        const id = await db.users.add({
            ...userData,
            createdAt: new Date().toISOString()
        });
        return { ...userData, id };
    }

    async function updateUser(id, changes) {
        await db.users.update(id, changes);
    }

    async function deleteUser(id) {
        await db.users.delete(id);
    }

    // ─── Settings ───

    async function getSetting(key, defaultValue = null) {
        const setting = await db.settings.where('key').equals(key).first();
        return setting ? setting.value : defaultValue;
    }

    async function setSetting(key, value) {
        const existing = await db.settings.where('key').equals(key).first();
        if (existing) {
            await db.settings.update(existing.id, { value });
        } else {
            await db.settings.add({ key, value });
        }
    }

    // ─── Data Validation ───

    function validateRecord(tableName, record) {
        const errors = [];
        const rules = validationRules[tableName] || [];

        for (const rule of rules) {
            const value = record[rule.field];
            if (rule.required && (value === undefined || value === null || value === '')) {
                errors.push({ field: rule.field, message: `${rule.label} is required` });
                continue;
            }
            if (value !== undefined && value !== null && value !== '') {
                if (rule.type === 'number' && isNaN(Number(value))) {
                    errors.push({ field: rule.field, message: `${rule.label} must be a number` });
                }
                if (rule.type === 'number' && rule.positive && Number(value) < 0) {
                    errors.push({ field: rule.field, message: `${rule.label} cannot be negative` });
                }
                if (rule.type === 'date' && isNaN(new Date(value).getTime())) {
                    errors.push({ field: rule.field, message: `${rule.label} is not a valid date` });
                }
            }
        }
        return errors;
    }

    const validationRules = {
        income: [
            { field: 'date', label: 'Date', required: true, type: 'date' },
            { field: 'source', label: 'Income Source', required: true },
            { field: 'amount', label: 'Amount', required: true, type: 'number', positive: true },
            { field: 'paymentMethod', label: 'Payment Method', required: true }
        ],
        expenses: [
            { field: 'date', label: 'Date', required: true, type: 'date' },
            { field: 'category', label: 'Category', required: true },
            { field: 'description', label: 'Description', required: true },
            { field: 'amount', label: 'Amount', required: true, type: 'number', positive: true },
            { field: 'paymentMethod', label: 'Payment Method', required: true }
        ],
        purchases: [
            { field: 'date', label: 'Date', required: true, type: 'date' },
            { field: 'itemName', label: 'Item Name', required: true },
            { field: 'vendor', label: 'Vendor', required: true },
            { field: 'quantity', label: 'Quantity', required: true, type: 'number', positive: true },
            { field: 'unitCost', label: 'Unit Cost', required: true, type: 'number', positive: true }
        ],
        sales: [
            { field: 'date', label: 'Date', required: true, type: 'date' },
            { field: 'customerName', label: 'Customer', required: true },
            { field: 'itemName', label: 'Item', required: true },
            { field: 'quantity', label: 'Quantity', required: true, type: 'number', positive: true },
            { field: 'sellingPrice', label: 'Selling Price', required: true, type: 'number', positive: true }
        ],
        assets: [
            { field: 'assetName', label: 'Asset Name', required: true },
            { field: 'assetType', label: 'Asset Type', required: true },
            { field: 'purchaseDate', label: 'Purchase Date', required: true, type: 'date' },
            { field: 'initialValue', label: 'Initial Value', required: true, type: 'number', positive: true },
            { field: 'usefulLife', label: 'Useful Life', required: true, type: 'number', positive: true },
            { field: 'depreciationMethod', label: 'Depreciation Method', required: true }
        ]
    };

    // ─── Data Integrity Check ───

    async function runIntegrityCheck() {
        const issues = [];

        // Check for negative balances
        const income = await getAllRecords('income');
        const expenses = await getAllRecords('expenses');
        const totalIncome = income.reduce((s, r) => s + Number(r.amount || 0), 0);
        const totalExpenses = expenses.reduce((s, r) => s + Number(r.amount || 0), 0);
        if (totalIncome - totalExpenses < 0) {
            issues.push({ type: 'warning', message: 'Net balance is negative', sheet: 'summary' });
        }

        // Check for missing required fields
        for (const table of ['income', 'expenses', 'purchases', 'sales', 'assets']) {
            const records = await getAllRecords(table);
            for (const record of records) {
                const errors = validateRecord(table, record);
                if (errors.length > 0) {
                    issues.push({
                        type: 'error',
                        message: `Record ${record.id} in ${table}: ${errors.map(e => e.message).join(', ')}`,
                        sheet: table,
                        recordId: record.id
                    });
                }
            }
        }

        return issues;
    }

    // ─── Statistics Helpers ───

    async function getStats() {
        const [income, expenses, purchases, sales, assets] = await Promise.all([
            getAllRecords('income'),
            getAllRecords('expenses'),
            getAllRecords('purchases'),
            getAllRecords('sales'),
            getAllRecords('assets')
        ]);

        const totalIncome = income.reduce((s, r) => s + Number(r.amount || 0), 0);
        const totalExpenses = expenses.reduce((s, r) => s + Number(r.amount || 0), 0);
        const totalAssetValue = assets.reduce((s, r) => s + Number(r.currentValue || r.initialValue || 0), 0);
        const totalPurchases = purchases.reduce((s, r) => s + Number(r.totalCost || (r.quantity * r.unitCost) || 0), 0);
        const totalSales = sales.reduce((s, r) => s + Number(r.sellingPrice * r.quantity || 0), 0);

        return {
            totalIncome,
            totalExpenses,
            netBalance: totalIncome - totalExpenses,
            totalAssetValue,
            totalPurchases,
            totalSales,
            incomeCount: income.length,
            expenseCount: expenses.length,
            purchaseCount: purchases.length,
            saleCount: sales.length,
            assetCount: assets.length
        };
    }

    async function getMonthlyData(tableName, months = 12) {
        const records = await getAllRecords(tableName);
        const monthly = {};
        const now = new Date();

        for (let i = months - 1; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            monthly[key] = { month: key, total: 0, count: 0 };
        }

        for (const r of records) {
            const date = new Date(r.date || r.purchaseDate || r.createdAt);
            const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            if (monthly[key]) {
                monthly[key].total += Number(r.amount || r.totalCost || (r.quantity * r.unitCost) || (r.quantity * r.sellingPrice) || 0);
                monthly[key].count++;
            }
        }

        return Object.values(monthly);
    }

    async function getCategoryBreakdown(tableName, categoryField) {
        const records = await getAllRecords(tableName);
        const breakdown = {};
        for (const r of records) {
            const cat = r[categoryField] || 'Uncategorized';
            if (!breakdown[cat]) breakdown[cat] = { category: cat, total: 0, count: 0 };
            breakdown[cat].total += Number(r.amount || 0);
            breakdown[cat].count++;
        }
        return Object.values(breakdown).sort((a, b) => b.total - a.total);
    }

    // ─── Seed check ───

    async function isEmpty() {
        const count = await db.income.count() + await db.expenses.count();
        return count === 0;
    }

    async function clearAll() {
        const tables = ['income', 'expenses', 'purchases', 'sales', 'assets', 'invoices',
                       'audit_log', 'record_locks', 'version_history', 'auto_save'];
        for (const t of tables) await db[t].clear();
        // Reset counters
        const counterKeys = await db.settings.filter(s => s.key.startsWith('counter_')).toArray();
        for (const c of counterKeys) await db.settings.delete(c.id);
        Object.keys(counters).forEach(k => delete counters[k]);
    }

    // ─── Public API ───
    return {
        db,
        // User context
        setCurrentUser,
        getCurrentUser,
        // ID generation
        getNextId,
        // CRUD
        addRecord,
        updateRecord,
        deleteRecord,
        getRecord,
        getAllRecords,
        queryRecords,
        countRecords,
        // Audit
        logAudit,
        getAuditLog,
        // Versioning
        saveVersion,
        getVersionHistory,
        restoreVersion,
        // Locking
        lockRecord,
        unlockRecord,
        getRecordLock,
        cleanExpiredLocks,
        // Duplicates
        detectDuplicates,
        // Backup
        createBackup,
        restoreBackup,
        getBackups,
        deleteBackup,
        createAutoSave,
        // Permissions
        hasPermission,
        // Users
        getUsers,
        addUser,
        updateUser,
        deleteUser,
        // Settings
        getSetting,
        setSetting,
        // Validation
        validateRecord,
        validationRules,
        runIntegrityCheck,
        // Stats
        getStats,
        getMonthlyData,
        getCategoryBreakdown,
        // Utility
        isEmpty,
        clearAll
    };
})();
