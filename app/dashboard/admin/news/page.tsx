'use client'

import { useState, useEffect } from 'react'
import ProtectedRoute from '@/app/components/ProtectedRoute'
import AdminRoute from '@/app/components/AdminRoute'
import DashboardNav from '@/app/components/DashboardNav'
import RichTextEditor from '@/app/components/RichTextEditor'
import Link from 'next/link'
import {
  getNews,
  getNewsById,
  createNews,
  updateNews,
  deleteNews,
  createNotification,
} from '@/lib/firebase/firestore'
import { uploadFile } from '@/lib/firebase/storage'
import { getAdminAuthHeaders } from '@/lib/news-monitor/client-auth'
import type { News, NewsCategory } from '@/types'
import type { ArticleLength, ArticleTone } from '@/lib/article-ai'

export default function AdminNewsPage() {
  return (
    <ProtectedRoute>
      <AdminRoute>
        <div className="min-h-screen bg-slate-50">
          <div className="border-b bg-white">
            <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
              <div className="flex items-center justify-between">
                <h1 className="text-3xl font-bold">News Management</h1>
                <Link
                  href="/dashboard"
                  className="text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
                >
                  ← Back to Dashboard
                </Link>
              </div>
            </div>
          </div>

          <DashboardNav />

          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
            <NewsManagement />
          </div>
        </div>
      </AdminRoute>
    </ProtectedRoute>
  )
}

