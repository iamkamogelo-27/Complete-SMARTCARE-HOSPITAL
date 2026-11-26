import React, { useEffect, useMemo, useState } from 'react';
import {
  loginPatient,
  signupPatient,
  requestPatientPasswordReset,
  updatePatientPassword
} from '../../services/patientAuthService';
import { supabase } from '../../lib/supabase';
import {
  validatePatientLogin,
  validatePatientSignup,
  validateForgotPassword,
  validatePasswordReset,
  validateFirstNames,
  validateSurname,
  validateIdOrPassport,
  validatePhone,
  validateDateOfBirth,
  validateRequiredEmail,
  validatePassword,
  validateLoginPassword,
  validateConfirmPassword,
  hasErrors,
  normalizePhone,
  sanitizePatientLogin,
  sanitizePatientSignup,
  applyFilter,
  getPasswordChecks,
  parseBirthFromSAID,
  isSouthAfricanIdNumber,
  blockNameKey,
  blockIdKey,
  blockPhoneKey,
  blockEmailKey,
  blockPasswordKey
} from '../../utils/validation';
import Alert from '../Alert';

function FieldError({ message }) {
  return (
    <span className={`field-error ${message ? '' : 'is-empty'}`} aria-live="polite">
      {message || ''}
    </span>
  );
}

