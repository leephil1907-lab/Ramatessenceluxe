import React, { useEffect, useState } from 'react';
import { ExternalLink, Loader2, Pencil, Plus, RefreshCw, Trash2, Upload } from 'lucide-react';
import type { BlogPost } from '../../lib/types';
import { adminFetch, readFileAsDataUrl } from '../adminApi';
import { inputCls, labelCls, Modal, StatusBadge, Toggle } from '../components/Modal';

interface SectionDraft {
  heading: string;
  paragraphsText: string;
  bulletsText: string;
}

interface PostDraft {
  id: string;
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  metaDescription: string;
  coverImage: string;
  coverAlt: string;
  author: string;
  readingMinutes: string;
  introText: string;
  conclusionText: string;
  published: boolean;
  sections: SectionDraft[];
}

function asStringArray(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => String(x || '').trim()).filter(Boolean);
  if (typeof v === 'string' && v.trim()) return [v.trim()];
  return [];
}

function toDraft(p: BlogPost): PostDraft {
  const rawSections = Array.isArray(p.sections) ? p.sections : [];
  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    category: p.category || 'Journal',
    excerpt: p.excerpt || '',
    metaDescription: p.metaDescription || '',
    coverImage: p.coverImage || '/assets/brand/share.jpg',
    coverAlt: p.coverAlt || '',
    author: p.author || 'Ramat Essence Luxe Journal',
    readingMinutes: String(p.readingMinutes || 5),
    introText: asStringArray(p.intro).join('\n\n'),
    conclusionText: asStringArray(p.conclusion).join('\n\n'),
    published: Boolean(p.published),
    sections: rawSections.map((s) => {
      const obj = (s && typeof s === 'object') ? (s as Record<string, unknown>) : null;
      if (!obj) return { heading: '', paragraphsText: String(s || ''), bulletsText: '' };
      return {
        heading: String(obj.heading || ''),
        paragraphsText: asStringArray(obj.paragraphs || obj.body).join('\n\n'),
        bulletsText: asStringArray(obj.bullets).join('\n'),
      };
    }),
  };
}

const BLANK: PostDraft = {
  id: '',
  title: '',
  slug: '',
  category: 'Journal',
  excerpt: '',
  metaDescription: '',
  coverImage: '/assets/brand/share.jpg',
  coverAlt: '',
  author: 'Ramat Essence Luxe Journal',
  readingMinutes: '5',
  introText: '',
  conclusionText: '',
  published: true,
  sections: [{ heading: '', paragraphsText: '', bulletsText: '' }],
};

