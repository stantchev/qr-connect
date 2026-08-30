// QR Connect — локален релей сървър
// Свързва лаптоп и телефон в локалната мрежа през QR код и разменя
// съобщения, снимки, видеа, гласови записи и файлове двупосочно.

const express = require('express');
const https = require('https');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const QRCode = require('qrcode');
const selfsigned = require('selfsigned');
const { Server } = require('socket.io');
const { exec } = require('child_process');

const PORT = parseInt(process.env.PORT, 10) || 3000;
const SESSION = crypto.randomBytes(4).toString('hex');

// ---------- откриване на локален IP адрес ----------
function getLocalIPs() {
  const ifaces = os.networkInterfaces();
  const out = [];
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        out.push({ name, address: iface.address });
      }
    }
  }
  return out;
}

const ips = getLocalIPs();
const primaryIp = ips.length ? ips[0].address : 'localhost';
const connectionUrl = `https://${primaryIp}:${PORT}/?s=${SESSION}`;
const localUrl = `https://localhost:${PORT}`;

// ---------- self-signed сертификат (само за локалната мрежа) ----------
const pems = selfsigned.generate(
  [{ name: 'commonName', value: primaryIp }],
  { days: 3650, keySize: 2048, algorithm: 'sha256' }
);

// ---------- Express приложение ----------
const app = express();
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/info', async (req, res) => {
  try {
    const qr = await QRCode.toDataURL(connectionUrl, {
      width: 560,
      margin: 1,
      color: { dark: '#14181b', light: '#ece7dc' },
    });
    res.json({
      url: connectionUrl,
      qr,
      session: SESSION,
      ip: primaryIp,
      ips: ips.map((i) => i.address),
      port: PORT,
    });
  } catch (err) {
    console.error('Грешка при генериране на QR код:', err);
    res.status(500).json({ error: 'Грешка при генериране на QR код.' });
  }
});

const server = https.createServer({ key: pems.private, cert: pems.cert }, app);

const io = new Server(server, {
  maxHttpBufferSize: 2 * 1e6, // 2MB – достатъчно, файловете се пращат на малки части
});

// ---------- логика на "стаята" (само една сесия наведнъж) ----------
const roomMembers = new Set();

io.on('connection', (socket) => {
  socket.on('join', ({ session }) => {
    if (session !== SESSION) {
      socket.emit('join-error', 'Невалидна или изтекла сесия. Презареди страницата и сканирай нов код.');
      return;
    }
    socket.join(SESSION);
    roomMembers.add(socket.id);
    io.to(SESSION).emit('presence', { count: roomMembers.size });
  });

  socket.on('message', (payload) => socket.to(SESSION).emit('message', payload));
  socket.on('file-meta', (payload) => socket.to(SESSION).emit('file-meta', payload));
  socket.on('file-chunk', (payload) => socket.to(SESSION).emit('file-chunk', payload));
  socket.on('file-end', (payload) => socket.to(SESSION).emit('file-end', payload));

  socket.on('disconnect', () => {
    roomMembers.delete(socket.id);
    io.to(SESSION).emit('presence', { count: roomMembers.size });
  });
});

// ---------- стартиране ----------
function openBrowser(url) {
  const platform = process.platform;
  const cmd =
    platform === 'darwin' ? `open "${url}"` :
    platform === 'win32' ? `start "" "${url}"` :
    `xdg-open "${url}"`;
  exec(cmd, () => {});
}

server.listen(PORT, () => {
  const line = '─'.repeat(56);
  console.log(line);
  console.log('  QR Connect е стартиран');
  console.log(line);
  console.log(`  Лаптоп (отваря се автоматично): ${localUrl}`);
  console.log(`  Телефон (сканирай QR кода в браузъра): ${connectionUrl}`);
  if (ips.length > 1) {
    console.log('');
    console.log('  Открити са няколко мрежови адреса. Ако QR кодът не се');
    console.log('  свърже, увери се, че лаптопът и телефонът са на едно и');
    console.log('  също WiFi, или опитай ръчно с някой от следните адреси:');
    ips.forEach((i) => console.log(`    - ${i.name}: https://${i.address}:${PORT}/?s=${SESSION}`));
  }
  console.log(line);
  console.log('  Забележка: и на лаптопа, и на телефона браузърът ще покаже');
  console.log('  еднократно предупреждение за сертификата — това е очаквано.');
  console.log(line);
  openBrowser(localUrl);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Порт ${PORT} вече се използва. Затвори другото приложение или задай друг порт с: PORT=3050 npm start`);
  } else {
    console.error('Грешка в сървъра:', err.message);
  }
  process.exit(1);
});
