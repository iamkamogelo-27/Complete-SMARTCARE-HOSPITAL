import { URGENCY_LEVELS, WAIT_TIMES, DEPARTMENTS } from './constants';

export function assessTriage(symptomId, { severity = 5, age, chronicConditions = [] } = {}) {
  const base = {
    chest_pain: {
      urgency: URGENCY_LEVELS.CRITICAL,
      message: 'CRITICAL: Possible cardiac event. Immediate attention required.'
    },
    shortness_breath: {
      urgency: URGENCY_LEVELS.CRITICAL,
      message: 'CRITICAL: Respiratory distress detected. Urgent care needed.'
    },
    fever: {
      urgency: URGENCY_LEVELS.MODERATE,
      message: 'MODERATE: Fever detected. Please monitor temperature.'
    },
    headache: {
      urgency: URGENCY_LEVELS.LOW,
      message: 'LOW: Non-urgent. You will be seen shortly.'
    },
    abdominal_pain: {
      urgency: URGENCY_LEVELS.MODERATE,
      message: 'MODERATE: Abdominal pain requires assessment.'
    },
    injury: {
      urgency: URGENCY_LEVELS.MODERATE,
      message: 'MODERATE: Injury requires medical attention.'
    }
  };

  let result = {
    ...(base[symptomId] || {
      urgency: URGENCY_LEVELS.LOW,
      message: 'LOW: Routine care.'
    }),
    department: DEPARTMENTS[symptomId] || 'General',
    waitTime: WAIT_TIMES.low
  };

  result.waitTime = WAIT_TIMES[result.urgency];

  const sev = Number(severity);
  if (sev >= 8) {
    result.urgency = URGENCY_LEVELS.CRITICAL;
    result.waitTime = WAIT_TIMES.critical;
    result.message = 'CRITICAL: High severity symptoms detected.';
  } else if (sev >= 5 && result.urgency === URGENCY_LEVELS.LOW) {
    result.urgency = URGENCY_LEVELS.MODERATE;
    result.waitTime = WAIT_TIMES.moderate;
  }

  const nAge = Number(age);
  if (nAge && (nAge < 5 || nAge > 65)) {
    result.urgency = URGENCY_LEVELS.CRITICAL;
    result.waitTime = WAIT_TIMES.critical;
    result.message += ' (Priority: vulnerable age group)';
  }

  if (Array.isArray(chronicConditions) && chronicConditions.length > 0) {
    if (result.urgency === URGENCY_LEVELS.LOW) {
      result.urgency = URGENCY_LEVELS.MODERATE;
      result.waitTime = WAIT_TIMES.moderate;
    }
  }

  return result;
}

export function getUrgencyColor(urgency) {
  const colors = {
    critical: '#b42318',
    moderate: '#b54708',
    low: '#067647'
  };
  return colors[urgency] || '#5d7582';
}

export function formatDateTime(timestamp) {
  if (!timestamp) return { date: 'N/A', time: 'N/A', full: 'N/A' };
  const date = new Date(timestamp);
  return {
    date: date.toLocaleDateString('en-ZA'),
    time: date.toLocaleTimeString('en-ZA'),
    full: date.toLocaleString('en-ZA')
  };
}
