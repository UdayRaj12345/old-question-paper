import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Mail, AlertCircle, Lock, KeyRound } from 'lucide-react'
import api from '../services/api'

const ForgotPasswordPage = () => {
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [step, setStep] = useState(1)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleRequestOtp = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')

    try {
      const response = await api.post('/auth/forgot-password', { email })
      setMessage(response.data?.message || 'If an account exists with this email, a reset code will be sent.')
      setStep(2)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not send reset code. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleResetPassword = async (event) => {
    event.preventDefault()
    setError('')
    setMessage('')

    if (!/^\d{6}$/.test(otp)) {
      setError('Please enter a valid 6-digit OTP.')
      return
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)

    try {
      const response = await api.put('/auth/reset-password', {
        email,
        otp,
        password
      })

      setMessage(response.data?.message || 'Password reset successfully.')
      navigate('/login', {
        state: { message: 'Password reset successfully. Please log in with your new password.' }
      })
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Password reset failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="mb-6 text-center text-3xl font-bold text-gray-900 dark:text-white">
        {step === 1 ? 'Forgot password' : 'Verify OTP & reset password'}
      </h1>

      <div className="rounded-2xl border border-gray-200 p-6 dark:border-gray-800">
        {error && (
          <p className="mb-4 flex items-center gap-2 text-sm text-red-600">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </p>
        )}

        {message && (
          <p className="mb-4 text-sm text-green-600">{message}</p>
        )}

        {step === 1 ? (
          <form onSubmit={handleRequestOtp}>
            <p className="mb-5 text-sm text-gray-600 dark:text-gray-400">
              Enter your registered email address. We will send you a 6-digit password reset code.
            </p>

            <label className="mb-2 block text-sm font-medium">Email address</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-xl border py-3 pl-10 pr-4 dark:bg-dark-bg"
                placeholder="Enter your email"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-6 w-full rounded-xl bg-primary py-3 font-medium text-white disabled:opacity-70"
            >
              {loading ? 'Sending code...' : 'Send OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword}>
            <p className="mb-5 text-sm text-gray-600 dark:text-gray-400">
              Enter the 6-digit code sent to <strong>{email}</strong>, then choose a new password.
            </p>

            <label className="mb-2 block text-sm font-medium">6-digit OTP</label>
            <div className="relative mb-4">
              <KeyRound className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-full rounded-xl border py-3 pl-10 pr-4 dark:bg-dark-bg"
                placeholder="Enter 6-digit OTP"
              />
            </div>

            <label className="mb-2 block text-sm font-medium">New password</label>
            <div className="relative mb-4">
              <Lock className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
              <input
                type="password"
                minLength={6}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-xl border py-3 pl-10 pr-4 dark:bg-dark-bg"
                placeholder="At least 6 characters"
              />
            </div>

            <label className="mb-2 block text-sm font-medium">Confirm new password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
              <input
                type="password"
                minLength={6}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="w-full rounded-xl border py-3 pl-10 pr-4 dark:bg-dark-bg"
                placeholder="Re-enter new password"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-6 w-full rounded-xl bg-primary py-3 font-medium text-white disabled:opacity-70"
            >
              {loading ? 'Resetting password...' : 'Reset password'}
            </button>

            <button
              type="button"
              onClick={() => {
                setStep(1)
                setOtp('')
                setPassword('')
                setConfirmPassword('')
                setError('')
                setMessage('')
              }}
              className="mt-3 w-full text-sm text-primary"
            >
              Change email address
            </button>
          </form>
        )}

        <Link to="/login" className="mt-5 block text-center text-sm text-primary">
          Back to login
        </Link>
      </div>
    </div>
  )
}

export default ForgotPasswordPage
