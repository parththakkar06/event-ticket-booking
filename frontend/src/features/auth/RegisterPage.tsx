import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router';
import { useRegister } from '../../api/auth';
import type { RegisterRequest } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { TextField } from '../../components/TextField';
import { returnPath } from '../../lib/returnPath';
import { showServerErrors } from '../../lib/showServerErrors';
import { registerSchema } from './schemas';

export function RegisterPage() {
  const [searchParams] = useSearchParams();
  const { search } = useLocation();
  const { isLoggedIn, logIn } = useAuth();
  const registration = useRegister();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterRequest>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  // Also what takes the user onwards after registering, which logs them in.
  if (isLoggedIn) return <Navigate to={returnPath(searchParams.get('next'))} replace />;

  const submit = handleSubmit((values) =>
    registration.mutate(values, {
      onSuccess: (response) => logIn(response.access_token),
      onError: (error) =>
        showServerErrors(error, setError, {
          fields: ['name', 'email', 'password'],
          codes: { EMAIL_ALREADY_REGISTERED: 'email' },
        }),
    }),
  );

  return (
    <main>
      <h1>Create an account</h1>
      <form noValidate onSubmit={(event) => void submit(event)}>
        <TextField
          label="Name"
          autoComplete="name"
          error={errors.name?.message}
          {...register('name')}
        />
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
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />
        {errors.root && <p role="alert">{errors.root.message}</p>}
        <button type="submit" disabled={registration.isPending}>
          {registration.isPending ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p>
        Already have an account? <Link to={{ pathname: '/login', search }}>Log in</Link>
      </p>
    </main>
  );
}
