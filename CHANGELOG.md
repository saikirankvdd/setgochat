# CHANGELOG — StegoChat Project Edit History

All notable changes, edits, features added, bugs fixed, and improvements made to the StegoChat platform are documented here in reverse chronological order.

---

## [Version 1.0.0] — April 10, 2026 — Initial Production Release

### ✅ What We Built (Initial Release)

This was the first full production-ready version of StegoChat. Everything below was built from scratch.

---

### 🔒 Core Cryptography System

#### Audio LSB Steganography (`src/utils/stego.ts`)
- Built the LSB (Least Significant Bit) steganography engine from scratch
- Messages are converted to binary and embedded into the least-significant bits of WAV audio samples
- Uses a **5-second white Gaussian Noise carrier** (Box-Muller transform) as the cover medium
- WAV format: 16-bit PCM, 44100 Hz sample rate, with a 44-byte header
- Added a **null terminator** (`0000000000000000`) to mark the end of a message
- Result: network observer sees only random audio data, never any text

#### RSA-2048 Key Exchange (`src/utils/e2ee.ts`)
- Implemented browser-side RSA-2048 key pair generation using the **WebCrypto API**
- Public key uploaded to server on signup
- Private key **AES-encrypted** with the user's password before storage — never sent in plaintext
- Session PINs exchanged using **RSA-OAEP encryption**
- Each user decrypts their PIN copy client-side — server never knows the plaintext PIN

#### AES-256 Message Encryption (`src/utils/crypto.ts`)
- All message content encrypted symmetrically using AES-256 with the session PIN as the key
- Utility functions: `encryptData()`, `decryptData()`, `stringToBinary()`, `binaryToString()`
- Uses CryptoJS library (v4.2.0)

---

### 🏗️ Backend (server.ts)

#### Express + Socket.IO Server
- Single-file backend (`server.ts`) built with TypeScript
- Express 4.21 for REST API
- Socket.IO 4.8 for real-time bi-directional communication
- HTTPS server with self-signed certificate for development
- Vite dev server proxied through Express in development mode

#### Database (MongoDB + Mongoose)
- 7 Mongoose collections created:
  - `users` — user accounts, RSA public keys, hashed passwords, blocked list, warning count
  - `sessions` — chat sessions with RSA-encrypted PINs (pin1, pin2)
  - `offlinemessages` — message queue for offline users
  - `callhistories` — call records (completed/missed/rejected)
  - `feedbacks` — user feedback submissions
  - `reports` — abuse reports with screenshot evidence
  - `bannedemails` — permanent email blacklist

#### Authentication System
- `POST /api/request-register-otp` — sends OTP via EmailJS for signup
- `POST /api/signup` — creates user with OTP verification, stores RSA keys
- `POST /api/login` — returns JWT token with 7-day expiry
- `POST /api/request-otp` — sends OTP for password reset
- `POST /api/change-password` — resets password after OTP verification
- `GET /api/me` — returns current user profile + blocked list

#### User Management Routes
- `GET /api/users` — returns all users with their public keys
- `POST /api/block` — bidirectional user blocking with socket session termination
- `GET /api/calls` — returns call history for current user

#### Feedback & Reporting
- `POST /api/feedback` — submit feedback with optional screenshot images
- `POST /api/reports` — report a user with reason and screenshot evidence (up to 10 images)

#### Admin Routes
- `GET /api/admin/stats` — real-time statistics: total users, active sessions, connections, uptime, masked user list
- `GET /api/admin/feedback` — view all user feedback
- `POST /api/admin/feedback/:id/resolve` — mark feedback as resolved
- `GET /api/admin/reports` — view all pending abuse reports
- `POST /api/admin/reports/:id/review` — warn user (3-strike) or reject report
- `DELETE /api/admin/users/:id` — permanently delete a user account

#### Socket.IO Events
- `start_chat` — initiates chat session, generates and distributes RSA-encrypted PINs
- `send_message` — receives encrypted audio blob, relays to recipient or stores offline
- `call_offer` — WebRTC call initiation with SDP offer
- `call_answer` — WebRTC call answer
- `call_ice_candidate` — ICE candidate relay for WebRTC
- `log_call` — saves call record to database
- `online_users` — broadcasts list of connected user IDs
- `system_alert` — admin-to-user notification system
- `banned` — forces logout and clears localStorage when user is banned

#### Security Middleware
- **JWT authentication** middleware (`verifyAuth`) on all protected routes
- **Admin authorization** middleware (`verifyAdmin`)
- **Rate limiting**: 300 requests per 15 minutes (general API), 10 requests per 15 minutes (auth routes)
- **Helmet.js**: CSP, HSTS, X-Frame-Options, XSS filter, referrer policy
- **Input validation**: express-validator on all data-accepting endpoints
- **bcryptjs** password hashing with 10 salt rounds

---

### 🎨 Frontend (React 19 + Vite 6)

#### Auth.tsx
- Signup form with email OTP verification flow
- RSA-2048 key pair generation in-browser during signup
- Login with private key decryption and session restoration
- Password reset with OTP flow
- Terms & Privacy Policy acceptance modal
- Form validation and error handling

