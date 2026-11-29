import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import { cleanPhoneNumber } from '@/lib/formatters'
import { getSavedBiometricCredential } from '@/lib/biometricAuth'
import SmartDateInput from '@/components/shared/SmartDateInput'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  LogIn,
  ShieldCheck,
  UserPlus,
  Fingerprint,
  ArrowLeft,
  KeyRound,
  CheckCircle2,
  Eye,
  EyeOff,
} from 'lucide-react'

function normalizeDigits(raw: string | null | undefined): string {
  return String(raw || '').replace(/\D/g, '')
}

function phonesMatch(storedPhone: string | null | undefined, inputPhone: string): boolean {
  const a = normalizeDigits(cleanPhoneNumber(storedPhone) || storedPhone)
  const b = normalizeDigits(cleanPhoneNumber(inputPhone) || inputPhone)
  if (!a || !b || b.length < 7) return false
  return a === b || a.endsWith(b.slice(-10)) || b.endsWith(a.slice(-10))
}

export default function LandingPage() {
  const navigate = useNavigate()
  const savedBio = getSavedBiometricCredential()

  return (
    <div className="flex min-h-svh items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md border-primary/40 bg-card/85 backdrop-blur-md shadow-2xl">
        <CardHeader className="text-center space-y-3">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl gold-border bg-background/70 p-1 shadow-lg">
            <img src="/icon.png" alt="Fenestrians" className="h-full w-full rounded-xl object-contain" />
          </div>
          <CardTitle className="text-2xl font-bold text-primary">Fenestrians</CardTitle>
          <CardDescription className="text-xs text-muted-foreground">
            Exclusive Batch Network, Directory &amp; Alumni Association
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3">
          <Button
            type="button"
            onClick={() => navigate('/login')}
            className="w-full gold-gradient text-gold-foreground font-bold gap-2 py-5"
          >
            {savedBio ? <Fingerprint className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
            {savedBio ? `Member Sign In (${savedBio.fullName})` : 'Member Sign In'}
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/register')}
            className="w-full border-primary/40 text-primary hover:bg-primary/10 font-semibold gap-2"
          >
            <UserPlus className="h-4 w-4" />
            New Member Registration (With Invite Code)
          </Button>

          <Button
            type="button"
            variant="ghost"
            onClick={() => navigate('/admin')}
            className="w-full text-xs text-muted-foreground hover:text-foreground gap-1.5"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Administrator / Officer Sign In
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

export function MemberLoginPage() {
  const { login, loginWithBiometrics } = useAuth()
  const navigate = useNavigate()
  const savedBio = getSavedBiometricCredential()

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showSignInPass, setShowSignInPass] = useState(false)
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const [forgotMode, setForgotMode] = useState(false)
  const [resetIdentifier, setResetIdentifier] = useState('')
  const [resetDob, setResetDob] = useState('')
  const [resetSecondary, setResetSecondary] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [showNewPass, setShowNewPass] = useState(false)
  const [resetBusy, setResetBusy] = useState(false)
  const [resetError, setResetError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!identifier.trim() || !password) return
    setBusy(true)
    setErrorMsg('')
    setSuccessMsg('')
    const res = await login(identifier.trim(), password)
    setBusy(false)
    if (!res.success) {
      setErrorMsg(res.error || 'Invalid credentials.')
      return
    }
    navigate('/dashboard', { replace: true })
  }

  const handleBiometricLogin = async () => {
    setBusy(true)
    setErrorMsg('')
    setSuccessMsg('')
    const res = await loginWithBiometrics()
    setBusy(false)
    if (!res.success) {
      setErrorMsg(res.error || 'Biometric login failed.')
      return
    }
    navigate('/dashboard', { replace: true })
  }

  const openForgotPassword = () => {
    setForgotMode(true)
    setResetIdentifier(identifier.trim())
    setResetDob('')
    setResetSecondary('')
    setNewPassword('')
    setConfirmNewPassword('')
    setResetError('')
    setErrorMsg('')
    setSuccessMsg('')
  }

  const handleSelfPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setResetError('')

    const lookup = resetIdentifier.trim()
    if (!lookup) {
      setResetError('Enter your Username, registered Email, or Phone Number.')
      return
    }
    if (!resetDob && !resetSecondary.trim()) {
      setResetError('Enter your registered Date of Birth and/or Email/Phone to verify your identity.')
      return
    }
    if (!newPassword || newPassword.length < 4) {
      setResetError('Enter a new password (at least 4 characters).')
      return
    }
    if (newPassword !== confirmNewPassword) {
      setResetError('New password and confirmation do not match.')
      return
    }

    setResetBusy(true)
    try {
      const { data: members, error } = await supabase
        .from('alumni')
        .select('id, full_name, custom_username, email, contact_number, whatsapp_number, dob, is_placeholder')
        .eq('is_placeholder', false)

      if (error || !members) {
        setResetError('Could not connect to verify account. Please try again.')
        setResetBusy(false)
        return
      }

      const lookupLower = lookup.toLowerCase()
      const matchedMember = members.find((m: any) => {
        const uname = String(m.custom_username || '').trim().toLowerCase()
        const mail = String(m.email || '').trim().toLowerCase()
        return (
          (uname && uname === lookupLower) ||
          (mail && mail === lookupLower) ||
          phonesMatch(m.contact_number, lookup) ||
          phonesMatch(m.whatsapp_number, lookup)
        )
      })

      if (!matchedMember) {
        setResetError('No member account found matching that Username, Email, or Phone Number.')
        setResetBusy(false)
        return
      }

      const storedDob = matchedMember.dob ? String(matchedMember.dob).slice(0, 10) : ''
      const dobVerified = Boolean(storedDob && resetDob && storedDob === resetDob.trim())

      const secVal = resetSecondary.trim()
      const secLower = secVal.toLowerCase()
      const storedMail = String(matchedMember.email || '').trim().toLowerCase()
      const emailVerified = Boolean(secLower && storedMail && storedMail === secLower)
      const phoneVerified = Boolean(
        secVal && (phonesMatch(matchedMember.contact_number, secVal) || phonesMatch(matchedMember.whatsapp_number, secVal))
      )

      const hasStoredDob = Boolean(storedDob)
      const hasStoredContact = Boolean(storedMail || matchedMember.contact_number || matchedMember.whatsapp_number)

      let verified = false
      if (hasStoredDob && hasStoredContact) {
        verified = dobVerified && (emailVerified || phoneVerified)
      } else if (hasStoredDob) {
        verified = dobVerified
      } else if (hasStoredContact) {
        verified = emailVerified || phoneVerified
      }

      if (!verified) {
        setResetError(
          'Verification details did not match your profile records. Check your Date of Birth and registered Email or Phone Number.'
        )
        setResetBusy(false)
        return
      }

      const { error: updateErr } = await supabase
        .from('alumni')
        .update({ custom_password: newPassword })
        .eq('id', matchedMember.id)

      if (updateErr) {
        setResetError('Failed to update password: ' + updateErr.message)
        setResetBusy(false)
        return
      }

      const signInId = matchedMember.custom_username || matchedMember.email || lookup
      setIdentifier(signInId)
      setPassword('')
      setForgotMode(false)
      setSuccessMsg(
        `Password updated for ${matchedMember.full_name}${
          matchedMember.custom_username ? ` (Username: ${matchedMember.custom_username})` : ''
        }. Sign in with your new password.`
      )
    } catch (err: any) {
      setResetError(err?.message || 'Unexpected error while resetting password.')
    } finally {
      setResetBusy(false)
    }
  }

  return (
    <div className="flex min-h-svh items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md border-primary/40 bg-card/85 backdrop-blur-md shadow-2xl">
        <CardHeader className="space-y-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              if (forgotMode) {
                setForgotMode(false)
                setResetError('')
              } else {
                navigate('/')
              }
            }}
            className="w-fit px-0 text-xs text-muted-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5 mr-1" />
            {forgotMode ? 'Back to Sign In' : 'Back'}
          </Button>
          <CardTitle className="flex items-center gap-2 text-xl text-primary">
            {forgotMode && <KeyRound className="h-5 w-5" />}
            {forgotMode ? 'Reset Password' : 'Member Sign In'}
          </CardTitle>
          <CardDescription className="text-xs">
            {forgotMode
              ? 'Verify your account details to set a new password'
              : 'Sign in using your Username, Email, or Phone Number'}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {!forgotMode ? (
            <>
              {savedBio && (
                <Button
                  type="button"
                  disabled={busy}
                  onClick={handleBiometricLogin}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold gap-2 py-5"
                >
                  <Fingerprint className="h-5 w-5" />
                  Sign In with Fingerprint / Face ID ({savedBio.fullName})
                </Button>
              )}

              {successMsg && (
                <div className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/15 p-2.5 text-xs text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}

              {errorMsg && (
                <div className="rounded-lg border border-red-500/40 bg-red-500/15 p-2.5 text-xs text-red-300">
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3 text-xs">
                <div>
                  <Label>Username, Email, or Contact Number</Label>
                  <Input
                    value={identifier}
                    onChange={e => setIdentifier(e.target.value)}
                    placeholder="Enter username, email, or +91..."
                    className="mt-1"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <Label>Password</Label>
                    <button
                      type="button"
                      onClick={openForgotPassword}
                      className="text-[11px] font-semibold text-primary hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative mt-1">
                    <Input
                      type={showSignInPass ? 'text' : 'password'}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="Enter password"
                      className="pr-9"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignInPass(v => !v)}
                      className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                      title={showSignInPass ? 'Hide password' : 'Show password'}
                    >
                      {showSignInPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={busy}
                  className="w-full gold-gradient text-gold-foreground font-bold gap-2"
                >
                  <LogIn className="h-4 w-4" />
                  {busy ? 'Signing In...' : 'Sign In'}
                </Button>
              </form>
            </>
          ) : (
            <form onSubmit={handleSelfPasswordReset} className="space-y-3 text-xs">
              {resetError && (
                <div className="rounded-lg border border-red-500/40 bg-red-500/15 p-2.5 text-xs text-red-300">
                  {resetError}
                </div>
              )}

              <div>
                <Label>Username, Email, or Phone Number *</Label>
                <Input
                  value={resetIdentifier}
                  onChange={e => setResetIdentifier(e.target.value)}
                  placeholder="Enter your username, email, or mobile number"
                  className="mt-1"
                />
              </div>

              <div>
                <Label>Registered Date of Birth (DD/MM/YYYY)</Label>
                <SmartDateInput
                  value={resetDob}
                  onChange={setResetDob}
                  className="mt-1"
                />
              </div>

              <div>
                <Label>Registered Email or Phone Number *</Label>
                <Input
                  value={resetSecondary}
                  onChange={e => setResetSecondary(e.target.value)}
                  placeholder="Confirm your email or phone number on file"
                  className="mt-1"
                />
              </div>

              <hr className="border-border/30" />

              <div>
                <Label>New Password *</Label>
                <div className="relative mt-1">
                  <Input
                    type={showNewPass ? 'text' : 'password'}
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    className="pr-9"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass(v => !v)}
                    className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                  >
                    {showNewPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <Label>Confirm New Password *</Label>
                <Input
                  type={showNewPass ? 'text' : 'password'}
                  value={confirmNewPassword}
                  onChange={e => setConfirmNewPassword(e.target.value)}
                  placeholder="Retype new password"
                  className="mt-1"
                />
              </div>

              <Button
                type="submit"
                disabled={resetBusy}
                className="w-full gold-gradient text-gold-foreground font-bold gap-2"
              >
                <KeyRound className="h-4 w-4" />
                {resetBusy ? 'Resetting Password...' : 'Reset Password'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export function AdminLoginPage() {
  const { adminLogin } = useAuth()
  const navigate = useNavigate()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) return
    setBusy(true)
    setErrorMsg('')
    const res = await adminLogin(username.trim(), password)
    setBusy(false)
    if (!res.success) {
      setErrorMsg(res.error || 'Access Denied.')
      return
    }
    navigate('/dashboard', { replace: true })
  }

  return (
    <div className="flex min-h-svh items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md border-primary/40 bg-card/85 backdrop-blur-md shadow-2xl">
        <CardHeader className="space-y-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => navigate('/')}
            className="w-fit px-0 text-xs text-muted-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5 mr-1" />
            Back
          </Button>
          <CardTitle className="flex items-center gap-2 text-xl text-primary">
            <ShieldCheck className="h-5 w-5" />
            Administrator / Officer Sign In
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-3 text-xs">
          {errorMsg && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/15 p-2.5 text-red-300">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <Label>Username</Label>
              <Input
                value={username}
                onChange={e => setUsername(e.target.value)}
                className="mt-1"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <Label>Password</Label>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="text-[11px] font-semibold text-primary hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <Input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="mt-1"
              />
            </div>

            <Button
              type="submit"
              disabled={busy}
              className="w-full gold-gradient text-gold-foreground font-bold"
            >
              {busy ? 'Verifying...' : 'Sign In as Officer / Admin'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()

  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [gender, setGender] = useState('Male')
  const [dob, setDob] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!code.trim() || !name.trim() || !username.trim() || !password) {
      setErrorMsg('Please complete all required fields.')
      return
    }

    setBusy(true)
    setErrorMsg('')
    const res = await register(
      code.trim(),
      username.trim(),
      password,
      name.trim(),
      gender,
      dob,
      email.trim(),
      phone.trim()
    )
    setBusy(false)

    if (!res.success) {
      setErrorMsg(res.error || 'Registration failed.')
      return
    }

    alert('Registration successful! You can now sign in with your new credentials.')
    navigate('/login')
  }

  return (
    <div className="flex min-h-svh items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md border-primary/40 bg-card/85 backdrop-blur-md shadow-2xl">
        <CardHeader className="space-y-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => navigate('/')}
            className="w-fit px-0 text-xs text-muted-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5 mr-1" />
            Back
          </Button>
          <CardTitle className="text-xl text-primary">New Member Registration</CardTitle>
        </CardHeader>

        <CardContent className="space-y-3 text-xs">
          {errorMsg && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/15 p-2.5 text-red-300">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <Label>Invite Passcode *</Label>
              <Input
                value={code}
                onChange={e => setCode(e.target.value)}
                placeholder="e.g., FEN-XXXXXX"
                className="mt-1 font-mono"
              />
            </div>

            <div>
              <Label>Full Name *</Label>
              <Input value={name} onChange={e => setName(e.target.value)} className="mt-1" />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Gender</Label>
                <select
                  value={gender}
                  onChange={e => setGender(e.target.value)}
                  className="mt-1 w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                </select>
              </div>
              <div>
                <Label>Date of Birth (DD/MM/YYYY)</Label>
                <SmartDateInput value={dob} onChange={setDob} className="mt-1" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Email</Label>
                <Input type="email" value={email} onChange={e => setEmail(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label>Phone Number</Label>
                <Input value={phone} onChange={e => setPhone(e.target.value)} className="mt-1" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Choose Username *</Label>
                <Input value={username} onChange={e => setUsername(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label>Choose Password *</Label>
                <Input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={busy}
              className="w-full gold-gradient text-gold-foreground font-bold"
            >
              {busy ? 'Registering...' : 'Complete Registration'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
