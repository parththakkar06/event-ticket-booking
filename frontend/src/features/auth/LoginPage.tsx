import { useForm } from 'react-hook-form';
import { Navigate, useSearchParams } from 'react-router';
import { useLogin } from '../../api/auth';
import type { LoginRequest } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { returnPath } from '../../lib/returnPath';
import { TextField } from '../../components/TextField';

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const { isLoggedIn, logIn } = useAuth();
  const login = useLogin();
  const { register, handleSubmit } = useForm<LoginRequest>({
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
        <TextField label="Email" type="email" autoComplete="email" {...register('email')} />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          {...register('password')}
        />
        <button type="submit">Log in</button>
      </form>
    </main>
  );
}
