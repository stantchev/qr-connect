# qr-connect

> **local terminal transport**

<p align="center">

A local-first terminal-style chat for devices on the same Wi-Fi network.

**No accounts · No cloud · No third-party servers**

</p>

<p align="center">
  <img src="assets/github_stats.svg" alt="qr-connect repository terminal statistics">
</p>

---

```text
$ ./qr-connect

[ OK ] local network detected
[ OK ] secure transport initialized
[ OK ] QR pairing ready

scan → connect → communicate
```

## Overview

**QR Connect** свързва лаптоп и телефон в рамките на секунди чрез QR код и позволява двупосочен обмен на:

* текстови съобщения
* снимки
* видеа
* гласови съобщения
* всякакви файлове

Всичко се случва в реално време през вашата локална Wi-Fi мрежа.

```text
internet required?     no
cloud storage?         no
user accounts?         no
third-party servers?   no
operating system?      irrelevant
browser required?      yes
```

---

## Features

```text
[✓] QR-based pairing
[✓] Real-time bidirectional chat
[✓] Image transfer
[✓] Video transfer
[✓] Voice messages
[✓] Arbitrary file transfer
[✓] Transfer progress indicators
[✓] Local network communication
[✓] No accounts
[✓] No database
[✓] No cloud storage
[✓] Cross-platform browser support
```

### QR pairing

Свързването започва с един QR код.

```text
laptop
   │
   │ generates QR
   ▼
┌───────────┐
│ QR CODE   │
└───────────┘
   │
   │ scan
   ▼
phone
```

Няма:

* регистрация
* акаунти
* Bluetooth pairing
* споделяне на лични данни

---

## How it works

```text
┌──────────────┐
│   LAPTOP     │
│              │
│ Node.js      │
│ Express      │
│ Socket.IO    │
└──────┬───────┘
       │
       │ local Wi-Fi
       │ HTTPS + WebSocket
       │
┌──────▼───────┐
│    PHONE     │
│              │
│   Browser    │
└──────────────┘
```

Малък Node.js сървър се стартира на лаптопа и обслужва:

```text
HTTP / HTTPS
      +
Socket.IO
      +
QR pairing
```

Сървърът генерира QR код, съдържащ локалния адрес на устройството и еднократен код на сесията.

След сканиране:

```text
laptop ──────── local server ──────── phone
                    │
                    ▼
               session room
```

Двете устройства влизат в една и съща сесия и всяко съобщение или файл се препраща в реално време.

---

## Requirements

```text
Node.js    >= 18
Wi-Fi      same local network
Browser    modern browser
```

### Required

