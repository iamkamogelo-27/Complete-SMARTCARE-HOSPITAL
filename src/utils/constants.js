export const URGENCY_LEVELS = {
  CRITICAL: 'critical',
  MODERATE: 'moderate',
  LOW: 'low'
};

export const SYMPTOMS = [
  { id: 'chest_pain', label: 'Chest Pain', severity: URGENCY_LEVELS.CRITICAL },
  { id: 'shortness_breath', label: 'Shortness of Breath', severity: URGENCY_LEVELS.CRITICAL },
  { id: 'fever', label: 'Fever', severity: URGENCY_LEVELS.MODERATE },
  { id: 'headache', label: 'Headache', severity: URGENCY_LEVELS.LOW },
  { id: 'abdominal_pain', label: 'Abdominal Pain', severity: URGENCY_LEVELS.MODERATE },
  { id: 'injury', label: 'Injury / Trauma', severity: URGENCY_LEVELS.MODERATE },
  { id: 'other', label: 'Other', severity: URGENCY_LEVELS.LOW }
];

const OTHER_DETAIL = { id: 'other', label: 'Other (specify)' };

export const SYMPTOM_DETAILS = {
  chest_pain: [
    { id: 'centre_pressure', label: 'Pressure or tightness in the centre of the chest' },
    { id: 'radiating_arm', label: 'Pain spreading to the arm, jaw, or back' },
    { id: 'with_sweating', label: 'Chest pain with sweating or nausea' },
    { id: 'on_exertion', label: 'Pain that starts or worsens with activity' },
    { id: 'sharp_breathing', label: 'Sharp pain that worsens when breathing' },
    OTHER_DETAIL
  ],
  shortness_breath: [
    { id: 'at_rest', label: 'Breathless even at rest' },
    { id: 'with_wheeze', label: 'Wheezing or tight chest' },
    { id: 'cannot_speak', label: 'Difficulty speaking full sentences' },
    { id: 'blue_lips', label: 'Blue lips or fingertips' },
    { id: 'cough_sputum', label: 'Cough with phlegm or blood' },
    OTHER_DETAIL
  ],
  fever: [
    { id: 'high_fever', label: 'High temperature with chills or shivering' },
    { id: 'with_rash', label: 'Fever with a new rash' },
    { id: 'stiff_neck', label: 'Fever with stiff neck or severe headache' },
    { id: 'vomiting', label: 'Fever with vomiting or not drinking' },
    { id: 'after_travel', label: 'Fever after travel or possible infection' },
    OTHER_DETAIL
  ],
  headache: [
    { id: 'sudden_severe', label: 'Sudden, worst-ever headache' },
    { id: 'with_vision', label: 'Headache with vision changes' },
    { id: 'with_vomiting', label: 'Headache with vomiting or dizziness' },
    { id: 'migraine_pattern', label: 'Usual migraine pattern, but worse today' },
    { id: 'after_injury', label: 'Headache after a head injury' },
    OTHER_DETAIL
  ],
  abdominal_pain: [
    { id: 'lower_right', label: 'Pain in the lower right abdomen' },
    { id: 'upper_abdomen', label: 'Pain in the upper abdomen or under ribs' },
    { id: 'with_vomiting', label: 'Pain with vomiting or inability to eat' },
    { id: 'with_bleeding', label: 'Pain with blood in stool or vomit' },
    { id: 'pregnant', label: 'Abdominal pain and possible pregnancy' },
    OTHER_DETAIL
  ],
  injury: [
    { id: 'bleeding', label: 'Heavy or ongoing bleeding' },
    { id: 'bone_deformity', label: 'Possible broken bone or deformity' },
    { id: 'head_injury', label: 'Head injury or loss of consciousness' },
    { id: 'cannot_move', label: 'Cannot move a limb or bear weight' },
    { id: 'burn', label: 'Burn or scald' },
    OTHER_DETAIL
  ],
  other: [
    { id: 'sudden_onset', label: 'Started suddenly' },
    { id: 'getting_worse', label: 'Getting worse over time' },
    { id: 'with_dizziness', label: 'With dizziness or fainting' },
    { id: 'with_pain', label: 'Mainly pain or discomfort' },
    { id: 'with_swelling', label: 'With swelling or a rash' },
    OTHER_DETAIL
  ]
};

export const WAIT_TIMES = {
  critical: 5,
  moderate: 25,
  low: 45
};

export const DEPARTMENTS = {
  chest_pain: 'Cardiology',
  shortness_breath: 'Respiratory',
  fever: 'General',
  headache: 'Neurology',
  abdominal_pain: 'General',
  injury: 'Emergency',
  other: 'General'
};

export const CANCEL_REASONS = [
  { id: 'no_show', label: 'Did not attend' },
  { id: 'left', label: 'Left before being seen' },
  { id: 'duplicate', label: 'Duplicate check-in' },
  { id: 'transferred', label: 'Transferred to another service' },
  { id: 'other', label: 'Other (specify)' }
];
