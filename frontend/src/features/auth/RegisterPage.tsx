import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useRegister } from '../../api/auth';
import type { RegisterRequest } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { buttonStyles } from '../../components/buttonStyles';
import { TextField } from '../../components/TextField';
import { showServerErrors } from '../../lib/showServerErrors';
import { registerSchema } from './schemas';
import { AuthPage } from './AuthPage';

export function RegisterPage() {
  const { logIn } = useAuth();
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
    <AuthPage
      title="Create an account"
      alternative={{ question: 'Already have an account?', to: '/login', label: 'Log in' }}
    >
      <form className="flex flex-col gap-5" noValidate onSubmit={(event) => void submit(event)}>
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
        {errors.root && (
          <p role="alert" className="text-error">
            {errors.root.message}
          </p>
        )}
        <button
          type="submit"
          className={`${buttonStyles.primary} w-full`}
          disabled={registration.isPending}
        >
          {registration.isPending ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthPage>
  );
}
