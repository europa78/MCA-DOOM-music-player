const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

let mainWindow;
let mm; // music-metadata (loaded dynamically since it's ESM)

async function loadMusicMetadata() {
  mm = await import('music-metadata');
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1340,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#08080c',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile('index.html');

  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }
}

app.whenReady().then(async () => {
  await loadMusicMetadata();
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

// ─── Audio Extensions ────────────────────────────────────────
const AUDIO_EXTS = new Set([
  '.mp3', '.flac', '.wav', '.ogg', '.m4a', '.aac',
  '.wma', '.opus', '.aiff', '.aif', '.ape', '.wv',
]);

function isAudioFile(filename) {
  return AUDIO_EXTS.has(path.extname(filename).toLowerCase());
}

// ─── Scan directory recursively for audio files ──────────────
async function scanDirectory(dirPath, results = [], depth = 0) {
  if (depth > 8) return results; // safety limit
  try {
    const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      try {
        if (entry.isDirectory() && !entry.name.startsWith('.')) {
          await scanDirectory(fullPath, results, depth + 1);
        } else if (entry.isFile() && isAudioFile(entry.name)) {
          results.push(fullPath);
        }
      } catch {
        // skip inaccessible
      }
    }
  } catch {
    // skip inaccessible directories
  }
  return results;
}

// ─── Read metadata for a single file ─────────────────────────
async function getMetadata(filePath) {
  try {
    const metadata = await mm.parseFile(filePath, { skipCovers: false });
    const common = metadata.common;
    const format = metadata.format;

    let artworkBase64 = null;
    if (common.picture && common.picture.length > 0) {
      const pic = common.picture[0];
      artworkBase64 = `data:${pic.format};base64,${pic.data.toString('base64')}`;
    }

    return {
      success: true,
      data: {
        filePath,
        title: common.title || path.basename(filePath, path.extname(filePath)),
        artist: common.artist || 'Unknown Artist',
        album: common.album || 'Unknown Album',
        albumArtist: common.albumartist || common.artist || 'Unknown Artist',
        year: common.year || null,
        track: common.track ? common.track.no : null,
        disc: common.disk ? common.disk.no : null,
        genre: common.genre ? common.genre.join(', ') : '',
        duration: format.duration || 0,
        bitrate: format.bitrate ? Math.round(format.bitrate / 1000) : null,
        sampleRate: format.sampleRate || null,
        codec: format.codec || '',
        artwork: artworkBase64,
      },
    };
  } catch (err) {
    // Return basic info from filename
    return {
      success: true,
      data: {
        filePath,
        title: path.basename(filePath, path.extname(filePath)),
        artist: 'Unknown Artist',
        album: 'Unknown Album',
        albumArtist: 'Unknown Artist',
        year: null,
        track: null,
        disc: null,
        genre: '',
        duration: 0,
        bitrate: null,
        sampleRate: null,
        codec: path.extname(filePath).replace('.', '').toUpperCase(),
        artwork: null,
      },
    };
  }
}

// ─── IPC Handlers ────────────────────────────────────────────

// Pick a music folder
ipcMain.handle('dialog:openFolder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    title: 'Select Music Folder',
  });
  if (result.canceled) return { success: false };
  return { success: true, data: result.filePaths[0] };
});

