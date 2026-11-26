import React, { useState } from 'react';
import { checkInOrRegister } from '../../services/patientService';
import {
  validatePatientCheckin,
  validateName,
  validateIdOrPassport,
  validatePhone,
  validateAge,
  validateEmail,
  hasErrors,
  sanitizePatientCheckin,
  applyFilter,
  blockNameKey,
  blockIdKey,
  blockPhoneKey,
  blockAgeKey,
  blockEmailKey
} from '../../utils/validation';
import Alert from '../Alert';

function FieldError({ message }) {
  return (
    <span className={`field-error ${message ? '' : 'is-empty'}`} aria-live="polite">
      {message || ''}
    </span>
  );
}

export default function PatientCheckin({ onCheckinComplete }) {
  const [formData, setFormData] = useState({
    name: '',
    idNumber: '',
    phone: '',
    age: '',
    email: ''
  });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [alert, setAlert] = useState({ message: '', type: '' });
  const [loading, setLoading] = useState(false);

  const validateField = (name, value) => {
    switch (name) {
      case 'name':
        return validateName(value);
      case 'idNumber':
        return validateIdOrPassport(value);
      case 'phone':
        return validatePhone(value);
      case 'age':
        return validateAge(value);
      case 'email':
        return validateEmail(value);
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
    return next;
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
    const nextErrors = validatePatientCheckin(formData);
    setErrors(nextErrors);
    setTouched({
      name: true,
      idNumber: true,
      phone: true,
      age: true,
      email: true
    });

    if (hasErrors(nextErrors)) {
      setAlert({ message: 'Please fix the highlighted fields before continuing.', type: 'error' });
      return;
    }

    setLoading(true);
    try {
      const sanitized = sanitizePatientCheckin(formData);
      const patient = await checkInOrRegister(sanitized);
      setAlert({
        message: `Welcome ${patient.name}. Continue to symptom assessment.`,
        type: 'success'
      });
      onCheckinComplete({
        ...patient,
        age: patient.age || sanitized.age,
        idNumber: patient.id_number || sanitized.idNumber
      });
    } catch (error) {
      console.error(error);
      const msg =
        error?.code === '23505'
          ? 'This phone number is already registered. Use the same number to check in.'
          : 'Check-in failed. Please try again.';
      setAlert({ message: msg, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card panel">
      <h2>Patient Check-in</h2>
      <p className="muted">Register or continue with your phone number.</p>
      <Alert
        message={alert.message}
        type={alert.type}
        onClose={() => setAlert({ message: '', type: '' })}
      />
      <form onSubmit={handleSubmit} className="form-stack" noValidate>
        <label className={errors.name && touched.name ? 'invalid' : ''}>
          Full name *
          <input
            name="name"
            value={formData.name}
            onChange={handleChange}
            onBlur={handleBlur}
            onKeyDown={blockNameKey}
            onPaste={(e) => handlePaste(e, 'name')}
            autoComplete="name"
            placeholder="e.g. Nomsa Dlamini"
            aria-invalid={Boolean(errors.name && touched.name)}
          />
          <FieldError message={touched.name ? errors.name : ''} />
        </label>

        <label className={errors.idNumber && touched.idNumber ? 'invalid' : ''}>
          ID / Passport *
          <input
            name="idNumber"
            value={formData.idNumber}
            onChange={handleChange}
            onBlur={handleBlur}
            onKeyDown={(e) => blockIdKey(e, formData.idNumber)}
            onPaste={(e) => handlePaste(e, 'idNumber')}
            inputMode={/^\d*$/.test(formData.idNumber) ? 'numeric' : 'text'}
            placeholder="13-digit SA ID or passport number"
            aria-invalid={Boolean(errors.idNumber && touched.idNumber)}
          />
          <FieldError message={touched.idNumber ? errors.idNumber : ''} />
        </label>

        <label className={errors.phone && touched.phone ? 'invalid' : ''}>
          Phone number *
          <input
            name="phone"
            type="tel"
            value={formData.phone}
            onChange={handleChange}
            onBlur={handleBlur}
            onKeyDown={(e) => blockPhoneKey(e, formData.phone)}
            onPaste={(e) => handlePaste(e, 'phone')}
            autoComplete="tel"
            placeholder="0712345678 or +27712345678"
            aria-invalid={Boolean(errors.phone && touched.phone)}
          />
          <FieldError message={touched.phone ? errors.phone : ''} />
        </label>

        <div className="form-row">
          <label className={errors.age && touched.age ? 'invalid' : ''}>
            <span className="field-caption">Age *</span>
            <input
              name="age"
              type="text"
              inputMode="numeric"
              value={formData.age}
              onChange={handleChange}
              onBlur={handleBlur}
              onKeyDown={(e) => blockAgeKey(e, formData.age)}
              onPaste={(e) => handlePaste(e, 'age')}
              placeholder="0–120"
              aria-invalid={Boolean(errors.age && touched.age)}
            />
            <FieldError message={touched.age ? errors.age : ''} />
          </label>

          <label className={errors.email && touched.email ? 'invalid' : ''}>
            <span className="field-caption">Email (optional)</span>
            <input
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              onBlur={handleBlur}
              onKeyDown={blockEmailKey}
              onPaste={(e) => handlePaste(e, 'email')}
              autoComplete="email"
              placeholder="you@email.com"
              aria-invalid={Boolean(errors.email && touched.email)}
            />
            <FieldError message={touched.email ? errors.email : ''} />
          </label>
        </div>

        <button type="submit" className="btn primary" disabled={loading}>
          {loading ? 'Processing…' : 'Continue to symptoms'}
        </button>
      </form>
    </div>
  );
}