export const BlogAdminTab: React.FC = () => {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<PostDraft>(BLANK);
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BlogPost | null>(null);

  const load = async () => {
    setLoading(true);
    setErr('');
    try {
      const res = await adminFetch<{ posts: BlogPost[] }>('/api/admin/posts');
      setPosts(res.posts || []);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not load blog posts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const savePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr('');
    try {
      const payload = {
        title: draft.title,
        slug: draft.slug || undefined,
        category: draft.category,
        excerpt: draft.excerpt,
        metaDescription: draft.metaDescription,
        coverImage: draft.coverImage,
        coverAlt: draft.coverAlt || draft.title,
        author: draft.author,
        readingMinutes: Number(draft.readingMinutes || 5),
        intro: draft.introText,
        conclusion: draft.conclusionText,
        published: draft.published,
        sections: draft.sections
          .filter((s) => s.heading.trim() || s.paragraphsText.trim() || s.bulletsText.trim())
          .map((s) => ({ heading: s.heading, paragraphs: s.paragraphsText, bullets: s.bulletsText })),
      };
      if (draft.id) {
        await adminFetch(`/api/admin/posts/${draft.id}`, { method: 'PUT', body: payload });
      } else {
        await adminFetch('/api/admin/posts', { method: 'POST', body: payload });
      }
      setEditorOpen(false);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not save article.');
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (p: BlogPost) => {
    try {
      await adminFetch(`/api/admin/posts/${p.id}`, { method: 'PATCH', body: { published: !p.published } });
      setPosts((prev) => prev.map((x) => (x.id === p.id ? { ...x, published: !p.published } : x)));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not update publication status.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await adminFetch(`/api/admin/posts/${deleteTarget.id}`, { method: 'DELETE' });
      setPosts((prev) => prev.filter((x) => x.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not delete article.');
    }
  };

  const onCoverFile = async (file?: File | null) => {
    if (!file) return;
    setUploadingCover(true);
    try {
      const data = await readFileAsDataUrl(file);
      const res = await adminFetch<{ url: string }>('/api/admin/media', { method: 'POST', body: { data, filename: file.name } });
      setDraft((d) => ({ ...d, coverImage: res.url }));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not upload cover image.');
    } finally {
      setUploadingCover(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-3xl font-bold text-ink">Journal &amp; Blog Posts</h2>
          <p className="text-xs text-stone-500">Write, publish, unpublish or delete fragrance articles that appear on your public Blog page.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={load} className="inline-flex items-center gap-2 border border-[#ddd2be] bg-white px-4 py-2.5 text-xs font-semibold text-ink"><RefreshCw size={14} /> Refresh</button>
          <button type="button" onClick={() => { setDraft({ ...BLANK, sections: [{ ...BLANK.sections[0] }] }); setErr(''); setEditorOpen(true); }} className="inline-flex items-center gap-2 bg-obsidian px-5 py-2.5 text-xs font-bold text-amber">
            <Plus size={14} /> New Article
          </button>
        </div>
      </div>

      {err && !editorOpen && <div className="border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{err}</div>}

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {loading ? (
          <p className="col-span-full py-16 text-center text-xs text-stone-500">Loading articles…</p>
        ) : posts.length === 0 ? (
          <p className="col-span-full border border-sand bg-white p-12 text-center text-sm text-stone-500">No blog articles yet. Click "New Article" to write one.</p>
        ) : posts.map((p) => (
          <div key={p.id} className="flex flex-col overflow-hidden border border-sand bg-white">
            <div className="relative h-44 bg-cream">
              <img src={p.coverImage || '/assets/brand/share.jpg'} alt={p.coverAlt || p.title} className="h-full w-full object-cover" />
              <div className="absolute top-3 left-3"><StatusBadge tone={p.published ? 'green' : 'amber'}>{p.published ? 'Published' : 'Draft'}</StatusBadge></div>
            </div>
            <div className="flex flex-1 flex-col p-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-gold">{p.category}</p>
              <h3 className="mt-1 font-editorial text-xl font-bold leading-snug text-ink">{p.title}</h3>
              <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-stone-600">{p.excerpt}</p>
              <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
                <button type="button" onClick={() => { setDraft(toDraft(p)); setErr(''); setEditorOpen(true); }} className="inline-flex items-center gap-1 border border-sand bg-cream px-3 py-1.5 text-xs font-semibold hover:border-gold">
                  <Pencil size={12} /> Edit
                </button>
                <button type="button" onClick={() => togglePublish(p)} className="border border-sand px-3 py-1.5 text-xs font-semibold hover:border-gold">
                  {p.published ? 'Unpublish' : 'Publish'}
                </button>
                {p.published && (
                  <a href={`/blog/${p.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-stone-600 hover:text-gold">
                    View <ExternalLink size={11} />
                  </a>
                )}
                <button type="button" onClick={() => setDeleteTarget(p)} aria-label={`Delete ${p.title}`} className="ml-auto p-1.5 text-red-600 hover:bg-red-50">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={editorOpen}
        onClose={() => !saving && setEditorOpen(false)}
        title={draft.id ? 'Edit Article' : 'Write New Article'}
        maxWidth="max-w-4xl"
        footer={
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Toggle checked={draft.published} onChange={() => setDraft((prev) => ({ ...prev, published: !prev.published }))} label={draft.published ? 'Published' : 'Draft'} />
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setEditorOpen(false)} className="border border-sand bg-white px-4 py-2.5 text-xs font-semibold">Cancel</button>
              <button type="submit" form="blog-editor-form" disabled={saving} className="btn-gold inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold">
                {saving && <Loader2 size={13} className="animate-spin" />} {saving ? 'Saving…' : draft.id ? 'Save Changes' : 'Create Article'}
              </button>
            </div>
          </div>
        }
      >
        <form id="blog-editor-form" onSubmit={savePost} className="space-y-5">
          {err && <div className="border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{err}</div>}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className={`${labelCls} sm:col-span-2`}>Article Title *<input required value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className={inputCls} /></label>
            <label className={labelCls}>URL Slug (leave blank to auto-generate)<input value={draft.slug} onChange={(e) => setDraft({ ...draft, slug: e.target.value })} placeholder="auto-from-title" className={`${inputCls} font-mono text-xs`} /></label>
            <label className={labelCls}>Category<input value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} className={inputCls} /></label>
          </div>

          <div className="flex items-start gap-4 border border-sand bg-cream p-4">
            <img src={draft.coverImage || '/assets/brand/share.jpg'} alt="" className="h-24 w-32 shrink-0 border border-sand bg-white object-cover" />
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-xs font-bold text-ink">Cover Image</p>
              <input value={draft.coverImage} onChange={(e) => setDraft({ ...draft, coverImage: e.target.value })} className="w-full border border-[#dfd5c3] bg-white px-3 py-2 text-xs" />
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-gold hover:underline">
                <Upload size={13} /> {uploadingCover ? 'Uploading…' : 'Upload image from device'}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => onCoverFile(e.target.files?.[0])} />
              </label>
            </div>
          </div>

          <label className={labelCls}>Short Excerpt (shown on Blog listing)<textarea rows={2} value={draft.excerpt} onChange={(e) => setDraft({ ...draft, excerpt: e.target.value })} className={inputCls} /></label>

          <div>
            <p className="text-xs font-bold text-stone-700">Introduction Paragraphs <span className="font-normal text-stone-400">(blank line between paragraphs)</span></p>
            <textarea rows={3} value={draft.introText} onChange={(e) => setDraft({ ...draft, introText: e.target.value })} className={`${inputCls} mt-1.5`} />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-stone-700">Article Sections</p>
              <button type="button" onClick={() => setDraft({ ...draft, sections: [...draft.sections, { heading: '', paragraphsText: '', bulletsText: '' }] })} className="inline-flex items-center gap-1 text-xs font-bold text-gold">
                <Plus size={13} /> Add Section
              </button>
            </div>
            {draft.sections.map((s, idx) => (
              <div key={idx} className="space-y-2 border border-sand bg-cream p-3">
                <div className="flex items-center gap-2">
                  <input value={s.heading} onChange={(e) => setDraft({ ...draft, sections: draft.sections.map((x, i) => i === idx ? { ...x, heading: e.target.value } : x) })} placeholder={`Section ${idx + 1} heading`} className="flex-1 border border-[#dfd5c3] bg-white px-3 py-2 text-xs font-semibold" />
                  <button type="button" onClick={() => setDraft({ ...draft, sections: draft.sections.filter((_, i) => i !== idx) })} aria-label="Remove section" className="p-2 text-red-500"><Trash2 size={14} /></button>
                </div>
                <textarea rows={4} value={s.paragraphsText} onChange={(e) => setDraft({ ...draft, sections: draft.sections.map((x, i) => i === idx ? { ...x, paragraphsText: e.target.value } : x) })} placeholder="Section paragraphs (separate paragraphs with a blank line)" className="w-full border border-[#dfd5c3] bg-white px-3 py-2 text-xs" />
                <input value={s.bulletsText} onChange={(e) => setDraft({ ...draft, sections: draft.sections.map((x, i) => i === idx ? { ...x, bulletsText: e.target.value } : x) })} placeholder="Optional bullet points (one per line)" className="w-full border border-[#dfd5c3] bg-white px-3 py-2 text-xs" />
              </div>
            ))}
          </div>

          <div>
            <p className="text-xs font-bold text-stone-700">Conclusion Paragraphs</p>
            <textarea rows={3} value={draft.conclusionText} onChange={(e) => setDraft({ ...draft, conclusionText: e.target.value })} className={`${inputCls} mt-1.5`} />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Article?"
        maxWidth="max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDeleteTarget(null)} className="border border-sand bg-white px-4 py-2 text-xs font-semibold">Keep Article</button>
            <button type="button" onClick={confirmDelete} className="bg-red-600 px-4 py-2 text-xs font-bold text-white">Delete Permanently</button>
          </div>
        }
      >
        <p className="text-xs leading-relaxed text-stone-600">This will permanently remove <strong>{deleteTarget?.title}</strong> from the database and the public blog.</p>
      </Modal>
    </div>
  );
};
