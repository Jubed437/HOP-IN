import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import { useAuthStore } from '../../stores/useAuthStore';
import { provisionManagedUser } from '../../services/api';
import { authClient } from '../../services/neonAuth';
import { ArrowRight } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const setAuthenticatedUser = useAuthStore((state) => state.setAuthenticatedUser);
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const result = await authClient.signIn.email({ email, password });
      if (result.error || !result.data?.user) {
        throw new Error(result.error?.message || 'Sign in failed');
      }

      const user = await provisionManagedUser(
        result.data.user.name || email.split('@')[0],
        'passenger',
      );
      setAuthenticatedUser(user);
      navigate(user.role === 'driver' ? '/driver' : user.role === 'admin' ? '/admin' : '/passenger');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="border-slate-200 shadow-xl bg-white rounded-3xl">
      <CardContent className="p-8 space-y-6">
        <div>
          <Badge variant="yellow" className="mb-2">Unified Mobility Access</Badge>
          <h2 className="text-2xl font-bold font-display text-brand-navy">Welcome to GOHOP</h2>
          <p className="text-xs text-slate-500 mt-1">
            Sign in to access your city rides, carpools, or driver portal.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="text-xs font-bold text-slate-600 uppercase block mb-1">
              Email address
            </label>
            <Input
              id="login-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </div>
          <div>
            <label htmlFor="login-password" className="text-xs font-bold text-slate-600 uppercase block mb-1">
              Password
            </label>
            <Input
              id="login-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

          <Button variant="primary" type="submit" className="w-full h-11 font-bold" disabled={loading}>
            {loading ? 'Signing in…' : 'Sign in'}
            {!loading && <ArrowRight className="w-4 h-4 ml-2" />}
          </Button>
        </form>

        <div className="text-center text-xs text-slate-500 pt-2 border-t border-slate-100">
          <span>Don't have an account yet? </span>
          <Link to="/auth/register" className="font-bold text-brand-navy hover:underline">
            Register here
          </Link>
        </div>
      </CardContent>
    </Card>
  );
};