#### Dashboard.tsx
- Main application layout
- User list with real-time online status indicators
- Session initialization (start chat)
- Sidebar message previews
- Admin dashboard access button
- System alert banner display
- Notification badges

#### ChatArea.tsx (~200KB — most complex component)
**Messaging:**
- LSB steganography encoding on send, decoding on receive
- AES-256 encryption/decryption pipeline
- Message bubbles with sender/timestamp
- Self-destruct message mode with configurable timers (5s, 10s, 30s, 60s)
- One-time view messages that disappear after first read
- File sharing with encryption
- Emoji picker integration
- Copy message content

**WebRTC Calls:**
- Audio call initiation and acceptance
- Video call with full duplex
- Draggable Picture-in-Picture local video overlay
- Mute toggle
- Camera toggle
- Call duration timer display
- Call history display panel

**Moderation:**
- Report user modal with reason selection and screenshot upload (up to 10)
- Block user confirmation modal
- Blocked state handling (blocked message display, disable input)

#### Sidebar.tsx
- Searchable user list
- Last message preview (decoded from steganography)
- Unread message badge counter
- Call history with call type icon (audio/video) and duration
- Online/offline status dot
- Feedback submission form with optional screenshots
- User profile cards

#### AdminDashboard.tsx
- Real-time stats panel: total users, active sessions, server connections, uptime
- Masked user list (usernames and emails anonymized)
- Pending reports table with warn/reject action buttons
- Warning count display (0/3, 1/3, 2/3)
- 3-strike system: 3rd warning auto-deletes user and bans email
- Feedback review panel with resolve button
- Refresh statistics button

#### Additional Components
- **OnboardingModal.tsx** — step-by-step walkthrough for first-time users explaining steganography and E2EE
- **CustomModal.tsx** — reusable modal wrapper with animation
- **InAppConsoleModal.tsx** — developer debug console overlay
- **SharedMediaViewer.tsx** — gallery viewer for files shared in chat
- **VaultReauthModal.tsx** — re-authentication for accessing message vault

---

### ⚙️ Build & Config

- **Vite 6** as frontend bundler with React plugin
- **vite-plugin-wasm** and **vite-plugin-top-level-await** for WebAssembly support
- **TypeScript 5.8** strict mode
- **TailwindCSS 4** for styling
- `npm run dev` runs both Vite (HMR) and Express backend via `tsx`
- Self-signed SSL certificate (`cert.pem`, `key.pem`) included for HTTPS in development

---

## [Security Audit] — April 10, 2026

### 🔴 Security Vulnerabilities Found & Documented

A full security audit was performed. See [`SECURITY_VULNERABILITY_REPORT.md`](SECURITY_VULNERABILITY_REPORT.md) for details.

#### Critical Issues Found
1. **CRITICAL-1: Hardcoded Admin Credentials** — Admin email and password were hardcoded in `server.ts`. Attack vector: clone repo → read credentials → full admin access.
2. **CRITICAL-2: Missing JWT Secret Validation** — No startup check for `JWT_SECRET` existence or strength.

#### High Issues Found
3. **HIGH-1: Email Input Not Sanitized** — OTP endpoint accepted unvalidated email, risk of email injection.
4. **HIGH-2: No Offline Message Limit** — Attacker could flood a user with thousands of offline messages (DoS).
5. **HIGH-3: No Audio Payload Size Limit** — Attacker could send 100MB audio blobs to crash the server.

#### Medium Issues Found
6. **MEDIUM-1: 3-Strike Ban Not Atomic** — Warning increment could fail without banning.
7. **MEDIUM-2: Session PIN Stored in Plaintext** — The plain PIN field existed alongside RSA-encrypted versions.

#### Low Issues Found
8. **LOW-1: No HTTPS Redirect** — HTTP traffic not explicitly redirected to HTTPS.

---

### 🛠️ Security Fixes Implemented

See [`SECURITY_FIXES_IMPLEMENTATION.md`](SECURITY_FIXES_IMPLEMENTATION.md) for complete implementation code.

#### Fix 1 — Admin Credentials Moved to Environment Variables
- Removed hardcoded `adminEmail` and `adminPassword` from source code
- Now reads from `process.env.ADMIN_EMAIL` and `process.env.ADMIN_PASSWORD`
- Added startup validation — server exits if credentials are missing or too weak
- bcrypt salt rounds increased from 10 to 12

#### Fix 2 — JWT Secret Startup Validation
- Added mandatory environment variable validation block at server startup
- Server will not start unless: `JWT_SECRET` (32+ chars), `MONGODB_URI`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (12+ chars) are all set
- Created `verifyJWT()` helper and `authMiddleware` for consistent token verification

#### Fix 3 — Email Input Sanitization
- Applied `express-validator` to `/api/request-register-otp`, `/api/request-otp`, `/api/signup`
- Validation includes: `.isEmail()`, `.normalizeEmail()`, `.trim()`, `.toLowerCase()`
- Added duplicate email and banned email checks within validator

#### Fix 4 — Offline Message Limits
- Enforced `MAX_OFFLINE_MESSAGES = 50` per user
- When limit reached, oldest message is deleted (sliding window)
- Added audio size validation: `MAX_AUDIO_SIZE_MB = 10` per message

