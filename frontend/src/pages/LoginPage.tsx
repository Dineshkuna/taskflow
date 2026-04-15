import { useState, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { authApi } from '@/lib/api';
import { Button, Input } from '@/components/ui';
import { LayoutDashboard } from 'lucide-react';

type Mode = 'login' | 'register';

export function LoginPage() {
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [globalError, setGlobalError] = useState('');

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrors({});
    setGlobalError('');

    // Client-side validation
    const clientErrors: Record<string, string> = {};
    if (mode === 'register' && !name.trim()) clientErrors.name = 'Name is required';
    if (!email.trim()) clientErrors.email = 'Email is required';
    if (password.length < 8) clientErrors.password = 'Password must be at least 8 characters';
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setLoading(true);
    try {
      const res = mode === 'login'
        ? await authApi.login(email, password)
        : await authApi.register(name, email, password);
      login(res.token, res.user);
      navigate('/projects');
    } catch (err: unknown) {
      const e = err as Error & { fields?: Record<string, string>; status?: number };
      if (e.fields) {
        setErrors(e.fields);
      } else {
        setGlobalError(e.message || 'Something went wrong');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px',
      background: 'var(--bg)',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Background decoration */}
      <div style={{
        position: 'absolute',
        width: '600px', height: '600px',
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(79,124,255,0.06) 0%, transparent 70%)',
        top: '50%', left: '50%',
        transform: 'translate(-50%, -50%)',
        pointerEvents: 'none',
      }} />

      <div className="animate-fadeIn" style={{ width: '100%', maxWidth: '400px' }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{
            width: 48, height: 48,
            background: 'var(--accent)',
            borderRadius: '14px',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            marginBottom: '12px',
            boxShadow: '0 0 32px rgba(79,124,255,0.3)',
          }}>
            <LayoutDashboard size={24} color="#fff" />
          </div>
          <h1 style={{ fontSize: '24px', fontWeight: 700, letterSpacing: '-0.5px' }}>TaskFlow</h1>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </p>
        </div>

        {/* Card */}
        <div style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-lg)',
          padding: '28px',
          boxShadow: 'var(--shadow-lg)',
        }}>
          {/* Mode toggle */}
          <div style={{
            display: 'flex',
            background: 'var(--bg)',
            borderRadius: 'var(--radius-sm)',
            padding: '3px',
            marginBottom: '24px',
            border: '1px solid var(--border)',
          }}>
            {(['login', 'register'] as Mode[]).map(m => (
              <button
                key={m}
                onClick={() => { setMode(m); setErrors({}); setGlobalError(''); }}
                style={{
                  flex: 1,
                  padding: '7px',
                  borderRadius: '5px',
                  border: 'none',
                  background: mode === m ? 'var(--bg-card)' : 'transparent',
                  color: mode === m ? 'var(--text-primary)' : 'var(--text-secondary)',
                  fontWeight: mode === m ? 600 : 400,
                  fontSize: '13px',
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                  boxShadow: mode === m ? 'var(--shadow-sm)' : 'none',
                }}
              >
                {m === 'login' ? 'Sign In' : 'Register'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {mode === 'register' && (
              <Input
                label="Full Name"
                type="text"
                placeholder="Jane Doe"
                value={name}
                onChange={e => setName(e.target.value)}
                error={errors.name}
                autoFocus
              />
            )}
            <Input
              label="Email Address"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              error={errors.email}
              autoFocus={mode === 'login'}
            />
            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={e => setPassword(e.target.value)}
              error={errors.password}
            />

            {globalError && (
              <div style={{
                padding: '10px 12px',
                background: 'var(--danger-dim)',
                border: '1px solid var(--danger)',
                borderRadius: 'var(--radius-sm)',
                color: 'var(--danger)',
                fontSize: '13px',
              }}>
                {globalError}
              </div>
            )}

            <Button
              type="submit"
              loading={loading}
              size="lg"
              style={{ marginTop: '4px', width: '100%', justifyContent: 'center' }}
            >
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </Button>
          </form>
        </div>

        {/* Seed hint */}
        <p style={{
          textAlign: 'center', marginTop: '16px',
          fontSize: '12px', color: 'var(--text-muted)',
        }}>
          Test account: <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>test@example.com</span> / <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>password123</span>
        </p>
      </div>
    </div>
  );
}
