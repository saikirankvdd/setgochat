<div align="center">
  <img width="1200" height="475" alt="StegoChat Banner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
  <h1>StegoChat — Secure Audio Steganography Communication Platform</h1>
  <p><strong>End-to-End Encrypted • Audio Steganography • Real-Time Messaging • WebRTC Calls</strong></p>
</div>

---

## 📖 What is StegoChat?

**StegoChat** is a production-grade, full-stack secure communication platform built around a unique concept: **hiding messages inside audio files using Audio Steganography**. Rather than sending plain or conventionally-encrypted text, StegoChat encodes every message into the least-significant bits (LSBs) of a WAV audio carrier, so to any network observer or server, conversations appear as random audio transmissions — not text chat.

On top of this steganographic layer, every message is also encrypted with **AES-256** using a session key established via **RSA-2048 key exchange** — ensuring genuine end-to-end encryption where the server never has access to your plaintext messages or session PINs.

This project is ideal for:
- Demonstrating advanced cryptographic concepts in a real application
- Private, covert communication where even metadata should be obscured
- A reference implementation combining steganography with encryption

---

## ✨ Feature Highlights

### 🔒 Core Security — 4-Layer Protection Model

| Layer | Technology | What it does |
|-------|------------|--------------|
| Layer 1 | **Audio LSB Steganography** | Messages hidden inside WAV audio — network sees only audio |
| Layer 2 | **RSA-2048 Key Exchange** | Session PINs exchanged using public-key cryptography — server never sees plaintext PIN |
| Layer 3 | **AES-256 Encryption** | All message content symmetrically encrypted with the session PIN |
| Layer 4 | **JWT + bcrypt + HTTPS** | Transport-layer security, authentication, and rate limiting |

### 💬 Messaging
- Real-time encrypted messages via **Socket.IO**
- **Self-destructing messages** — Snapchat-style timers (5s to 60s)
- **One-time view** messages that disappear after reading
- **File sharing** with encryption
- **Offline message queue** — messages delivered automatically when recipient comes online
- Emoji picker support

### 📞 Audio & Video Calls
- Full **WebRTC** peer-to-peer audio and video calls
- Draggable **Picture-in-Picture** overlay for local video
- **Mute / camera toggle** controls
- Call duration tracking
- Complete **call history** logging

### 👥 User Management & Moderation
- **User blocking** — bidirectional, terminates active sessions
- **Abuse reporting** with screenshot evidence (up to 10 images)
- **3-Strike warning system** — automatic ban on 3rd warning
- Banned email blacklist (permanent)
- Admin-controlled user deletion

### 🛡️ Admin Dashboard
- Real-time system statistics (online users, active sessions, server uptime)
- Masked user data for privacy
- Pending abuse report review with warn/reject actions
- User feedback review and resolution
- System alert broadcasting

### 🔑 Authentication System
- OTP-based email verification for signup and password reset
- RSA-2048 key pair generation in-browser (private key never leaves device)
- Private key stored encrypted (AES) with user password
- JWT-based session management (7-day expiry)

---

## 🏗️ Technical Architecture

```
┌────────────────────────────────────────────────────────────┐
│                   Browser (React 19 / Vite 6)              │
│                                                            │
│  src/components/                                           │
│  ├── Auth.tsx            → Signup / Login / OTP / Reset    │
│  ├── Dashboard.tsx       → Main layout & user list         │
│  ├── ChatArea.tsx        → Messaging + WebRTC Calls        │
│  ├── Sidebar.tsx         → User search, previews, history  │
│  ├── AdminDashboard.tsx  → Admin control panel             │
│  ├── OnboardingModal.tsx → First-time user walkthrough     │
│  └── SharedMediaViewer.tsx → Shared files gallery          │
│                                                            │
│  src/utils/                                                │
│  ├── stego.ts   → LSB audio steganography (encode/decode)  │
│  ├── e2ee.ts    → RSA-2048 key pair + PIN exchange         │
│  └── crypto.ts  → AES-256 encrypt/decrypt helpers          │
└────────────────────────────────────────────────────────────┘
                    ↕  HTTPS + Socket.IO
┌────────────────────────────────────────────────────────────┐
│          Node.js + Express Backend (server.ts)             │
│                                                            │
│  REST API Routes                                           │
│  ├── POST /api/signup              → User registration     │
│  ├── POST /api/login               → JWT generation        │
│  ├── POST /api/request-register-otp → Email OTP send      │
│  ├── POST /api/request-otp         → Password reset OTP    │
│  ├── POST /api/change-password     → Reset password        │
│  ├── GET  /api/users               → User list + pub keys  │
│  ├── GET  /api/me                  → My profile + blocks   │
│  ├── POST /api/block               → Block a user          │
│  ├── POST /api/feedback            → Submit feedback       │
│  ├── POST /api/reports             → Report a user         │
│  └── /api/admin/*                  → Admin operations      │
│                                                            │
│  Socket.IO Events                                          │
│  ├── start_chat       → Session initiation + PIN exchange  │
│  ├── send_message     → LSB audio relay                    │
│  ├── call_offer/answer → WebRTC signaling                  │
│  ├── call_ice_candidate → ICE candidate relay              │
│  ├── online_users     → Presence broadcast                 │
│  └── system_alert / banned → Admin notifications           │
│                                                            │
│  Security Middleware                                        │
│  ├── verifyAuth  → JWT token validation                    │
│  ├── verifyAdmin → Admin role check                        │
│  ├── Rate Limiting → 300 req/15min (API), 10 req/15min     │
│  ├── Helmet.js   → CSP, HSTS, X-Frame-Options             │
│  └── express-validator → Input sanitization + XSS guard   │
└────────────────────────────────────────────────────────────┘
                    ↕  Mongoose ODM
┌────────────────────────────────────────────────────────────┐
│              MongoDB (Atlas Cloud / Local)                  │
│                                                            │
│  Collections                                               │
│  ├── users          → Accounts, RSA public keys           │
│  ├── sessions       → Chat sessions + RSA-encrypted PINs  │
│  ├── offlinemessages → Queued messages for offline users   │
│  ├── callhistories  → Call records (completed/missed)      │
│  ├── feedbacks      → User-submitted feedback              │
│  ├── reports        → Abuse reports with evidence          │
│  └── bannedemails   → Permanent email blacklist            │
└────────────────────────────────────────────────────────────┘
```

