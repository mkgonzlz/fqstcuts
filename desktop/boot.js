// The smallest possible start: run the newest program that has been fully downloaded and checked, or the one it was installed with.
const { app } = require('electron'), fs = require('fs'), path = require('path');
if (process.env.FQST_DATA) app.setPath('userData', process.env.FQST_DATA); else app.setPath('userData', path.join(app.getPath('appData'), 'FqstCuts'));
let file = path.join(__dirname, 'program.js'), preload = path.join(__dirname, 'preload.js');
try { const c = JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'current.json'), 'utf8')), at = p => path.join(app.getPath('userData'), 'files', c.files[`v/${c.build}/desk/${p}`][0] + '.js'); if (fs.existsSync(at('program.js')) && fs.existsSync(at('preload.js'))) { file = at('program.js'); preload = at('preload.js'); } } catch (e) { }
global.FQST = { preload, icon: path.join(__dirname, process.platform === 'win32' ? 'icon.ico' : 'icon.png'), site: process.env.FQST_SITE || JSON.parse(fs.readFileSync(path.join(__dirname, 'site.json'), 'utf8')).url }; require(file);
