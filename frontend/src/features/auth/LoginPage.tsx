import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router';
import { useLogin } from '../../api/auth';
import { errorMessage } from '../../api/errorMessage';
import type { LoginRequest } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { returnPath } from '../../lib/returnPath';
import { loginSchema } from './schemas';
import { TextField } from '../../components/TextField';

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const { search } = useLocation();
  const { isLoggedIn, logIn } = useAuth();
  const login = useLogin();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginRequest>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  // Also what takes the user onwards after a successful login.
  if (isLoggedIn) return <Navigate to={returnPath(searchParams.get('next'))} replace />;

  const submit = handleSubmit((values) =>
    login.mutate(values, { onSuccess: (response) => logIn(response.access_token) }),
  );

  return (
    <main>
      <h1>Log in</h1>
      <form noValidate onSubmit={(event) => void submit(event)}>
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        {login.error && <p role="alert">{errorMessage(login.error)}</p>}
        <button type="submit" disabled={login.isPending}>
          {login.isPending ? 'Logging in…' : 'Log in'}
        </button>
      </form>
      <p>
        New here? <Link to={{ pathname: '/register', search }}>Create an account</Link>
      </p>
    </main>
  );
}