function EyeIcon({ open }) {
  if (open) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.75" />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3 3l18 18M10.58 10.58A2 2 0 0 0 12 14a2 2 0 0 0 1.42-3.42M9.88 5.09A10.94 10.94 0 0 1 12 5c6.5 0 10 7 10 7a17.8 17.8 0 0 1-4.12 4.73M6.12 6.12A17.8 17.8 0 0 0 2 12s3.5 7 10 7a10.94 10.94 0 0 0 4.91-1.12"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PasswordInput({
  name,
  value,
  show,
  onToggle,
  onChange,
  onFocus,
  onBlur,
  onPaste,
  autoComplete,
  placeholder,
  invalid,
  label
}) {
  return (
    <label className={invalid ? 'invalid' : ''}>
      {label}
      <div className="password-input-wrap">
        <input
          name={name}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          onFocus={onFocus}
          onBlur={onBlur}
          onKeyDown={blockPasswordKey}
          onPaste={onPaste}
          autoComplete={autoComplete}
          placeholder={placeholder}
          aria-invalid={invalid}
        />
        <button
          type="button"
          className="password-eye"
          onClick={onToggle}
          aria-label={show ? 'Hide password' : 'Show password'}
          tabIndex={-1}
        >
          <EyeIcon open={show} />
        </button>
      </div>
    </label>
  );
}

function PasswordChecklist({ password, visible }) {
  if (!visible) return null;
  const checks = getPasswordChecks(password);
  const metCount = checks.filter((c) => c.met).length;

  return (
    <div className="password-checklist" aria-live="polite">
      <div className="password-checklist-head">
        <span>Password requirements</span>
        <span className="password-checklist-count">
          {metCount}/{checks.length}
        </span>
      </div>
      <ul>
        {checks.map((rule) => (
          <li key={rule.id} className={rule.met ? 'met' : ''}>
            <span className="check-icon" aria-hidden="true">
              {rule.met ? '✓' : '○'}
            </span>
            {rule.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

const LOGIN_INIT = { email: '', password: '' };
const SIGNUP_INIT = {
  firstNames: '',
  surname: '',
  idNumber: '',
  phone: '',
  dateOfBirth: '',
  email: '',
  password: '',
  confirmPassword: ''
};
const RESET_INIT = { password: '', confirmPassword: '' };

function clearRecoveryHash() {
  if (window.location.hash && window.location.hash.includes('type=recovery')) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }
}

export default function PatientAuth({ onAuthSuccess }) {
  const [tab, setTab] = useState('login');
  const [loginData, setLoginData] = useState(LOGIN_INIT);
  const [signupData, setSignupData] = useState(SIGNUP_INIT);
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetData, setResetData] = useState(RESET_INIT);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [alert, setAlert] = useState({ message: '', type: '' });
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);

  const isLogin = tab === 'login';
  const isSignup = tab === 'signup';
  const isForgot = tab === 'forgot';
  const isReset = tab === 'reset';

  const idDemographics = useMemo(() => {
    if (!isSignup) return null;
    if (!isSouthAfricanIdNumber(signupData.idNumber)) return null;
    if (validateIdOrPassport(signupData.idNumber)) return null;
    return parseBirthFromSAID(signupData.idNumber);
  }, [isSignup, signupData.idNumber]);

  const needsPassportDob = isSignup && signupData.idNumber && !isSouthAfricanIdNumber(signupData.idNumber);

  useEffect(() => {
    if (!supabase) return undefined;

    const hash = window.location.hash || '';
    if (hash.includes('type=recovery')) {
      setTab('reset');
      setAlert({
        message: 'Choose a new password for your patient account.',
        type: 'success'
      });
    }

    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setTab('reset');
        setAlert({
          message: 'Choose a new password for your patient account.',
          type: 'success'
        });
      }
    });

    return () => data?.subscription?.unsubscribe();
  }, []);

  const activeFormValue = (name) => {
    if (isLogin) return loginData[name];
    if (isSignup) return signupData[name];
    if (isForgot) return name === 'email' ? forgotEmail : '';
    if (isReset) return resetData[name];
    return '';
  };

  const validateField = (name, value) => {
    if (isLogin) {
      if (name === 'email') return validateRequiredEmail(value);
      if (name === 'password') return validateLoginPassword(value);
      return '';
    }
    if (isForgot) {
      if (name === 'email') return validateRequiredEmail(value);
      return '';
    }
    if (isReset) {
      if (name === 'password') return validatePassword(value);
      if (name === 'confirmPassword') {
        return validateConfirmPassword(resetData.password, value);
      }
      return '';
    }
    switch (name) {
      case 'firstNames':
        return validateFirstNames(value);
      case 'surname':
        return validateSurname(value);
      case 'idNumber':
        return validateIdOrPassport(value);
      case 'phone':
        return validatePhone(value);
      case 'dateOfBirth':
        if (isSouthAfricanIdNumber(signupData.idNumber)) return '';
        return validateDateOfBirth(value);
      case 'email':
        return validateRequiredEmail(value);
      case 'password':
        return validatePassword(value);
      case 'confirmPassword':
        return validateConfirmPassword(signupData.password, value);
      default:
        return '';
    }
  };

  const setField = (name, rawValue) => {
    const next = name === 'dateOfBirth' ? rawValue : applyFilter(name, rawValue);

    if (isLogin) {
      setLoginData((prev) => ({ ...prev, [name]: next }));
    } else if (isForgot) {
      if (name === 'email') setForgotEmail(applyFilter('email', rawValue));
    } else if (isReset) {
      setResetData((prev) => {
        const updated = { ...prev, [name]: applyFilter(name, rawValue) };
        if (name === 'password' && touched.confirmPassword) {
          setErrors((e) => ({
            ...e,
            confirmPassword: validateConfirmPassword(updated.password, updated.confirmPassword)
          }));
        }
        return updated;
      });
    } else {
      setSignupData((prev) => {
        const updated = { ...prev, [name]: next };
        if (name === 'password' && touched.confirmPassword) {
          setErrors((e) => ({
            ...e,
            confirmPassword: validateConfirmPassword(next, updated.confirmPassword)
          }));
        }
        if (name === 'idNumber' && isSouthAfricanIdNumber(next)) {
          updated.dateOfBirth = '';
        }
        return updated;
      });
    }

    if (touched[name]) {
      setErrors((prev) => ({ ...prev, [name]: validateField(name, next) }));
    }
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    if (name === 'phone' && normalizePhone(value) === '+27') {
      setField('phone', '');
    }
    setTouched((prev) => ({ ...prev, [name]: true }));
    setErrors((prev) => ({ ...prev, [name]: validateField(name, value) }));
  };

  const handleChange = (e) => {
    setField(e.target.name, e.target.value);
  };

  const handlePaste = (e, field) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text');
    setField(field, `${activeFormValue(field) || ''}${pasted}`);
  };

  const switchTab = (nextTab) => {
    setTab(nextTab);
    setErrors({});
    setTouched({});
    setAlert({ message: '', type: '' });
    setShowPassword(false);
    setShowConfirm(false);
    setPasswordFocused(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isForgot) {
      const nextErrors = validateForgotPassword({ email: forgotEmail });
      setErrors(nextErrors);
      setTouched({ email: true });
      if (hasErrors(nextErrors)) {
        setAlert({ message: 'Enter the email linked to your patient account.', type: 'error' });
        return;
      }
      setLoading(true);
      try {
        const result = await requestPatientPasswordReset(forgotEmail);
        if (!result.success) {
          setAlert({ message: result.error, type: 'error' });
          return;
        }
        setAlert({ message: result.message, type: 'success' });
      } catch (error) {
        console.error(error);
        setAlert({ message: 'Could not send reset email. Please try again.', type: 'error' });
      } finally {
        setLoading(false);
      }
      return;
    }

    if (isReset) {
      const nextErrors = validatePasswordReset(resetData);
      setErrors(nextErrors);
      setTouched({ password: true, confirmPassword: true });
      if (hasErrors(nextErrors)) {
        setAlert({ message: 'Please fix the highlighted fields before saving.', type: 'error' });
        return;
      }
      setLoading(true);
      try {
        const result = await updatePatientPassword(resetData.password);
        if (!result.success) {
          setAlert({ message: result.error, type: 'error' });
          return;
        }
        clearRecoveryHash();
        setResetData(RESET_INIT);
        setErrors({});
        setTouched({});
        setShowPassword(false);
        setShowConfirm(false);
        setTab('login');
        setAlert({ message: result.message, type: 'success' });
      } catch (error) {
        console.error(error);
        setAlert({ message: 'Could not update password. Open the reset link again.', type: 'error' });
      } finally {
        setLoading(false);
      }
      return;
    }

    const nextErrors = isLogin
      ? validatePatientLogin(loginData)
      : validatePatientSignup(signupData);

    setErrors(nextErrors);
    const allFields = isLogin
      ? { email: true, password: true }
      : {
          firstNames: true,
          surname: true,
          idNumber: true,
          phone: true,
          dateOfBirth: true,
          email: true,
          password: true,
          confirmPassword: true
        };
    setTouched(allFields);

    if (hasErrors(nextErrors)) {
      setAlert({
        message: isLogin
          ? 'Please fix the highlighted fields before signing in.'
          : 'Please fix the highlighted fields before creating your account.',
        type: 'error'
      });
      return;
    }

    setLoading(true);
    try {
      const result = isLogin
        ? await loginPatient(sanitizePatientLogin(loginData))
        : await signupPatient(sanitizePatientSignup(signupData));

      if (!result.success) {
        setAlert({ message: result.error, type: 'error' });
        return;
      }

      setAlert({
        message: `Welcome, ${result.patient.name}.`,
        type: 'success'
      });
      onAuthSuccess(result.patient);
    } catch (error) {
      console.error(error);
      const missingColumn =
        error?.message?.includes('auth_user_id') ||
        error?.message?.includes('password_hash') ||
        error?.code === 'PGRST204';
      setAlert({
        message: missingColumn
          ? 'Database security is not set up yet. Run supabase/schema.sql then supabase/security_hardening.sql in Supabase SQL Editor.'
          : isLogin
            ? 'Sign-in failed. Please try again.'
            : 'Sign-up failed. Please try again.',
        type: 'error'
      });
    } finally {
      setLoading(false);
    }
  };

  const heading = isForgot
    ? 'Reset password'
    : isReset
      ? 'Choose a new password'
      : isLogin
        ? 'Sign in'
        : 'Create account';

  const subtitle = isForgot
    ? 'We will email you a secure link to reset your patient password.'
    : isReset
      ? 'Enter a strong new password for your SmartCare patient account.'
      : isLogin
        ? 'Use your registered email and password.'
        : 'Register once to use the SmartCare patient portal.';

  const submitLabel = loading
    ? isForgot
      ? 'Sending link…'
      : isReset
        ? 'Saving…'
        : isLogin
          ? 'Signing in…'
          : 'Creating account…'
    : isForgot
      ? 'Send reset link'
      : isReset
        ? 'Save new password'
        : isLogin
          ? 'Sign in to portal'
          : 'Create account';

  return (
    <div className="auth-layout">
      <aside className="auth-aside auth-aside-patient">
        <div className="auth-aside-content">
          <p className="auth-aside-kicker">Patient access</p>
          <h2>Care that starts before you reach the ward.</h2>
          <p>
            Sign in securely, complete your symptom assessment, and receive a clear triage
            priority with live queue updates.
          </p>
          <ul className="auth-aside-list">
            <li>Fast digital check-in</li>
            <li>AI-assisted urgency scoring</li>
            <li>Live wait-time visibility</li>
          </ul>
        </div>
      </aside>

      <div className="card panel auth-panel auth-form-card">
        <h2>{heading}</h2>
        <p className="muted">{subtitle}</p>

        {!isForgot && !isReset && (
          <div className="auth-tabs">
            <button
              type="button"
              className={`auth-tab ${isLogin ? 'active' : ''}`}
              onClick={() => switchTab('login')}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`auth-tab ${isSignup ? 'active' : ''}`}
              onClick={() => switchTab('signup')}
            >
              Sign Up
            </button>
          </div>
        )}

        <Alert
          message={alert.message}
          type={alert.type}
          onClose={() => setAlert({ message: '', type: '' })}
        />

        <form onSubmit={handleSubmit} className="form-stack" noValidate>
          {isForgot && (
            <>
              <label className={errors.email && touched.email ? 'invalid' : ''}>
                Email *
                <input
                  name="email"
                  type="email"
                  value={forgotEmail}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  onKeyDown={blockEmailKey}
                  onPaste={(e) => handlePaste(e, 'email')}
                  autoComplete="email"
                  placeholder="name@gmail.com"
                  aria-invalid={Boolean(errors.email && touched.email)}
                />
                <FieldError message={touched.email ? errors.email : ''} />
              </label>
              <button type="submit" className="btn primary" disabled={loading}>
                {submitLabel}
              </button>
              <button type="button" className="btn secondary" onClick={() => switchTab('login')}>
                Back to sign in
              </button>
            </>
          )}

          {isReset && (
            <>
              <div className={errors.password && touched.password ? 'invalid-block' : ''}>
                <PasswordInput
                  label="New password *"
                  name="password"
                  value={resetData.password}
                  show={showPassword}
                  onToggle={() => setShowPassword((v) => !v)}
                  onChange={handleChange}
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={(e) => {
                    setPasswordFocused(false);
                    handleBlur(e);
                  }}
                  onPaste={(e) => handlePaste(e, 'password')}
                  autoComplete="new-password"
                  placeholder="Create a strong password"
                  invalid={Boolean(errors.password && touched.password)}
                />
                <PasswordChecklist
                  password={resetData.password}
                  visible={passwordFocused || resetData.password.length > 0}
                />
                <FieldError message={touched.password ? errors.password : ''} />
              </div>

              <div className={errors.confirmPassword && touched.confirmPassword ? 'invalid-block' : ''}>
                <PasswordInput
                  label="Confirm new password *"
                  name="confirmPassword"
                  value={resetData.confirmPassword}
                  show={showConfirm}
                  onToggle={() => setShowConfirm((v) => !v)}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  onPaste={(e) => handlePaste(e, 'confirmPassword')}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  invalid={Boolean(errors.confirmPassword && touched.confirmPassword)}
                />
                <FieldError message={touched.confirmPassword ? errors.confirmPassword : ''} />
              </div>

              <button type="submit" className="btn primary" disabled={loading}>
                {submitLabel}
              </button>
            </>
          )}

          {isLogin && (
            <>
              <label className={errors.email && touched.email ? 'invalid' : ''}>
                Email *
                <input
                  name="email"
                  type="email"
                  value={loginData.email}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  onKeyDown={blockEmailKey}
                  onPaste={(e) => handlePaste(e, 'email')}
                  autoComplete="email"
                  placeholder="name@gmail.com"
                  aria-invalid={Boolean(errors.email && touched.email)}
                />
                <FieldError message={touched.email ? errors.email : ''} />
              </label>

              <label className={errors.password && touched.password ? 'invalid' : ''}>
                Password *
                <div className="password-input-wrap">
                  <input
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    value={loginData.password}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    onKeyDown={blockPasswordKey}
                    onPaste={(e) => handlePaste(e, 'password')}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    aria-invalid={Boolean(errors.password && touched.password)}
                  />
                  <button
                    type="button"
                    className="password-eye"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    tabIndex={-1}
                  >
                    <EyeIcon open={showPassword} />
                  </button>
                </div>
                <FieldError message={touched.password ? errors.password : ''} />
              </label>

              <div className="auth-inline-actions">
                <button
                  type="button"
                  className="auth-text-link"
                  onClick={() => {
                    setForgotEmail(loginData.email || '');
                    switchTab('forgot');
                  }}
                >
                  Forgot password?
                </button>
              </div>

              <button type="submit" className="btn primary" disabled={loading}>
                {submitLabel}
              </button>
            </>
          )}

          {isSignup && (
            <>
              <div className="form-row">
                <label className={errors.firstNames && touched.firstNames ? 'invalid' : ''}>
                  <span className="field-caption">First name(s) *</span>
                  <input
                    name="firstNames"
                    value={signupData.firstNames}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    onKeyDown={blockNameKey}
                    onPaste={(e) => handlePaste(e, 'firstNames')}
                    autoComplete="given-name"
                    placeholder="e.g. Nomsa"
                    aria-invalid={Boolean(errors.firstNames && touched.firstNames)}
                  />
                  <FieldError message={touched.firstNames ? errors.firstNames : ''} />
                </label>

                <label className={errors.surname && touched.surname ? 'invalid' : ''}>
                  <span className="field-caption">Surname *</span>
                  <input
                    name="surname"
                    value={signupData.surname}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    onKeyDown={blockNameKey}
                    onPaste={(e) => handlePaste(e, 'surname')}
                    autoComplete="family-name"
                    placeholder="e.g. Dlamini"
                    aria-invalid={Boolean(errors.surname && touched.surname)}
                  />
                  <FieldError message={touched.surname ? errors.surname : ''} />
                </label>
              </div>

              <label className={errors.idNumber && touched.idNumber ? 'invalid' : ''}>
                ID / Passport *
                <input
                  name="idNumber"
                  value={signupData.idNumber}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  onKeyDown={(e) => blockIdKey(e, signupData.idNumber)}
                  onPaste={(e) => handlePaste(e, 'idNumber')}
                  placeholder="13-digit SA ID or passport number"
                  aria-invalid={Boolean(errors.idNumber && touched.idNumber)}
                />
                <FieldError message={touched.idNumber ? errors.idNumber : ''} />
              </label>

              {idDemographics && (
                <div className="id-demographics" aria-live="polite">
                  <div>
                    <span className="id-demographics-label">Date of birth</span>
                    <strong>{idDemographics.label}</strong>
                  </div>
                  <div>
                    <span className="id-demographics-label">Age</span>
                    <strong>{idDemographics.age} years</strong>
                  </div>
                  <p className="muted small">Read automatically from your South African ID.</p>
                </div>
              )}

              {needsPassportDob && (
                <label className={errors.dateOfBirth && touched.dateOfBirth ? 'invalid' : ''}>
                  Date of birth *
                  <input
                    name="dateOfBirth"
                    type="date"
                    value={signupData.dateOfBirth}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    max={new Date().toISOString().slice(0, 10)}
                    aria-invalid={Boolean(errors.dateOfBirth && touched.dateOfBirth)}
                  />
                  <small className="field-hint">
                    Passport numbers do not include birth date — please enter it once.
                  </small>
                  <FieldError message={touched.dateOfBirth ? errors.dateOfBirth : ''} />
                </label>
              )}

              <label className={errors.phone && touched.phone ? 'invalid' : ''}>
                Phone number *
                <input
                  name="phone"
                  type="tel"
                  value={signupData.phone}
                  onChange={handleChange}
                  onFocus={() => {
                    if (!signupData.phone) setField('phone', '+27 ');
                  }}
                  onBlur={handleBlur}
                  onKeyDown={(e) => blockPhoneKey(e, signupData.phone)}
                  onPaste={(e) => handlePaste(e, 'phone')}
                  autoComplete="tel"
                  placeholder="+27 71 234 5678"
                  aria-invalid={Boolean(errors.phone && touched.phone)}
                />
                <FieldError message={touched.phone ? errors.phone : ''} />
              </label>

              <label className={errors.email && touched.email ? 'invalid' : ''}>
                Email *
                <input
                  name="email"
                  type="email"
                  value={signupData.email}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  onKeyDown={blockEmailKey}
                  onPaste={(e) => handlePaste(e, 'email')}
                  autoComplete="email"
                  placeholder="name@gmail.com"
                  aria-invalid={Boolean(errors.email && touched.email)}
                />
                <small className="field-hint">
                  Use a real address from providers like Gmail, Outlook, Yahoo, or iCloud.
                </small>
                <FieldError message={touched.email ? errors.email : ''} />
              </label>

              <div className={errors.password && touched.password ? 'invalid-block' : ''}>
                <PasswordInput
                  label="Password *"
                  name="password"
                  value={signupData.password}
                  show={showPassword}
                  onToggle={() => setShowPassword((v) => !v)}
                  onChange={handleChange}
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={(e) => {
                    setPasswordFocused(false);
                    handleBlur(e);
                  }}
                  onPaste={(e) => handlePaste(e, 'password')}
                  autoComplete="new-password"
                  placeholder="Create a strong password"
                  invalid={Boolean(errors.password && touched.password)}
                />
                <PasswordChecklist
                  password={signupData.password}
                  visible={passwordFocused || signupData.password.length > 0}
                />
                <FieldError message={touched.password ? errors.password : ''} />
              </div>

              <div className={errors.confirmPassword && touched.confirmPassword ? 'invalid-block' : ''}>
                <PasswordInput
                  label="Confirm password *"
                  name="confirmPassword"
                  value={signupData.confirmPassword}
                  show={showConfirm}
                  onToggle={() => setShowConfirm((v) => !v)}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  onPaste={(e) => handlePaste(e, 'confirmPassword')}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  invalid={Boolean(errors.confirmPassword && touched.confirmPassword)}
                />
                {signupData.confirmPassword && (
                  <small
                    className={`field-hint ${
                      signupData.password === signupData.confirmPassword ? 'hint-ok' : 'hint-warn'
                    }`}
                  >
                    {signupData.password === signupData.confirmPassword
                      ? '✓ Passwords match'
                      : 'Passwords do not match yet'}
                  </small>
                )}
                <FieldError message={touched.confirmPassword ? errors.confirmPassword : ''} />
              </div>

              <button type="submit" className="btn primary" disabled={loading}>
                {submitLabel}
              </button>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
