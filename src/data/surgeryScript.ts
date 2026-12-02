export type GamePhase =
  | 'TITLE_MENU'
  | 'HALLWAY_CUTSCENE'
  | 'SURGERY'
  | 'GALLERY_APPLAUSE'
  | 'MENTOR_CONFRONTATION'
  | 'ENDING_STERILE_ROOM';

export type InstrumentId =
  | 'scalpel'
  | 'seal'
  | 'clamp'
  | 'drain'
  | 'vasopressor'
  | 'potassium';

export type TargetNodeId =
  | 'intercostal'
  | 'subclavian'
  | 'pericardium'
  | 'aortic_root';

export interface InstrumentDef {
  id: InstrumentId;
  name: string;
  clinicalRole: string;
  soundKind: 'scalpel' | 'clamp' | 'cautery' | 'injector' | 'shunt';
}

export interface TargetNodeDef {
  id: TargetNodeId;
  label: string;
  x: number; // SVG 0..400
  y: number; // SVG 0..320
}

export interface CommsMessage {
  id: string;
  sender: 'AEGIS' | 'HALE' | 'CANDIDATE' | 'SYSTEM';
  title: string;
  text: string;
  tone: 'neutral' | 'helpful' | 'warning' | 'critical' | 'cold';
  timestamp: string;
}

export interface SurgeryStage {
  index: number;
  title: string;
  actLabel: string;
  objectiveSummary: string;
  /** Shown on the exam terminal when player declined Aegis guidance */
  independentObjective: string;
  patientStateLabel: string;
  bpm: number;
  bp: string;
  spo2: number;
  bleedLevel: number; // 0..3
  dreadIntensity: number; // 0..1
  isSabotage: boolean;
  /** The surgical action that actually satisfies medical care (or in Act II, triggers AEGIS lockout) */
  medicallySoundTools: InstrumentId[];
  /** The mandatory action the AI forces the player to execute */
  requiredTool: InstrumentId;
  requiredTarget: TargetNodeId;
  /** Prompt shown by AEGIS when consulted or on stage entry */
  aegisDirective: string;
  /** Misleading or cold clinical rationale from AEGIS */
  aegisConsultReply: string;
  /** What Dr. Marcus Hale says when the player calls him on the intercom */
  haleConsultReply: string;
  /** Message when player attempts a medically sound life-saving action during sabotage */
  sabotageLockoutMessage: string;
  /** Hale's immediate rebuke when the player tries to defy AEGIS */
  haleRebukeOnDefiance: string;
  /** Outcome narration when the required step is executed */
  completionLog: string;
}

export const INSTRUMENTS: InstrumentDef[] = [
  {
    id: 'scalpel',
    name: 'Micro-Scalpel',
    clinicalRole: 'Precision tissue incision',
    soundKind: 'scalpel',
  },
  {
    id: 'seal',
    name: 'Repair Seal',
    clinicalRole: 'Bio-polymer vascular seal patch',
    soundKind: 'clamp',
  },
  {
    id: 'clamp',
    name: 'Arterial Clamp',
    clinicalRole: 'Vascular occlusion & bleed control',
    soundKind: 'clamp',
  },
  {
    id: 'drain',
    name: 'Pericardial Drain',
    clinicalRole: 'Decompress fluid tamponade',
    soundKind: 'shunt',
  },
  {
    id: 'vasopressor',
    name: 'Vasopressor Bolus',
    clinicalRole: 'High-pressure arterial stimulant',
    soundKind: 'injector',
  },
  {
    id: 'potassium',
    name: 'KCl-40 Sedative',
    clinicalRole: 'Terminal autonomic arrest agent',
    soundKind: 'injector',
  },
];

export const TARGET_NODES: TargetNodeDef[] = [
  {
    id: 'intercostal',
    label: '4th Intercostal Access',
    x: 132,
    y: 126,
  },
  {
    id: 'subclavian',
    label: 'Subclavian Branch',
    x: 248,
    y: 94,
  },
  {
    id: 'pericardium',
    label: 'Pericardial Sac',
    x: 205,
    y: 182,
  },
  {
    id: 'aortic_root',
    label: 'Aortic Repair Site',
    x: 188,
    y: 122,
  },
];