// Scan a folder for audio files
ipcMain.handle('music:scanFolder', async (event, dirPath) => {
  try {
    const files = await scanDirectory(dirPath);
    return { success: true, data: files, count: files.length };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// Get metadata for a single file
ipcMain.handle('music:getMetadata', async (event, filePath) => {
  return await getMetadata(filePath);
});

// Batch metadata — scan + read metadata for all files
ipcMain.handle('music:scanWithMetadata', async (event, dirPath) => {
  try {
    const files = await scanDirectory(dirPath);
    const tracks = [];
    let processed = 0;

    for (const file of files) {
      const result = await getMetadata(file);
      if (result.success) {
        tracks.push(result.data);
      }
      processed++;
      // Send progress updates
      if (processed % 10 === 0 || processed === files.length) {
        mainWindow.webContents.send('music:scanProgress', {
          processed,
          total: files.length,
        });
      }
    }

    return { success: true, data: tracks };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// Save/load library data to JSON
const libraryPath = path.join(app.getPath('userData'), 'library.json');
const playlistsPath = path.join(app.getPath('userData'), 'playlists.json');
const settingsPath = path.join(app.getPath('userData'), 'settings.json');

ipcMain.handle('store:saveLibrary', async (event, data) => {
  try {
    await fs.promises.writeFile(libraryPath, JSON.stringify(data), 'utf-8');
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('store:loadLibrary', async () => {
  try {
    const data = await fs.promises.readFile(libraryPath, 'utf-8');
    return { success: true, data: JSON.parse(data) };
  } catch {
    return { success: false };
  }
});

ipcMain.handle('store:savePlaylists', async (event, data) => {
  try {
    await fs.promises.writeFile(playlistsPath, JSON.stringify(data), 'utf-8');
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('store:loadPlaylists', async () => {
  try {
    const data = await fs.promises.readFile(playlistsPath, 'utf-8');
    return { success: true, data: JSON.parse(data) };
  } catch {
    return { success: false };
  }
});

ipcMain.handle('store:saveSettings', async (event, data) => {
  try {
    await fs.promises.writeFile(settingsPath, JSON.stringify(data), 'utf-8');
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('store:loadSettings', async () => {
  try {
    const data = await fs.promises.readFile(settingsPath, 'utf-8');
    return { success: true, data: JSON.parse(data) };
  } catch {
    return { success: false };
  }
});

// Read audio file as buffer for blob playback
ipcMain.handle('music:getAudioBuffer', async (event, filePath) => {
  try {
    const buffer = await fs.promises.readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const mimeTypes = {
      '.mp3': 'audio/mpeg',
      '.flac': 'audio/flac',
      '.wav': 'audio/wav',
      '.ogg': 'audio/ogg',
      '.m4a': 'audio/mp4',
      '.aac': 'audio/aac',
      '.wma': 'audio/x-ms-wma',
      '.opus': 'audio/opus',
      '.aiff': 'audio/aiff',
      '.aif': 'audio/aiff',
      '.ape': 'audio/ape',
      '.wv': 'audio/wavpack',
    };
    return {
      success: true,
      data: buffer,
      mimeType: mimeTypes[ext] || 'audio/mpeg',
    };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// Process dropped files/folders — accepts array of paths, returns metadata
ipcMain.handle('music:processDroppedPaths', async (event, paths) => {
  try {
    const allAudioFiles = [];

    for (const p of paths) {
      try {
        const stats = await fs.promises.stat(p);
        if (stats.isDirectory()) {
          const found = await scanDirectory(p);
          allAudioFiles.push(...found);
        } else if (stats.isFile() && isAudioFile(p)) {
          allAudioFiles.push(p);
        }
      } catch {
        // skip inaccessible
      }
    }

    const tracks = [];
    let processed = 0;
    for (const file of allAudioFiles) {
      const result = await getMetadata(file);
      if (result.success) tracks.push(result.data);
      processed++;
      if (processed % 10 === 0 || processed === allAudioFiles.length) {
        mainWindow.webContents.send('music:scanProgress', {
          processed,
          total: allAudioFiles.length,
        });
      }
    }

    return { success: true, data: tracks };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// Get default music directory
ipcMain.handle('music:getDefaultPath', () => {
  return path.join(os.homedir(), 'Music');
});

// Window controls
ipcMain.on('window:minimize', () => mainWindow.minimize());
ipcMain.on('window:maximize', () => {
  mainWindow.isMaximized() ? mainWindow.unmaximize() : mainWindow.maximize();
});
ipcMain.on('window:close', () => mainWindow.close());
