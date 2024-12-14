"use strict";
// main.js
const { app, BrowserWindow, globalShortcut } = require('electron');
const path = require('path');
// Replace electron-is-dev with direct check
// const isDev = process.env.NODE_ENV === 'development';
const isDev = !app.isPackaged;
let mainWindow = null;
function createWindow() {
    mainWindow = new BrowserWindow({
        width: 800,
        height: 600,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
        },
        show: true
    });
    // const startURL = isDev ? 'http://localhost:5173' : `file://${path.join(__dirname, '../build/index.html')}`;
    const startURL = isDev
        ? 'http://localhost:5173'
        : `file://${path.join(__dirname, '../renderer/index.html')}`;
    console.log('Loading URL:', startURL);
    mainWindow.loadURL(startURL);
    // Add error handling
    mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
        console.error('Failed to load:', errorCode, errorDescription);
    });
    if (isDev) {
        mainWindow.webContents.openDevTools();
    }
    // mainWindow.on('blur', () => {
    //   mainWindow?.hide();
    // });
}
app.whenReady().then(() => {
    globalShortcut.register('CommandOrControl+Shift+I', () => {
        if (mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.isVisible()) {
            mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.hide();
        }
        else {
            mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.show();
        }
    });
    createWindow();
});
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});
