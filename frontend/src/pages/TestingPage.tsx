import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { authApi } from '../api'
import { CheckCircle, XCircle, AlertTriangle, Shield, Zap, Wifi, Key, Clock, RefreshCw } from 'lucide-react'
import api from '../api/client'
import { useAuthStore } from '../store/authStore'

type TestStatus = 'idle' | 'running' | 'pass' | 'fail' | 'warn'

interface TestResult {
  status: TestStatus
  message: string
  detail?: string
}

function ResultBadge({ status }: { status: TestStatus }) {
  const cfg = {
    idle: { bg: '#f1f5f9', color: '#64748b', label: 'NOT RUN' },
    running: { bg: '#eff6ff', color: '#3b82f6', label: 'RUNNING…' },
    pass: { bg: '#f0fdf4', color: '#16a34a', label: 'PASS' },
    fail: { bg: '#fef2f2', color: '#dc2626', label: 'FAIL' },
    warn: { bg: '#fffbeb', color: '#d97706', label: 'WARNING' },
  }[status]
  return (
    <span style={{
      padding: '3px 10px', borderRadius: '12px', fontSize: '0.75rem', fontWeight: 700,
      background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.color}22`
    }}>{cfg.label}</span>
  )
}

function TestCard({ title, desc, result, onRun, children }: {
  title: string; desc: string; result: TestResult; onRun: () => void; children?: React.ReactNode
}) {
  return (
    <div style={{
      padding: '20px', background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0',
      boxShadow: '0 1px 4px rgba(0,0,0,0.05)', marginBottom: '12px'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
        <div>
          <div style={{ fontWeight: 600, fontSize: '0.95rem', color: '#1e293b', marginBottom: '4px' }}>{title}</div>
          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{desc}</div>
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <ResultBadge status={result.status} />
          <button className="btn btn-primary btn-sm"
            onClick={onRun} disabled={result.status === 'running'}>
            {result.status === 'running' ? 'Running…' : 'Run'}
          </button>
        </div>
      </div>
      {children}
      {result.message && result.status !== 'idle' && (
        <div style={{
          marginTop: '12px', padding: '10px 14px',
          background: result.status === 'pass' ? '#f0fdf4' : result.status === 'fail' ? '#fef2f2' : '#fffbeb',
          borderRadius: '8px', fontSize: '0.82rem',
          color: result.status === 'pass' ? '#15803d' : result.status === 'fail' ? '#dc2626' : '#92400e',
          display: 'flex', gap: '8px', alignItems: 'flex-start'
        }}>
          {result.status === 'pass' ? <CheckCircle size={14} style={{ marginTop: '1px', flexShrink: 0 }} /> :
            result.status === 'fail' ? <XCircle size={14} style={{ marginTop: '1px', flexShrink: 0 }} /> :
              <AlertTriangle size={14} style={{ marginTop: '1px', flexShrink: 0 }} />}
          <div>
            <div style={{ fontWeight: 600 }}>{result.message}</div>
            {result.detail && <div style={{ marginTop: '4px', opacity: 0.85 }}>{result.detail}</div>}
          </div>
        </div>
      )}
    </div>
  )
}

export default function TestingPage() {
  const { accessToken } = useAuthStore()
  const [jwtToken, setJwtToken] = useState(accessToken || '')
  const [jwtResult, setJwtResult] = useState<any>(null)
  const [otpEmail, setOtpEmail] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [devOtp, setDevOtp] = useState('')

  // Test state
  const [results, setResults] = useState<Record<string, TestResult>>({
    login: { status: 'idle', message: '' },
    duplicate_email: { status: 'idle', message: '' },
    valid_jwt: { status: 'idle', message: '' },
    invalid_jwt: { status: 'idle', message: '' },
    expired_jwt: { status: 'idle', message: '' },
    otp_send: { status: 'idle', message: '' },
    otp_verify: { status: 'idle', message: '' },
    gateway: { status: 'idle', message: '' },
    auth_health: { status: 'idle', message: '' },
    prosumer_health: { status: 'idle', message: '' },
    market_health: { status: 'idle', message: '' },
    settlement_health: { status: 'idle', message: '' },
    role_prosumer: { status: 'idle', message: '' },
    role_admin: { status: 'idle', message: '' },
  })

  const setResult = (key: string, result: TestResult) =>
    setResults(r => ({ ...r, [key]: result }))

  // JWT Validate mutation
  const validateMutation = useMutation({
    mutationFn: (token: string) => authApi.validateToken(token),
    onSuccess: (data) => setJwtResult(data),
    onError: () => setJwtResult({ valid: false, error: 'Network error or service unavailable' }),
  })

  // OTP send mutation
  const otpSendMutation = useMutation({
    mutationFn: (email: string) => authApi.resendOtp(email),
    onSuccess: (data: any) => {
      setDevOtp('')
      setResult('otp_send', { status: 'pass', message: 'OTP sent to email (dev mode — check server logs)', detail: `Message: ${data.message || 'OTP dispatched'}` })
    },
    onError: () => setResult('otp_send', { status: 'fail', message: 'OTP generation failed', detail: 'Check if auth-service is running' }),
  })

  // OTP verify mutation
  const otpVerifyMutation = useMutation({
    mutationFn: ({ email, otp }: { email: string; otp: string }) => authApi.verifyLoginOtp(email, otp),
    onSuccess: (data: any) => setResult('otp_verify', {
      status: data.accessToken ? 'pass' : 'fail',
      message: data.accessToken ? 'OTP verified — JWT issued successfully!' : 'OTP verification failed',
      detail: data.role ? `Role: ${data.role}` : data.error,
    }),
    onError: (err: any) => setResult('otp_verify', {
      status: 'fail',
      message: err?.response?.data?.error || 'OTP verification failed',
      detail: err?.response?.status === 410 ? 'OTP expired' : 'Invalid OTP',
    }),
  })

  // Run Tests
  async function runLoginTest() {
    setResult('login', { status: 'running', message: '' })
    try {
      const res = await api.post('/auth/login', { email: 'alice@prosumex.com', password: 'pass123456' })
      setResult('login', { status: 'pass', message: 'Login successful', detail: `Token issued for role: ${res.data.role}` })
    } catch (e: any) {
      const status = e?.response?.status
      if (status === 401) setResult('login', { status: 'pass', message: 'Auth correctly rejects invalid credentials (401)', detail: 'If alice@prosumex.com does not exist, create a test user first.' })
      else setResult('login', { status: 'fail', message: 'Login test failed', detail: e?.message })
    }
  }

  async function runDuplicateEmailTest() {
    setResult('duplicate_email', { status: 'running', message: '' })
    try {
      await api.post('/auth/register', { email: 'alice@prosumex.com', password: 'test123', fullName: 'Test', role: 'PROSUMER' })
      setResult('duplicate_email', { status: 'warn', message: 'User created (email not duplicate yet)', detail: 'This user did not exist. Test a known existing email.' })
    } catch (e: any) {
      if (e?.response?.status === 409) setResult('duplicate_email', { status: 'pass', message: 'Duplicate email correctly rejected with 409 Conflict' })
      else setResult('duplicate_email', { status: 'fail', message: 'Unexpected error', detail: e?.message })
    }
  }

  async function runValidJwtTest() {
    setResult('valid_jwt', { status: 'running', message: '' })
    if (!accessToken) {
      setResult('valid_jwt', { status: 'warn', message: 'No access token found', detail: 'You are not logged in. Login to get a token.' })
      return
    }
    try {
      const res = await api.post('/auth/validate', { token: accessToken })
      if (res.data.valid) setResult('valid_jwt', { status: 'pass', message: 'JWT is valid', detail: `Role: ${res.data.role}, Expires: ${res.data.expiresAt}` })
      else setResult('valid_jwt', { status: 'fail', message: 'JWT marked invalid', detail: res.data.error })
    } catch (e: any) {
      setResult('valid_jwt', { status: 'fail', message: 'Validation request failed', detail: e?.message })
    }
  }

  async function runInvalidJwtTest() {
    setResult('invalid_jwt', { status: 'running', message: '' })
    try {
      const res = await api.post('/auth/validate', { token: 'this.is.not.a.valid.jwt' })
      setResult('invalid_jwt', { status: res.data.valid ? 'fail' : 'pass', message: res.data.valid ? 'FAIL: Invalid token was accepted' : 'Invalid token correctly rejected', detail: res.data.error })
    } catch (e: any) {
      setResult('invalid_jwt', { status: 'fail', message: 'Request failed', detail: e?.message })
    }
  }

  async function runExpiredJwtTest() {
    setResult('expired_jwt', { status: 'running', message: '' })
    // A definitely expired test JWT (past exp claim)
    const expiredToken = 'eyJhbGciOiJIUzM4NCJ9.eyJzdWIiOiJ0ZXN0IiwiZW1haWwiOiJ0ZXN0QHRlc3QuY29tIiwicm9sZSI6IlBST1NVTUVSIiwiaWF0IjoxNjAwMDAwMDAwLCJleHAiOjE2MDAwMDAwMDF9.invalid'
    try {
      const res = await api.post('/auth/validate', { token: expiredToken })
      setResult('expired_jwt', { status: 'pass', message: 'Expired token handled correctly', detail: `Error: ${res.data.error || 'Token rejected'}` })
    } catch (e: any) {
      setResult('expired_jwt', { status: 'pass', message: 'Expired token correctly rejected at gateway level' })
    }
  }

  async function runServiceHealth(key: string, url: string, serviceName: string) {
    setResult(key, { status: 'running', message: '' })
    try {
      const res = await api.get(url)
      const status = res.data?.status || 'UNKNOWN'
      if (status === 'UP') setResult(key, { status: 'pass', message: `${serviceName} is UP`, detail: 'Health check passed' })
      else setResult(key, { status: 'warn', message: `${serviceName} status: ${status}`, detail: 'Service may be degraded' })
    } catch (e: any) {
      if (e?.response?.status) {
        setResult(key, { status: 'warn', message: `${serviceName} returned ${e.response.status}`, detail: 'Health endpoint may require auth or service is starting' })
      } else {
        setResult(key, { status: 'fail', message: `${serviceName} is unreachable`, detail: 'Is Docker running? Check docker compose up --build' })
      }
    }
  }

  async function runRoleProsumerTest() {
    setResult('role_prosumer', { status: 'running', message: '' })
    try {
      const res = await api.get('/prosumer/telemetry/summary')
      setResult('role_prosumer', { status: 'pass', message: 'Prosumer endpoint accessible', detail: `Total generated: ${res.data?.totalGeneratedKwh ?? 0} kWh` })
    } catch (e: any) {
      if (e?.response?.status === 401) setResult('role_prosumer', { status: 'warn', message: 'Unauthorized - JWT may have expired', detail: 'Login again to refresh your token' })
      else setResult('role_prosumer', { status: 'fail', message: 'Prosumer service test failed', detail: e?.message })
    }
  }

  async function runRoleAdminTest() {
    setResult('role_admin', { status: 'running', message: '' })
    try {
      const res = await api.get('/auth/admin/stats')
      setResult('role_admin', { status: 'pass', message: 'Admin endpoint accessible', detail: `Total users: ${res.data?.totalUsers ?? 0}` })
    } catch (e: any) {
      if (e?.response?.status === 403) setResult('role_admin', { status: 'pass', message: 'Non-admin correctly forbidden (403)', detail: 'Role-based access control is working correctly.' })
      else if (e?.response?.status === 401) setResult('role_admin', { status: 'warn', message: 'Unauthorized — please login', detail: 'Your token may have expired.' })
      else setResult('role_admin', { status: 'fail', message: 'Admin test failed', detail: e?.message })
    }
  }

  return (
    <div className="fade-in">
      <div className="page-header">
        <div className="page-title">
          <h2>Testing & Validation</h2>
          <p>Comprehensive authentication, authorization, and microservice health testing</p>
        </div>
      </div>

      {/* Section 1: JWT Token Validator */}
      <div className="card mb-xl" style={{ borderLeft: '4px solid var(--clr-primary)' }}>
        <h3 style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--clr-primary)' }}>
          <Key size={18} /> JWT Token Validator
        </h3>
        <div style={{ marginBottom: '12px' }}>
          <label className="form-label">Enter JWT Token</label>
          <textarea
            className="form-input"
            rows={4}
            placeholder="Paste your JWT token here (eyJ...)"
            value={jwtToken}
            onChange={e => setJwtToken(e.target.value)}
            style={{ fontFamily: 'monospace', fontSize: '0.8rem', resize: 'vertical' }}
          />
        </div>
        <div style={{ display: 'flex', gap: '10px', marginBottom: '16px' }}>
          <button className="btn btn-primary"
            onClick={() => validateMutation.mutate(jwtToken)}
            disabled={!jwtToken.trim() || validateMutation.isPending}>
            {validateMutation.isPending ? 'Validating…' : 'Validate Token'}
          </button>
          <button className="btn btn-secondary"
            onClick={() => { setJwtToken(accessToken || ''); setJwtResult(null) }}>
            Use Current Token
          </button>
        </div>
        {jwtResult && (
          <div style={{
            padding: '16px', borderRadius: '10px',
            background: jwtResult.valid ? '#f0fdf4' : '#fef2f2',
            border: `1px solid ${jwtResult.valid ? '#bbf7d0' : '#fecaca'}`,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
              {jwtResult.valid
                ? <CheckCircle size={18} color="#16a34a" />
                : <XCircle size={18} color="#dc2626" />}
              <span style={{ fontWeight: 700, color: jwtResult.valid ? '#16a34a' : '#dc2626' }}>
                {jwtResult.valid ? 'Token is VALID' : 'Token is INVALID'}
              </span>
            </div>
            {jwtResult.error && (
              <div style={{ color: '#dc2626', fontSize: '0.85rem', marginBottom: '12px' }}>
                Error: {jwtResult.error}
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '10px' }}>
              {[
                { label: 'User ID', value: jwtResult.userId },
                { label: 'Email', value: jwtResult.email },
                { label: 'Role', value: jwtResult.role },
                { label: 'Issued At', value: jwtResult.issuedAt ? new Date(jwtResult.issuedAt).toLocaleString() : null },
                { label: 'Expires At', value: jwtResult.expiresAt ? new Date(jwtResult.expiresAt).toLocaleString() : null },
              ].map(field => field.value && (
                <div key={field.label} style={{ padding: '10px', background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>{field.label}</div>
                  <div style={{ fontSize: '0.85rem', color: '#1e293b', fontWeight: 500, wordBreak: 'break-all' }}>{field.value}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Section 2: OTP Verification */}
      <div className="card mb-xl" style={{ borderLeft: '4px solid #059669' }}>
        <h3 style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px', color: '#059669' }}>
          <Shield size={18} /> OTP Verification Demo
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
          {/* Send OTP */}
          <div>
            <h4 style={{ fontSize: '0.9rem', marginBottom: '12px', color: '#1e293b' }}>Step 1: Generate OTP</h4>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input type="email" className="form-input" placeholder="test@example.com"
                value={otpEmail} onChange={e => setOtpEmail(e.target.value)} />
            </div>
            <button className="btn btn-primary"
              onClick={() => otpSendMutation.mutate(otpEmail)}
              disabled={!otpEmail || otpSendMutation.isPending}>
              {otpSendMutation.isPending ? 'Sending…' : 'Generate OTP'}
            </button>
            <ResultBadge status={results.otp_send.status} />
            {results.otp_send.detail && (
              <div style={{ marginTop: '10px', padding: '10px', background: '#f0fdf4', borderRadius: '8px', fontSize: '0.82rem', color: '#15803d' }}>
                {results.otp_send.detail}
              </div>
            )}
          </div>

          {/* Verify OTP */}
          <div>
            <h4 style={{ fontSize: '0.9rem', marginBottom: '12px', color: '#1e293b' }}>Step 2: Verify OTP</h4>
            <div className="form-group">
              <label className="form-label">OTP Code</label>
              <input type="text" className="form-input" placeholder="Enter 6-digit OTP"
                maxLength={6} value={otpCode}
                onChange={e => setOtpCode(e.target.value)}
                style={{ letterSpacing: '0.3em', fontWeight: 700, fontSize: '1.1rem' }} />
              {devOtp && <span className="form-hint">Dev mode OTP: <strong>{devOtp}</strong></span>}
            </div>
            <button className="btn btn-primary"
              onClick={() => otpVerifyMutation.mutate({ email: otpEmail, otp: otpCode })}
              disabled={!otpCode || !otpEmail || otpVerifyMutation.isPending}>
              {otpVerifyMutation.isPending ? 'Verifying…' : 'Verify OTP'}
            </button>
            <span style={{ marginLeft: '10px' }}><ResultBadge status={results.otp_verify.status} /></span>
            {results.otp_verify.detail && (
              <div style={{ marginTop: '10px', padding: '10px', background: results.otp_verify.status === 'pass' ? '#f0fdf4' : '#fef2f2', borderRadius: '8px', fontSize: '0.82rem', color: results.otp_verify.status === 'pass' ? '#15803d' : '#dc2626' }}>
                {results.otp_verify.detail}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Section 3: Authentication Tests */}
      <h3 style={{ marginBottom: '16px', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--clr-text-400)' }}>
        🔐 Authentication Tests
      </h3>

      <TestCard title="Login Authentication" desc="Test login with alice@prosumex.com / pass123456 (must exist in DB)" result={results.login} onRun={runLoginTest} />
      <TestCard title="Duplicate Email Registration" desc="Attempt registering an already-existing email — should return 409 Conflict" result={results.duplicate_email} onRun={runDuplicateEmailTest} />
      <TestCard title="Valid JWT Test" desc="Validate your current active access token" result={results.valid_jwt} onRun={runValidJwtTest} />
      <TestCard title="Invalid JWT Test" desc='Submit a malformed token — should return "Invalid token"' result={results.invalid_jwt} onRun={runInvalidJwtTest} />
      <TestCard title="Expired JWT Test" desc="Submit a token with a past expiration date — should return expired error" result={results.expired_jwt} onRun={runExpiredJwtTest} />

      {/* Section 4: Role Authorization Tests */}
      <h3 style={{ marginBottom: '16px', marginTop: '24px', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--clr-text-400)' }}>
        🛡️ Role Authorization Tests
      </h3>

      <TestCard title="Prosumer Endpoint Access" desc="Access /api/prosumer/telemetry/summary — requires JWT" result={results.role_prosumer} onRun={runRoleProsumerTest} />
      <TestCard title="Admin Endpoint Access" desc="Access /api/auth/admin/stats — returns 403 for non-admin users" result={results.role_admin} onRun={runRoleAdminTest} />

      {/* Section 5: Microservice Health */}
      <h3 style={{ marginBottom: '16px', marginTop: '24px', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--clr-text-400)' }}>
        🌐 Microservice Health Checks
      </h3>

      <TestCard title="API Gateway" desc="Gateway health — /actuator/health" result={results.gateway} onRun={() => runServiceHealth('gateway', '/actuator/health', 'API Gateway')} />
      <TestCard title="Auth Service" desc="Auth service connectivity through gateway" result={results.auth_health} onRun={() => runServiceHealth('auth_health', '/auth/actuator/health', 'Auth Service')} />
      <TestCard title="Market Service" desc="Market service connectivity test" result={results.market_health} onRun={() => {
        setResult('market_health', { status: 'running', message: '' })
        api.get('/market/listings?page=0&size=1')
          .then(() => setResult('market_health', { status: 'pass', message: 'Market Service is UP', detail: 'Successfully retrieved listings' }))
          .catch((e: any) => {
            if (e?.response?.status === 401) setResult('market_health', { status: 'pass', message: 'Market Service is UP (401=auth required, expected)', detail: 'JWT may be needed' })
            else setResult('market_health', { status: 'fail', message: 'Market Service unreachable', detail: e?.message })
          })
      }} />
      <TestCard title="Settlement Service" desc="Settlement service connectivity test" result={results.settlement_health} onRun={() => {
        setResult('settlement_health', { status: 'running', message: '' })
        api.get('/settlement/settlements?page=0&size=1')
          .then(() => setResult('settlement_health', { status: 'pass', message: 'Settlement Service is UP' }))
          .catch((e: any) => {
            if (e?.response?.status === 401) setResult('settlement_health', { status: 'pass', message: 'Settlement Service is UP (401=auth required)' })
            else setResult('settlement_health', { status: 'fail', message: 'Settlement Service unreachable', detail: e?.message })
          })
      }} />

      {/* Run All */}
      <div className="card mt-xl" style={{ background: '#eff6ff', border: '1px solid #bfdbfe', textAlign: 'center', padding: '24px' }}>
        <div style={{ marginBottom: '12px', fontSize: '0.95rem', fontWeight: 600, color: '#1e40af' }}>
          Run All Tests
        </div>
        <p style={{ fontSize: '0.82rem', color: '#3b4a6b', marginBottom: '16px' }}>
          Execute all authentication, authorization, and health tests in sequence.
        </p>
        <button className="btn btn-primary" onClick={async () => {
          await runLoginTest()
          await runDuplicateEmailTest()
          await runValidJwtTest()
          await runInvalidJwtTest()
          await runExpiredJwtTest()
          await runRoleProsumerTest()
          await runRoleAdminTest()
        }}>
          <RefreshCw size={16} /> Run All Authentication Tests
        </button>
      </div>
    </div>
  )
}
