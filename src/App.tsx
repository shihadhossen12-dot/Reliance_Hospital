import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, authFetch, logOut } from './lib/firebase.ts';
import type { DbUser, PublicHomeData } from './types.ts';
import { HospitalHeader, type PublicPageKey } from './components/HospitalHeader.tsx';
import { HospitalFooter } from './components/HospitalFooter.tsx';
import { HomePage } from './components/HomePage.tsx';
import { PublicPages } from './components/PublicPages.tsx';
import { LiveQueueScreen } from './components/LiveQueueScreen.tsx';
import { LoginScreen } from './components/LoginScreen.tsx';
import { PortalShell } from './components/PortalShell.tsx';
import { sortDoctorsByPhoto } from './utils/doctor-directory.ts';
import { MdLoginScreen, type MdAccountProfile } from './components/md-admin/MdLoginScreen.tsx';
import { MdAdminShell } from './components/md-admin/MdAdminShell.tsx';
import { StaffPortalView } from './components/staff-portal/StaffPortalView.tsx';
import { DoctorPortalLoginPage } from './components/doctor-portal/DoctorPortalLoginPage.tsx';
import { DoctorPortalShell } from './components/doctor-portal/DoctorPortalShell.tsx';
import { getDoctorToken, getMdToken, mdFetch, setDoctorToken, setMdToken } from './lib/md-client.ts';

function getInitialPageFromPath(): PublicPageKey {
  const path = window.location.pathname.toLowerCase();
  if (path === '/admin' || path === '/md-admin') return 'md-admin';
  if (path === '/staff' || path === '/staff-portal') return 'staff-portal';
  if (path === '/doctor' || path === '/doctor-portal') return 'doctor-portal';
  return 'home';
}

