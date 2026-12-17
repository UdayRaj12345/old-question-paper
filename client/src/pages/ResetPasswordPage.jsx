import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import api from '../services/api'

const ResetPasswordPage = () => {
  const { resettoken } = useParams()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // Reset password is exposed for future backend token delivery.
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="mb-6 text-center text-3xl font-bold">Reset password</h1>
      <form onSubmit={async (event) => {
        event.preventDefault()
        setLoading(true)
        setError('')
        try {
          await api.put(`/auth/reset-password/${encodeURIComponent(resettoken)}`, { password })
          navigate('/login')
        } catch (requestError) {
          setError(requestError.response?.data?.message || 'Password reset failed.')
        } finally {
          setLoading(false)
        }
      }} className="rounded-2xl border border-gray-200 p-6 dark:border-gray-800">
        {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
        <label className="mb-2 block text-sm font-medium">New password</label>
        <input type="password" minLength={6} required value={password} onChange={(event) => setPassword(event.target.value)} className="w-full rounded-xl border px-4 py-3 dark:bg-dark-bg" />
        <button disabled={loading} className="mt-6 w-full rounded-xl bg-primary py-3 font-medium text-white disabled:opacity-70">
          {loading ? 'Resetting...' : 'Reset password'}
        </button>
      </form>
    </div>
  )
}

export default ResetPasswordPage
