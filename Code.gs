function doPost(e) {
  try {
    // 1. Configuración exacta de tu hoja
    var sheetId = "1vyVKxsj7At6A7aN6QHHnFCEZ3gGcUs7nFPG2Of7X3Fk";
    var sheetName = "cronograma_2026";
    
    // 2. Conectar con el documento y la pestaña
    var ss = SpreadsheetApp.openById(sheetId);
    var sheet = ss.getSheetByName(sheetName);

    // Si la pestaña no existiera, la crea automáticamente
    if (!sheet) {
       sheet = ss.insertSheet(sheetName);
    }

    // 3. Leer los datos enviados desde tu Dashboard
    var data = JSON.parse(e.postData.contents);

    // 4. Limpiamos la hoja para reescribir con tu agenda más actual
    sheet.clear();
    
    // 5. Configurar los encabezados
    sheet.appendRow(["Hábito", "Fecha", "Hora Inicio", "Hora Fin", "Estado"]);

    var headerRange = sheet.getRange("A1:E1");
    headerRange.setFontWeight("bold");
    headerRange.setBackground("#6366f1"); // Color que combina con el dashboard
    headerRange.setFontColor("white");

    // 6. Volcar todos los eventos del calendario a la tabla
    for (var i = 0; i < data.length; i++) {
      var evt = data[i];
      
      // Limpiar el ícono de check del nombre si ya está cumplido
      var name = evt.title.replace('✓ ', '');
      
      // Separar fecha y hora
      var date = evt.start.split('T')[0];
      var start = evt.start.includes('T') ? evt.start.split('T')[1].substring(0,5) : '';
      var end = evt.end ? (evt.end.includes('T') ? evt.end.split('T')[1].substring(0,5) : '') : '';
      
      // Validar estado
      var status = evt.extendedProps.completed ? "Cumplido" : "Pendiente";

      sheet.appendRow([name, date, start, end, status]);
    }

    // 7. Auto-ajustar las columnas para que se lea bien
    sheet.autoResizeColumns(1, 5);

    // Retornamos un mensaje de éxito obligatorio para que la web lo procese
    return ContentService.createTextOutput("Éxito").setMimeType(ContentService.MimeType.TEXT);
    
  } catch (error) {
    return ContentService.createTextOutput("Error: " + error.toString()).setMimeType(ContentService.MimeType.TEXT);
  }
}
