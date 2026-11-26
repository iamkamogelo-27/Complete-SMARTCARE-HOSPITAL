import React, { useState, useRef, useLayoutEffect, useEffect } from 'react';
import Navbar from './components/Navbar';
import LandingPage from './components/LandingPage';
import SetupRequired from './components/SetupRequired';
import PatientAuth from './components/patient/PatientAuth';
import SymptomChecker from './components/patient/SymptomChecker';
import TriageResult from './components/patient/TriageResult';
import VisitHistory from './components/patient/VisitHistory';
import StaffLogin from './components/staff/StaffLogin';
import StaffDashboard from './components/staff/StaffDashboard';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { useSupabaseConnection } from './hooks/useSupabaseConnection';
import { getSessionPatient, logoutPatient } from './services/patientAuthService';
import { getSessionStaff, logoutStaff } from './services/staffAuthService';
import { getMyActiveVisit, mapQueueToTriageData, playCallCue, subscribeToMyVisit } from './services/visitService';

export default function App() {
  const [role, setRole] = useState(null);
  const [patientUser, setPatientUser] = useState(null);
  const [staffUser, setStaffUser] = useState(null);
  const [triageData, setTriageData] = useState(null);
  const [patientSection, setPatientSection] = useState('care');
  const [sessionReady, setSessionReady] = useState(!isSupabaseConfigured);
  const { connected, error, retry } = useSupabaseConnection();
  const chromeRef = useRef(null);
  const callCueRef = useRef('');

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setSessionReady(true);
      return undefined;
    }

    let cancelled = false;

    const restoreSession = async () => {
      try {
        const staff = await getSessionStaff();
        if (cancelled) return;
        if (staff) {
          setStaffUser(staff);
          setPatientUser(null);
          setRole('staff');
          setSessionReady(true);
          return;
        }

        const patient = await getSessionPatient();
        if (cancelled) return;
        if (patient) {
          setPatientUser(patient);
          setStaffUser(null);
          setRole('patient');
        }
      } catch (err) {
        console.error('Session restore failed:', err);
      } finally {
        if (!cancelled) setSessionReady(true);
      }
    };

    restoreSession();

    const { data: listener } = supabase.auth.onAuthStateChange(async (event) => {
      if (event === 'SIGNED_OUT') {
        setPatientUser(null);
        setStaffUser(null);
        setTriageData(null);
        setPatientSection('care');
      }
    });

    return () => {
      cancelled = true;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  useLayoutEffect(() => {
    if (!role || !chromeRef.current) return undefined;

    const root = document.documentElement;
    const syncChromeHeight = () => {
      const height = chromeRef.current?.getBoundingClientRect().height || 0;
      root.style.setProperty('--portal-chrome-h', `${Math.ceil(height)}px`);
    };

    syncChromeHeight();
    const observer = new ResizeObserver(syncChromeHeight);
    observer.observe(chromeRef.current);
    window.addEventListener('resize', syncChromeHeight);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', syncChromeHeight);
    };
  }, [role, patientUser, staffUser, triageData, patientSection]);

  useEffect(() => {
    if (!patientUser?.id) {
      callCueRef.current = '';
      if (document.title.startsWith('You are being called')) {
        document.title = 'SmartCare Hospital';
      }
      return undefined;
    }

    let cancelled = false;
    let unsub = () => {};

    const attach = async () => {
      let queueId = triageData?.queueId;
      if (!queueId) {
        try {
          const visit = await getMyActiveVisit(patientUser.id);
          if (cancelled) return;
          if (visit) {
            queueId = visit.id;
            setTriageData(mapQueueToTriageData(visit));
          }
        } catch (err) {
          console.error(err);
        }
      }
      if (!queueId || cancelled) return;

      unsub = subscribeToMyVisit(queueId, patientUser.id, (row) => {
        if (!row) return;
        setTriageData((prev) => {
          if (prev && prev.queueId !== row.id) return prev;
          if (!prev && !['waiting', 'called', 'in_consult'].includes(row.status)) return prev;
          return mapQueueToTriageData(row);
        });
      });
    };

    attach();
    return () => {
      cancelled = true;
      unsub();
    };
  }, [patientUser?.id, triageData?.queueId]);

  useEffect(() => {
    const status = triageData?.visitStatus || '';
    if (status === 'called' && callCueRef.current !== 'called') {
      playCallCue();
      document.title = 'You are being called · SmartCare';
    } else if (status !== 'called' && callCueRef.current === 'called') {
      document.title = 'SmartCare Hospital';
    }
    callCueRef.current = status;
  }, [triageData?.visitStatus]);

  const resetPatientFlow = () => {
    setTriageData(null);
    setPatientSection('care');
  };

  const handleChangeRole = async () => {
    try {
      if (patientUser) await logoutPatient();
      else if (staffUser) await logoutStaff();
      else if (supabase) await supabase.auth.signOut();
    } catch (err) {
      console.error(err);
    }
    setRole(null);
    setPatientUser(null);
    setStaffUser(null);
    setTriageData(null);
    setPatientSection('care');
  };

  const handlePatientAuth = (patient) => {
    setPatientUser(patient);
    setPatientSection('care');
  };

  const handlePatientLogout = async () => {
    try {
      await logoutPatient();
    } catch (err) {
      console.error(err);
    }
    setPatientUser(null);
    setTriageData(null);
    setPatientSection('care');
  };

  const handleStaffLogout = async () => {
    try {
      await logoutStaff();
    } catch (err) {
      console.error(err);
    }
    setStaffUser(null);
  };

  if (!isSupabaseConfigured) {
    return <SetupRequired />;
  }

  if (!sessionReady) {
    return (
      <div className="app-shell portal-shell">
        <main className="container portal-main">
          <div className="card panel connecting-panel">
            <div className="spinner" />
            <p>Restoring your secure session…</p>
          </div>
        </main>
      </div>
    );
  }

  if (!role) {
    return (
      <LandingPage
        onSelectRole={setRole}
        connected={connected}
      />
    );
  }

  const renderPatient = () => {
    if (!patientUser) {
      return <PatientAuth onAuthSuccess={handlePatientAuth} />;
    }
    if (patientSection === 'history') {
      return (
        <VisitHistory
          patient={patientUser}
          onBack={() => setPatientSection('care')}
        />
      );
    }
    if (!triageData) {
      return (
        <SymptomChecker
          patient={patientUser}
          onSymptomsSubmitted={(data) => {
            setTriageData(data);
            setPatientSection('care');
          }}
        />
      );
    }
    return (
      <TriageResult
        triageData={triageData}
        patient={patientUser}
        onReset={resetPatientFlow}
      />
    );
  };

  const renderStaff = () => {
    if (!staffUser) {
      return <StaffLogin onLoginSuccess={setStaffUser} />;
    }
    return <StaffDashboard staffUser={staffUser} />;
  };

  const isAuthScreen =
    (role === 'patient' && !patientUser) || (role === 'staff' && !staffUser);

  const visitStatus = triageData?.visitStatus;
  const beingCalled = visitStatus === 'called';

  const patientTitle = !patientUser
    ? 'Patient portal'
    : patientSection === 'history'
      ? 'Visit history'
      : beingCalled
        ? 'You are being called'
        : visitStatus === 'in_consult'
          ? 'Consultation in progress'
          : triageData
            ? 'Triage result'
            : 'Symptom assessment';

  const patientSubtitle = !patientUser
    ? 'Secure access for hospital visitors and registered patients.'
    : patientSection === 'history'
      ? 'Past visits, clinician reports, and any cancelled check-ins.'
      : beingCalled
        ? 'Please go to the consultation desk now. A clinician is ready for you.'
        : visitStatus === 'in_consult'
          ? 'Stay with your clinician. Your report will appear in History when they finish.'
          : triageData
            ? 'Your clinical priority, estimated wait, and live queue position.'
            : `Welcome, ${patientUser.name}. Tell us about your symptoms to join the care queue.`;

  const pageTitle =
    role === 'patient'
      ? patientTitle
      : staffUser
        ? 'Clinical dashboard'
        : 'Staff portal';

  const pageSubtitle =
    role === 'patient'
      ? patientSubtitle
      : staffUser
        ? `${staffUser.role === 'doctor' ? 'Dr. ' : ''}${staffUser.name} · ${staffUser.specialization || staffUser.role}`
        : 'Authorised clinical access to the live triage and queue console.';

  return (
    <div className="app-shell portal-shell">
      <div className="portal-chrome" ref={chromeRef}>
        <Navbar
          role={role}
          connected={connected}
          patientUser={patientUser}
          staffUser={staffUser}
          patientSection={patientSection}
          onOpenCare={() => setPatientSection('care')}
          onOpenHistory={() => setPatientSection('history')}
          onChangeRole={handleChangeRole}
          onPatientLogout={handlePatientLogout}
          onStaffLogout={handleStaffLogout}
        />

        <section className={`portal-banner ${role === 'staff' ? 'banner-staff' : 'banner-patient'}`}>
          <div className="portal-banner-inner">
            <p className="portal-kicker">
              {role === 'patient' ? 'Patient care pathway' : 'Clinical operations'}
            </p>
            <h1>{pageTitle}</h1>
            <p className="portal-banner-copy">{pageSubtitle}</p>
          </div>
        </section>

        {patientUser && patientSection === 'history' && beingCalled && (
          <div className="call-strip" role="status">
            <div>
              <strong>You are being called</strong>
              <span>
                {triageData.calledByName
                  ? `${triageData.calledByName} is ready for you.`
                  : 'Please go to the consultation desk now.'}
              </span>
            </div>
            <button type="button" className="btn primary compact" onClick={() => setPatientSection('care')}>
              Open Care
            </button>
          </div>
        )}
      </div>

      <main className={`container portal-main ${isAuthScreen ? 'auth-main' : ''}`}>
        {error && (
          <div className="alert alert-error">
            <span>{error}</span>
            <button type="button" className="alert-close" onClick={retry}>
              ×
            </button>
          </div>
        )}

        {!connected ? (
          <div className="card panel connecting-panel">
            <div className="spinner" />
            <p>Connecting securely to SmartCare…</p>
          </div>
        ) : role === 'patient' ? (
          renderPatient()
        ) : (
          renderStaff()
        )}
      </main>
    </div>
  );
}
