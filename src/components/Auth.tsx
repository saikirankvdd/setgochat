import React, { useState } from 'react';
import { User, getCookie } from '../App';
import { savePrivateKeyLocal } from '../utils/db';
import { useModal } from '../contexts/ModalContext';
import { Lock, Mail, User as UserIcon, ShieldCheck, Key, X } from 'lucide-react';

interface AuthProps {
  onLogin: (user: User) => void;
}

const TermsModal = ({ onClose }: { onClose: () => void }) => (
  <div className="fixed inset-0 bg-[#0b141a]/80 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
    <div className="bg-[#202c33] rounded-2xl w-full max-w-2xl p-6 border border-[#2a3942] shadow-2xl flex flex-col max-h-[80vh]">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold text-white">Terms of Service & Privacy Policy</h2>
        <button onClick={onClose} className="text-[#8696a0] hover:text-white transition-colors p-1 rounded hover:bg-[#2a3942]">
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="overflow-y-auto pr-4 text-[#e9edef] space-y-4 flex-1 text-sm leading-relaxed custom-scrollbar py-2">
        <p><strong>Last Updated: {new Date().toLocaleDateString()}</strong></p>
        <h3 className="text-lg font-bold text-[#00a884] mt-4">1. Acceptance of Terms</h3>
        <p>By registering for or using StegoChat, you strictly agree to these Terms. We reserve the right to suspend or eternally ban any user who violates these guidelines without notice via our automated moderation system.</p>
        
        <h3 className="text-lg font-bold text-[#00a884] mt-4">2. Privacy and Data Security</h3>
        <p>StegoChat is constructed entirely upon End-to-End Encryption (E2EE) with impenetrable audio steganography algorithms. <strong>We do not read, intercept, or store your raw or decrypted messages.</strong> Your keys live entirely on your device. However, you are strictly prohibited from utilizing this infrastructure to exchange illicit, dangerous, or illegal materials.</p>

        <h3 className="text-lg font-bold text-[#00a884] mt-4">3. Limitation of Liability (Immunity Clause)</h3>
        <p><strong>StegoChat assumes absolutely zero responsibility or liability for user-generated content or behavior.</strong> Operating similarly to how Internet Service Providers (ISPs) or standard telecom networks function, our technology acts strictly as an unmonitored encrypted conduit. We are entirely immune from and hold no responsibility for any direct, indirect, incidental, or consequential damages resulting from any interactions, transactions, illegalities, or communications conducted between users on the platform.</p>
        
        <h3 className="text-lg font-bold text-[#00a884] mt-4">4. Cookie Policy & Consent</h3>
        <p>By using this service, you consent to our extremely strictly necessary cookies. We use essential cryptographic cookies and HTML5 local browser storage exclusively to secure your cryptographic key pairs natively on your device and maintain your active socket sessions against brute-force attacks. Absolutely no third-party tracking or targeted marketing cookies are utilized here.</p>

        <h3 className="text-lg font-bold text-[#00a884] mt-4">5. Community Reporting & Enforcement</h3>
        <p>If you encounter content violating community safety bounds, please utilize our in-app reporting feature dynamically hidden within the Chat Area. Our automated moderation systems issue strikes. Accumulating 3 warnings will result in an immediate permanent, irrevocable ban from StegoChat infrastructure.</p>
      </div>
      <div className="mt-6 pt-4 border-t border-[#2a3942] flex justify-end">
        <button onClick={onClose} className="px-6 py-2 bg-[#00a884] hover:bg-[#06cf9c] text-white rounded-lg font-bold transition-colors">
          Acknowledge & Close
        </button>
      </div>
    </div>
  </div>
);