* [Node.js](https://nodejs.org) версия 18 или по-нова
* лаптопът и телефонът да са свързани към една и съща Wi-Fi мрежа

Операционната система няма значение.

Поддържаният flow работи през браузъра на:

```text
Windows
macOS
Linux
Android
iOS
```

---

## Installation

### Clone

```bash
git clone https://github.com/stantchev/qr-connect.git
cd qr-connect
```

### Install

```bash
npm install
```

### Start

```bash
npm start
```

---

## Quick start

След клониране на repository-то можеш просто да стартираш launcher-а.

### Windows

```text
start.bat
```

или double-click върху:

```text
start.bat
```

При първото стартиране launcher-ът автоматично:

```text
[ OK ] checks Node.js
[ OK ] checks npm
[....] installs dependencies
[BOOT] starts qr-connect
```

След това браузърът отваря pairing screen с QR код.

---

## Connect your phone

```text
1. Open the camera
2. Scan the QR code
3. Open the generated link
4. Accept the local certificate warning
5. Connected
```

След успешното свързване:

```text
laptop                         phone

┌──────────┐                  ┌──────────┐
│          │                  │          │
│   CHAT   │◄────────────────►│   CHAT   │
│          │                  │          │
└──────────┘                  └──────────┘
```

И двата екрана автоматично преминават в chat interface.

На мобилно устройство интерфейсът е fullscreen chat.

---

## Security warning

При първото отваряне браузърът може да покаже:

```text
Your connection is not private
```

Това е очаквано.

QR Connect използва локално генериран TLS сертификат.

HTTPS е необходим, защото браузърите изискват secure context за функции като:

```text
getUserMedia()
MediaRecorder
microphone access
```

На лаптопа и телефона:

```text
Advanced
    ↓
Proceed
```

След приемане на предупреждението браузърът обикновено запомня избора за този локален адрес.

> **iPhone note**
>
> Използвай **Safari**, а не Chrome.
>
> Chrome на iOS може да няма възможност да продължи след предупреждението за локалния сертификат.

---

## File transfer

Файловете не се качват в cloud storage.

```text
sender
   │
   │ file chunks
   ▼
Socket.IO
   │
   ▼
receiver
```

Transfer flow:

```text
file
 ↓
split into 64 KB chunks
 ↓
Socket.IO transport
 ↓
receiver buffer
 ↓
Blob
 ↓
download / preview
```

Поддържани са:

```text
images
videos
audio
documents
archives
other files
```

---

## Voice messages

Гласовите съобщения използват browser APIs:

```javascript
navigator.mediaDevices.getUserMedia()
MediaRecorder
```

Flow:

```text
microphone
    ↓
MediaRecorder
    ↓
audio Blob
    ↓
Socket.IO
    ↓
peer
```

---

## Camera input

За снимки и видео се използва:

```html
<input type="file" capture>
```

Това позволява на мобилното устройство да използва native camera interface.

```text
[ + ]

img  → camera / gallery
mp4  → camera / video
*    → file
```

---

## Troubleshooting

| Problem                       | Solution                                                                  |
| ----------------------------- | ------------------------------------------------------------------------- |
| Blank screen on iPhone        | Open the link in Safari instead of Chrome                                 |
| QR code does not connect      | Check that both devices are on the same Wi-Fi network                     |
| Windows Firewall appears      | Allow access on the private network                                       |
| Port is already in use        | Start with `PORT=3050 npm start`                                          |
| Multiple IP addresses appear  | Use the address belonging to the correct Wi-Fi adapter                    |
| Phone cannot access server    | Disable VPN temporarily and check firewall rules                          |
| Voice recording does not work | Make sure microphone permission is allowed and HTTPS warning was accepted |

---

## Architecture

```text
qr-connect/
│
├── public/
│   ├── index.html
│   ├── style.css
│   └── app.js
│
├── server.js
│
├── package.json
│
├── start.bat
│
└── .github/
    └── workflows/
        └── github-stats.yml
```

### Stack

```text
runtime      Node.js
server       Express
realtime     Socket.IO
transport    WebSocket
security     local TLS certificate
QR           qrcode
frontend     vanilla HTML / CSS / JavaScript
```

---

## Privacy

```text
┌──────────────────────────────────────┐
│              QR CONNECT              │
├──────────────────────────────────────┤
│                                      │
│ accounts             → none          │
│ cloud storage        → none          │
│ analytics            → none          │
│ external messaging   → none          │
│ database             → none          │
│                                      │
│ communication        → local network │
│ session lifetime     → server runtime│
│                                      │
└──────────────────────────────────────┘
```

Всичко преминава през малкия локален сървър, който работи на твоето устройство.

Няма:

```text
accounts
cloud uploads
central message storage
third-party chat servers
```

Спирането на сървъра прекратява активната сесия.

---

## Technical details

### Server

```text
Node.js
Express
Socket.IO
selfsigned TLS certificate
```

### QR generation

```text
qrcode
```

QR кодът съдържа адреса за локалната сесия.

### Real-time transport

```text
Socket.IO
```

Използва се за:

```text
messages
session events
file chunks
voice messages
transfer progress
```

### File transfer

```text
chunk size: 64 KB
receiver: Blob reconstruction
UI: transfer progress
```

### Voice

```text
getUserMedia()
MediaRecorder
secure context required
```

---

## Repository stats

Repository statistics are automatically generated in terminal format using the GitHub Stats Terminal Style GitHub Action.

```text
$ neofetch
$ git-log
$ uptime
$ exit
```

---

## License

This project is licensed under the **MIT License**.

See [LICENSE](LICENSE) for details.

---

<p align="center">

```text
qr-connect // local terminal transport

scan → connect → communicate
```

</p>
