import React, { useEffect, useState } from 'react';
import { Bell, Globe, Image as ImageIcon, MessageSquare, Plus, Save, Star, Trash2 } from 'lucide-react';
import { mdFetch } from '../../lib/md-client.ts';
import { ErrorState, LoadingState, SectionCard, StatusBadge } from './MdSharedUI.tsx';

type WebTab = 'settings' | 'notices' | 'banners' | 'services' | 'gallery' | 'reviews' | 'messages';

export const MdWebsiteModule: React.FC = () => {
  const [tab, setTab] = useState<WebTab>('settings');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [settingsForm, setSettingsForm] = useState({
    hospitalNameBn: '',
    hospitalNameEn: '',
    addressBn: '',
    phone: '',
    whatsapp: '',
    email: '',
    emergencyBadgeBn: '',
    aboutBn: '',
  });
  const [newNotice, setNewNotice] = useState('');
  const [newService, setNewService] = useState({ titleBn: '', categoryBn: '', descriptionBn: '' });
  const [newSlider, setNewSlider] = useState({ titleBn: '', subtitleBn: '', speakerNameBn: '', speakerRoleBn: '', messageBn: '', imagePath: '/src/assets/images/reliance-hero-managing-director.png', sortOrder: '1' });
  const [newGallery, setNewGallery] = useState({ titleBn: '', categoryBn: 'অবকাঠামো', imagePath: '/src/assets/images/Hospital_photo1.jpg' });
  const [newReview, setNewReview] = useState({ patientName: '', treatmentDept: '', rating: '5', reviewText: '' });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await mdFetch('/api/md/website');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load website content');
      setData(json);
      if (json.settings) {
        setSettingsForm({
          hospitalNameBn: json.settings.hospitalNameBn || '',
          hospitalNameEn: json.settings.hospitalNameEn || '',
          addressBn: json.settings.addressBn || '',
          phone: json.settings.phone || '',
          whatsapp: json.settings.whatsapp || '',
          email: json.settings.email || '',
          emergencyBadgeBn: json.settings.emergencyBadgeBn || '',
          aboutBn: json.settings.aboutBn || '',
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Website module error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const flash = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3000);
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await mdFetch('/api/md/website/settings', { method: 'PUT', body: JSON.stringify(settingsForm) });
    if (res.ok) {
      flash('Website settings & contact info saved and published live!');
      load();
    }
  };

  const addNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await mdFetch('/api/md/website/notices', { method: 'POST', body: JSON.stringify({ noticeTextBn: newNotice }) });
    if (res.ok) {
      setNewNotice('');
      flash('Notice published to public ticker!');
      load();
    }
  };

  const addService = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await mdFetch('/api/md/website/services', { method: 'POST', body: JSON.stringify(newService) });
    if (res.ok) {
      setNewService({ titleBn: '', categoryBn: '', descriptionBn: '' });
      flash('Service added dynamically!');
      load();
    }
  };

  const addSlider = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await mdFetch('/api/md/website/sliders', { method: 'POST', body: JSON.stringify(newSlider) });
    if (res.ok) {
      setNewSlider({ titleBn: '', subtitleBn: '', speakerNameBn: '', speakerRoleBn: '', messageBn: '', imagePath: '/src/assets/images/reliance-hero-managing-director.png', sortOrder: '1' });
      flash('Homepage banner added!');
      load();
    }
  };

  const addGallery = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await mdFetch('/api/md/website/gallery', { method: 'POST', body: JSON.stringify(newGallery) });
    if (res.ok) {
      setNewGallery({ titleBn: '', categoryBn: 'অবকাঠামো', imagePath: '/src/assets/images/Hospital_photo1.jpg' });
      flash('Gallery photo added!');
      load();
    }
  };

  const addReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await mdFetch('/api/md/website/reviews', { method: 'POST', body: JSON.stringify(newReview) });
    if (res.ok) {
      setNewReview({ patientName: '', treatmentDept: '', rating: '5', reviewText: '' });
      flash('Patient review published!');
      load();
    }
  };

  const deleteItem = async (endpoint: string) => {
    const res = await mdFetch(endpoint, { method: 'DELETE' });
    if (res.ok) load();
  };

  if (loading) return <LoadingState label="Loading Website CMS..." />;
  if (error || !data) return <ErrorState message={error || 'Failed to load website CMS'} onRetry={load} />;

  return (
    <div className="space-y-5">
      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          {feedback}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 bg-white border border-slate-200 rounded-2xl p-3">
        {[
          { k: 'settings' as WebTab, l: 'Homepage & Contact Info', icon: Globe },
          { k: 'notices' as WebTab, l: `Notices & Announcements (${data.notices?.length || 0})`, icon: Bell },
          { k: 'banners' as WebTab, l: `Banners (${data.sliders?.length || 0})`, icon: ImageIcon },
          { k: 'services' as WebTab, l: `Services (${data.services?.length || 0})`, icon: Plus },
          { k: 'gallery' as WebTab, l: `Gallery (${data.gallery?.length || 0})`, icon: ImageIcon },
          { k: 'reviews' as WebTab, l: `Patient Reviews (${data.reviews?.length || 0})`, icon: Star },
          { k: 'messages' as WebTab, l: `Contact Messages (${data.messages?.length || 0})`, icon: MessageSquare },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.k}
              type="button"
              onClick={() => setTab(t.k)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                tab === t.k ? 'bg-[#0B2545] text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.l}</span>
            </button>
          );
        })}
      </div>

      {tab === 'settings' && (
        <SectionCard title="Homepage Content & Contact Information" subtitle="Changes update the live public website immediately">
          <form onSubmit={saveSettings} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Hospital Name (Bangla)</label>
              <input value={settingsForm.hospitalNameBn} onChange={(e) => setSettingsForm({ ...settingsForm, hospitalNameBn: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Hospital Name (English)</label>
              <input value={settingsForm.hospitalNameEn} onChange={(e) => setSettingsForm({ ...settingsForm, hospitalNameEn: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Hotline Phone</label>
              <input value={settingsForm.phone} onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">WhatsApp Number</label>
              <input value={settingsForm.whatsapp} onChange={(e) => setSettingsForm({ ...settingsForm, whatsapp: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Email</label>
              <input value={settingsForm.email} onChange={(e) => setSettingsForm({ ...settingsForm, email: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Emergency Badge Text</label>
              <input value={settingsForm.emergencyBadgeBn} onChange={(e) => setSettingsForm({ ...settingsForm, emergencyBadgeBn: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold mb-1">Hospital Address</label>
              <input value={settingsForm.addressBn} onChange={(e) => setSettingsForm({ ...settingsForm, addressBn: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold mb-1">About Us Content</label>
              <textarea rows={3} value={settingsForm.aboutBn} onChange={(e) => setSettingsForm({ ...settingsForm, aboutBn: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="md:col-span-2 flex justify-end">
              <button type="submit" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B2545] text-white text-xs font-semibold hover:bg-[#13315C] cursor-pointer">
                <Save className="w-4 h-4" /> Save & Publish Changes
              </button>
            </div>
          </form>
        </SectionCard>
      )}

      {tab === 'notices' && (
        <SectionCard title="Hospital Notices & Announcements" subtitle="Shown in the live scrolling notice bar on the public website">
          <form onSubmit={addNotice} className="flex gap-2 mb-4">
            <input required value={newNotice} onChange={(e) => setNewNotice(e.target.value)} placeholder="নতুন জরুরি নোটিশ লিখুন..." className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm" />
            <button type="submit" className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold cursor-pointer">Publish</button>
          </form>
          <div className="space-y-2">
            {data.notices.map((n: any) => (
              <div key={n.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 bg-slate-50">
                <span className="text-sm text-slate-800">{n.noticeTextBn}</span>
                <button type="button" onClick={() => deleteItem(`/api/md/website/notices/${n.id}`)} className="text-rose-600 p-1.5 hover:bg-rose-50 rounded-lg cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {tab === 'banners' && (
        <SectionCard title="Homepage Banners & Leadership Messages" subtitle="Manage hero carousel banners">
          <form onSubmit={addSlider} className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <input required placeholder="Speaker Name" value={newSlider.speakerNameBn} onChange={(e) => setNewSlider({ ...newSlider, speakerNameBn: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
            <input required placeholder="Role / Subtitle" value={newSlider.subtitleBn} onChange={(e) => setNewSlider({ ...newSlider, subtitleBn: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
            <input required placeholder="Image Path (e.g. /src/assets/images/...)" value={newSlider.imagePath} onChange={(e) => setNewSlider({ ...newSlider, imagePath: e.target.value })} className="sm:col-span-2 rounded-lg border px-3 py-2 text-sm" />
            <textarea required rows={2} placeholder="Message" value={newSlider.messageBn} onChange={(e) => setNewSlider({ ...newSlider, messageBn: e.target.value })} className="sm:col-span-2 rounded-lg border px-3 py-2 text-sm" />
            <div className="sm:col-span-2 flex justify-end">
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#0B2545] text-white text-xs font-semibold cursor-pointer">Add Banner</button>
            </div>
          </form>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.sliders.map((s: any) => (
              <div key={s.id} className="border border-slate-200 rounded-xl p-3 flex items-center gap-3">
                <img src={s.imagePath} alt={s.speakerNameBn} className="w-24 h-16 rounded-lg object-cover bg-slate-100 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-sm text-[#0B2545] truncate">{s.speakerNameBn}</div>
                  <div className="text-xs text-slate-500 truncate">{s.speakerRoleBn}</div>
                </div>
                <button type="button" onClick={() => deleteItem(`/api/md/website/sliders/${s.id}`)} className="text-rose-600 p-1.5 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {tab === 'services' && (
        <SectionCard title="Hospital Services" subtitle="Displayed on the Services page">
          <form onSubmit={addService} className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
            <input required placeholder="Service Title" value={newService.titleBn} onChange={(e) => setNewService({ ...newService, titleBn: e.target.value })} className="rounded-xl border px-3 py-2 text-sm" />
            <input required placeholder="Category" value={newService.categoryBn} onChange={(e) => setNewService({ ...newService, categoryBn: e.target.value })} className="rounded-xl border px-3 py-2 text-sm" />
            <button type="submit" className="rounded-xl bg-[#0B2545] text-white text-xs font-semibold px-4 py-2 cursor-pointer">Add Service</button>
            <textarea required rows={2} placeholder="Service Description" value={newService.descriptionBn} onChange={(e) => setNewService({ ...newService, descriptionBn: e.target.value })} className="sm:col-span-3 rounded-xl border px-3 py-2 text-sm" />
          </form>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.services.map((srv: any) => (
              <div key={srv.id} className="border border-slate-200 rounded-xl p-4 flex justify-between items-start gap-3">
                <div>
                  <div className="text-xs font-semibold text-teal-700">{srv.categoryBn}</div>
                  <h4 className="font-bold text-sm text-[#0B2545]">{srv.titleBn}</h4>
                  <p className="text-xs text-slate-600 mt-1">{srv.descriptionBn}</p>
                </div>
                <button type="button" onClick={() => deleteItem(`/api/md/website/services/${srv.id}`)} className="text-rose-600 p-1 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {tab === 'gallery' && (
        <SectionCard title="Hospital Photo Gallery" subtitle="Displayed on the Gallery page">
          <form onSubmit={addGallery} className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
            <input required placeholder="Photo Title" value={newGallery.titleBn} onChange={(e) => setNewGallery({ ...newGallery, titleBn: e.target.value })} className="rounded-xl border px-3 py-2 text-sm" />
            <input required placeholder="Category" value={newGallery.categoryBn} onChange={(e) => setNewGallery({ ...newGallery, categoryBn: e.target.value })} className="rounded-xl border px-3 py-2 text-sm" />
            <input required placeholder="Image URL" value={newGallery.imagePath} onChange={(e) => setNewGallery({ ...newGallery, imagePath: e.target.value })} className="rounded-xl border px-3 py-2 text-sm" />
            <button type="submit" className="sm:col-span-3 rounded-xl bg-[#0B2545] text-white text-xs font-semibold px-4 py-2 cursor-pointer">Add Gallery Photo</button>
          </form>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {data.gallery.map((g: any) => (
              <div key={g.id} className="border border-slate-200 rounded-xl overflow-hidden">
                <img src={g.imagePath} alt={g.titleBn} className="w-full h-36 object-cover bg-slate-100" />
                <div className="p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-teal-700 font-semibold">{g.categoryBn}</div>
                    <div className="text-xs font-bold text-[#0B2545]">{g.titleBn}</div>
                  </div>
                  <button type="button" onClick={() => deleteItem(`/api/md/website/gallery/${g.id}`)} className="text-rose-600 p-1 cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {tab === 'reviews' && (
        <SectionCard title="Patient Reviews & Testimonials" subtitle="Approved reviews appear dynamically on the public homepage">
          <form onSubmit={addReview} className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
            <input required placeholder="Patient Name" value={newReview.patientName} onChange={(e) => setNewReview({ ...newReview, patientName: e.target.value })} className="rounded-xl border px-3 py-2 text-sm" />
            <input required placeholder="Department / Treatment" value={newReview.treatmentDept} onChange={(e) => setNewReview({ ...newReview, treatmentDept: e.target.value })} className="rounded-xl border px-3 py-2 text-sm" />
            <select value={newReview.rating} onChange={(e) => setNewReview({ ...newReview, rating: e.target.value })} className="rounded-xl border px-3 py-2 text-sm">
              <option value="5">5 Stars</option>
              <option value="4">4 Stars</option>
              <option value="3">3 Stars</option>
            </select>
            <textarea required rows={2} placeholder="Review text" value={newReview.reviewText} onChange={(e) => setNewReview({ ...newReview, reviewText: e.target.value })} className="sm:col-span-3 rounded-xl border px-3 py-2 text-sm" />
            <button type="submit" className="sm:col-span-3 rounded-xl bg-[#0B2545] text-white text-xs font-semibold px-4 py-2 cursor-pointer">Publish Review</button>
          </form>
          <div className="space-y-3">
            {data.reviews.map((r: any) => (
              <div key={r.id} className="border border-slate-200 rounded-xl p-4 flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-[#0B2545]">{r.patientName}</span>
                    <span className="text-xs text-teal-700">· {r.treatmentDept}</span>
                    <span className="text-xs font-semibold text-amber-600">{'★'.repeat(r.rating)}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{r.reviewText}</p>
                </div>
                <button type="button" onClick={() => deleteItem(`/api/md/website/reviews/${r.id}`)} className="text-rose-600 p-1 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {tab === 'messages' && (
        <SectionCard title="Contact Inquiries" subtitle="Messages submitted via the Contact page">
          <div className="space-y-3">
            {data.messages.map((m: any) => (
              <div key={m.id} className="border border-slate-200 rounded-xl p-4 flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-[#0B2545]">{m.name}</span>
                    <span className="text-xs font-mono-tabular text-slate-500">{m.mobile}</span>
                    <StatusBadge status={m.isRead ? 'done' : 'pending'} label={m.isRead ? 'Read' : 'Unread'} />
                  </div>
                  <div className="text-xs font-semibold text-teal-700 mt-1">{m.subject}</div>
                  <p className="text-xs text-slate-600 mt-1">{m.message}</p>
                </div>
                {!m.isRead && (
                  <button
                    type="button"
                    onClick={async () => {
                      await mdFetch(`/api/md/website/messages/${m.id}/read`, { method: 'PUT' });
                      load();
                    }}
                    className="px-3 py-1 rounded-lg bg-teal-50 text-teal-700 text-xs font-semibold cursor-pointer"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            ))}
          </div>
        </SectionCard>
      )}
    </div>
  );
};