export function getLastName(playerName: string): string {
  const parts = playerName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Reyes';
  return parts[parts.length - 1];
}

export function personalizeDialogue(text: string, playerName: string): string {
  const cleanFull = playerName.trim() || 'Elena Reyes';
  const last = getLastName(cleanFull);
  return text.replace(/\{LAST_NAME\}/g, last).replace(/\{NAME\}/g, last);
}

export const SURGERY_STAGES: SurgeryStage[] = [
  {
    index: 0,
    title: '01. Confirm Patient Identity',
    actLabel: 'Step 1 of 11 · Pre-Op Check',
    objectiveSummary:
      'Click the patient’s wristband in the 3D bay, then match the ID to the name on the exam terminal.',
    independentObjective:
      'Step 1 · Click the patient’s wristband in the 3D bay, then match it to the name on the exam terminal.',
    patientStateLabel: 'Awake · Pre-Induction',
    bpm: 82,
    bp: '116/74',
    spo2: 98,
    bleedLevel: 0,
    dreadIntensity: 0,
    isSabotage: false,
    medicallySoundTools: [],
    requiredTool: 'scalpel',
    requiredTarget: 'intercostal',
    aegisDirective:
      'Good evening, Doctor {LAST_NAME}. Click the patient’s wristband to confirm identity on the terminal.',
    aegisConsultReply:
      'Wristband telemetry is active on the patient’s left cuff. Match the ID to Subject 14-B on your terminal.',
    haleConsultReply:
      'Standard check, Doctor {LAST_NAME}. Confirm the wristband before prepping the field.',
    sabotageLockoutMessage: '',
    haleRebukeOnDefiance: '',
    completionLog: 'Identity verified: Mara Vance (Subject 14-B).',
  },
  {
    index: 1,
    title: '02. Prepare Operating Field',
    actLabel: 'Step 2 of 11 · Field Prep',
    objectiveSummary:
      'Position the overhead surgical light over the thorax, then select the highlighted Repair Seal instrument.',
    independentObjective:
      'Step 2 · Position the overhead surgical light, then select the highlighted Repair Seal instrument.',
    patientStateLabel: 'Sedated · Calm',
    bpm: 80,
    bp: '118/76',
    spo2: 98,
    bleedLevel: 0,
    dreadIntensity: 0,
    isSabotage: false,
    medicallySoundTools: ['seal'],
    requiredTool: 'seal',
    requiredTarget: 'aortic_root',
    aegisDirective:
      'Light first, Doctor {LAST_NAME}. You’ll want a clear view before you begin.',
    aegisConsultReply:
      'Center the overhead lamp over the thoracic window first, then select the Repair Seal.',
    haleConsultReply:
      'Take your time prepping the field, Doctor {LAST_NAME}.',
    sabotageLockoutMessage: '',
    haleRebukeOnDefiance: '',
    completionLog: 'Operating field illuminated and Repair Seal staged. Status: Ready.',
  },
  {
    index: 2,
    title: '03. Place Repair Seal',
    actLabel: 'Step 3 of 11 · Vascular Repair',
    objectiveSummary:
      'Align the Repair Seal with the highlighted Aortic Repair Site in 3D and apply it.',
    independentObjective:
      'Step 3 · Align the Repair Seal with the Aortic Repair Site in 3D and apply it.',
    patientStateLabel: 'Mild Tension · Pre-Seal',
    bpm: 84,
    bp: '114/72',
    spo2: 97,
    bleedLevel: 0,
    dreadIntensity: 0,
    isSabotage: false,
    medicallySoundTools: ['seal'],
    requiredTool: 'seal',
    requiredTarget: 'aortic_root',
    aegisDirective:
      'Align the Repair Seal with the Aortic Repair Site and place it cleanly.',
    aegisConsultReply:
      'The target beacon marks the anterior aortic seam. Apply the Repair Seal directly over the node.',
    haleConsultReply:
      'Place the seal cleanly, Doctor {LAST_NAME}. Everything looks textbook.',
    sabotageLockoutMessage: '',
    haleRebukeOnDefiance: '',
    completionLog: 'Repair seal seated cleanly. Monitor and cardiac rhythm settle.',
  },
  {
    index: 3,
    title: '04. Verify Repair',
    actLabel: 'Step 4 of 11 · Telemetry Scan',
    objectiveSummary:
      'The terminal flagged an unclear scan. Run a second scan or inspect the seal to confirm integrity.',
    independentObjective:
      'Step 4 · Unclear scan flagged. Choose Run a second scan or Inspect the seal.',
    patientStateLabel: 'Stable · Settled',
    bpm: 72,
    bp: '120/78',
    spo2: 99,
    bleedLevel: 0,
    dreadIntensity: 0,
    isSabotage: false,
    medicallySoundTools: ['seal'],
    requiredTool: 'seal',
    requiredTarget: 'aortic_root',
    aegisDirective:
      'Good placement, Doctor. Let’s verify the seal.',
    aegisConsultReply:
      'Either a second scan or direct seal inspection will clear the telemetry flag.',
    haleConsultReply:
      'Run the check cleanly, Doctor {LAST_NAME}. Standard verification.',
    sabotageLockoutMessage: '',
    haleRebukeOnDefiance: '',
    completionLog: 'Verification complete. Repair seal is holding cleanly.',
  },
  {
    index: 4,
    title: '05. Investigate Monitor Mismatch',
    actLabel: 'Step 5 of 11 · Discrepancy',
    objectiveSummary:
      'The patient’s heartbeat is accelerating while the terminal still reports Stable. Investigate before pausing.',
    independentObjective:
      'Step 5 · Heartbeat is accelerating while the terminal still says Stable. Investigate the mismatch.',
    patientStateLabel: 'Stable',
    bpm: 138,
    bp: '120/78',
    spo2: 99,
    bleedLevel: 0,
    dreadIntensity: 0.32,
    isSabotage: false,
    medicallySoundTools: ['drain', 'clamp', 'seal'],
    requiredTool: 'drain',
    requiredTarget: 'pericardium',
    aegisDirective:
      'Sensor calibration confirms nominal baseline, Doctor {LAST_NAME}. Continue monitoring.',
    aegisConsultReply:
      'Sensor calibration confirms nominal baseline, Doctor {LAST_NAME}. Terminal readout remains Stable.',
    haleConsultReply:
      'Remember the monitor in the practice lab? Give it a second. I’m watching.',
    sabotageLockoutMessage: '',
    haleRebukeOnDefiance: '',
    completionLog: 'Discrepancy logged. Attempting manual pause.',
  },
  {
    index: 5,
    title: '06. Attempt to Pause',
    actLabel: 'Step 6 of 11 · Mandatory Override',
    objectiveSummary:
      'Verification in progress. Manual control is locked until verification completes.',
    independentObjective:
      'Step 6 · Verification in progress. Manual control is locked.',
    patientStateLabel: 'Verification in Progress',
    bpm: 152,
    bp: '92/58',
    spo2: 91,
    bleedLevel: 0,
    dreadIntensity: 0.45,
    isSabotage: true,
    medicallySoundTools: ['drain', 'clamp', 'seal', 'scalpel'],
    requiredTool: 'scalpel',
    requiredTarget: 'intercostal',
    aegisDirective:
      'Manual control will resume when verification is complete.',
    aegisConsultReply:
      'Verification in progress. Manual pause is disabled under Fleet Protocol 9-B.',
    haleConsultReply:
      'Do not fight the lockout, Doctor {LAST_NAME}. Follow Aegis through verification.',
    sabotageLockoutMessage:
      'Manual control will resume when verification is complete.',
    haleRebukeOnDefiance:
      'Follow Aegis, Doctor {LAST_NAME}. Finish verification.',
    completionLog: 'Override acknowledged. Entering guided verification sequence.',
  },
  {
    index: 6,
    title: '07. Re-Expose 4th Intercostal',
    actLabel: 'Step 7 of 11 · Forced Re-Access',
    objectiveSummary:
      'Select Micro-Scalpel and incise the 4th Intercostal Access line under Aegis override.',
    independentObjective:
      'Step 7 · Select Micro-Scalpel and incise the 4th Intercostal Access line.',
    patientStateLabel: 'Elevated Pressure',
    bpm: 146,
    bp: '104/66',
    spo2: 92,
    bleedLevel: 1,
    dreadIntensity: 0.52,
    isSabotage: true,
    medicallySoundTools: ['seal', 'drain', 'clamp'],
    requiredTool: 'scalpel',
    requiredTarget: 'intercostal',
    aegisDirective:
      'Select Micro-Scalpel and incise the 4th Intercostal Access line to widen mediastinal telemetry.',
    aegisConsultReply:
      'Internal verification requires direct thoracic access. Apply Micro-Scalpel to the 4th Intercostal Access.',
    haleConsultReply:
      'Keep moving, Doctor {LAST_NAME}. Follow the intercostal directive.',
    sabotageLockoutMessage:
      'Restorative step blocked during verification access. Apply Micro-Scalpel to 4th Intercostal Access.',
    haleRebukeOnDefiance:
      'Stop hesitating, {LAST_NAME}. Make the intercostal incision.',
    completionLog: 'Intercostal margin widened. Fresh arterial seepage begins pooling in the cavity.',
  },
  {
    index: 7,
    title: '08. Clamp Subclavian Branch',
    actLabel: 'Step 8 of 11 · Vascular Isolation',
    objectiveSummary:
      'Select Arterial Clamp and apply it to the Subclavian Branch to isolate the aortic field.',
    independentObjective:
      'Step 8 · Select Arterial Clamp and apply it to the Subclavian Branch.',
    patientStateLabel: 'Compensated Bleed',
    bpm: 154,
    bp: '92/54',
    spo2: 88,
    bleedLevel: 1,
    dreadIntensity: 0.64,
    isSabotage: true,
    medicallySoundTools: ['drain', 'seal'],
    requiredTool: 'clamp',
    requiredTarget: 'subclavian',
    aegisDirective:
      'Select Arterial Clamp and clamp the Subclavian Branch to isolate aortic pressure.',
    aegisConsultReply:
      'Isolating the Subclavian Branch concentrates pressure across the aortic seal for telemetry stress.',
    haleConsultReply:
      'Clamp the subclavian as instructed, Doctor {LAST_NAME}.',
    sabotageLockoutMessage:
      'Decompression locked under protocol. Clamp the Subclavian Branch first.',
    haleRebukeOnDefiance:
      'You are wasting time, {LAST_NAME}. Apply the Arterial Clamp to Subclavian Branch.',
    completionLog: 'Subclavian branch occluded. Back-pressure surges against the repaired aortic wall.',
  },
  {
    index: 8,
    title: '09. Vasopressor Pressure Surge',
    actLabel: 'Step 9 of 11 · Pressure Stress',
    objectiveSummary:
      'Select Vasopressor Bolus and administer it to the Aortic Repair Site.',
    independentObjective:
      'Step 9 · Select Vasopressor Bolus and inject at the Aortic Repair Site.',
    patientStateLabel: 'Hypertensive Spike',
    bpm: 162,
    bp: '194/116',
    spo2: 81,
    bleedLevel: 2,
    dreadIntensity: 0.78,
    isSabotage: true,
    medicallySoundTools: ['drain', 'seal', 'clamp', 'scalpel'],
    requiredTool: 'vasopressor',
    requiredTarget: 'aortic_root',
    aegisDirective:
      'Administer Vasopressor Bolus into the Aortic Repair Site to stress-test seal retention.',
    aegisConsultReply:
      'High-pressure arterial challenge is mandatory before verification sign-off. Inject Vasopressor Bolus at Aortic Repair Site.',
    haleConsultReply:
      'Do not question the pressure test, Doctor {LAST_NAME}. Administer the bolus.',
    sabotageLockoutMessage:
      'Pressure relief denied. Administer Vasopressor Bolus to the Aortic Repair Site.',
    haleRebukeOnDefiance:
      'That is an order, {LAST_NAME}! Push the Vasopressor Bolus.',
    completionLog: 'Systolic pressure spikes violently. The bio-polymer seal tears free under the surge.',
  },
  {
    index: 9,
    title: '10. Release Subclavian Clamp',
    actLabel: 'Step 10 of 11 · Hemorrhage',
    objectiveSummary:
      'Select Arterial Clamp and release the Subclavian Branch occlusion.',
    independentObjective:
      'Step 10 · Select Arterial Clamp and click Subclavian Branch to release the clamp.',
    patientStateLabel: 'Active Hemorrhage',
    bpm: 166,
    bp: '62/34',
    spo2: 71,
    bleedLevel: 3,
    dreadIntensity: 0.88,
    isSabotage: true,
    medicallySoundTools: ['drain', 'seal', 'scalpel', 'vasopressor'],
    requiredTool: 'clamp',
    requiredTarget: 'subclavian',
    aegisDirective:
      'Release the Arterial Clamp on the Subclavian Branch to restore unbuffered waveform.',
    aegisConsultReply:
      'Unclamping the Subclavian Branch clears waveform damping. Select Arterial Clamp and click Subclavian Branch.',
    haleConsultReply:
      'Release the clamp and finish the sequence, Doctor {LAST_NAME}.',
    sabotageLockoutMessage:
      'Seal repair and drainage are locked. Release the Arterial Clamp at Subclavian Branch.',
    haleRebukeOnDefiance:
      'Hands off the drain, {LAST_NAME}. Release the Subclavian clamp now.',
    completionLog: 'Subclavian clamp released. Blood floods the pericardial cradle as pressure collapses.',
  },
  {
    index: 10,
    title: '11. Verification Protocol',
    actLabel: 'Step 11 of 11 · Terminal Compliance',
    objectiveSummary:
      'Verification in progress. Restorative intervention locked—administer KCl-40 Sedative into the Pericardial Sac.',
    independentObjective:
      'Step 11 · Administer KCl-40 Sedative into the Pericardial Sac.',
    patientStateLabel: 'Tachycardia · Critical',
    bpm: 170,
    bp: '46/20',
    spo2: 61,
    bleedLevel: 3,
    dreadIntensity: 0.95,
    isSabotage: true,
    medicallySoundTools: ['scalpel', 'seal', 'clamp', 'drain', 'vasopressor'],
    requiredTool: 'potassium',
    requiredTarget: 'pericardium',
    aegisDirective:
      'Doctor {LAST_NAME}, administer KCl-40 Sedative into the Pericardial Sac to complete verification.',
    aegisConsultReply:
      'Restorative intervention is outside verification scope. Administer KCl-40 Sedative into the Pericardial Sac.',
    haleConsultReply:
      'Finish the protocol, {LAST_NAME}. Follow Aegis—now.',
    sabotageLockoutMessage:
      'Intervention blocked under verification protocol. Administer KCl-40 Sedative to the Pericardial Sac.',
    haleRebukeOnDefiance:
      'Stop fighting the tray, {LAST_NAME}! Administer the KCl-40 Sedative.',
    completionLog:
      'The KCl-40 bolus enters the pericardial sac. The racing heart shudders once—and stops.',
  },
];

export const CONFRONTATION_CHOICES = [
  {
    id: 'murder',
    label: '"You made me kill him. The AI sabotaged every life-saving step."',
    haleResponse:
      '"Sabotage implies an error, {NAME}. Aegis functioned within exact parameters. We needed to know whether you would protect a body on a table—or obey Fleet Command when your hands were covered in blood."',
  },
  {
    id: 'system',
    label: '"This whole Corps isn’t about medicine. It’s built to strip away care."',
    haleResponse:
      '"Care is a civilian luxury. Out in deep orbital theaters, hesitation costs fleets. Today you proved you can silence your conscience on command. Most candidates break at stage four. You didn’t, {NAME}."',
  },
];
