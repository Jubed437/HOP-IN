import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import { useAuthStore } from '../../stores/useAuthStore';
import { provisionManagedUser } from '../../services/api';
import { authClient } from '../../services/neonAuth';

type AccountRole = 'passenger' | 'driver';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const setAuthenticatedUser = useAuthStore((state) => state.setAuthenticatedUser);
  const [role, setRole] = React.useState<AccountRole>('passenger');
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const result = await authClient.signUp.email({ email, password, name });
      if (result.error || !result.data?.user) {
        throw new Error(result.error?.message || 'Account creation failed');
      }

      const user = await provisionManagedUser(name, role);
      setAuthenticatedUser(user);
      navigate(user.role === 'driver' ? '/driver' : '/passenger');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Account creation failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="border-slate-200 shadow-xl bg-white rounded-3xl">
      <CardContent className="p-8 space-y-5">
        <div>
          <Badge variant="yellow" className="mb-2">New Account</Badge>
          <h2 className="text-2xl font-bold font-display text-brand-navy">Join GOHOP Mobility</h2>
          <p className="text-xs text-slate-500 mt-1">
            Create an account with Neon Auth to get started.
          </p>
        </div>

        <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl">
          {(['passenger', 'driver'] as const).map((accountRole) => (
            <button
              key={accountRole}
              type="button"
              onClick={() => setRole(accountRole)}
              className={`py-2 rounded-lg text-xs font-bold transition-all ${
                role === accountRole
                  ? 'bg-white text-brand-navy shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {accountRole === 'passenger' ? 'I am a Passenger' : 'I want to Drive / Share'}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="register-name" className="text-xs font-bold text-slate-600 uppercase block mb-1">
              Full name
            </label>
            <Input
              id="register-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="name"
              required
            />
          </div>
          <div>
            <label htmlFor="register-email" className="text-xs font-bold text-slate-600 uppercase block mb-1">
              Email address
            </label>
            <Input
              id="register-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </div>
          <div>
            <label htmlFor="register-password" className="text-xs font-bold text-slate-600 uppercase block mb-1">
              Password
            </label>
            <Input
              id="register-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
          </div>

          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

          <Button variant="primary" type="submit" className="w-full h-11 font-bold mt-2" disabled={loading}>
            {loading ? 'Creating account…' : 'Create Account & Continue'}
          </Button>
        </form>

        <div className="text-center text-xs text-slate-500 pt-2 border-t border-slate-100">
          <span>Already registered? </span>
          <Link to="/auth/login" className="font-bold text-brand-navy hover:underline">
            Sign in
          </Link>
        </div>
      </CardContent>
    </Card>
  );
};
