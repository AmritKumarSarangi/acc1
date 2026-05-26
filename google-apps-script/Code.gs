/**
 * NGO Accounting Suite - Google Apps Script Companion
 * 
 * Provides automation for Google Sheets if the NGO chooses to 
 * export data to Sheets or use Sheets as a secondary database.
 */

function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('NGO Accounting')
    .addItem('Show Sidebar', 'showSidebar')
    .addSeparator()
    .addItem('Generate Monthly Report', 'generateMonthlyReport')
    .addItem('Send Email Report', 'sendEmailReport')
    .addItem('Create Backup', 'createBackup')
    .addItem('Recalculate Assets', 'recalculateAssets')
    .addToUi();
}

function showSidebar() {
  const html = HtmlService.createHtmlOutputFromFile('Sidebar')
      .setTitle('NGO Accounting Suite')
      .setWidth(300);
  SpreadsheetApp.getUi().showSidebar(html);
}

function onEdit(e) {
  if (!e || !e.range) return;
  const sheet = e.source.getActiveSheet();
  const sheetName = sheet.getName();
  
  // Auto-timestamp on Income/Expenses sheets if col A is edited
  if ((sheetName === 'Income' || sheetName === 'Expenses') && e.range.getColumn() === 1) {
    const row = e.range.getRow();
    if (row > 1) {
      // Assuming Date is in Col B and Timestamp in Col H for example
      const dateCell = sheet.getRange(row, 2);
      if (!dateCell.getValue()) {
        dateCell.setValue(new Date());
      }
    }
  }
}

function createBackup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const name = ss.getName() + " Backup - " + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm");
  
  // Try to find or create 'Backups' folder
  const folders = DriveApp.getFoldersByName('NGO Accounting Backups');
  let folder;
  if (folders.hasNext()) {
    folder = folders.next();
  } else {
    folder = DriveApp.createFolder('NGO Accounting Backups');
  }
  
  const file = DriveApp.getFileById(ss.getId());
  file.makeCopy(name, folder);
  
  SpreadsheetApp.getUi().alert('Backup created successfully in "NGO Accounting Backups" folder.');
}

function generateMonthlyReport() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let incSheet = ss.getSheetByName('Income');
  let expSheet = ss.getSheetByName('Expenses');
  
  if (!incSheet || !expSheet) {
    SpreadsheetApp.getUi().alert('Income or Expenses sheet not found.');
    return;
  }
  
  const monthStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "MMM yyyy");
  let reportSheetName = 'Report ' + monthStr;
  let reportSheet = ss.getSheetByName(reportSheetName);
  
  if (reportSheet) {
    ss.deleteSheet(reportSheet);
  }
  reportSheet = ss.insertSheet(reportSheetName);
  
  reportSheet.getRange('A1:B1').setValues([['Monthly Summary', monthStr]]).setFontWeight('bold');
  reportSheet.getRange('A3:B5').setValues([
    ['Total Income', '=SUM(Income!F:F)'], // Assuming F is amount
    ['Total Expenses', '=SUM(Expenses!G:G)'], // Assuming G is amount
    ['Net Balance', '=B3-B4']
  ]);
  
  reportSheet.getRange('A3:A5').setFontWeight('bold');
  SpreadsheetApp.getUi().alert(`Report generated: ${reportSheetName}`);
}

function sendEmailReport() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  // Read settings or ask for email
  const email = Session.getActiveUser().getEmail();
  
  let incSheet = ss.getSheetByName('Income');
  let expSheet = ss.getSheetByName('Expenses');
  
  let totalInc = 0;
  let totalExp = 0;
  
  if (incSheet) {
    let data = incSheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      totalInc += Number(data[i][5] || 0); // F
    }
  }
  
  if (expSheet) {
    let data = expSheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      totalExp += Number(data[i][6] || 0); // G
    }
  }
  
  const htmlBody = `
    <h2>NGO Accounting Summary</h2>
    <p>Generated on ${new Date().toLocaleString()}</p>
    <ul>
      <li><strong>Total Income:</strong> ${totalInc}</li>
      <li><strong>Total Expenses:</strong> ${totalExp}</li>
      <li><strong>Net Balance:</strong> ${totalInc - totalExp}</li>
    </ul>
  `;
  
  MailApp.sendEmail({
    to: email,
    subject: "NGO Accounting - Automated Report",
    htmlBody: htmlBody
  });
  
  SpreadsheetApp.getUi().alert(`Email report sent to ${email}`);
}

function recalculateAssets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Assets');
  if (!sheet) {
    SpreadsheetApp.getUi().alert('Assets sheet not found.');
    return;
  }
  
  const data = sheet.getDataRange().getValues();
  // Assuming cols: A:ID, B:Name, C:Type, D:PurDate, E:InitVal, F:CurVal, G:Status, H:Method
  // This is just a stub for Google Sheets side.
  SpreadsheetApp.getUi().alert('Asset recalculation triggered. (Formulas should handle this in sheets ideally)');
}

function setupTriggers() {
  // Clear old triggers
  const triggers = ScriptApp.getProjectTriggers();
  for (let i = 0; i < triggers.length; i++) {
    ScriptApp.deleteTrigger(triggers[i]);
  }
  
  // Daily backup at 2 AM
  ScriptApp.newTrigger("createBackup")
           .timeBased()
           .everyDays(1)
           .atHour(2)
           .create();
           
  // Monthly report email on 1st of month
  ScriptApp.newTrigger("sendEmailReport")
           .timeBased()
           .onMonthDay(1)
           .atHour(8)
           .create();
}
