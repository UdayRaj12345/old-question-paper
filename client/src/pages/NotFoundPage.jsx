import { Link } from 'react-router-dom'

const NotFoundPage = () => (
  <div className="mx-auto max-w-xl px-4 py-24 text-center">
    <p className="text-6xl font-bold text-primary">404</p>
    <h1 className="mt-4 text-2xl font-bold text-gray-900 dark:text-white">Page not found</h1>
    <p className="mt-2 text-gray-500">The page you requested does not exist.</p>
    <Link to="/" className="mt-6 inline-block rounded-xl bg-primary px-5 py-3 font-medium text-white">
      Go to homepage
    </Link>
  </div>
)

export default NotFoundPage
