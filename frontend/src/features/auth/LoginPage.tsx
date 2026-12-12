import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useLogin } from '../../api/auth';
import { errorMessage } from '../../api/errorMessage';
import type { LoginRequest } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { loginSchema } from './schemas';
import { AuthPage } from './AuthPage';
import { buttonStyles } from '../../components/buttonStyles';
import { TextField } from '../../components/TextField';

export function LoginPage() {
  const { logIn } = useAuth();
  const login = useLogin();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginRequest>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const submit = handleSubmit((values) =>
    login.mutate(values, { onSuccess: (response) => logIn(response.access_token) }),
  );

  return (
    <AuthPage
      title="Log in"
      alternative={{ question: 'New here?', to: '/register', label: 'Create an account' }}
    >
      <form className="flex flex-col gap-5" noValidate onSubmit={(event) => void submit(event)}>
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
        {login.error && (
          <p role="alert" className="text-error">
            {errorMessage(login.error)}
          </p>
        )}
        <button
          type="submit"
          className={`${buttonStyles.primary} w-full`}
          disabled={login.isPending}
        >
          {login.isPending ? 'Logging in…' : 'Log in'}
        </button>
      </form>
    </AuthPage>
  );
}