---

## 🔐 How the Cryptography Works

### Step 1 — Key Generation (at Signup)
The user's browser generates an **RSA-2048 key pair** using the WebCrypto API. The **public key** is uploaded to the server. The **private key** is AES-encrypted with the user's password and stored locally — it **never leaves the device in plaintext**.

### Step 2 — Session PIN Exchange (at Chat Start)
When User A starts a chat with User B:
1. The server generates a random **6-digit PIN**
2. PIN is RSA-OAEP encrypted with User A's public key → `pin1`
3. PIN is RSA-OAEP encrypted with User B's public key → `pin2`
4. Both encrypted PINs are sent to both users
5. Each user decrypts their copy using their private key
6. **Result:** Both users share the same PIN — the server never knows the plaintext

### Step 3 — Message Encryption + Steganography (per message)
```
Plaintext message "Hello"
  → AES-256 encrypt with sessionPIN     → cipher text
  → Convert to binary string            → 010110...
  → LSB-embed into WAV audio samples   → audio file
  → Base64 encode                       → audio string
  → Transmit via Socket.IO              → network only sees audio
```

### Step 4 — Receiving & Decoding
```
Receive Base64 audio string
  → Decode Base64 → WAV buffer
  → Extract LSBs from audio samples    → binary string
  → Convert binary → cipher text
  → AES-256 decrypt with sessionPIN    → "Hello"
```

---

## 🛠️ Technology Stack

| Category | Technology | Version |
|----------|------------|---------|
| Runtime | Node.js | 20.x |
| Frontend Framework | React | 19.x |
| Language | TypeScript | 5.8.2 |
| Build Tool | Vite | 6.x |
| Backend | Express | 4.21.2 |
| Real-Time | Socket.IO | 4.8.3 |
| Database | MongoDB (via Mongoose) | 9.3.3 |
| Encryption | CryptoJS (AES) + WebCrypto (RSA) | 4.2.0 |
| Auth | jsonwebtoken + bcryptjs | 9.0.3 / 3.0.3 |
| Validation | express-validator + zod | 7.3.1 / 4.4.3 |
| Security Headers | Helmet.js | 8.1.0 |
| Rate Limiting | express-rate-limit | 8.3.1 |
| Email (OTP) | Nodemailer / EmailJS | 8.0.3 |
| Animation | Motion (Framer Motion) | 12.x |
| Compression | fflate | 0.8.3 |
| File Upload | Multer | 2.1.1 |

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** v20.x or higher
- **npm** v10.x or higher
- **MongoDB** (local install or MongoDB Atlas account)
- EmailJS account (for production OTP email delivery)

### 1. Clone the Repository
```bash
git clone https://github.com/saikirankvdd/stegochat.git
cd secure-audio-steganography-platform
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Create a `.env` file in the project root:
```env
# MongoDB connection
MONGODB_URI=mongodb://localhost:27017/stegochat

# JWT signing secret (minimum 32 characters)
JWT_SECRET=your_super_secret_jwt_key_at_least_32_chars_long

# Admin account
ADMIN_EMAIL=admin@yourdomain.com
ADMIN_PASSWORD=YourStrongAdminPassword123!

# EmailJS (for OTP emails in production)
EMAILJS_SERVICE_ID=service_xxxxx
EMAILJS_TEMPLATE_ID=template_xxxxx
EMAILJS_PUBLIC_KEY=public_key_xxxxx
EMAILJS_PRIVATE_KEY=private_key_xxxxx

