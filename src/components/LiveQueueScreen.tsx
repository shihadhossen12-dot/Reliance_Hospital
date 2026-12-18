import React, { useEffect, useState } from 'react';
import { RefreshCw, Tv, ArrowLeft, Maximize2 } from 'lucide-react';
import type { LiveQueueResponse } from '../types.ts';
import { formatBnDate, toBnDigits, toEnDigits } from '../utils/format.ts';

interface LiveQueueScreenProps {
  onBack: () => void;
}

export const LiveQueueScreen: React.FC<LiveQueueScreenProps> = ({ onBack }) => {
  const [queue, setQueue] = useState<LiveQueueResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [nowTime, setNowTime] = useState('');

  const fetchQueue = async () => {
    try {
      const res = await fetch('/api/public/queue');
      if (res.ok) {
        const data: LiveQueueResponse = await res.json();
        setQueue(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQueue();
    const poll = setInterval(fetchQueue, 5000);
    const clock = setInterval(() => {
      setNowTime(
        toEnDigits(new Intl.DateTimeFormat('bn-BD', {
          timeZone: 'Asia/Dhaka',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }).format(new Date())),
      );
    }, 1000);

    return () => {
      clearInterval(poll);
      clearInterval(clock);
    };
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      {/* TV Header */}
      <div className="bg-[#167786] px-6 py-4 flex flex-wrap items-center justify-between gap-4 border-b border-white/15">
        <div className="flex items-center gap-3">
          <Tv className="w-7 h-7 text-teal-100 shrink-0" />
          <div>
            <h1 className="text-xl sm:text-2xl font-bold leading-tight">
              রিলায়েন্স স্পেশালাইজড হাসপাতাল — লাইভ সিরিয়াল ডিসপ্লে
            </h1>
            <p className="text-xs sm:text-sm text-teal-100">
              {queue?.date ? formatBnDate(queue.date) : ''} · প্রতি ৫ সেকেন্ডে স্বয়ংক্রিয় আপডেট
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {nowTime && (
            <div className="px-4 py-2 rounded-lg bg-slate-950/30 font-mono-tabular text-base sm:text-lg font-bold">
              {nowTime}
            </div>
          )}
          <button
            type="button"
            onClick={fetchQueue}
            className="p-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
            title="রিফ্রেশ"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
            title="ফুলস্ক্রিন টিভি মোড"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900/60 hover:bg-slate-900 text-sm font-medium cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>ওয়েবসাইটে ফিরুন</span>
          </button>
        </div>
      </div>

      {/* TV Grid (Strictly NO phone numbers, addresses, or patient names) */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-6">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-52 rounded-2xl bg-slate-900 animate-pulse border border-slate-800" />
            ))}
          </div>
        ) : !queue || queue.doctors.length === 0 ? (
          <div className="text-center py-20 text-slate-400">আজ কোনো চেম্বার সক্রিয় নেই।</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {queue.doctors.map((doc) => (
              <div
                key={doc.doctorId}
                className={`rounded-2xl border p-6 flex flex-col justify-between gap-5 ${
                  doc.isServing
                    ? 'bg-slate-900 border-[#167786]'
                    : 'bg-slate-900/70 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-4">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-teal-300">{doc.departmentNameBn}</div>
                    <h2 className="text-lg font-bold text-white truncate mt-0.5">{doc.doctorNameBn}</h2>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-xl bg-[#167786]/20 border border-[#167786]/40 p-4 text-center">
                    <div className="text-xs text-teal-200 font-medium">বর্তমান সিরিয়াল</div>
                    <div className="text-4xl sm:text-5xl font-bold text-white font-mono-tabular mt-1">
                      {doc.currentSerial !== null ? toBnDigits(doc.currentSerial) : '—'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-800/70 border border-slate-700 p-4 text-center">
                    <div className="text-xs text-slate-300 font-medium">পরবর্তী সিরিয়াল</div>
                    <div className="text-4xl sm:text-5xl font-bold text-amber-300 font-mono-tabular mt-1">
                      {doc.nextSerial !== null ? toBnDigits(doc.nextSerial) : '—'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
                  <span>অপেক্ষমাণ: {toBnDigits(doc.waitingCount)} জন</span>
                  <span>সম্পন্ন: {toBnDigits(doc.doneCount)} জন</span>
                  <span>মোট: {toBnDigits(doc.totalCount)} জন</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