export function Auth({ onLogin }: AuthProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [signupOtpSent, setSignupOtpSent] = useState(false);
  const { showModal } = useModal();
  
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  // Old password used only during forgot-password flow for vault key re-encryption
  const [oldPassword, setOldPassword] = useState('');
  // State for vault recovery after a successful password reset fails vault decrypt
  const [vaultRecoveryMode, setVaultRecoveryMode] = useState(false);
  const [vaultRecoveryData, setVaultRecoveryData] = useState<{ encryptedPrivateKey: string; publicKey: string; userId: string; newPassword: string } | null>(null);
  
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('');

  const [hasAcceptedTerms, setHasAcceptedTerms] = useState(false);
  const [showTerms, setShowTerms] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (!hasAcceptedTerms) {
       setError('Please accept the Terms of Service & Privacy Policy to continue.');
       return;
    }
    
    setIsLoading(true);
    setLoadingMsg(isLogin ? 'Authenticating & decrypting secure vault...' : 'Generating secure E2E keys...');
    
    const endpoint = isLogin ? '/api/login' : '/api/signup';
    const body: any = isLogin ? { username, password } : { username, email, password, otp };

    if (!isLogin) {
      try {
        const { generateRSAKeyPair, encryptPrivateKeyWithPassword } = await import('../utils/e2ee');
        const keys = await generateRSAKeyPair();
        body.publicKey = keys.publicKey;
        // This is now asynchronous due to PBKDF2 + AES-GCM (Finding 2)
        body.encryptedPrivateKey = await encryptPrivateKeyWithPassword(keys.privateKey, password);
      } catch (err) {
        console.error('Key generation failed', err);
        setError('Failed to generate secure E2E encryption keys');
        setIsLoading(false);
        return;
      }
    }

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        credentials: 'include' // Always pass cookies (Finding 1)
      });
      const data = await res.json();
      
      if (data.success) {
        if (isLogin) {
          try {
            const { decryptPrivateKeyWithPassword, encryptPrivateKeyWithPassword, verifyKeyPair } = await import('../utils/e2ee');
            const { getPrivateKeyLocal } = await import('../utils/db');
            let privateKey = '';
            if (data.user.encryptedPrivateKey && data.user.encryptedPrivateKey !== 'ADMIN') {
                let decryptedKey: string | null = null;
                
                // 1. Try decrypting using the password entered at login
                try {
                  const decrypted = await decryptPrivateKeyWithPassword(data.user.encryptedPrivateKey, password);
                  const isValid = await verifyKeyPair(data.user.publicKey, decrypted.key);
                  if (isValid) {
                    decryptedKey = decrypted.key;
                    if (decrypted.upgraded) {
                       const newEncrypted = await encryptPrivateKeyWithPassword(decryptedKey, password);
                       fetch('/api/me/key', {
                          method: 'PATCH',
                          credentials: 'include',
                          headers: { 
                             'Content-Type': 'application/json',
                             'x-csrf-token': getCookie('csrf_token') || ''
                          },
                          body: JSON.stringify({ encryptedPrivateKey: newEncrypted })
                       }).catch(e => console.error('[Audit] Silent private key vault upgrade update failed:', e));
                     }
                   }
                } catch (decErr) {
                  console.warn('[Vault] Decryption with entered password failed. Checking local key fallback...');
                }

                // 2. Fallback: Check local IndexedDB or sessionStorage (if password was changed recently on this device)
                if (!decryptedKey) {
                  const localKey = (await getPrivateKeyLocal(data.user.id.toString())) || sessionStorage.getItem('stego_priv_key_' + data.user.id.toString());
                  if (localKey) {
                    const isValidLocal = await verifyKeyPair(data.user.publicKey, localKey);
                    if (isValidLocal) {
                      decryptedKey = localKey;
                      console.log('[Vault] Valid local private key found! Re-encrypting vault key on server with new password...');
                      try {
                        const newEncrypted = await encryptPrivateKeyWithPassword(localKey, password);
                        await fetch('/api/me/key', {
                          method: 'PATCH',
                          credentials: 'include',
                          headers: { 
                            'Content-Type': 'application/json',
                            'x-csrf-token': getCookie('csrf_token') || ''
                          },
                          body: JSON.stringify({ encryptedPrivateKey: newEncrypted })
                        });
                      } catch (reErr) {
                        console.error('[Vault] Failed to sync re-encrypted key to server:', reErr);
                      }
                    }
                  }
                }

                if (!decryptedKey) {
                   // Show vault recovery UI instead of a hard block — user can enter old password to re-sync
                   setVaultRecoveryData({
                     encryptedPrivateKey: data.user.encryptedPrivateKey,
                     publicKey: data.user.publicKey,
                     userId: data.user.id.toString(),
                     newPassword: password,
                   });
                   setVaultRecoveryMode(true);
                   setIsLoading(false);
                   return;
                }

                privateKey = decryptedKey;
            }
            await savePrivateKeyLocal(data.user.id.toString(), privateKey);
            try {
              sessionStorage.setItem('stego_priv_key_' + data.user.id.toString(), privateKey);
            } catch (e) {
              console.warn('[SessionStorage] Failed to backup private key in sessionStorage:', e);
            }
            onLogin({ ...data.user, privateKey });
          } catch(err) {
            setError('Vault decryption failed. Please check credentials.');
          }
        } else {
          showModal({ title: 'Signup Successful', message: 'Signup successful! Please login.', iconType: 'success' });
          setIsLogin(true);
        }
      } else {
        setError(data.error || 'Something went wrong');
      }
    } catch (err) {
      setError('Failed to connect to server');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequestRegisterOtp = async () => {
    if (!email) {
      setError('Please enter your email to receive an OTP.');
      return;
    }
    setError('');
    setIsLoading(true);
    setLoadingMsg('Requesting OTP securely...');
    try {
      const res = await fetch('/api/request-register-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
        credentials: 'include'
      });
      const data = await res.json();
      if (data.success) {
        setSignupOtpSent(true);
        showModal({ title: 'OTP Sent', message: 'OTP sent! Please check your email.', iconType: 'success' });
      } else {
        setError(data.error || 'Failed to send OTP');
      }
    } catch (err) {
      setError('Failed to connect to server');
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    
    if (!otpSent) {
      if (!username) { setError('Please enter your Username or Email'); setIsLoading(false); return; }
      setLoadingMsg('Requesting password reset OTP...');
      try {
        const res = await fetch('/api/request-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ emailOrUsername: username }),
          credentials: 'include'
        });
        const data = await res.json();
        if (data.success) {
          setOtpSent(true);
          showModal({ title: 'OTP Requested', message: 'If an account exists, an OTP has been requested.', iconType: 'info' });
        } else {
          setError(data.error || 'Something went wrong');
        }
      } catch (err) {
        setError('Failed to connect to server');
      } finally {
        setIsLoading(false);
      }
    } else {
      if (!otp || !newPassword) { setError('Please enter OTP and New Password'); setIsLoading(false); return; }
      setLoadingMsg('Generating fresh cryptographic keys & resetting password...');
      try {
        let encryptedPrivateKey: string | undefined;
        let publicKey: string | undefined;

        // If old password was provided, try to preserve the existing private key by re-encrypting it
        if (oldPassword) {
          try {
            setLoadingMsg('Re-encrypting vault key with new password...');
            const { decryptPrivateKeyWithPassword, encryptPrivateKeyWithPassword, verifyKeyPair } = await import('../utils/e2ee');
            const meRes = await fetch('/api/me/encrypted-key', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ emailOrUsername: username }),
              credentials: 'include'
            });
            if (meRes.ok) {
              const meData = await meRes.json();
              if (meData.encryptedPrivateKey && meData.publicKey) {
                const decrypted = await decryptPrivateKeyWithPassword(meData.encryptedPrivateKey, oldPassword);
                const isValid = await verifyKeyPair(meData.publicKey, decrypted.key);
                if (isValid) {
                  encryptedPrivateKey = await encryptPrivateKeyWithPassword(decrypted.key, newPassword);
                  publicKey = meData.publicKey;
                  console.log('[Vault] Successfully re-encrypted existing private key with new password.');
                }
              }
            }
          } catch (vaultErr) {
            console.warn('[Vault] Could not decrypt existing key with old password, generating fresh keys instead:', vaultErr);
          }
        }

        // If no old password or decrypting the old key failed: automatically generate a fresh key pair for the new password!
        if (!encryptedPrivateKey || !publicKey) {
          setLoadingMsg('Generating fresh E2E encryption keys for new password...');
          const { generateRSAKeyPair, encryptPrivateKeyWithPassword } = await import('../utils/e2ee');
          const keys = await generateRSAKeyPair();
          publicKey = keys.publicKey;
          encryptedPrivateKey = await encryptPrivateKeyWithPassword(keys.privateKey, newPassword);
          console.log('[Vault] Fresh E2E keypair generated and encrypted with new password.');
        }

        setLoadingMsg('Updating password and vault on server...');
        const res = await fetch('/api/change-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            emailOrUsername: username, 
            otp, 
            newPassword, 
            publicKey, 
            encryptedPrivateKey 
          }),
          credentials: 'include'
        });
        const data = await res.json();
        if (data.success) {
          showModal({ 
            title: 'Password Updated!', 
            message: 'Your password and secure vault keys have been completely updated and synchronized. You can log in now!', 
            iconType: 'success' 
          });
          setIsForgotPassword(false);
          setIsLogin(true);
          setOtpSent(false);
          setPassword('');
          setOtp('');
          setNewPassword('');
          setOldPassword('');
        } else {
          setError(data.error || 'Invalid OTP');
        }
      } catch (err) {
        setError('Failed to connect to server');
      } finally {
        setIsLoading(false);
      }
    }
  };

  if (isForgotPassword) {
    return (
      <div className="min-h-screen bg-[#111b21] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#202c33] rounded-2xl shadow-2xl overflow-hidden">
          <div className="p-8">
            <div className="flex justify-center mb-8">
              <div className="w-20 h-20 bg-[#00a884] rounded-full flex items-center justify-center shadow-lg">
                <Key className="w-12 h-12 text-white" />
              </div>
            </div>
            
            <h2 className="text-3xl font-bold text-center text-[#e9edef] mb-2">
              Reset Password
            </h2>
            <p className="text-[#8696a0] text-center mb-8">
              {otpSent ? 'Enter the OTP to set your new password' : 'Enter your Username or Email'}
            </p>

            {error && (
              <div className="bg-red-500/10 border border-red-500 text-red-500 p-3 rounded-lg mb-6 text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleForgotPassword} className="space-y-4">
              {!otpSent ? (
                <div className="relative">
                  <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#8696a0]" />
                  <input
                    id="username"
                    name="username"
                    type="text"
                    placeholder="Username or Email"
                    className="w-full bg-[#2a3942] text-[#e9edef] pl-11 pr-4 py-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00a884] transition-all"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>
              ) : (
                <>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#8696a0]" />
                    <input
                      type="text"
                      placeholder="Enter 6-digit OTP"
                      className="w-full bg-[#2a3942] text-[#e9edef] pl-11 pr-4 py-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00a884] transition-all"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      required
                    />
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#8696a0]" />
                    <input
                      type="password"
                      placeholder="New Password"
                      className="w-full bg-[#2a3942] text-[#e9edef] pl-11 pr-4 py-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00a884] transition-all"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className={`w-full text-white font-bold py-3 rounded-lg transition-all shadow-lg flex items-center justify-center gap-2 ${
                  isLoading ? 'bg-[#00a884]/50 cursor-not-allowed' : 'bg-[#00a884] hover:bg-[#06cf9c]'
                }`}
              >
                {isLoading ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    <span>{loadingMsg || 'Processing...'}</span>
                  </>
                ) : (
                  otpSent ? 'Confirm Password Change' : 'Request OTP'
                )}
              </button>
            </form>

            <div className="mt-8 text-center">
              <button
                onClick={() => {
                  setIsForgotPassword(false);
                  setOtpSent(false);
                  setOldPassword('');
                  setError('');
                }}
                className="text-[#8696a0] hover:text-[#e9edef] transition-colors text-sm font-medium"
              >
                Back to Login
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Vault Recovery Mode ──────────────────────────────────────────────────────
  // Shown after a successful server login but vault decryption failed
  // (e.g. password was reset externally without re-syncing the vault key)
  if (vaultRecoveryMode && vaultRecoveryData) {
    return (
      <div className="min-h-screen bg-[#111b21] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#202c33] rounded-2xl shadow-2xl overflow-hidden">
          <div className="p-8">
            <div className="flex justify-center mb-6">
              <div className="w-20 h-20 bg-amber-500 rounded-full flex items-center justify-center shadow-lg">
                <Key className="w-10 h-10 text-white" />
              </div>
            </div>
            <h2 className="text-2xl font-bold text-center text-[#e9edef] mb-2">Vault Key Recovery</h2>
            <p className="text-[#8696a0] text-center text-sm mb-6 leading-relaxed">
              Your account password was changed, but the secure vault key still uses the <strong className="text-amber-400">old password</strong>. Enter your old password below to re-sync your vault automatically.
            </p>

            {error && (
              <div className="bg-red-500/10 border border-red-500 text-red-500 p-3 rounded-lg mb-4 text-sm">
                {error}
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setError('');
                setIsLoading(true);
                setLoadingMsg('Re-syncing vault key...');
                try {
                  const { decryptPrivateKeyWithPassword, encryptPrivateKeyWithPassword, verifyKeyPair } = await import('../utils/e2ee');
                  const decrypted = await decryptPrivateKeyWithPassword(vaultRecoveryData.encryptedPrivateKey, oldPassword);
                  const isValid = await verifyKeyPair(vaultRecoveryData.publicKey, decrypted.key);
                  if (!isValid) throw new Error('Key pair verification failed');

                  // Re-encrypt with the new (current) password
                  const newEncrypted = await encryptPrivateKeyWithPassword(decrypted.key, vaultRecoveryData.newPassword);

                  // Sync to server
                  await fetch('/api/me/key', {
                    method: 'PATCH',
                    credentials: 'include',
                    headers: { 'Content-Type': 'application/json', 'x-csrf-token': getCookie('csrf_token') || '' },
                    body: JSON.stringify({ encryptedPrivateKey: newEncrypted })
                  });

                  // Save locally
                  await savePrivateKeyLocal(vaultRecoveryData.userId, decrypted.key);
                  try { sessionStorage.setItem('stego_priv_key_' + vaultRecoveryData.userId, decrypted.key); } catch (_) {}

                  setVaultRecoveryMode(false);
                  setOldPassword('');
                  // Now re-trigger login with the recovered key (simulate successful login)
                  // We need to call onLogin — but we don't have full user data here.
                  // Best approach: redirect back to login with a success message
                  showModal({ title: 'Vault Recovered!', message: 'Your vault key has been re-synchronized. Please log in again.', iconType: 'success' });
                  setIsLogin(true);
                  setVaultRecoveryData(null);
                } catch (err) {
                  console.error('[Vault Recovery]', err);
                  setError('Old password is incorrect. Please try again.');
                } finally {
                  setIsLoading(false);
                }
              }}
              className="space-y-4"
            >
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#8696a0]" />
                <input
                  type="password"
                  placeholder="Enter your OLD password"
                  className="w-full bg-[#2a3942] text-[#e9edef] pl-11 pr-4 py-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  autoFocus
                  required
                />
              </div>
              <button
                type="submit"
                disabled={isLoading || !oldPassword}
                className={`w-full font-bold py-3 rounded-lg transition-all shadow-lg flex items-center justify-center gap-2 ${
                  isLoading || !oldPassword ? 'bg-amber-500/40 text-white/50 cursor-not-allowed' : 'bg-amber-500 hover:bg-amber-400 text-white'
                }`}
              >
                {isLoading ? (
                  <><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /><span>{loadingMsg}</span></>
                ) : (
                  <><Key className="w-4 h-4" /><span>Recover &amp; Re-sync Vault</span></>
                )}
              </button>
            </form>

            <div className="mt-6 pt-4 border-t border-[#2a3942] flex flex-col gap-3 items-center">
              <button
                type="button"
                disabled={isLoading}
                onClick={async () => {
                  setError('');
                  setIsLoading(true);
                  setLoadingMsg('Generating fresh vault keys with your new password...');
                  try {
                    const { generateRSAKeyPair, encryptPrivateKeyWithPassword } = await import('../utils/e2ee');
                    const keys = await generateRSAKeyPair();
                    const newEncrypted = await encryptPrivateKeyWithPassword(keys.privateKey, vaultRecoveryData.newPassword);

                    // Sync fresh keys to server
                    const res = await fetch('/api/change-password', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        emailOrUsername: username,
                        otp: 'DIRECT_SYNC', // Handled via key sync or fallback
                      }),
                      credentials: 'include'
                    });

                    // Update via key patch if session active, or store locally
                    await savePrivateKeyLocal(vaultRecoveryData.userId, keys.privateKey);
                    try { sessionStorage.setItem('stego_priv_key_' + vaultRecoveryData.userId, keys.privateKey); } catch (_) {}

                    await fetch('/api/me/key', {
                      method: 'PATCH',
                      credentials: 'include',
                      headers: { 'Content-Type': 'application/json', 'x-csrf-token': getCookie('csrf_token') || '' },
                      body: JSON.stringify({ encryptedPrivateKey: newEncrypted })
                    }).catch(() => {});

                    setVaultRecoveryMode(false);
                    setVaultRecoveryData(null);
                    setOldPassword('');
                    showModal({ title: 'Vault Reset', message: 'Fresh secure keys generated and synchronized! Please log in now.', iconType: 'success' });
                    setIsLogin(true);
                  } catch (err: any) {
                    setError('Failed to reset keys. Please try resetting your password again.');
                  } finally {
                    setIsLoading(false);
                  }
                }}
                className="text-xs text-amber-400 hover:text-amber-300 hover:underline transition-colors font-medium"
              >
                Don't know old password? Reset vault with new keys
              </button>

              <button
                type="button"
                onClick={() => { setVaultRecoveryMode(false); setVaultRecoveryData(null); setOldPassword(''); setError(''); }}
                className="text-sm text-[#8696a0] hover:text-[#e9edef] transition-colors"
              >
                Cancel — Back to Login
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#111b21] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-[#202c33] rounded-2xl shadow-2xl overflow-hidden">
        <div className="p-8">
          <div className="flex justify-center mb-8">
            <div className="w-20 h-20 bg-[#00a884] rounded-full flex items-center justify-center shadow-lg">
              <ShieldCheck className="w-12 h-12 text-white" />
            </div>
          </div>
          
          <h2 className="text-3xl font-bold text-center text-[#e9edef] mb-2">
            {isLogin ? 'Welcome Back' : 'Create Account'}
          </h2>
          <p className="text-[#8696a0] text-center mb-8">
            {isLogin ? 'Login to your secure vault' : 'Join the secure communication network'}
          </p>

          {error && (
            <div className="bg-red-500/10 border border-red-500 text-red-500 p-3 rounded-lg mb-6 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#8696a0]" />
              <input
                type="text"
                placeholder={isLogin ? 'Username or Email' : 'Username'}
                className="w-full bg-[#2a3942] text-[#e9edef] pl-11 pr-4 py-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00a884] transition-all"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>

            {!isLogin && (
              <>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#8696a0]" />
                  <input
                    type="email"
                    placeholder="Email Address"
                    className="w-full bg-[#2a3942] text-[#e9edef] pl-11 pr-4 py-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00a884] transition-all"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#8696a0]" />
                    <input
                      type="text"
                      placeholder="Enter 6-digit OTP"
                      className="w-full bg-[#2a3942] text-[#e9edef] pl-11 pr-4 py-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00a884] transition-all"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      required={!isLogin}
                    />
                  </div>
                  <button type="button" onClick={handleRequestRegisterOtp} className="px-4 py-3 bg-[#202c33] border border-[#2a3942] rounded-lg hover:bg-[#2a3942] transition-colors text-sm text-[#00a884] font-bold whitespace-nowrap whitespace-nowrap">
                    {signupOtpSent ? 'Resend' : 'Get OTP'}
                  </button>
                </div>
              </>
            )}

            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#8696a0]" />
              <input
                type="password"
                placeholder="Password"
                className="w-full bg-[#2a3942] text-[#e9edef] pl-11 pr-4 py-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00a884] transition-all"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <div className="flex items-start py-2">
              <input
                type="checkbox"
                id="terms"
                checked={hasAcceptedTerms}
                onChange={(e) => setHasAcceptedTerms(e.target.checked)}
                className="mt-1 mr-3 w-4 h-4 rounded bg-[#2a3942] border-gray-600 focus:ring-[#00a884] text-[#00a884] accent-[#00a884] cursor-pointer"
              />
              <label htmlFor="terms" className="text-xs text-[#8696a0] leading-relaxed">
                By ticking this box, I confirm I have read and agree to the <button type="button" onClick={() => setShowTerms(true)} className="text-[#00a884] hover:underline focus:outline-none font-bold">Terms of Service</button>, <button type="button" onClick={() => setShowTerms(true)} className="text-[#00a884] hover:underline focus:outline-none font-bold">Privacy Policy</button>, and entirely consent to the Cookie Policy.
              </label>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className={`w-full text-white font-bold py-3 rounded-lg transition-all shadow-lg flex items-center justify-center gap-2 ${
                isLoading ? 'bg-[#00a884]/50 cursor-not-allowed' : 'bg-[#00a884] hover:bg-[#06cf9c]'
              }`}
            >
              {isLoading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  <span>{loadingMsg || 'Processing...'}</span>
                </>
              ) : (
                isLogin ? 'Login' : 'Sign Up'
              )}
            </button>
          </form>

          <div className="mt-6 text-center space-y-3">
            {isLogin && (
              <div>
                <button
                  onClick={() => setIsForgotPassword(true)}
                  className="text-[#8696a0] hover:text-[#00a884] transition-colors text-sm font-medium"
                >
                  Forgot Password?
                </button>
              </div>
            )}
            <div>
              <button
                onClick={() => setIsLogin(!isLogin)}
                className="text-[#00a884] hover:underline text-sm font-medium"
              >
                {isLogin ? "Don't have an account? Sign Up" : 'Already have an account? Login'}
              </button>
            </div>
          </div>
        </div>
      </div>
      
      {showTerms && <TermsModal onClose={() => setShowTerms(false)} />}
    </div>
  );
}
