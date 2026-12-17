import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Mail, AlertCircle } from 'lucide-react'
import api from '../services/api'

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')
    try {
      await api.post('/auth/forgot-password', { email })
      setMessage('If password recovery is configured for this account, recovery instructions will be sent.')
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Password reset is not available right now.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="mb-6 text-center text-3xl font-bold text-gray-900 dark:text-white">Forgot password</h1>
      <form onSubmit={handleSubmit} className="rounded-2xl border border-gray-200 p-6 dark:border-gray-800">
        {error && <p className="mb-4 flex items-center gap-2 text-sm text-red-600"><AlertCircle className="h-4 w-4" />{error}</p>}
        {message && <p className="mb-4 text-sm text-green-600">{message}</p>}
        <label className="mb-2 block text-sm font-medium">Email address</label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
          <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="w-full rounded-xl border py-3 pl-10 pr-4 dark:bg-dark-bg" />
        </div>
        <button disabled={loading} className="mt-6 w-full rounded-xl bg-primary py-3 font-medium text-white disabled:opacity-70">
          {loading ? 'Submitting...' : 'Request reset'}
        </button>
        <Link to="/login" className="mt-5 block text-center text-sm text-primary">Back to login</Link>
      </form>
    </div>
  )
}

export default ForgotPasswordPage