export default function App() {
  const [activePage, setActivePage] = useState<PublicPageKey>(getInitialPageFromPath);
  const [homeData, setHomeData] = useState<PublicHomeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<DbUser | null>(null);
  const [mdAccount, setMdAccount] = useState<MdAccountProfile | null>(null);
  const [mdPermissions, setMdPermissions] = useState<string[]>([]);
  const [mdChecking, setMdChecking] = useState(false);
  const [doctorAuthToken, setDoctorAuthToken] = useState<string | null>(getDoctorToken);

  const fetchHome = async () => {
    try {
      setLoadError(null);
      const res = await fetch('/api/public/home');
      if (!res.headers.get('content-type')?.includes('application/json')) {
        throw new Error(
          `হোম ডাটা API থেকে JSON পাওয়া যায়নি (HTTP ${res.status})। ডোমেইনের API route ও Node সার্ভার যাচাই করুন।`,
        );
      }

      const payload: unknown = await res.json();
      if (!res.ok) {
        const apiError =
          typeof payload === 'object' &&
          payload !== null &&
          'error' in payload &&
          typeof payload.error === 'string'
            ? payload.error
            : null;
        throw new Error(apiError || `ডাটা লোড করা যায়নি (HTTP ${res.status})`);
      }
      const homePayload = payload as PublicHomeData;
      setHomeData({
        ...homePayload,
        doctors: sortDoctorsByPhoto(homePayload.doctors),
      });
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'সার্ভার ত্রুটি');
    } finally {
      setLoading(false);
    }
  };

  const syncUser = async () => {
    try {
      const res = await authFetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        setCurrentUser(data.user);
      }
    } catch (err) {
      console.error('Auth sync error:', err);
    }
  };

  const syncMdAccount = async () => {
    const token = getMdToken();
    if (!token) {
      setMdAccount(null);
      setMdPermissions([]);
      return;
    }
    setMdChecking(true);
    try {
      const res = await mdFetch('/api/md/auth/me');
      if (res.ok) {
        const data = await res.json();
        setMdAccount(data.account);
        setMdPermissions(data.permissions || []);
      } else {
        setMdToken(null);
        setMdAccount(null);
        setMdPermissions([]);
      }
    } catch {
      setMdAccount(null);
    } finally {
      setMdChecking(false);
    }
  };

  useEffect(() => {
    fetchHome();
    syncMdAccount();

    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        syncUser();
      } else {
        setCurrentUser(null);
      }
    });
    return () => unsub();
  }, []);

  const handleNavigate = (page: PublicPageKey) => {
    setActivePage(page);
    if (page !== 'portal' && page !== 'login' && page !== 'queue') {
      fetchHome();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignOut = async () => {
    await logOut();
    setCurrentUser(null);
    setActivePage('home');
  };

  if (activePage === 'queue') {
    return <LiveQueueScreen onBack={() => handleNavigate('home')} />;
  }

  if (activePage === 'doctor-portal') {
    if (!doctorAuthToken) {
      return (
        <DoctorPortalLoginPage
          onSuccess={() => setDoctorAuthToken(getDoctorToken())}
          onBack={() => handleNavigate('home')}
        />
      );
    }
    return (
      <DoctorPortalShell
        onExitToPublic={() => handleNavigate('home')}
        onSignOut={() => {
          setDoctorToken(null);
          setDoctorAuthToken(null);
        }}
      />
    );
  }

  if (activePage === 'md-admin') {
    if (mdChecking && !mdAccount) {
      return (
        <div className="min-h-screen bg-[#0B2545] flex items-center justify-center text-white text-sm">
          Verifying Managing Director Admin Session...
        </div>
      );
    }
    if (!mdAccount) {
      return (
        <MdLoginScreen
          onSuccess={(acct, perms) => {
            setMdAccount(acct);
            setMdPermissions(perms);
          }}
          onBack={() => handleNavigate('home')}
        />
      );
    }
    return (
      <MdAdminShell
        account={mdAccount}
        permissions={mdPermissions}
        onRefreshAccount={syncMdAccount}
        onExitToPublic={() => handleNavigate('home')}
        onSignOut={() => {
          setMdAccount(null);
          setMdPermissions([]);
          handleNavigate('home');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <HospitalHeader
        settings={homeData?.settings ?? null}
        notices={homeData?.notices ?? []}
        activePage={activePage}
        onNavigate={handleNavigate}
        currentUser={currentUser}
        onSignOut={handleSignOut}
      />

      <main className="flex-1 pb-20 md:pb-0">
        {loading ? (
          <div className="max-w-7xl mx-auto px-4 py-16 space-y-6">
            <div className="h-72 rounded-2xl bg-slate-200 animate-pulse" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-36 rounded-xl bg-slate-200 animate-pulse" />
              ))}
            </div>
          </div>
        ) : loadError || !homeData ? (
          <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
            <p className="text-rose-700 font-medium">{loadError || 'ডাটা পাওয়া যায়নি'}</p>
            <button
              type="button"
              onClick={fetchHome}
              className="px-4 py-2 rounded-lg bg-[#167786] text-white text-sm font-semibold cursor-pointer"
            >
              আবার চেষ্টা করুন
            </button>
          </div>
        ) : activePage === 'login' ? (
          <LoginScreen
            onNavigate={handleNavigate}
            onSuccess={async () => {
              await syncUser();
              handleNavigate('portal');
            }}
            onCancel={() => handleNavigate('home')}
          />
        ) : activePage === 'portal' ? (
          currentUser ? (
            <PortalShell user={currentUser} doctors={homeData.doctors} />
          ) : (
            <LoginScreen
              onNavigate={handleNavigate}
              onSuccess={async () => {
                await syncUser();
                handleNavigate('portal');
              }}
              onCancel={() => handleNavigate('home')}
            />
          )
        ) : activePage === 'staff-portal' ? (
          <StaffPortalView onBack={() => handleNavigate('home')} />
        ) : activePage === 'home' ? (
          <HomePage data={homeData} onNavigate={handleNavigate} />
        ) : (
          <PublicPages page={activePage} data={homeData} />
        )}
      </main>

      <HospitalFooter settings={homeData?.settings ?? null} onNavigate={handleNavigate} />
    </div>
  );
}
