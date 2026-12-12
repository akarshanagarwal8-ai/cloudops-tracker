import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { motion, MotionConfig, useReducedMotion } from 'framer-motion'
import { Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button.jsx'
import { Input } from '@/components/ui/FormField.jsx'
import { useAuth } from '@/features/auth/useAuth.js'
import { loginSchema, registrationSchema } from '@/features/auth/authSchemas.js'
import { safePostLoginDestination } from '@/lib/navigation.js'

function authFailureMessage(error, flow) {
  if (error?.code === 'CLIENT_CONFIGURATION') return error.message
  if (!error?.status) return error?.message ?? 'Unable to reach CloudOps Tracker. Try again.'
  if (error.status === 401 && flow === 'login') return 'Email or password is incorrect.'
  if (error.status === 409 && flow === 'register') return 'An account with this email already exists.'
  if (error.status === 429) return 'Too many attempts. Wait a moment before trying again.'
  if (error.status === 400) return error.message || 'Check the information and try again.'
  if (error.status >= 500) return 'CloudOps Tracker is temporarily unavailable. Try again shortly.'
  return error.message || 'Unable to complete the request. Try again.'
}

function PasswordField({ id, label, error, autoComplete, registerField }) {
  const [visible, setVisible] = useState(false)
  return (
    <Input
      id={id}
      label={label}
      type={visible ? 'text' : 'password'}
      autoComplete={autoComplete}
      required
      error={error}
      {...registerField}
      trailingAction={(
        <button
          className="password-toggle"
          type="button"
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          aria-controls={id}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
        </button>
      )}
    />
  )
}

function FormError({ message }) {
  if (!message) return null
  return <div className="auth-form__error" role="alert"><span aria-hidden="true">!</span>{message}</div>
}

function AuthFormMotion({ children }) {
  const reduceMotion = useReducedMotion()
  return (
    <MotionConfig reducedMotion="user">
      <motion.section
        className="auth-form-card"
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: 'easeOut' }}
      >
        {children}
      </motion.section>
    </MotionConfig>
  )
}

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema), mode: 'onBlur' })

  const onSubmit = async (values) => {
    if (isSubmitting) return
    clearErrors('root.server')
    try {
      await login(values)
      navigate(safePostLoginDestination(location.state?.from), { replace: true })
    } catch (error) {
      setError('root.server', { type: 'server', message: authFailureMessage(error, 'login') })
    }
  }

  return (
    <AuthFormMotion>
      <div className="auth-form-card__heading">
        <p className="auth-eyebrow">Your operations workspace</p>
        <h1>Welcome back</h1>
        <p>Sign in to continue to CloudOps Tracker.</p>
      </div>
      <form className="auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <FormError message={errors.root?.server?.message} />
        <Input
          id="login-email"
          label="Work email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          inputMode="email"
          required
          placeholder="name@company.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordField
          id="login-password"
          label="Password"
          autoComplete="current-password"
          error={errors.password?.message}
          registerField={register('password')}
        />
        <Button className="auth-form__submit" type="submit" loading={isSubmitting}>
          {isSubmitting ? 'Signing in' : 'Sign in'}
        </Button>
      </form>
      <p className="auth-form-card__switch">
        New to CloudOps Tracker? <Link to="/register" state={location.state}>Create an account</Link>
      </p>
      <p className="auth-form-card__security"><LockKeyhole size={13} aria-hidden="true" />Secure, tab-scoped session</p>
    </AuthFormMotion>
  )
}

export function RegistrationPage() {
  const { register: createAccount } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(registrationSchema), mode: 'onBlur' })

  const onSubmit = async (values) => {
    if (isSubmitting) return
    clearErrors('root.server')
    try {
      await createAccount(values)
      navigate(safePostLoginDestination(location.state?.from), { replace: true })
    } catch (error) {
      setError('root.server', { type: 'server', message: authFailureMessage(error, 'register') })
    }
  }

  return (
    <AuthFormMotion>
      <div className="auth-form-card__heading">
        <p className="auth-eyebrow">Start with a clear signal</p>
        <h1>Create your account</h1>
        <p>Set up your secure CloudOps Tracker access.</p>
      </div>
      <form className="auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <FormError message={errors.root?.server?.message} />
        <Input
          id="register-name"
          label="Full name"
          type="text"
          autoComplete="name"
          required
          maxLength={100}
          placeholder="Your name"
          error={errors.name?.message}
          {...register('name')}
        />
        <Input
          id="register-email"
          label="Work email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          inputMode="email"
          required
          maxLength={254}
          placeholder="name@company.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordField
          id="register-password"
          label="Password"
          autoComplete="new-password"
          error={errors.password?.message}
          registerField={register('password')}
        />
        <p className="auth-form__hint"><UserRound size={13} aria-hidden="true" />Use at least 8 characters, up to 72 UTF-8 bytes.</p>
        <Button className="auth-form__submit" type="submit" loading={isSubmitting}>
          {isSubmitting ? 'Creating account' : 'Create account'}
        </Button>
      </form>
      <p className="auth-form-card__switch">
        Already have access? <Link to="/login" state={location.state}>Sign in</Link>
      </p>
      <p className="auth-form-card__security"><LockKeyhole size={13} aria-hidden="true" />Passwords are never stored by this browser.</p>
    </AuthFormMotion>
  )
}