# App settings
NODE_ENV=development
PORT=5000
FRONTEND_URL=https://localhost:5000
```

### 4. Run the Application
```bash
npm run dev
```

Open your browser and navigate to: **https://localhost:5000**

> ⚠️ The app uses a self-signed SSL certificate in development. Your browser will show a security warning — click "Advanced" → "Proceed" to continue.

---

## 📂 Project Structure

```
secure-audio-steganography-platform/
│
├── server.ts                   # Main Express + Socket.IO backend
├── vite.config.ts              # Vite bundler configuration
├── tsconfig.json               # TypeScript configuration
├── package.json                # Dependencies and scripts
│
├── src/
│   ├── main.tsx                # React app entry point
│   ├── App.tsx                 # Root component + routing
│   ├── index.css               # Global styles
│   ├── components/
│   │   ├── Auth.tsx            # Login / Signup / Password Reset
│   │   ├── Dashboard.tsx       # Main layout and navigation
│   │   ├── ChatArea.tsx        # Core messaging + call UI
│   │   ├── Sidebar.tsx         # User list, search, history
│   │   ├── AdminDashboard.tsx  # Admin moderation panel
│   │   ├── OnboardingModal.tsx # First-time user guide
│   │   ├── CustomModal.tsx     # Reusable modal component
│   │   ├── InAppConsoleModal.tsx  # Debug console overlay
│   │   ├── SharedMediaViewer.tsx  # Media gallery viewer
│   │   └── VaultReauthModal.tsx   # Re-authentication modal
│   ├── utils/
│   │   ├── stego.ts            # LSB audio steganography engine
│   │   ├── e2ee.ts             # RSA-2048 key management
│   │   └── crypto.ts           # AES-256 encryption utilities
│   └── contexts/               # React context providers
│
├── stealth-engine/             # Standalone steganography test module
├── scripts/                    # Utility/helper scripts
├── public/                     # Static assets
├── uploads/                    # File upload storage
├── dist/                       # Production build output
│
├── README.md                   # This file
├── CHANGELOG.md                # Version history and edit log
├── PROJECT_DOCUMENTATION.md   # Full technical documentation
├── API_REFERENCE.md            # Complete API endpoint reference
├── SETUP_GUIDE.md              # Detailed installation guide
├── SECURITY.md                 # Security policy
├── SECURITY_VULNERABILITY_REPORT.md  # Security audit report
└── SECURITY_FIXES_IMPLEMENTATION.md  # Security fix guides
```

---

## 📡 Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server (Express + Vite HMR) |
| `npm run start` | Start production server |
| `npm run build` | Build frontend for production |
| `npm run preview` | Preview production build |
| `npm run lint` | TypeScript type checking |
| `npm run clean` | Remove dist folder |

---

## 🔧 Configuration Notes

### Database Options
- **Local MongoDB:** Set `MONGODB_URI=mongodb://localhost:27017/stegochat`
- **MongoDB Atlas:** Use your Atlas connection string with username/password

### Admin Account
The admin account is created automatically on first server start using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from environment variables. **Never hardcode these in source code.**

### HTTPS / SSL
- **Development:** A self-signed certificate (`cert.pem` / `key.pem`) is included
- **Production:** Platforms like Render.com handle SSL termination automatically

### Email OTP
- **Development:** OTP is printed to the server console (no email needed)
- **Production:** Configure EmailJS credentials in `.env` for real email delivery

---

## 🔒 Security Features Summary

| Feature | Implementation |
|---------|----------------|
| Password hashing | bcryptjs, 10+ salt rounds |
| Session tokens | JWT, 7-day expiry |
| Rate limiting | 300 req/15min general, 10 req/15min auth routes |
| Security headers | Helmet.js (CSP, HSTS, X-Frame-Options, XSS filter) |
| Input validation | express-validator + regex sanitization |
| NoSQL injection protection | Mongoose schema validation |
| Transport security | HTTPS enforced (self-signed dev, platform TLS prod) |
| Account lockout | 3-strike auto-ban system |
| Email verification | OTP required for signup and password reset |
| Credential protection | Admin credentials via environment variables only |

---

## 📄 Documentation

| Document | Description |
|----------|-------------|
| [PROJECT_DOCUMENTATION.md](PROJECT_DOCUMENTATION.md) | Full technical documentation with schemas, API, Socket events |
| [API_REFERENCE.md](API_REFERENCE.md) | Complete REST API endpoint reference |
| [SETUP_GUIDE.md](SETUP_GUIDE.md) | Detailed step-by-step installation guide |
| [SECURITY.md](SECURITY.md) | Security policy and responsible disclosure |
| [CHANGELOG.md](CHANGELOG.md) | Version history and change log |

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Commit your changes: `git commit -m "feat: add your feature"`
4. Push to the branch: `git push origin feature/your-feature`
5. Open a Pull Request

Please ensure TypeScript passes (`npm run lint`) before submitting.

---

## 📜 License

This project is licensed under the **MIT License**.

---

<div align="center">
  <p>Built with ❤️ by <strong>SaiKiran</strong></p>
  <p>
    <a href="SECURITY.md">Security Policy</a> •
    <a href="CHANGELOG.md">Changelog</a> •
    <a href="PROJECT_DOCUMENTATION.md">Full Docs</a>
  </p>
</div>
