/* ═══════════════════════════════════════════════════════════════
   NGO Accounting Suite — Excel Export Module
   ═══════════════════════════════════════════════════════════════ */

const ExcelExport = window.ExcelExport = (() => {
    
    async function generateWorkbook() {
        if (typeof ExcelJS === 'undefined') {
            Utils.showToast('error', 'Dependency Missing', 'ExcelJS library not loaded.');
            return;
        }

        Utils.showToast('info', 'Exporting...', 'Generating Excel workbook...', 3000);

        try {
            const orgName = await DB.getSetting('orgName', 'NGO');
            const wb = new ExcelJS.Workbook();
            wb.creator = orgName;
            wb.lastModifiedBy = orgName;
            wb.created = new Date();
            wb.modified = new Date();
            
            // Standard formatting
            const headerStyle = {
                font: { bold: true, color: { argb: 'FFFFFFFF' }, size: 12 },
                fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0D9488' } },
                alignment: { vertical: 'middle', horizontal: 'center' },
                border: { bottom: { style: 'medium', color: { argb: 'FF0B7A75' } } }
            };
            
            // Shared function for sheets
            const createDataSheet = (name, columns, data, highlightCondition = null) => {
                const sheet = wb.addWorksheet(name);
                sheet.columns = columns.map(c => ({ header: c.label, key: c.key, width: c.width || 15 }));
                
                // Style header
                sheet.getRow(1).eachCell(cell => {
                    cell.font = headerStyle.font;
                    cell.fill = headerStyle.fill;
                    cell.alignment = headerStyle.alignment;
                    cell.border = headerStyle.border;
                });
                
                // Add rows
                data.forEach((row, i) => {
                    const excelRow = sheet.addRow(row);
                    // Zebra stripes
                    if (i % 2 === 0) {
                        excelRow.eachCell(cell => {
                            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF9FAFB' } };
                        });
                    }
                    // Conditional highlight
                    if (highlightCondition && highlightCondition(row)) {
                        excelRow.eachCell(cell => {
                            cell.font = { bold: true, color: { argb: 'FF991B1B' } };
                            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
                        });
                    }
                });
                
                // Format numbers & dates
                columns.forEach((col, i) => {
                    if (col.type === 'currency') {
                        sheet.getColumn(i+1).numFmt = '₹#,##0.00';
                    }
                    if (col.type === 'date') {
                        sheet.getColumn(i+1).numFmt = 'dd-mmm-yyyy';
                    }
                });
                
                const lastCol = String.fromCharCode(64 + columns.length);
                sheet.autoFilter = 'A1:' + lastCol + (data.length > 0 ? (data.length + 1) : 1);
                sheet.views = [{ state: 'frozen', ySplit: 1 }];
            };
            
            // Build sheets
            
            // Index sheet
            const indexSheet = wb.addWorksheet('Index');
            indexSheet.columns = [{ width: 30 }, { width: 50 }];
            indexSheet.addRow(['NGO Accounting Suite - Workbook Index']).font = { bold: true, size: 18, color: { argb: 'FF0D9488' } };
            indexSheet.addRow(['Generated On', Utils.formatDateTime(new Date().toISOString())]);
            indexSheet.addRow([]);
            
            const addIndexLink = (sheetName, description) => {
                const row = indexSheet.addRow([sheetName, description]);
                row.getCell(1).font = { color: { argb: 'FF0563C1' }, underline: true, bold: true };
                row.getCell(1).value = { text: sheetName, hyperlink: `#'${sheetName}'!A1` };
            };
            
            indexSheet.addRow(['Worksheet', 'Description']).font = { bold: true };
            addIndexLink('Dashboard', 'High-level financial summary and metrics');
            addIndexLink('Income', 'Log of all income, donations, and grants');
            addIndexLink('Expenses', 'Log of all expenses and outgoing payments');
            addIndexLink('Purchases', 'Inventory purchases and procurements');
            addIndexLink('Sales', 'Item sales and revenue details');
            addIndexLink('Assets', 'Fixed assets, valuation, and depreciation');
            
            // Format Index Sheet header
            indexSheet.getRow(4).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F6' } };
            indexSheet.getRow(4).border = { bottom: { style: 'medium', color: { argb: 'FF0B7A75' } } };

            // Dashboard summary sheet
            const dash = wb.addWorksheet('Dashboard');
            dash.getColumn(1).width = 30;
            dash.getColumn(2).width = 20;
            const stats = await DB.getStats();
            dash.addRow(['NGO Financial Summary']).font = { bold: true, size: 16 };
            dash.addRow(['Generated On', Utils.formatDateTime(new Date().toISOString())]);
            dash.addRow([]);
            dash.addRow(['Metric', 'Value']).font = { bold: true };
            dash.addRow(['Total Income', stats.totalIncome]).getCell(2).numFmt = '₹#,##0.00';
            dash.addRow(['Total Expenses', stats.totalExpenses]).getCell(2).numFmt = '₹#,##0.00';
            dash.addRow(['Net Balance', stats.netBalance]).getCell(2).numFmt = '₹#,##0.00';
            dash.addRow(['Total Asset Value', stats.totalAssetValue]).getCell(2).numFmt = '₹#,##0.00';
            
            // Income
            const incData = await DB.getAllRecords('income');
            createDataSheet('Income', [
                { key: 'invoiceId', label: 'Invoice ID', width: 15 },
                { key: 'date', label: 'Date', type: 'date', width: 15 },
                { key: 'source', label: 'Source', width: 20 },
                { key: 'donorName', label: 'Donor Name', width: 25 },
                { key: 'paymentMethod', label: 'Payment Method', width: 15 },
                { key: 'amount', label: 'Amount', type: 'currency', width: 20 },
                { key: 'notes', label: 'Notes', width: 30 }
            ], incData, r => Number(r.amount) > 100000);
            
            // Expenses
            const expData = await DB.getAllRecords('expenses');
            createDataSheet('Expenses', [
                { key: 'invoiceId', label: 'Invoice ID', width: 15 },
                { key: 'date', label: 'Date', type: 'date', width: 15 },
                { key: 'category', label: 'Category', width: 25 },
                { key: 'vendorName', label: 'Vendor Name', width: 25 },
                { key: 'description', label: 'Description', width: 30 },
                { key: 'paymentMethod', label: 'Payment Method', width: 15 },
                { key: 'amount', label: 'Amount', type: 'currency', width: 20 },
                { key: 'notes', label: 'Notes', width: 20 }
            ], expData, r => Number(r.amount) > 50000);
            
            // Purchases
            const purData = await DB.getAllRecords('purchases');
            createDataSheet('Purchases', [
                { key: 'purchaseId', label: 'Purchase ID', width: 15 },
                { key: 'date', label: 'Date', type: 'date', width: 15 },
                { key: 'itemName', label: 'Item Name', width: 25 },
                { key: 'vendor', label: 'Vendor Name', width: 25 },
                { key: 'quantity', label: 'Quantity', width: 10 },
                { key: 'unitCost', label: 'Unit Cost', type: 'currency', width: 15 },
                { key: 'totalCost', label: 'Total Cost', type: 'currency', width: 20 },
                { key: 'notes', label: 'Notes', width: 20 }
            ], purData);
            
            // Sales
            const salData = await DB.getAllRecords('sales');
            createDataSheet('Sales', [
                { key: 'saleId', label: 'Sale ID', width: 15 },
                { key: 'date', label: 'Date', type: 'date', width: 15 },
                { key: 'customerName', label: 'Customer Name', width: 25 },
                { key: 'itemName', label: 'Item Name', width: 25 },
                { key: 'quantity', label: 'Quantity', width: 10 },
                { key: 'costPrice', label: 'Cost Price', type: 'currency', width: 15 },
                { key: 'sellingPrice', label: 'Selling Price', type: 'currency', width: 15 },
                { key: 'profit', label: 'Profit', type: 'currency', width: 15 },
                { key: 'notes', label: 'Notes', width: 20 }
            ], salData);
            
            // Assets
            const astData = await DB.getAllRecords('assets');
            createDataSheet('Assets', [
                { key: 'assetId', label: 'Asset ID', width: 15 },
                { key: 'assetName', label: 'Asset Name', width: 25 },
                { key: 'assetType', label: 'Asset Type', width: 20 },
                { key: 'purchaseDate', label: 'Purchase Date', type: 'date', width: 15 },
                { key: 'initialValue', label: 'Initial Value', type: 'currency', width: 20 },
                { key: 'currentValue', label: 'Current Value', type: 'currency', width: 20 },
                { key: 'status', label: 'Status', width: 15 },
                { key: 'depreciationMethod', label: 'Method', width: 20 }
            ], astData);

            // Export to Blob
            const buffer = await wb.xlsx.writeBuffer();
            const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            
            // Download
            Utils.downloadBlob(blob, `${orgName.replace(/\s+/g, '_')}_Financials_${Utils.getToday()}.xlsx`);
            
            Utils.showToast('success', 'Export Complete', 'Workbook generated and downloaded.');
            
        } catch(e) {
            console.error('Export error:', e);
            Utils.showToast('error', 'Export Failed', e.message);
        }
    }

    return { generateWorkbook };
})();

// Attach globally
window.ExcelExport = ExcelExport;
