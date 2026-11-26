import React, { useState } from 'react';
import { loginStaff } from '../../services/staffAuthService';
import {
  validateStaffLogin,
  validateRequiredEmail,
  validateStaffCode,
  validateLoginPassword,
  hasErrors,
  sanitizeStaffLogin,
  applyFilter,
  blockEmailKey,
  blockStaffCodeKey,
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

export default function StaffLogin({ onLoginSuccess }) {
  const [formData, setFormData] = useState({
    email: '',
    staffCode: '',
    password: ''
  });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [alert, setAlert] = useState({ message: '', type: '' });
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const validateField = (name, value) => {
    switch (name) {
      case 'email':
        return validateRequiredEmail(value);
      case 'staffCode':
        return validateStaffCode(value);
      case 'password':
        return validateLoginPassword(value);
      default:
        return '';
    }
  };

  const setField = (name, rawValue) => {
    const next = applyFilter(name, rawValue);
    setFormData((prev) => ({ ...prev, [name]: next }));
    if (touched[name]) {
      setErrors((prev) => ({ ...prev, [name]: validateField(name, next) }));
    }
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
    setErrors((prev) => ({ ...prev, [name]: validateField(name, value) }));
  };

  const handleChange = (e) => {
    setField(e.target.name, e.target.value);
  };

  const handlePaste = (e, field) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text');
    setField(field, `${formData[field]}${pasted}`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = validateStaffLogin(formData);
    setErrors(nextErrors);
    setTouched({ email: true, staffCode: true, password: true });

    if (hasErrors(nextErrors)) {
      setAlert({ message: 'Please fix the highlighted fields before signing in.', type: 'error' });
      return;
    }

    setLoading(true);
    try {
      const sanitized = sanitizeStaffLogin(formData);
      const result = await loginStaff(sanitized);

      if (!result.success) {
        setAlert({ message: result.error, type: 'error' });
        return;
      }

      setAlert({ message: `Welcome, ${result.staff.name}.`, type: 'success' });
      onLoginSuccess(result.staff);
    } catch (error) {
      console.error(error);
      const missingColumn =
        error?.message?.includes('password_hash') ||
        error?.message?.includes('staff_code') ||
        error?.code === 'PGRST204';
      setAlert({
        message: missingColumn
          ? 'Staff Auth is not set up yet. Run supabase/schema.sql then supabase/security_hardening.sql in Supabase SQL Editor.'
          : 'Sign-in failed. Please try again.',
        type: 'error'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-layout">
      <aside className="auth-aside auth-aside-staff">
        <div className="auth-aside-content">
          <p className="auth-aside-kicker">Clinical access</p>
          <h2>Live triage control for the care floor.</h2>
          <p>
            Sign in with your hospital credentials to manage the queue, review urgency, and
            see who is available on duty.
          </p>
          <ul className="auth-aside-list">
            <li>Realtime patient queue</li>
            <li>Urgency-ranked call order</li>
            <li>On-duty clinician status</li>
          </ul>
        </div>
      </aside>

      <div className="card panel auth-panel auth-form-card">
        <h2>Staff sign in</h2>
        <p className="muted">
          Authorised clinical staff only. Accounts are issued by hospital administration.
        </p>

        <Alert
          message={alert.message}
          type={alert.type}
          onClose={() => setAlert({ message: '', type: '' })}
        />

        <form onSubmit={handleSubmit} className="form-stack" noValidate>
          <label className={errors.email && touched.email ? 'invalid' : ''}>
            Work email *
            <input
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              onBlur={handleBlur}
              onKeyDown={blockEmailKey}
              onPaste={(e) => handlePaste(e, 'email')}
              autoComplete="username"
              placeholder="sarah.johnson@smartcare.co.za"
              aria-invalid={Boolean(errors.email && touched.email)}
            />
            <small className="field-hint">
              Use your hospital work email (e.g. name@smartcare.co.za).
            </small>
            <FieldError message={touched.email ? errors.email : ''} />
          </label>

          <label className={errors.staffCode && touched.staffCode ? 'invalid' : ''}>
            Staff code *
            <input
              name="staffCode"
              value={formData.staffCode}
              onChange={handleChange}
              onBlur={handleBlur}
              onKeyDown={blockStaffCodeKey}
              onPaste={(e) => handlePaste(e, 'staffCode')}
              autoComplete="off"
              placeholder="SC-DOC-001"
              aria-invalid={Boolean(errors.staffCode && touched.staffCode)}
            />
            <small className="field-hint">
              Format: SC-DOC-001 (doctors) or SC-NUR-001 (nurses).
            </small>
            <FieldError message={touched.staffCode ? errors.staffCode : ''} />
          </label>

          <label className={errors.password && touched.password ? 'invalid' : ''}>
            Password *
            <div className="password-input-wrap">
              <input
                name="password"
                type={showPassword ? 'text' : 'password'}
                value={formData.password}
                onChange={handleChange}
                onBlur={handleBlur}
                onKeyDown={blockPasswordKey}
                onPaste={(e) => handlePaste(e, 'password')}
                autoComplete="current-password"
                placeholder="Enter your staff password"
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

          <button type="submit" className="btn primary" disabled={loading}>
            {loading ? 'Signing in…' : 'Sign in to dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
}
