import { useParams, Link } from 'react-router-dom'
import { Download, Bookmark, Share2, AlertTriangle, Star, Eye, Calendar, User, MessageSquare } from 'lucide-react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { getPaper, getApiBaseUrl } from '../services/api'
import api from '../services/api'
import { useAuth } from '../context/useAuth'

const displayName = (value) => (typeof value === 'object' ? value?.name : value) || 'Not specified'

const PaperDetailsPage = () => {
  const { id } = useParams()
  const [paper, setPaper] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [loadError, setLoadError] = useState('')
  const [isBookmarked, setIsBookmarked] = useState(false)
  const [comments, setComments] = useState([])
  const [commentText, setCommentText] = useState('')
  const [commentLoading, setCommentLoading] = useState(false)
  const { user } = useAuth()

  useEffect(() => {
    const loadPaper = async () => {
      try {
        const response = await getPaper(id)
       setPaper({
  ...response,
  id: response.id ?? response._id,
  university: response.universityName || displayName(response.university),
  course: response.courseName || displayName(response.course),
  subject: response.subjectName || displayName(response.subject),
  subjectCode: response.subjectCodeName || response.subjectCode || response.subject?.code || 'N/A',
  uploadedBy: response.uploaderName || displayName(response.uploadedBy),
  rating: response.averageRating ?? response.rating ?? 0,
  tags: [response.examType, response.branch, response.language].filter(Boolean),
})
      } catch (error) {
        setLoadError(error.response?.data?.message || 'Paper could not be loaded from the API.')
      }
    }
    loadPaper()
  }, [id])

  useEffect(() => {
    if (!id) return
    const loadComments = async () => {
      try {
        const response = await api.get(`/comments/${id}`)
        setComments(response.data.data || [])
      } catch {
        setComments([])
      }
    }
    loadComments()
  }, [id])

  useEffect(() => {
    if (!user) {
      setIsBookmarked(false)
      return
    }
    const loadBookmark = async () => {
      try {
        const response = await api.get('/bookmarks')
        const paperId = String(id)
        setIsBookmarked((response.data.data || []).some((item) => String(item.paperId ?? item.paper?.id ?? item.paper) === paperId))
      } catch {
        setIsBookmarked(false)
      }
    }
    loadBookmark()
  }, [id, user])

const handlePreview = async () => {
  const paperId = paper?.id ?? paper?._id

  if (!paperId) {
    toast.error('PDF not found')
    return
  }

  try {
    const token = localStorage.getItem('token')
    const response = await fetch(
      `${getApiBaseUrl()}/papers/${paperId}/download`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/pdf',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
      }
    )

    if (!response.ok) {
      throw new Error(`Preview failed with status ${response.status}`)
    }

    const blob = await response.blob()

    if (!blob.type.includes('pdf')) {
      throw new Error('Server did not return a valid PDF')
    }

    const objectUrl = URL.createObjectURL(blob)
    setPreviewUrl(objectUrl)
  } catch (error) {
    console.error('PDF preview failed:', error)
    toast.error(error.message || 'Preview could not be opened')
  }
}

  const handleDownload = async () => {
   const paperId = paper?.id ?? paper?._id
if (!paperId) {
  toast.error('PDF not found')
  return
}

const apiBaseUrl = getApiBaseUrl()
const downloadUrl = `${apiBaseUrl}/papers/${paperId}/download`
    const downloadFileName = (paper.originalFileName || `${paper.title || 'Paper'}.pdf`).toLowerCase().endsWith('.pdf')
      ? (paper.originalFileName || `${paper.title || 'Paper'}.pdf`)
      : `${paper.originalFileName || `${paper.title || 'Paper'}`}.pdf`

    try {
      const token = localStorage.getItem('token')
const response = await fetch(downloadUrl, {
  method: 'GET',
  headers: {
    Accept: 'application/pdf',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  },
  credentials: 'include',
})

      if (!response.ok) {
        throw new Error(`Download failed with status ${response.status}`)
      }

      const contentType = response.headers.get('content-type') || 'application/pdf'
      const blob = await response.blob()
      const objectUrl = window.URL.createObjectURL(new Blob([blob], { type: contentType }))
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = downloadFileName
      link.style.display = 'none'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(objectUrl)
      toast.success('Download started!')
    } catch (error) {
      console.error('Download failed:', error)
      toast.error(error.message || 'Download failed. Please try again.')
    }
  }

  const handleBookmark = async () => {
    if (!user) {
      toast.error('Please login to bookmark papers')
      return
    }
    try {
      if (isBookmarked) {
        await api.delete(`/bookmarks/${id}`)
        setIsBookmarked(false)
        toast.success('Removed from bookmarks')
      } else {
        await api.post(`/bookmarks/${id}`)
        setIsBookmarked(true)
        toast.success('Added to bookmarks')
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not update bookmark')
    }
  }

  const handleShare = async () => {
    const shareData = { title: paper.title, url: window.location.href }
    try {
      if (navigator.share) await navigator.share(shareData)
      else {
        await navigator.clipboard.writeText(window.location.href)
        toast.success('Link copied!')
      }
    } catch (error) {
      if (error?.name !== 'AbortError') toast.error('Could not share this paper')
    }
  }

  const handleComment = async (event) => {
    event.preventDefault()
    if (!user) {
      toast.error('Please login to comment')
      return
    }
    const text = commentText.trim()
    if (!text) return
    setCommentLoading(true)
    try {
      const response = await api.post(`/comments/${id}`, { text })
      setComments((current) => [response.data.data, ...current])
      setCommentText('')
      toast.success('Comment posted')
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not post comment')
    } finally {
      setCommentLoading(false)
    }
  }

  const handleReport = async () => {
    if (!user) {
      toast.error('Please login to report this paper')
      return
    }
    const reason = window.prompt('Reason (Wrong Paper, Duplicate Paper, Spam, Broken PDF, Other):')
    if (!reason) return
    const description = window.prompt('Additional details (optional):') || ''
    try {
      await api.post(`/reports/${id}`, { reason, description })
      toast.success('Report submitted')
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not submit report')
    }
  }

  if (loadError) return <p className="mx-auto max-w-7xl px-4 py-8 text-red-600">{loadError}</p>
  if (!paper) return <p className="mx-auto max-w-7xl px-4 py-8 text-gray-500">Loading paper…</p>

  return (
     <>
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Breadcrumb */}
      <nav className="flex text-sm text-gray-500 mb-8" aria-label="Breadcrumb">
        <ol className="inline-flex items-center space-x-1 md:space-x-3">
          <li className="inline-flex items-center">
            <Link to="/" className="hover:text-primary transition-colors">Home</Link>
          </li>
          <li>
            <div className="flex items-center">
              <span className="mx-2">/</span>
              <Link to="/search" className="hover:text-primary transition-colors">{paper.university}</Link>
            </div>
          </li>
          <li aria-current="page">
            <div className="flex items-center">
              <span className="mx-2">/</span>
              <span className="text-gray-900 dark:text-gray-300 font-medium truncate max-w-[200px]">{paper.title}</span>
            </div>
          </li>
        </ol>
      </nav>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Left Column: Details & PDF */}
        <div className="lg:w-2/3 space-y-6">
          <div className="bg-white dark:bg-dark-card border border-gray-200 dark:border-gray-800 rounded-3xl p-8">
            <div className="flex items-start justify-between gap-4 mb-4">
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white leading-tight">
                {paper.title}
              </h1>
              <div className="flex gap-2 shrink-0">
                <button onClick={handleBookmark} className={`p-2 rounded-xl transition-colors ${isBookmarked ? 'text-primary bg-primary/10' : 'text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'}`}>
                  <Bookmark className="h-6 w-6" fill={isBookmarked ? 'currentColor' : 'none'} />
                </button>
                <button onClick={handleShare} className="p-2 rounded-xl text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
                  <Share2 className="h-6 w-6" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-sm text-gray-600 dark:text-gray-400 mb-8">
              <div className="flex items-center gap-1.5"><Calendar className="h-4 w-4" /> {paper.academicYear}</div>
              <div className="flex items-center gap-1.5"><User className="h-4 w-4" /> Uploaded by {paper.uploadedBy}</div>
              <div className="flex items-center gap-1.5"><Eye className="h-4 w-4" /> {paper.views || 0} Views</div>
              <div className="flex items-center gap-1.5"><Download className="h-4 w-4" /> {paper.downloads} Downloads</div>
            </div>

            <div className="flex flex-wrap gap-2 mb-8">
              {paper.tags.map(tag => (
                <span key={tag} className="bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 px-3 py-1 rounded-full text-xs font-medium">
                  {tag}
                </span>
              ))}
            </div>

            {/* Real PDF Viewer */}
            <div className="border border-gray-200 dark:border-gray-700 rounded-2xl overflow-hidden bg-gray-50 dark:bg-[#2a2a2a] h-[800px] flex flex-col">
              <div className="bg-gray-100 dark:bg-gray-800 px-4 py-2 flex justify-between items-center border-b border-gray-200 dark:border-gray-700">
                <span className="text-sm font-medium text-gray-600 dark:text-gray-300">{paper.title}.pdf</span>
                <div className="flex gap-2">
                  <a href={paper.pdfURL} target="_blank" rel="noreferrer" className="px-3 py-1 bg-white dark:bg-gray-700 text-xs rounded border border-gray-300 dark:border-gray-600 shadow-sm font-medium hover:bg-gray-50 transition-colors">
                    Open in New Tab
                  </a>
                </div>
              </div>
              <div className="flex-1 w-full h-full">
                {paper.pdfURL ? (
                  <iframe 
                    src={`${paper.pdfURL}#view=FitH`} 
                    title={paper.title} 
                    width="100%" 
                    height="100%" 
                    className="border-0 w-full h-full"
                  />
                ) : (
                  <div className="flex items-center justify-center h-full text-gray-500">PDF not available</div>
                )}
              </div>
            </div>
          </div>

          {/* Comments Section */}
          <div className="bg-white dark:bg-dark-card border border-gray-200 dark:border-gray-800 rounded-3xl p-8">
            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary" /> Comments ({comments.length})
            </h3>
            
            <form onSubmit={handleComment} className="flex gap-4 mb-8">
              <div className="h-10 w-10 bg-primary/20 rounded-full flex items-center justify-center text-primary font-bold shrink-0">
                {user?.name?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div className="flex-1">
                <textarea 
                  value={commentText}
                  onChange={(event) => setCommentText(event.target.value)}
                  maxLength={2000}
                  placeholder="Add a comment or ask a question..." 
                  className="w-full bg-gray-50 dark:bg-dark-bg border border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm focus:ring-2 focus:ring-primary outline-none min-h-[100px] resize-y"
                ></textarea>
                <div className="mt-2 flex justify-end">
                  <button type="submit" disabled={commentLoading || !commentText.trim()} className="bg-primary hover:bg-primary-hover text-white px-5 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50">
                    {commentLoading ? 'Posting...' : 'Post Comment'}
                  </button>
                </div>
              </div>
            </form>

            <div className="space-y-6">
              {comments.length === 0 && <p className="text-sm text-gray-500">No comments yet. Be the first to comment.</p>}
              {comments.map(comment => (
                <div key={comment.id} className="flex gap-4 border-b border-gray-100 dark:border-gray-800 pb-6 last:border-0 last:pb-0">
                  <div className="h-10 w-10 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center text-gray-600 shrink-0 font-bold">
                    {(comment.userName || 'U').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-gray-900 dark:text-white text-sm">{comment.userName || 'User'}</span>
                      {comment.createdAt && <span className="text-xs text-gray-500">{new Date(comment.createdAt).toLocaleDateString()}</span>}
                    </div>
                    <p className="text-sm text-gray-700 dark:text-gray-300">{comment.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Meta info & CTA */}
        <div className="lg:w-1/3">
          <div className="bg-white dark:bg-dark-card border border-gray-200 dark:border-gray-800 rounded-3xl p-6 sticky top-24">
<button
  onClick={handlePreview}
  className="w-full border-2 border-primary text-primary hover:bg-primary hover:text-white font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2 mb-3"
>
  <Eye className="h-5 w-5" /> Preview PDF
</button>
            <button 
              onClick={handleDownload}
              className="w-full bg-primary hover:bg-primary-hover text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-primary/20 flex items-center justify-center gap-2 mb-6"
            >
              <Download className="h-5 w-5" /> Download PDF
            </button>
            
            <div className="space-y-4">
              <div className="flex justify-between items-center py-3 border-b border-gray-100 dark:border-gray-800">
                <span className="text-gray-500">University</span>
                <span className="font-medium text-gray-900 dark:text-white">{paper.university}</span>
              </div>
              <div className="flex justify-between items-center py-3 border-b border-gray-100 dark:border-gray-800">
                <span className="text-gray-500">Course</span>
                <span className="font-medium text-gray-900 dark:text-white">{paper.course}</span>
              </div>
              <div className="flex justify-between items-center py-3 border-b border-gray-100 dark:border-gray-800">
                <span className="text-gray-500">Subject</span>
                <span className="font-medium text-gray-900 dark:text-white text-right">{paper.subject}</span>
              </div>
              <div className="flex justify-between items-center py-3 border-b border-gray-100 dark:border-gray-800">
                <span className="text-gray-500">Code</span>
                <span className="font-medium text-gray-900 dark:text-white">{paper.subjectCode}</span>
              </div>
              <div className="flex justify-between items-center py-3 border-b border-gray-100 dark:border-gray-800">
                <span className="text-gray-500">Exam Type</span>
                <span className="font-medium text-gray-900 dark:text-white">{paper.examType}</span>
              </div>
              <div className="flex justify-between items-center py-3">
                <span className="text-gray-500">Rating</span>
                <div className="flex items-center gap-1 font-medium text-gray-900 dark:text-white">
                  <Star className="h-4 w-4 text-yellow-400" fill="currentColor" /> {paper.rating} / 5.0
                </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-gray-200 dark:border-gray-800 text-center">
              <button onClick={handleReport} className="text-sm text-red-500 hover:text-red-600 font-medium flex items-center justify-center gap-1 w-full">
                <AlertTriangle className="h-4 w-4" /> Report an issue with this paper
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    {previewUrl && (
      <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
        <div className="w-full max-w-6xl h-[90vh] bg-white dark:bg-slate-900 rounded-2xl overflow-hidden flex flex-col shadow-2xl">
          <div className="flex items-center justify-between p-4 border-b dark:border-slate-700">
            <h3 className="font-bold text-gray-900 dark:text-white">
              PDF Preview
            </h3>
            <button
              onClick={() => {
                URL.revokeObjectURL(previewUrl)
                setPreviewUrl('')
              }}
              className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 font-semibold"
            >
              Close
            </button>
          </div>
          <iframe
            src={previewUrl}
            title="Paper PDF Preview"
            className="w-full flex-1 bg-slate-200"
          />
        </div>
      </div>
    )}
   </>
  )
}

export default PaperDetailsPage
