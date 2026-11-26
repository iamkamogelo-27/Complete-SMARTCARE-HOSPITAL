import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SYMPTOMS, SYMPTOM_DETAILS } from '../../utils/constants';
import { assessTriage } from '../../utils/triage';
import { addToQueue } from '../../services/queueService';
import {
  validateSymptomForm,
  validateSymptom,
  validateDuration,
  validateChronicConditions,
  validateDetails,
  validateOtherSymptom,
  validateDetailOption,
  hasErrors,
  applyFilter,
  blockChronicKey
} from '../../utils/validation';
import Alert from '../Alert';

const SYMPTOM_IDS = SYMPTOMS.map((s) => s.id);

const URGENCY_HINT = {
  critical: 'Priority',
  moderate: 'Standard',
  low: 'Routine'
};

function getSeverityColor(level) {
  const t = (Number(level) - 1) / 9;
  const hue = 142 * (1 - Math.min(1, Math.max(0, t)));
  return `hsl(${hue}, 78%, 42%)`;
}

function FieldError({ message }) {
  return (
    <span className={`field-error ${message ? '' : 'is-empty'}`} aria-live="polite">
      {message || ''}
    </span>
  );
}

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function SearchSelect({
  id,
  value,
  options,
  placeholder,
  invalid,
  onChange,
  getHint
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef(null);
  const searchRef = useRef(null);
  const selected = options.find((opt) => opt.id === value);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => {
      const hint = getHint ? getHint(opt) : '';
      return `${opt.label} ${hint}`.toLowerCase().includes(q);
    });
  }, [options, query, getHint]);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  useEffect(() => {
    if (open) {
      setQuery('');
      requestAnimationFrame(() => searchRef.current?.focus());
    }
  }, [open]);

  return (
    <div className={`search-select ${open ? 'is-open' : ''} ${invalid ? 'is-invalid' : ''}`} ref={wrapRef}>
      <button
        id={id}
        type="button"
        className="search-select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={invalid}
        onClick={() => setOpen((v) => !v)}
      >
        {selected ? (
          <span className="search-select-value">
            <span>{selected.label}</span>
            {getHint ? (
              <span className={`search-select-chip hint-${selected.severity || 'low'}`}>
                {getHint(selected)}
              </span>
            ) : null}
          </span>
        ) : (
          <span className="search-select-placeholder">{placeholder}</span>
        )}
        <span className="search-select-caret" aria-hidden="true" />
      </button>

      {open && (
        <div className="search-select-panel" role="listbox">
          <input
            ref={searchRef}
            className="search-select-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search symptoms…"
            aria-label="Search symptoms"
          />
          <div className="search-select-list">
            {filtered.length === 0 ? (
              <p className="search-select-empty">No symptoms match that search.</p>
            ) : (
              filtered.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`search-select-option ${opt.id === value ? 'is-active' : ''}`}
                  onClick={() => {
                    onChange(opt.id);
                    setOpen(false);
                  }}
                >
                  <span>{opt.label}</span>
                  {getHint ? (
                    <span className={`search-select-chip hint-${opt.severity || 'low'}`}>
                      {getHint(opt)}
                    </span>
                  ) : null}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function SymptomChecker({ patient, onSymptomsSubmitted }) {
  const [selectedSymptom, setSelectedSymptom] = useState('');
  const [otherSymptom, setOtherSymptom] = useState('');
  const [detailOption, setDetailOption] = useState('');
  const [severity, setSeverity] = useState(5);
  const [duration, setDuration] = useState('');
  const [details, setDetails] = useState('');
  const [chronic, setChronic] = useState('');
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState({ message: '', type: '' });

  const detailChoices = selectedSymptom ? SYMPTOM_DETAILS[selectedSymptom] || SYMPTOM_DETAILS.other : [];
  const selectedMeta = SYMPTOMS.find((s) => s.id === selectedSymptom);

  const formSnapshot = () => ({
    selectedSymptom,
    otherSymptom,
    detailOption,
    severity,
    duration,
    chronic,
    details
  });

  const preview = selectedSymptom
    ? assessTriage(selectedSymptom, {
        severity,
        age: patient.age,
        chronicConditions: chronic.split(',').map((c) => c.trim()).filter(Boolean)
      })
    : null;

  const selectSymptom = (id) => {
    setSelectedSymptom(id);
    setDetailOption('');
    setDetails('');
    if (id !== 'other') setOtherSymptom('');
    setTouched((prev) => ({
      ...prev,
      selectedSymptom: true,
      detailOption: false,
      details: false,
      otherSymptom: false
    }));
    setErrors((prev) => ({
      ...prev,
      selectedSymptom: validateSymptom(id, SYMPTOM_IDS),
      detailOption: '',
      details: '',
      otherSymptom: id === 'other' ? validateOtherSymptom(otherSymptom, id) : ''
    }));
  };

  const setChronicField = (raw) => {
    const next = applyFilter('chronic', raw);
    setChronic(next);
    if (touched.chronic) {
      setErrors((prev) => ({ ...prev, chronic: validateChronicConditions(next) }));
    }
  };

  const setDetailsField = (raw) => {
    const next = applyFilter('details', raw);
    setDetails(next);
    if (touched.details) {
      setErrors((prev) => ({
        ...prev,
        details: validateDetails(next, { required: detailOption === 'other' })
      }));
    }
  };

  const setOtherSymptomField = (raw) => {
    const next = applyFilter('details', raw).slice(0, 120);
    setOtherSymptom(next);
    if (touched.otherSymptom) {
      setErrors((prev) => ({ ...prev, otherSymptom: validateOtherSymptom(next, selectedSymptom) }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = validateSymptomForm(formSnapshot(), SYMPTOM_IDS);
    setErrors(nextErrors);
    setTouched({
      selectedSymptom: true,
      otherSymptom: true,
      detailOption: true,
      severity: true,
      duration: true,
      chronic: true,
      details: true
    });

    if (hasErrors(nextErrors)) {
      setAlert({ message: 'Please complete all required fields correctly.', type: 'error' });
      return;
    }

    setLoading(true);
    try {
      const chronicConditions = chronic.split(',').map((c) => c.trim()).filter(Boolean);
      const detailMeta = detailChoices.find((d) => d.id === detailOption);
      const primaryLabel =
        selectedSymptom === 'other' && otherSymptom.trim()
          ? otherSymptom.trim()
          : selectedMeta?.label || selectedSymptom;
      const detailParts = [];
      if (detailOption === 'other') {
        if (details.trim()) detailParts.push(details.trim());
      } else if (detailMeta?.label) {
        detailParts.push(detailMeta.label);
      }

      const symptoms = {
        primary: selectedSymptom,
        primaryLabel,
        detailOption,
        severity,
        duration,
        details: detailParts.join(' · '),
        chronicConditions
      };
      const triage = assessTriage(selectedSymptom, {
        severity,
        age: patient.age,
        chronicConditions
      });

      const queueItem = await addToQueue({
        patientId: patient.id,
        patientName: patient.name,
        patientAge: Number(patient.age) || null,
        symptoms,
        triage
      });

      onSymptomsSubmitted({
        patientId: patient.id,
        checkInTime: queueItem.created_at || new Date().toISOString(),
        symptoms,
        triage,
        queuePosition: queueItem.position || 1,
        queueId: queueItem.id,
        visitStatus: 'waiting'
      });
    } catch (error) {
      console.error(error);
      setAlert({
        message: /already have an open visit|Visit flow is not set up/i.test(String(error?.message || ''))
          ? error.message
          : 'Could not submit symptoms. Please try again.',
        type: 'error'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="workspace-layout">
      <div className="care-progress" aria-label="Care pathway progress">
        <div className="care-step is-active">
          <span className="care-step-num">1</span>
          <span className="care-step-label">Assessment</span>
        </div>
        <div className="care-progress-line" aria-hidden="true" />
        <div className="care-step">
          <span className="care-step-num">2</span>
          <span className="care-step-label">Triage result</span>
        </div>
      </div>

      <div className="card panel workspace-panel">
        <div className="workspace-head">
          <div>
            <p className="workspace-kicker">Clinical intake</p>
            <h2>Symptom assessment</h2>
            <p className="muted">
              Select your primary concern so SmartCare can assign the right care priority.
            </p>
          </div>
          <div className="patient-chip">
            <span className="patient-chip-avatar" aria-hidden="true">
              {getInitials(patient.name)}
            </span>
            <div className="patient-chip-text">
              <span className="patient-chip-label">Patient</span>
              <strong>{patient.name}</strong>
              {patient.dateOfBirthLabel ? (
                <span className="muted small">
                  DOB {patient.dateOfBirthLabel}
                  {patient.age != null ? ` · Age ${patient.age}` : ''}
                </span>
              ) : patient.age != null ? (
                <span className="muted small">Age {patient.age}</span>
              ) : null}
            </div>
          </div>
        </div>

        <Alert
          message={alert.message}
          type={alert.type}
          onClose={() => setAlert({ message: '', type: '' })}
        />

        <form onSubmit={handleSubmit} className="form-stack assessment-form" noValidate>
          <div
            className={`assessment-block ${
              errors.selectedSymptom && touched.selectedSymptom ? 'invalid-block' : ''
            }`}
          >
            <label className="label" htmlFor="primary-symptom">Primary symptom *</label>
            <SearchSelect
              id="primary-symptom"
              value={selectedSymptom}
              options={SYMPTOMS}
              placeholder="Search or select a symptom"
              invalid={Boolean(errors.selectedSymptom && touched.selectedSymptom)}
              onChange={selectSymptom}
              getHint={(opt) => URGENCY_HINT[opt.severity] || 'Standard'}
            />
            <FieldError message={touched.selectedSymptom ? errors.selectedSymptom : ''} />

            {selectedSymptom === 'other' && (
              <label className={`other-specify ${errors.otherSymptom && touched.otherSymptom ? 'invalid' : ''}`}>
                Describe your symptom *
                <input
                  value={otherSymptom}
                  onChange={(e) => setOtherSymptomField(e.target.value)}
                  onBlur={() => {
                    setTouched((prev) => ({ ...prev, otherSymptom: true }));
                    setErrors((prev) => ({
                      ...prev,
                      otherSymptom: validateOtherSymptom(otherSymptom, selectedSymptom)
                    }));
                  }}
                  placeholder="e.g. dizziness, rash, ear pain"
                  maxLength={120}
                />
                <FieldError message={touched.otherSymptom ? errors.otherSymptom : ''} />
              </label>
            )}
          </div>

          <div
            className={`assessment-block details-block ${
              errors.detailOption && touched.detailOption ? 'invalid-block' : ''
            }`}
          >
            <label htmlFor="symptom-detail-option">Extra details *</label>
            <select
              id="symptom-detail-option"
              value={detailOption}
              disabled={!selectedSymptom}
              onChange={(e) => {
                const next = e.target.value;
                setDetailOption(next);
                if (next !== 'other') setDetails('');
                setTouched((prev) => ({ ...prev, detailOption: true }));
                setErrors((prev) => ({
                  ...prev,
                  detailOption: validateDetailOption(next, selectedSymptom),
                  details: next === 'other' ? validateDetails(details, { required: true }) : ''
                }));
              }}
              onBlur={() => {
                setTouched((prev) => ({ ...prev, detailOption: true }));
                setErrors((prev) => ({
                  ...prev,
                  detailOption: validateDetailOption(detailOption, selectedSymptom)
                }));
              }}
            >
              <option value="">
                {selectedSymptom ? 'Select the closest description' : 'Select a symptom first'}
              </option>
              {detailChoices.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            <FieldError message={touched.detailOption ? errors.detailOption : ''} />

            {detailOption === 'other' && (
              <label className={`other-specify ${errors.details && touched.details ? 'invalid' : ''}`}>
                Specify details *
                <textarea
                  id="symptom-details"
                  rows="3"
                  value={details}
                  onChange={(e) => setDetailsField(e.target.value)}
                  onPaste={(e) => {
                    e.preventDefault();
                    setDetailsField(`${details}${e.clipboardData.getData('text')}`);
                  }}
                  onBlur={() => {
                    setTouched((prev) => ({ ...prev, details: true }));
                    setErrors((prev) => ({
                      ...prev,
                      details: validateDetails(details, { required: true })
                    }));
                  }}
                  placeholder="Describe what the clinical team should know…"
                />
                <div className="details-foot">
                  <FieldError message={touched.details ? errors.details : ''} />
                  <small className="muted char-count">{details.length}/500</small>
                </div>
              </label>
            )}
          </div>

          <div className="assessment-block severity-block">
            <label
              className="severity-field"
              style={{
                '--severity-color': getSeverityColor(severity),
                '--severity-pct': `${((severity - 1) / 9) * 100}%`
              }}
            >
              <span className="severity-label-row">
                How severe is it?
                <span className="severity-value">{severity}/10</span>
              </span>
              <input
                type="range"
                min="1"
                max="10"
                step="1"
                value={severity}
                onChange={(e) => setSeverity(Number(e.target.value))}
                aria-valuemin={1}
                aria-valuemax={10}
                aria-valuenow={severity}
              />
              <span className="severity-scale muted small">
                <span>Mild</span>
                <span>Moderate</span>
                <span>Severe</span>
              </span>
            </label>
          </div>

          <div className="assessment-block pair-block">
            <div className="assessment-pair">
            <div className={`assessment-field ${errors.duration && touched.duration ? 'invalid' : ''}`}>
              <label htmlFor="symptom-duration">How long have you had these symptoms? *</label>
              <select
                id="symptom-duration"
                value={duration}
                onChange={(e) => {
                  setDuration(e.target.value);
                  setTouched((prev) => ({ ...prev, duration: true }));
                  setErrors((prev) => ({ ...prev, duration: validateDuration(e.target.value) }));
                }}
                onBlur={() => {
                  setTouched((prev) => ({ ...prev, duration: true }));
                  setErrors((prev) => ({ ...prev, duration: validateDuration(duration) }));
                }}
              >
                <option value="">Select duration</option>
                <option value="less_than_hour">Less than 1 hour</option>
                <option value="few_hours">A few hours</option>
                <option value="today">Today</option>
                <option value="few_days">A few days</option>
                <option value="week">About a week</option>
              </select>
              <FieldError message={touched.duration ? errors.duration : ''} />
            </div>

            <div className={`assessment-field ${errors.chronic && touched.chronic ? 'invalid' : ''}`}>
              <label htmlFor="symptom-chronic">Chronic conditions (optional)</label>
              <input
                id="symptom-chronic"
                value={chronic}
                onChange={(e) => setChronicField(e.target.value)}
                onKeyDown={blockChronicKey}
                onPaste={(e) => {
                  e.preventDefault();
                  setChronicField(`${chronic}${e.clipboardData.getData('text')}`);
                }}
                onBlur={() => {
                  setTouched((prev) => ({ ...prev, chronic: true }));
                  setErrors((prev) => ({ ...prev, chronic: validateChronicConditions(chronic) }));
                }}
                placeholder="e.g. diabetes, hypertension"
              />
              {touched.chronic && errors.chronic ? (
                <FieldError message={errors.chronic} />
              ) : (
                <small className="field-hint">Separate multiple conditions with commas.</small>
              )}
            </div>
            </div>
          </div>

          {preview && (
            <div className={`triage-preview urgency-${preview.urgency}`}>
              <div className="triage-preview-top">
                <strong>{preview.urgency.toUpperCase()}</strong>
                <span className="triage-preview-wait">~{preview.waitTime} min</span>
              </div>
              <span>{preview.message}</span>
              <span className="triage-preview-meta">Department: {preview.department}</span>
            </div>
          )}

          <button type="submit" className="btn primary" disabled={loading}>
            {loading ? 'Submitting…' : 'Submit and join queue'}
          </button>
        </form>
      </div>
    </div>
  );
}