function NewsManagement() {
  const [news, setNews] = useState<News[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingNews, setEditingNews] = useState<News | null>(null)
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    content: '',
    category: 'general' as NewsCategory,
    author: '',
    isPublished: false,
  })
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [newsToDelete, setNewsToDelete] = useState<News | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [aiOpen, setAiOpen] = useState(false)
  const [aiGenerating, setAiGenerating] = useState(false)
  const [aiError, setAiError] = useState('')
  const [aiTopic, setAiTopic] = useState('')
  const [aiKeyFacts, setAiKeyFacts] = useState('')
  const [aiNotes, setAiNotes] = useState('')
  const [aiTone, setAiTone] = useState<ArticleTone>('update')
  const [aiLength, setAiLength] = useState<ArticleLength>('medium')

  useEffect(() => {
    loadNews()
  }, [])

  const loadNews = async () => {
    try {
      setLoading(true)
      const allNews = await getNews(false) // Get all news, including unpublished
      setNews(allNews)
      setError('')
    } catch (err: any) {
      setError(err.message || 'Failed to load news')
      console.error('Error loading news:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleOpenModal = (newsItem?: News) => {
    if (newsItem) {
      setEditingNews(newsItem)
      setFormData({
        title: newsItem.title,
        description: newsItem.description,
        content: newsItem.content || '',
        category: newsItem.category || 'general',
        author: newsItem.author || '',
        isPublished: newsItem.isPublished,
      })
      setImagePreview(newsItem.image || null)
      setImageFile(null)
    } else {
      setEditingNews(null)
      setFormData({
        title: '',
        description: '',
        content: '',
        category: 'general',
        author: '',
        isPublished: false,
      })
      setImagePreview(null)
      setImageFile(null)
    }
    setShowModal(true)
  }

  const handleCloseModal = () => {
    setShowModal(false)
    setEditingNews(null)
    setFormData({
      title: '',
      description: '',
      content: '',
      category: 'general',
      author: '',
      isPublished: false,
    })
    setImageFile(null)
    setImagePreview(null)
    setAiOpen(false)
    setAiError('')
    setAiTopic('')
    setAiKeyFacts('')
    setAiNotes('')
    setAiTone('update')
    setAiLength('medium')
  }

  const handleGenerateWithAi = async () => {
    setAiError('')
    setError('')
    if (aiTopic.trim().length < 10) {
      setAiError('Add at least a short topic / talking points (10+ characters).')
      return
    }

    setAiGenerating(true)
    try {
      const headers = await getAdminAuthHeaders()
      const res = await fetch('/api/admin/news/generate', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          topic: aiTopic.trim(),
          keyFacts: aiKeyFacts.trim() || undefined,
          notes: aiNotes.trim() || undefined,
          category: formData.category,
          tone: aiTone,
          length: aiLength,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to generate draft')
      }

      const draft = data.draft
      setFormData((prev) => ({
        ...prev,
        title: draft.title || prev.title,
        description: draft.description || prev.description,
        content: draft.contentHtml || prev.content,
        author: draft.authorSuggestion || prev.author,
        isPublished: false,
      }))
      setAiOpen(false)
    } catch (err: any) {
      setAiError(err.message || 'Failed to generate draft')
    } finally {
      setAiGenerating(false)
    }
  }

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (!file.type.startsWith('image/')) {
        setError('Please select an image file')
        return
      }
      if (file.size > 5 * 1024 * 1024) {
        setError('Image size must be less than 5MB')
        return
      }
      setImageFile(file)
      setError('')
      const reader = new FileReader()
      reader.onloadend = () => {
        setImagePreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setUploading(true)

    try {
      let imageUrl = editingNews?.image

      if (imageFile) {
        const timestamp = Date.now()
        const fileName = `${timestamp}-${imageFile.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`
        const storagePath = `news/${fileName}`
        imageUrl = await uploadFile(imageFile, storagePath)
      }

      const newsData = {
        title: formData.title,
        description: formData.description,
        content: formData.content || undefined,
        image: imageUrl || undefined,
        category: formData.category,
        author: formData.author || undefined,
        isPublished: formData.isPublished,
      }

      if (editingNews) {
        await updateNews(editingNews.id, newsData)
        // Notify users if article was just published (was unpublished before, now published)
        if (!editingNews.isPublished && newsData.isPublished) {
          await createNotification({
            type: 'new_article',
            title: 'New Article Published',
            message: newsData.title,
            link: '/news',
            audience: 'all',
          })
        }
      } else {
        await createNews(newsData)
        // Notify users if new article is published immediately
        if (newsData.isPublished) {
          await createNotification({
            type: 'new_article',
            title: 'New Article Published',
            message: newsData.title,
            link: '/news',
            audience: 'all',
          })
        }
      }

      handleCloseModal()
      await loadNews()
    } catch (err: any) {
      setError(err.message || 'Failed to save news')
      console.error('Error saving news:', err)
    } finally {
      setUploading(false)
    }
  }

  const openDeleteModal = (newsItem: News) => {
    setNewsToDelete(newsItem)
    setDeleteModalOpen(true)
  }

  const closeDeleteModal = () => {
    setNewsToDelete(null)
    setDeleteModalOpen(false)
  }

  const handleDelete = async () => {
    if (!newsToDelete) return

    try {
      setDeleting(true)
      await deleteNews(newsToDelete.id)
      await loadNews()
      closeDeleteModal()
    } catch (err: any) {
      setError(err.message || 'Failed to delete news')
      console.error('Error deleting news:', err)
    } finally {
      setDeleting(false)
    }
  }

  const handleTogglePublish = async (newsItem: News) => {
    try {
      const newPublished = !newsItem.isPublished
      await updateNews(newsItem.id, { isPublished: newPublished })
      // Notify users when article is published
      if (newPublished) {
        await createNotification({
          type: 'new_article',
          title: 'New Article Published',
          message: newsItem.title,
          link: '/news',
          audience: 'all',
        })
      }
      await loadNews()
    } catch (err: any) {
      setError(err.message || 'Failed to update news status')
      console.error('Error updating news:', err)
    }
  }

  const categories: NewsCategory[] = ['announcement', 'event', 'update', 'general', 'press']

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-slate-900 border-r-transparent"></div>
          <p className="text-slate-600">Loading news...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">News Articles</h2>
          <p className="mt-1 text-sm text-slate-600">
            Manage news articles and announcements
          </p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
        >
          + Add News
        </button>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                Title
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                Category
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                Date
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-slate-200">
            {news.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-sm text-slate-500">
                  No news articles found. Create your first article to get started.
                </td>
              </tr>
            ) : (
              news.map((newsItem) => (
                <tr key={newsItem.id} className={!newsItem.isPublished ? 'opacity-50' : ''}>
                  <td className="px-6 py-4">
                    <div className="text-sm font-medium text-slate-900">{newsItem.title}</div>
                    <div className="text-xs text-slate-500 truncate max-w-xs">
                      {newsItem.description}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm capitalize text-slate-600">
                    {newsItem.category || 'general'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {newsItem.isPublished ? (
                      <span className="inline-flex items-center rounded-full bg-green-100 px-2 py-1 text-xs font-medium text-green-800">
                        Published
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-800">
                        Draft
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">
                    {newsItem.publishedAt
                      ? new Date(newsItem.publishedAt instanceof Date ? newsItem.publishedAt.getTime() : (newsItem.publishedAt as any)?.toMillis?.() || 0).toLocaleDateString()
                      : new Date(newsItem.createdAt instanceof Date ? newsItem.createdAt.getTime() : (newsItem.createdAt as any)?.toMillis?.() || 0).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => handleTogglePublish(newsItem)}
                        className={`text-xs px-2 py-1 rounded ${
                          newsItem.isPublished
                            ? 'text-yellow-600 hover:text-yellow-900'
                            : 'text-green-600 hover:text-green-900'
                        } transition-colors`}
                      >
                        {newsItem.isPublished ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        onClick={() => handleOpenModal(newsItem)}
                        className="text-slate-600 hover:text-slate-900 transition-colors"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => openDeleteModal(newsItem)}
                        className="text-red-600 hover:text-red-900 transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add/Edit Modal - Slide from right */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={handleCloseModal}>
          <div 
            className="bg-white shadow-xl w-full md:w-1/2 h-full overflow-y-auto animate-slide-in-right"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold">
                  {editingNews ? 'Edit News' : 'Add News'}
                </h3>
                <button
                  onClick={handleCloseModal}
                  className="text-slate-400 hover:text-slate-600 transition-colors"
                >
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50">
                  <button
                    type="button"
                    onClick={() => setAiOpen((open) => !open)}
                    className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm font-semibold text-slate-800 hover:bg-slate-100/80 transition-colors rounded-lg"
                  >
                    <span>Generate with AI</span>
                    <span className="text-xs font-medium text-slate-500">
                      {aiOpen ? 'Hide' : 'Draft into form'}
                    </span>
                  </button>
                  {aiOpen && (
                    <div className="space-y-3 border-t border-slate-200 px-3 py-3">
                      <p className="text-xs text-slate-600">
                        Creates an unpublished draft from your talking points. Review before publishing.
                      </p>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Topic / talking points *
                        </label>
                        <textarea
                          value={aiTopic}
                          onChange={(e) => setAiTopic(e.target.value)}
                          rows={3}
                          placeholder="What should this article cover?"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Key facts (optional)
                        </label>
                        <textarea
                          value={aiKeyFacts}
                          onChange={(e) => setAiKeyFacts(e.target.value)}
                          rows={2}
                          placeholder="Verified dates, places, names — AI will not invent these"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Notes (optional)
                        </label>
                        <textarea
                          value={aiNotes}
                          onChange={(e) => setAiNotes(e.target.value)}
                          rows={2}
                          placeholder="Tone preferences, audience, must-include lines"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Tone
                          </label>
                          <select
                            value={aiTone}
                            onChange={(e) => setAiTone(e.target.value as ArticleTone)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                          >
                            <option value="update">Update</option>
                            <option value="statement">Statement</option>
                            <option value="event">Event</option>
                            <option value="op-ed">Op-ed</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Length
                          </label>
                          <select
                            value={aiLength}
                            onChange={(e) => setAiLength(e.target.value as ArticleLength)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                          >
                            <option value="short">Short</option>
                            <option value="medium">Medium</option>
                            <option value="long">Long</option>
                          </select>
                        </div>
                      </div>
                      {aiError && (
                        <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-600">
                          {aiError}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={handleGenerateWithAi}
                        disabled={aiGenerating}
                        className="w-full rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {aiGenerating ? 'Generating draft…' : 'Generate draft into form'}
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Description *
                  </label>
                  <textarea
                    required
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Full Content (Optional)
                  </label>
                  <RichTextEditor
                    value={formData.content}
                    onChange={(value) => setFormData({ ...formData, content: value })}
                    placeholder="Full article content..."
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Category
                    </label>
                    <select
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value as NewsCategory })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-slate-900 focus:outline-none"
                    >
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat === 'press' ? 'Press statement' : cat.charAt(0).toUpperCase() + cat.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Author (Optional)
                    </label>
                    <input
                      type="text"
                      value={formData.author}
                      onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Featured Image (Optional)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-slate-50 file:text-slate-700 hover:file:bg-slate-100"
                  />
                  {imagePreview && (
                    <div className="mt-3">
                      <img
                        src={imagePreview}
                        alt="Preview"
                        className="h-32 w-32 rounded-lg object-cover border border-slate-200"
                      />
                      <p className="mt-1 text-xs text-slate-500">
                        {editingNews && !imageFile ? 'Current image' : 'New image preview'}
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="isPublished"
                    checked={formData.isPublished}
                    onChange={(e) => setFormData({ ...formData, isPublished: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                  />
                  <label htmlFor="isPublished" className="ml-2 text-sm text-slate-700">
                    Publish immediately (visible on website)
                  </label>
                </div>

                <div className="flex justify-end gap-3 pt-4">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={uploading}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {uploading ? 'Saving...' : editingNews ? 'Update News' : 'Create News'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModalOpen && newsToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={closeDeleteModal}>
          <div 
            className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 animate-fade-in-scale"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 rounded-full bg-red-100">
                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-center text-slate-900 mb-2">Delete Article</h3>
              <p className="text-sm text-center text-slate-600 mb-2">
                Are you sure you want to delete this article?
              </p>
              <p className="text-sm text-center font-semibold text-slate-900 mb-4">
                "{newsToDelete.title}"
              </p>
              <p className="text-xs text-center text-red-600 mb-6">
                This action cannot be undone. The article will be permanently removed.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={closeDeleteModal}
                  disabled={deleting}
                  className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="flex-1 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {deleting ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

