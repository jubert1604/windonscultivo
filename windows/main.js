const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');

// Necesario para leer los anuncios Bluetooth del sensor THB1S.
app.commandLine.appendSwitch('enable-experimental-web-platform-features');
app.setName('BroteVivo');

function crearVentana() {
  const win = new BrowserWindow({ width: 1280, height: 800, minWidth: 380, minHeight: 600, backgroundColor: '#F5F7F4' });
  Menu.setApplicationMenu(null);

  // Elige el primer sensor compatible; cancela si no aparece en 30 segundos.
  let responder = null, espera = null;
  const terminar = id => {
    clearTimeout(espera); espera = null;
    const cb = responder; responder = null;
    if (cb) cb(id);
  };
  win.webContents.on('select-bluetooth-device', (event, lista, callback) => {
    event.preventDefault();
    responder = callback;
    if (lista.length) terminar(lista[0].deviceId);
    else if (!espera) espera = setTimeout(() => terminar(''), 30000);
  });

  // Los enlaces externos se abren en el navegador normal.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });

  // Conecta el THB1S al abrir y reintenta cada 30 segundos.
  let reintento = null;
  win.webContents.on('did-finish-load', () => {
    const auto = () => win.webContents.executeJavaScript('window.autoTHB1S?.()', true).catch(() => {});
    clearInterval(reintento); auto(); reintento = setInterval(auto, 30000);
  });
  win.on('closed', () => clearInterval(reintento));

  win.loadFile(path.join(__dirname, 'index.html'));
}

// Una sola ventana del programa: dos a la vez compiten por los datos guardados.
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    const w = BrowserWindow.getAllWindows()[0];
    if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
  });
  app.whenReady().then(crearVentana);
}
app.on('window-all-closed', () => app.quit());
