/* ═══════════════════════════════════════════════════════════════
   NGO Accounting Suite — Sample Data
   Realistic data spanning 6 months for an Indian NGO
   ═══════════════════════════════════════════════════════════════ */

const SampleData = window.SampleData = (() => {

    const expenseCategories = [
        'Office Supplies', 'Travel & Transport', 'Program Activities',
        'Utilities', 'Rent', 'Salaries & Wages', 'Professional Services',
        'Communication', 'Maintenance', 'Training & Workshops',
        'Printing & Publications', 'Miscellaneous'
    ];

    const incomeSources = [
        'Donations', 'Grants', 'Fundraising Events', 'Interest Income',
        'Membership Fees', 'Service Fees', 'Corporate Sponsorship', 'Other'
    ];

    const paymentMethods = ['Cash', 'Bank Transfer', 'UPI', 'Credit Card', 'Cheque', 'Online'];

    const assetTypes = [
        'Furniture', 'Electronics', 'Vehicles', 'Office Equipment',
        'Software', 'Land & Building', 'Other'
    ];

    const vendors = [
        'Office Mart India', 'Tech Solutions Pvt Ltd', 'Green Travel Services',
        'Metro Utilities Corp', 'Sunrise Printers', 'DataComm Networks',
        'Clean & Shine Services', 'Rapid Couriers', 'FreshFoods Catering',
        'Prime Stationery', 'CloudHost India', 'SafeGuard Insurance'
    ];

    const donors = [
        'Rajesh Kumar Foundation', 'Priya Sharma Trust', 'Global Aid Network',
        'Community First Initiative', 'Green Earth Fund', 'Tech for Good Inc',
        'Anita & Vikram Charitable Trust', 'National Youth Development Fund',
        'Sunrise Welfare Society', 'Dr. Mehra Foundation'
    ];

    const customers = [
        'Amit Verma', 'Sita Enterprises', 'Kumar & Associates',
        'Green Valley School', 'City Municipal Corp', 'Sunrise Hospital',
        'Metro Community Center', 'Valley Arts Council'
    ];

    const items = [
        { name: 'Training Manuals', cost: 150 },
        { name: 'Awareness Posters', cost: 50 },
        { name: 'First Aid Kits', cost: 450 },
        { name: 'Water Purifiers', cost: 2500 },
        { name: 'Solar Lanterns', cost: 800 },
        { name: 'Seed Packets', cost: 25 },
        { name: 'Hygiene Kits', cost: 200 },
        { name: 'School Supplies Kit', cost: 350 },
        { name: 'Recycled Bags', cost: 75 },
        { name: 'Community Notice Boards', cost: 1200 }
    ];

    function randomDate(monthsAgo) {
        const d = new Date();
        d.setMonth(d.getMonth() - Math.floor(Math.random() * monthsAgo));
        d.setDate(Math.floor(Math.random() * 28) + 1);
        d.setHours(Math.floor(Math.random() * 12) + 8, Math.floor(Math.random() * 60));
        return d.toISOString();
    }

    function randomItem(arr) {
        return arr[Math.floor(Math.random() * arr.length)];
    }

    function randomAmount(min, max) {
        return Math.round((Math.random() * (max - min) + min) * 100) / 100;
    }

    async function seed() {
        const isEmpty = await DB.isEmpty();
        if (!isEmpty) return false;

        // ─── Settings ───
        await DB.setSetting('orgName', 'Hope Foundation India');
        await DB.setSetting('orgAddress', '42 Gandhi Nagar, New Delhi 110001');
        await DB.setSetting('orgEmail', 'admin@hopefoundation.org');
        await DB.setSetting('orgPhone', '+91 11 2345 6789');
        await DB.setSetting('fiscalYearStart', 'April');
        await DB.setSetting('currency', 'INR');
        await DB.setSetting('currencySymbol', '₹');
        await DB.setSetting('currencyLocale', 'en-IN');
        await DB.setSetting('autoBackupInterval', '30');
        await DB.setSetting('autoSaveInterval', '10');
        await DB.setSetting('expenseCategories', JSON.stringify(expenseCategories));
        await DB.setSetting('incomeSources', JSON.stringify(incomeSources));
        await DB.setSetting('paymentMethods', JSON.stringify(paymentMethods));
        await DB.setSetting('assetTypes', JSON.stringify(assetTypes));
        await DB.setSetting('lowStockThreshold', '5');

        // ─── Default User ───
        await DB.addUser({
            username: 'admin',
            displayName: 'Admin User',
            role: 'admin',
            email: 'admin@hopefoundation.org'
        });
        await DB.addUser({
            username: 'finance_team',
            displayName: 'Finance Team',
            role: 'finance',
            email: 'finance@hopefoundation.org'
        });
        await DB.addUser({
            username: 'viewer',
            displayName: 'Viewer Account',
            role: 'viewer',
            email: 'viewer@hopefoundation.org'
        });

        // ─── Income Records (30) ───
        for (let i = 0; i < 30; i++) {
            const invoiceId = await DB.getNextId('INC');
            const date = randomDate(6);
            await DB.addRecord('income', {
                invoiceId,
                date: date.split('T')[0],
                time: new Date(date).toLocaleTimeString('en-IN'),
                source: randomItem(incomeSources),
                donorName: randomItem(donors),
                amount: randomAmount(5000, 500000),
                paymentMethod: randomItem(paymentMethods),
                notes: randomItem(['Monthly donation', 'Annual grant disbursement', 'Event proceeds', 'CSR contribution', 'Program funding', ''])
            });
        }

        // ─── Expense Records (40) ───
        for (let i = 0; i < 40; i++) {
            const invoiceId = await DB.getNextId('EXP');
            const date = randomDate(6);
            await DB.addRecord('expenses', {
                invoiceId,
                date: date.split('T')[0],
                time: new Date(date).toLocaleTimeString('en-IN'),
                category: randomItem(expenseCategories),
                description: randomItem([
                    'Office stationery purchase', 'Staff travel reimbursement', 'Workshop venue booking',
                    'Internet & phone bill', 'Office rent payment', 'Consulting fees',
                    'Vehicle fuel expenses', 'Printer cartridge replacement', 'Training materials',
                    'Field visit expenses', 'Courier charges', 'Equipment repair',
                    'Software subscription', 'Event catering', 'Volunteer transport'
                ]),
                vendorName: randomItem(vendors),
                paymentMethod: randomItem(paymentMethods),
                amount: randomAmount(500, 150000),
                notes: ''
            });
        }

        // ─── Purchase Records (15) ───
        for (let i = 0; i < 15; i++) {
            const purchaseId = await DB.getNextId('PUR');
            const date = randomDate(6);
            const item = randomItem(items);
            const qty = Math.floor(Math.random() * 50) + 5;
            await DB.addRecord('purchases', {
                purchaseId,
                itemName: item.name,
                vendor: randomItem(vendors),
                quantity: qty,
                unitCost: item.cost,
                totalCost: qty * item.cost,
                date: date.split('T')[0],
                notes: ''
            });
        }

        // ─── Sales Records (12) ───
        for (let i = 0; i < 12; i++) {
            const saleId = await DB.getNextId('SAL');
            const date = randomDate(6);
            const item = randomItem(items);
            const qty = Math.floor(Math.random() * 20) + 1;
            const markup = 1.2 + Math.random() * 0.8;
            const sellingPrice = Math.round(item.cost * markup);
            await DB.addRecord('sales', {
                saleId,
                customerName: randomItem(customers),
                itemName: item.name,
                quantity: qty,
                costPrice: item.cost,
                sellingPrice,
                profit: (sellingPrice - item.cost) * qty,
                date: date.split('T')[0],
                notes: ''
            });
        }

        // ─── Asset Records (8) ───
        const assetData = [
            { name: 'Dell Latitude Laptop', type: 'Electronics', value: 65000, life: 5, method: 'Straight Line', rate: 20 },
            { name: 'Office Desk Set (5 units)', type: 'Furniture', value: 45000, life: 10, method: 'Straight Line', rate: 10 },
            { name: 'Toyota Innova', type: 'Vehicles', value: 1200000, life: 8, method: 'Reducing Balance', rate: 15 },
            { name: 'Canon ImageRunner Printer', type: 'Office Equipment', value: 85000, life: 6, method: 'Straight Line', rate: 16.67 },
            { name: 'Tally Prime License', type: 'Software', value: 18000, life: 3, method: 'Straight Line', rate: 33.33 },
            { name: 'Conference Room AC (2 units)', type: 'Office Equipment', value: 72000, life: 8, method: 'Reducing Balance', rate: 12.5 },
            { name: 'HP ProLiant Server', type: 'Electronics', value: 180000, life: 5, method: 'Reducing Balance', rate: 20 },
            { name: 'Office Building (Leasehold)', type: 'Land & Building', value: 5000000, life: 30, method: 'Straight Line', rate: 3.33 }
        ];

        for (const asset of assetData) {
            const assetId = await DB.getNextId('AST');
            const purchaseDate = randomDate(24);
            const yearsOwned = (Date.now() - new Date(purchaseDate).getTime()) / (365.25 * 24 * 60 * 60 * 1000);

            let currentValue;
            if (asset.method === 'Straight Line') {
                const annualDep = asset.value / asset.life;
                currentValue = Math.max(0, asset.value - (annualDep * yearsOwned));
            } else {
                currentValue = asset.value * Math.pow(1 - asset.rate / 100, yearsOwned);
            }
            currentValue = Math.round(currentValue * 100) / 100;

            await DB.addRecord('assets', {
                assetId,
                assetName: asset.name,
                assetType: asset.type,
                purchaseDate: purchaseDate.split('T')[0],
                initialValue: asset.value,
                currentValue,
                salvageValue: Math.round(asset.value * 0.05),
                usefulLife: asset.life,
                depreciationMethod: asset.method,
                depreciationRate: asset.rate,
                status: currentValue > 0 ? 'Active' : 'Fully Depreciated',
                notes: ''
            });
        }

        return true;
    }

    return { seed, expenseCategories, incomeSources, paymentMethods, assetTypes, vendors, donors, items };
})();