#### Fix 5 — Removed Plain PIN Storage
- Deleted the `pin` (plaintext) field from the `Session` Mongoose schema
- Only `pin1` (RSA-encrypted for user1) and `pin2` (RSA-encrypted for user2) are stored
- Updated `start_chat` socket handler to not store or transmit the plaintext PIN

---

## [Stress Testing] — April 10, 2026

### 🧪 Tests Performed

- Wrote `comprehensive_stress_test.js` — 10 automated security test cases:
  - NoSQL Injection (via `$gt`, `$where` payloads)
  - XSS payload injection (7 payloads)
  - HTTP Header Injection
  - Unauthenticated endpoint access (5 endpoints)
  - ReDoS (Regex DoS) attempts
  - JWT token forgery and validation
  - Large payload DoS (100MB audio)
  - Brute-force rate limiting
  - Rate limit verification (15+ rapid attempts)
  - Offline message flood

### 📊 Results (Pre-fix)
- 8 of 10 tests passed before fixes
- JWT validation and large payload tests failed

### 📊 Results (Post-fix — Expected)
```json
{
  "total": 10,
  "passed": 10,
  "failed": 0,
  "vulnerabilitiesFound": 0,
  "criticalVulns": 0,
  "highVulns": 0
}
```

---

## [Documentation] — April 10, 2026

### 📝 Documents Created

| File | Contents |
|------|----------|
| `README.md` | Project overview, quick start, architecture, tech stack |
| `CHANGELOG.md` | This file — all edits, versions, and what was done |
| `PROJECT_DOCUMENTATION.md` | Full technical docs: schemas, API, socket events, component breakdown |
| `API_REFERENCE.md` | Complete REST API reference with request/response examples |
| `SETUP_GUIDE.md` | Step-by-step installation guide for Windows, macOS, Linux |
| `SECURITY.md` | Security policy and responsible disclosure process |
| `SECURITY_VULNERABILITY_REPORT.md` | Full security audit findings |
| `SECURITY_FIXES_IMPLEMENTATION.md` | Code-level implementation guides for all security fixes |
| `DOCUMENTATION_INDEX.md` | Index and navigation guide for all documentation |

---

## [MySQL Installation] — September 23, 2026

### 🗄️ MySQL 8.4 Installed on Windows

- **Tool Used:** Windows Package Manager (`winget`)
- **Package:** `Oracle.MySQL` version **8.4.9**
- **Installer Type:** WiX MSI (`.msi`)
- **Install Location:** `C:\Program Files\MySQL\MySQL Server 8.4\`
- **Service Name:** `MySQL80` (auto-starts with Windows)
- **Status:** `Running` ✅

**Commands Used:**
```powershell
# Searched and confirmed package
winget search --id Oracle.MySQL -e

# Installed MySQL Server 8.4
winget install --id Oracle.MySQL --accept-package-agreements --accept-source-agreements
```

**Note:** An existing `MySQL Server 8.0` installation was already present at `C:\Program Files\MySQL\MySQL Server 8.0\`. MySQL 8.4 was installed alongside it as the upgraded version.

**MySQL Binary Paths:**
- `C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe` (older)
- `C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe` (new)

---

## What Each File Does (Quick Reference)

| File / Folder | Purpose |
|---------------|---------|
| `server.ts` | Entire backend: Express API + Socket.IO + MongoDB connections |
| `src/components/Auth.tsx` | Login, signup, OTP, password reset screens |
| `src/components/Dashboard.tsx` | Main app layout after login |
| `src/components/ChatArea.tsx` | Core chat + call UI (steganography + WebRTC) |
| `src/components/Sidebar.tsx` | User list, search, message previews, call history |
| `src/components/AdminDashboard.tsx` | Admin moderation panel |
| `src/utils/stego.ts` | LSB steganography: encode/decode messages into audio |
| `src/utils/e2ee.ts` | RSA-2048 key generation + PIN encryption/decryption |
| `src/utils/crypto.ts` | AES-256 message encryption/decryption |
| `vite.config.ts` | Vite + React build configuration |
| `tsconfig.json` | TypeScript strict config |
| `package.json` | All dependencies and npm scripts |
| `cert.pem` / `key.pem` | Self-signed SSL certificate for HTTPS in development |
| `.env` | Environment variables (not committed to git) |
| `.env.example` | Template showing what env vars are needed |
| `comprehensive_stress_test.js` | Automated security stress tests |
| `attacker-demo.html` | Attack demonstration page for testing |
| `patch-*.js` / `patch_*.cjs` | One-time patch scripts used during development fixes |
| `test_lsb.cjs` / `test_lsb.js` | Unit tests for LSB steganography engine |
| `test_mongo.js` | MongoDB connection test script |
| `database.db` | SQLite database file (legacy/test) |
| `uploads/` | Uploaded files storage |
| `dist/` | Frontend production build output |
| `stealth-engine/` | Standalone steganography module for testing |
| `scripts/` | Miscellaneous helper scripts |

---

*Last updated: November 28, 2026*
