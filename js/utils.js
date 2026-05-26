/* ═══════════════════════════════════════════════════════════════
   NGO Accounting Suite — Utility Functions
   Formatting, toast notifications, modal helpers, search/filter,
   pagination, CSV export, SVG icons, and more.
   ═══════════════════════════════════════════════════════════════ */

const Utils = window.Utils = (() => {
    // ─── Currency & Number Formatting ───
    let currencySymbol = '₹';
    let currencyLocale = 'en-IN';

    function setCurrency(symbol, locale) {
        currencySymbol = symbol;
        currencyLocale = locale;
    }

    function formatCurrency(amount) {
        const num = Number(amount) || 0;
        return currencySymbol + num.toLocaleString(currencyLocale, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    function formatNumber(num) {
        return Number(num || 0).toLocaleString(currencyLocale);
    }

    function formatCompact(num) {
        const n = Number(num) || 0;
        if (n >= 10000000) return (n / 10000000).toFixed(2) + ' Cr';
        if (n >= 100000) return (n / 100000).toFixed(2) + ' L';
        if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
        return n.toFixed(0);
    }

    // ─── Date & Time Formatting ───

    function formatDate(date) {
        if (!date) return '—';
        const d = new Date(date);
        if (isNaN(d.getTime())) return '—';
        return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    }

    function formatTime(date) {
        if (!date) return '';
        const d = new Date(date);
        if (isNaN(d.getTime())) return '';
        return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
    }

    function formatDateTime(date) {
        if (!date) return '—';
        return `${formatDate(date)} ${formatTime(date)}`;
    }

    function formatDateInput(date) {
        if (!date) return '';
        const d = new Date(date);
        if (isNaN(d.getTime())) return '';
        return d.toISOString().split('T')[0];
    }

    function getToday() {
        return new Date().toISOString().split('T')[0];
    }

    function getNow() {
        return new Date().toISOString();
    }

    function timeAgo(date) {
        const seconds = Math.floor((new Date() - new Date(date)) / 1000);
        if (seconds < 60) return 'just now';
        const minutes = Math.floor(seconds / 60);
        if (minutes < 60) return `${minutes}m ago`;
        const hours = Math.floor(minutes / 60);
        if (hours < 24) return `${hours}h ago`;
        const days = Math.floor(hours / 24);
        if (days < 30) return `${days}d ago`;
        const months = Math.floor(days / 30);
        return `${months}mo ago`;
    }

    function getMonthName(monthIndex) {
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return months[monthIndex];
    }

    function getMonthLabel(yearMonth) {
        const [y, m] = yearMonth.split('-');
        return `${getMonthName(parseInt(m) - 1)} ${y}`;
    }

    // ─── ID Generation ───

    function generateUUID() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
            const r = Math.random() * 16 | 0;
            return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
        });
    }

    // ─── Toast Notifications ───

    const toastIcons = {
        success: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
        error: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
        warning: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
        info: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
    };

    function showToast(type, title, message, duration = 4000) {
        const container = document.getElementById('toastContainer');
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `
            <div class="toast-icon">${toastIcons[type] || toastIcons.info}</div>
            <div class="toast-content">
                <div class="toast-title">${escapeHtml(title)}</div>
                ${message ? `<div class="toast-message">${escapeHtml(message)}</div>` : ''}
            </div>
            <button class="toast-close" onclick="this.parentElement.classList.add('removing'); setTimeout(() => this.parentElement.remove(), 300)">&times;</button>
        `;
        container.appendChild(toast);

        if (duration > 0) {
            setTimeout(() => {
                if (toast.parentElement) {
                    toast.classList.add('removing');
                    setTimeout(() => toast.remove(), 300);
                }
            }, duration);
        }
    }

    // ─── Modal System ───

    function showModal(title, bodyHtml, footerHtml = '', options = {}) {
        const overlay = document.getElementById('modalOverlay');
        const modal = document.getElementById('modal');
        const modalTitle = document.getElementById('modalTitle');
        const modalBody = document.getElementById('modalBody');
        const modalFooter = document.getElementById('modalFooter');

        modalTitle.textContent = title;
        modalBody.innerHTML = bodyHtml;
        modalFooter.innerHTML = footerHtml;
        modalFooter.style.display = footerHtml ? 'flex' : 'none';

        if (options.size) modal.className = `modal modal-${options.size}`;
        else modal.className = 'modal';

        overlay.classList.add('active');
        document.body.style.overflow = 'hidden';

        // Close on overlay click
        overlay.onclick = (e) => {
            if (e.target === overlay && !options.persistent) hideModal();
        };

        document.getElementById('modalClose').onclick = hideModal;

        // Close on Escape
        const escHandler = (e) => {
            if (e.key === 'Escape' && !options.persistent) {
                hideModal();
                document.removeEventListener('keydown', escHandler);
            }
        };
        document.addEventListener('keydown', escHandler);
    }

    function hideModal() {
        const overlay = document.getElementById('modalOverlay');
        overlay.classList.remove('active');
        document.body.style.overflow = '';
    }

    function showConfirm(title, message, onConfirm) {
        const overlay = document.getElementById('confirmOverlay');
        document.getElementById('confirmTitle').textContent = title;
        document.getElementById('confirmBody').innerHTML = `<p>${escapeHtml(message)}</p>`;
        overlay.classList.add('active');

        const btn = document.getElementById('confirmOkBtn');
        const newBtn = btn.cloneNode(true);
        btn.parentNode.replaceChild(newBtn, btn);
        newBtn.id = 'confirmOkBtn';
        newBtn.onclick = () => {
            hideConfirm();
            onConfirm();
        };
    }

    function hideConfirm() {
        document.getElementById('confirmOverlay').classList.remove('active');
    }

    // ─── HTML Helpers ───

    function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        const div = document.createElement('div');
        div.textContent = String(str);
        return div.innerHTML;
    }

    function renderSelect(name, options, selected = '', attrs = '') {
        const optionsHtml = options.map(opt => {
            const val = typeof opt === 'object' ? opt.value : opt;
            const label = typeof opt === 'object' ? opt.label : opt;
            return `<option value="${escapeHtml(val)}" ${val === selected ? 'selected' : ''}>${escapeHtml(label)}</option>`;
        }).join('');
        return `<select name="${name}" class="form-select" ${attrs}><option value="">Select...</option>${optionsHtml}</select>`;
    }

    // ─── Search & Filter ───

    function searchFilter(records, query, fields) {
        if (!query || !query.trim()) return records;
        const q = query.toLowerCase().trim();
        return records.filter(r =>
            fields.some(f => String(r[f] || '').toLowerCase().includes(q))
        );
    }

    function filterByDateRange(records, dateField, from, to) {
        return records.filter(r => {
            const d = new Date(r[dateField]);
            if (from && d < new Date(from)) return false;
            if (to && d > new Date(to + 'T23:59:59')) return false;
            return true;
        });
    }

    function filterByField(records, field, value) {
        if (!value) return records;
        return records.filter(r => r[field] === value);
    }

    // ─── Sorting ───

    function sortData(data, field, direction = 'asc') {
        return [...data].sort((a, b) => {
            let aVal = a[field];
            let bVal = b[field];

            // Numeric sort
            if (!isNaN(Number(aVal)) && !isNaN(Number(bVal))) {
                aVal = Number(aVal);
                bVal = Number(bVal);
            } else {
                aVal = String(aVal || '').toLowerCase();
                bVal = String(bVal || '').toLowerCase();
            }

            if (aVal < bVal) return direction === 'asc' ? -1 : 1;
            if (aVal > bVal) return direction === 'asc' ? 1 : -1;
            return 0;
        });
    }

    // ─── Pagination ───

    function getPageItems(items, page, pageSize = 25) {
        const start = (page - 1) * pageSize;
        return items.slice(start, start + pageSize);
    }

    function renderPagination(totalItems, currentPage, pageSize = 25) {
        const totalPages = Math.ceil(totalItems / pageSize);
        if (totalPages <= 1) return '';

        let html = '<div class="pagination">';

        html += `<button ${currentPage <= 1 ? 'disabled' : ''} data-page="${currentPage - 1}">‹</button>`;

        const maxVisible = 5;
        let start = Math.max(1, currentPage - Math.floor(maxVisible / 2));
        let end = Math.min(totalPages, start + maxVisible - 1);
        if (end - start < maxVisible - 1) start = Math.max(1, end - maxVisible + 1);

        if (start > 1) {
            html += `<button data-page="1">1</button>`;
            if (start > 2) html += `<span style="color:var(--text-tertiary);padding:0 4px">...</span>`;
        }

        for (let i = start; i <= end; i++) {
            html += `<button data-page="${i}" class="${i === currentPage ? 'active' : ''}">${i}</button>`;
        }

        if (end < totalPages) {
            if (end < totalPages - 1) html += `<span style="color:var(--text-tertiary);padding:0 4px">...</span>`;
            html += `<button data-page="${totalPages}">${totalPages}</button>`;
        }

        html += `<button ${currentPage >= totalPages ? 'disabled' : ''} data-page="${currentPage + 1}">›</button>`;
        html += '</div>';

        return html;
    }

    // ─── CSV Export ───

    function exportToCSV(data, filename) {
        if (!data || data.length === 0) {
            showToast('warning', 'No Data', 'Nothing to export');
            return;
        }

        const headers = Object.keys(data[0]).filter(k => !['isDeleted', 'receiptData'].includes(k));
        const csvRows = [headers.join(',')];

        for (const row of data) {
            const values = headers.map(h => {
                let val = row[h];
                if (val === null || val === undefined) val = '';
                val = String(val).replace(/"/g, '""');
                if (val.includes(',') || val.includes('"') || val.includes('\n')) {
                    val = `"${val}"`;
                }
                return val;
            });
            csvRows.push(values.join(','));
        }

        const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
        downloadBlob(blob, `${filename}.csv`);
        showToast('success', 'Exported', `${data.length} records exported to CSV`);
    }

    function downloadBlob(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    // ─── Debounce & Throttle ───

    function debounce(fn, delay = 300) {
        let timer;
        return function (...args) {
            clearTimeout(timer);
            timer = setTimeout(() => fn.apply(this, args), delay);
        };
    }

    function throttle(fn, limit = 300) {
        let inThrottle;
        return function (...args) {
            if (!inThrottle) {
                fn.apply(this, args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, limit);
            }
        };
    }

    // ─── Data Table Renderer ───

    function renderDataTable(config) {
        const {
            id,
            columns,
            data,
            page = 1,
            pageSize = 25,
            searchQuery = '',
            sortField = '',
            sortDir = 'asc',
            onSearch,
            onSort,
            onPage,
            onAdd,
            addLabel = 'Add New',
            showFooterTotal = false,
            totalField = 'amount',
            extraToolbar = '',
            emptyIcon = '📋',
            emptyTitle = 'No records yet',
            emptyMessage = 'Click the button above to add your first record.'
        } = config;

        const totalItems = data.length;
        const pageItems = getPageItems(data, page, pageSize);
        const totalAmount = showFooterTotal ? data.reduce((s, r) => s + Number(r[totalField] || 0), 0) : 0;

        let html = `<div class="data-table-container" id="${id}">`;

        // Toolbar
        html += `<div class="data-table-toolbar">
            <div class="data-table-toolbar-left">
                <div class="table-search">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    <input type="text" placeholder="Search..." value="${escapeHtml(searchQuery)}" data-action="search">
                </div>
                ${extraToolbar}
            </div>
            <div class="data-table-toolbar-right">
                <button class="btn btn-ghost btn-sm" data-action="export-csv">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                    CSV
                </button>
                ${onAdd ? `<button class="btn btn-primary btn-sm" data-action="add">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                    ${addLabel}
                </button>` : ''}
            </div>
        </div>`;

        if (pageItems.length === 0) {
            html += `<div class="empty-state">
                <div class="empty-state-icon">${emptyIcon}</div>
                <h3>${emptyTitle}</h3>
                <p>${emptyMessage}</p>
            </div>`;
        } else {
            // Table
            html += `<div class="table-wrapper"><table class="data-table">`;
            html += '<thead><tr>';
            for (const col of columns) {
                const sorted = sortField === col.field;
                const arrow = sorted ? (sortDir === 'asc' ? '↑' : '↓') : '↕';
                html += `<th class="${sorted ? 'sorted' : ''}" data-sort="${col.field}" ${col.width ? `style="width:${col.width}"` : ''}>
                    ${escapeHtml(col.label)} <span class="sort-icon">${arrow}</span>
                </th>`;
            }
            html += '<th style="width:80px">Actions</th></tr></thead>';

            html += '<tbody>';
            for (const row of pageItems) {
                html += `<tr data-id="${row.id}">`;
                for (const col of columns) {
                    let value = row[col.field];
                    if (col.render) {
                        value = col.render(value, row);
                    } else if (col.type === 'currency') {
                        value = `<span class="${Number(value) >= 0 ? 'amount-positive' : 'amount-negative'}">${formatCurrency(value)}</span>`;
                    } else if (col.type === 'date') {
                        value = formatDate(value);
                    } else if (col.type === 'datetime') {
                        value = formatDateTime(value);
                    } else if (col.type === 'badge') {
                        const badgeClass = col.badgeMap?.[value] || 'badge-neutral';
                        value = `<span class="badge ${badgeClass}">${escapeHtml(value || '—')}</span>`;
                    } else {
                        value = escapeHtml(value || '—');
                    }
                    html += `<td>${value}</td>`;
                }
                html += `<td class="actions-cell">
                    <button class="btn btn-ghost btn-sm btn-icon" data-action="edit" data-id="${row.id}" title="Edit">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                    </button>
                    <button class="btn btn-ghost btn-sm btn-icon" data-action="delete" data-id="${row.id}" title="Delete">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    </button>
                </td>`;
                html += '</tr>';
            }
            html += '</tbody></table></div>';

            // Footer
            html += `<div class="table-footer">
                <span>Showing ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, totalItems)} of ${totalItems} records
                    ${showFooterTotal ? `&nbsp;|&nbsp; <span class="table-footer-total">Total: ${formatCurrency(totalAmount)}</span>` : ''}
                </span>
                ${renderPagination(totalItems, page, pageSize)}
            </div>`;
        }

        html += '</div>';
        return html;
    }

    // ─── Form Builder ───

    function renderForm(fields, data = {}) {
        let html = '<div class="form-grid">';
        for (const field of fields) {
            const value = data[field.name] !== undefined ? data[field.name] : (field.default || '');
            html += `<div class="form-group">`;
            html += `<label class="form-label">${escapeHtml(field.label)}${field.required ? '<span class="required">*</span>' : ''}</label>`;

            if (field.type === 'select') {
                html += renderSelect(field.name, field.options || [], value, field.required ? 'required' : '');
            } else if (field.type === 'textarea') {
                html += `<textarea name="${field.name}" class="form-textarea" ${field.required ? 'required' : ''} placeholder="${escapeHtml(field.placeholder || '')}">${escapeHtml(value)}</textarea>`;
            } else if (field.type === 'readonly') {
                html += `<input type="text" name="${field.name}" class="form-input" value="${escapeHtml(value)}" readonly style="opacity:0.7">`;
            } else {
                html += `<input type="${field.type || 'text'}" name="${field.name}" class="form-input" value="${escapeHtml(value)}" ${field.required ? 'required' : ''} ${field.step ? `step="${field.step}"` : ''} ${field.min ? `min="${field.min}"` : ''} placeholder="${escapeHtml(field.placeholder || '')}">`;
            }
            html += '</div>';
        }
        html += '</div>';
        return html;
    }

    function getFormData(container) {
        const data = {};
        const inputs = container.querySelectorAll('input, select, textarea');
        inputs.forEach(input => {
            if (input.name) {
                data[input.name] = input.value;
            }
        });
        return data;
    }

    function showFormErrors(container, errors) {
        // Clear previous errors
        container.querySelectorAll('.form-error').forEach(el => el.remove());
        container.querySelectorAll('.error').forEach(el => el.classList.remove('error'));

        for (const err of errors) {
            const input = container.querySelector(`[name="${err.field}"]`);
            if (input) {
                input.classList.add('error');
                const errorEl = document.createElement('span');
                errorEl.className = 'form-error';
                errorEl.textContent = err.message;
                input.parentElement.appendChild(errorEl);
            }
        }
    }

    // ─── Version History Viewer ───

    function renderVersionHistory(versions) {
        if (!versions || versions.length === 0) {
            return '<p class="text-muted" style="padding:var(--space-md)">No version history available.</p>';
        }

        let html = '<div style="max-height:400px;overflow-y:auto">';
        for (const v of versions) {
            html += `<div class="alert-item alert-info" style="margin-bottom:var(--space-sm);flex-direction:column;align-items:flex-start">
                <div class="flex-between w-full">
                    <strong>Version ${v.version}</strong>
                    <span class="text-muted" style="font-size:var(--font-xs)">${formatDateTime(v.timestamp)}</span>
                </div>
                <div style="font-size:var(--font-xs);margin-top:4px">
                    Changed by <strong>${escapeHtml(v.user)}</strong>
                    <button class="btn btn-ghost btn-sm" data-action="restore-version" data-version="${v.version}" style="margin-left:var(--space-sm)">Restore</button>
                </div>
            </div>`;
        }
        html += '</div>';
        return html;
    }

    // ─── Conflict Resolution Dialog ───

    function showConflictDialog(localData, remoteData, onResolve) {
        const body = `
            <div class="alert-item alert-warning mb-md">
                <strong>⚠️ Conflict Detected</strong> — Another user has modified this record.
            </div>
            <div class="grid-2 gap-md">
                <div class="card">
                    <div class="card-header"><h4 class="card-title">Your Changes</h4></div>
                    <pre style="font-size:var(--font-xs);overflow:auto;max-height:200px;padding:var(--space-sm);background:var(--bg-tertiary);border-radius:var(--radius-sm)">${escapeHtml(JSON.stringify(localData, null, 2))}</pre>
                </div>
                <div class="card">
                    <div class="card-header"><h4 class="card-title">Their Changes</h4></div>
                    <pre style="font-size:var(--font-xs);overflow:auto;max-height:200px;padding:var(--space-sm);background:var(--bg-tertiary);border-radius:var(--radius-sm)">${escapeHtml(JSON.stringify(remoteData, null, 2))}</pre>
                </div>
            </div>
        `;

        const footer = `
            <button class="btn btn-primary" onclick="Utils._resolveConflict('latest')">Keep Latest</button>
            <button class="btn btn-secondary" onclick="Utils._resolveConflict('previous')">Keep Previous</button>
            <button class="btn btn-warning" onclick="Utils._resolveConflict('merge')">Merge</button>
            <button class="btn btn-ghost" onclick="Utils._resolveConflict('manual')">Manual Review</button>
        `;

        Utils._resolveConflict = (resolution) => {
            hideModal();
            onResolve(resolution);
        };

        showModal('⚠️ Conflict Resolution', body, footer, { size: 'lg', persistent: true });
    }

    // ─── Chart Color Palettes ───

    const chartColors = {
        primary: ['#0D9488', '#14B8A6', '#2DD4BF', '#5EEAD4', '#99F6E4'],
        categorical: [
            '#0D9488', '#F5A623', '#3B82F6', '#EF4444', '#8B5CF6',
            '#EC4899', '#10B981', '#F59E0B', '#6366F1', '#14B8A6',
            '#F97316', '#06B6D4'
        ],
        income: 'rgba(16, 185, 129, ##)',
        expense: 'rgba(239, 68, 68, ##)',
        gradient: (ctx, color1, color2) => {
            if (!ctx) return color1;
            const gradient = ctx.createLinearGradient(0, 0, 0, 300);
            gradient.addColorStop(0, color1);
            gradient.addColorStop(1, color2);
            return gradient;
        }
    };

    function getChartDefaults() {
        const textColor = getComputedStyle(document.documentElement).getPropertyValue('--text-secondary').trim() || '#94A3B8';
        const gridColor = getComputedStyle(document.documentElement).getPropertyValue('--border-color').trim() || 'rgba(148,163,184,0.1)';

        return {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: 'rgba(15, 23, 42, 0.95)',
                    titleColor: '#F1F5F9',
                    bodyColor: '#94A3B8',
                    borderColor: 'rgba(148,163,184,0.2)',
                    borderWidth: 1,
                    padding: 12,
                    cornerRadius: 8,
                    titleFont: { family: 'Inter', size: 13, weight: '600' },
                    bodyFont: { family: 'Inter', size: 12 },
                    callbacks: {
                        label: (ctx) => ` ${ctx.dataset.label || ''}: ${formatCurrency(ctx.parsed.y || ctx.parsed || 0)}`
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: gridColor, drawBorder: false },
                    ticks: { color: textColor, font: { family: 'Inter', size: 11 } }
                },
                y: {
                    grid: { color: gridColor, drawBorder: false },
                    ticks: {
                        color: textColor,
                        font: { family: 'Inter', size: 11 },
                        callback: (v) => formatCompact(v)
                    }
                }
            }
        };
    }

    // ─── Active Charts Registry ───
    const activeCharts = {};

    function destroyChart(id) {
        if (activeCharts[id]) {
            activeCharts[id].destroy();
            delete activeCharts[id];
        }
    }

    function registerChart(id, chart) {
        destroyChart(id);
        activeCharts[id] = chart;
    }

    // ─── Public API ───
    return {
        // Currency
        setCurrency,
        formatCurrency,
        formatNumber,
        formatCompact,
        // Date/Time
        formatDate,
        formatTime,
        formatDateTime,
        formatDateInput,
        getToday,
        getNow,
        timeAgo,
        getMonthName,
        getMonthLabel,
        // IDs
        generateUUID,
        // Toast
        showToast,
        // Modal
        showModal,
        hideModal,
        showConfirm,
        hideConfirm,
        // HTML
        escapeHtml,
        renderSelect,
        // Search/Filter
        searchFilter,
        filterByDateRange,
        filterByField,
        // Sort
        sortData,
        // Pagination
        getPageItems,
        renderPagination,
        // Export
        exportToCSV,
        downloadBlob,
        // Misc
        debounce,
        throttle,
        // Components
        renderDataTable,
        renderForm,
        getFormData,
        showFormErrors,
        renderVersionHistory,
        showConflictDialog,
        // Charts
        chartColors,
        getChartDefaults,
        destroyChart,
        registerChart,
        activeCharts
    };
})();
