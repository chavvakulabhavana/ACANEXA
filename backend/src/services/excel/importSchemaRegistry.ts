export type UniversalImportType =
  | 'STUDENT_MASTER'
  | 'EXAMINATION_RESULT'
  | 'ATTENDANCE'
  | 'SUBJECTS'
  | 'FACULTY'
  | 'ENROLLMENT';

export type FieldDataType =
  | 'string'
  | 'email'
  | 'phone'
  | 'date'
  | 'gender'
  | 'number'
  | 'integer'
  | 'percentage'
  | 'aadhaar'
  | 'status';

export interface ImportFieldDefinition {
  key: string;
  label: string;
  required: boolean;
  uniqueKey?: boolean;
  type: FieldDataType;
  group: string;
  sensitive?: boolean;
  aliases: string[];
}

export interface ImportTypeSchema {
  type: UniversalImportType;
  label: string;
  description: string;
  supportsExtraData: boolean;
  requiresBatchContext?: boolean;
  requiresExamContext?: boolean;
  fields: ImportFieldDefinition[];
}

export const normalizeToken = (raw: string): string =>
  String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export const compactToken = (raw: string): string =>
  String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');

const STUDENT_ID_ALIASES = [
  'htno',
  'ht no',
  'h t no',
  'hall ticket',
  'hall ticket number',
  'hall ticket no',
  'hallticket',
  'hallticketno',
  'roll no',
  'rollno',
  'roll number',
  'student id',
  'studentid',
  'reg no',
  'regno',
  'registration number',
  'registration no',
  'usn',
  'pin',
  'pin no',
  'htnumber',
];

export const IMPORT_SCHEMAS: Record<UniversalImportType, ImportTypeSchema> = {
  STUDENT_MASTER: {
    type: 'STUDENT_MASTER',
    label: 'Student Master Data',
    description: 'Import or update student rosters, personal details, parent contacts, IDs, and prior academic scores.',
    supportsExtraData: true,
    requiresBatchContext: true,
    fields: [
      {
        key: 'hallTicketNumber',
        label: 'Hall Ticket / Roll Number',
        required: true,
        uniqueKey: true,
        type: 'string',
        group: 'Core Identity',
        aliases: STUDENT_ID_ALIASES,
      },
      {
        key: 'fullName',
        label: 'Full Name',
        required: true,
        type: 'string',
        group: 'Core Identity',
        aliases: [
          'name',
          'full name',
          'fullname',
          'student name',
          'name of the student',
          'name of student',
          'candidate name',
          'student full name',
        ],
      },
      {
        key: 'gender',
        label: 'Gender',
        required: false,
        type: 'gender',
        group: 'Personal',
        aliases: ['gender', 'sex', 'm f', 'male female'],
      },
      {
        key: 'dateOfBirth',
        label: 'Date of Birth',
        required: false,
        type: 'date',
        group: 'Personal',
        aliases: ['dob', 'd o b', 'date of birth', 'birth date', 'birthdate', 'dateofbirth'],
      },
      {
        key: 'email',
        label: 'Email Address',
        required: false,
        type: 'email',
        group: 'Contact',
        aliases: ['email', 'email id', 'e mail', 'mail', 'mail id', 'student email', 'student email id', 'official email'],
      },
      {
        key: 'phoneNumber',
        label: 'Student Mobile / Phone',
        required: false,
        type: 'phone',
        group: 'Contact',
        aliases: [
          'mobile',
          'mobile no',
          'mobile number',
          'phone',
          'phone no',
          'phone number',
          'contact',
          'contact no',
          'student mobile',
          'student mobile no',
          'student phone',
          'student contact',
          'cell',
          'cell no',
        ],
      },
      {
        key: 'fatherName',
        label: "Father's Name",
        required: false,
        type: 'string',
        group: 'Family',
        aliases: ['father', 'father name', 'fathers name', 'f name', 'fname', 'guardian', 'guardian name', 'parent name', 'father guardian name'],
      },
      {
        key: 'motherName',
        label: "Mother's Name",
        required: false,
        type: 'string',
        group: 'Family',
        aliases: ['mother', 'mother name', 'mothers name', 'm name', 'mname'],
      },
      {
        key: 'parentPhone',
        label: 'Parent / Guardian Mobile',
        required: false,
        type: 'phone',
        group: 'Family',
        aliases: [
          'parent mobile',
          'parent phone',
          'parent contact',
          'parent mobile no',
          'parent phone number',
          'father mobile',
          'father phone',
          'father mobile no',
          'mother mobile',
          'mother phone',
          'guardian mobile',
          'guardian phone',
          'parent number',
          'emergency contact',
        ],
      },
      {
        key: 'address',
        label: 'Address',
        required: false,
        type: 'string',
        group: 'Contact',
        aliases: ['address', 'permanent address', 'residential address', 'communication address', 'home address', 'full address', 'present address', 'correspondence address'],
      },
      {
        key: 'aadhaarNumber',
        label: 'Aadhaar Number',
        required: false,
        type: 'aadhaar',
        group: 'Sensitive IDs',
        sensitive: true,
        aliases: ['aadhaar', 'aadhar', 'aadhaar no', 'aadhar no', 'aadhaar number', 'aadhar number', 'uid', 'uidai'],
      },
      {
        key: 'abcId',
        label: 'ABC ID / APAAR ID',
        required: false,
        type: 'string',
        group: 'Sensitive IDs',
        sensitive: true,
        aliases: ['abc id', 'abcid', 'abc', 'apaar', 'apaar id', 'academic bank of credits'],
      },
      {
        key: 'branch',
        label: 'Branch / Specialization',
        required: false,
        type: 'string',
        group: 'Academic',
        aliases: ['branch', 'department', 'dept', 'specialization', 'course branch', 'discipline', 'stream'],
      },
      {
        key: 'admissionYear',
        label: 'Admission Year',
        required: false,
        type: 'integer',
        group: 'Academic',
        aliases: ['admission year', 'admn year', 'year of admission', 'joining year', 'batch year', 'doa year'],
      },
      {
        key: 'admissionNumber',
        label: 'Admission Number',
        required: false,
        type: 'string',
        group: 'Academic',
        aliases: ['admission no', 'admn no', 'admission number', 'adm no', 'application no'],
      },
      {
        key: 'admissionType',
        label: 'Admission Type',
        required: false,
        type: 'string',
        group: 'Academic',
        aliases: ['admission type', 'admn type', 'entry type', 'quota', 'seat type', 'convener management', 'lateral entry'],
      },
      {
        key: 'section',
        label: 'Section',
        required: false,
        type: 'string',
        group: 'Academic',
        aliases: ['section', 'sec', 'class section', 'division'],
      },
      {
        key: 'year',
        label: 'Current Year',
        required: false,
        type: 'integer',
        group: 'Academic',
        aliases: ['year', 'current year', 'academic year', 'year of study', 'study year'],
      },
      {
        key: 'sscPercentage',
        label: 'SSC / 10th Percentage',
        required: false,
        type: 'percentage',
        group: 'Prior Academics',
        aliases: ['ssc', 'ssc percentage', 'ssc percent', 'ssc marks', '10th', '10th percentage', '10th percent', '10th marks', 'tenth percentage', 'sslc', 'ssc gpa', 'ssc cgpa'],
      },
      {
        key: 'interPercentage',
        label: 'Inter / 12th / Diploma %',
        required: false,
        type: 'percentage',
        group: 'Prior Academics',
        aliases: ['inter', 'inter percentage', 'inter percent', 'intermediate', 'intermediate percentage', '12th', '12th percentage', '12th marks', 'hsc', 'diploma', 'diploma percentage', 'ipe', 'inter diploma'],
      },
      {
        key: 'previousPercentage',
        label: 'Previous Qualification %',
        required: false,
        type: 'percentage',
        group: 'Prior Academics',
        aliases: ['previous percentage', 'prev percentage', 'qualifying percentage', 'qualifying marks', 'ug percentage', 'aggregate'],
      },
      {
        key: 'bloodGroup',
        label: 'Blood Group',
        required: false,
        type: 'string',
        group: 'Personal',
        aliases: ['blood group', 'bloodgroup', 'blood', 'b group'],
      },
      {
        key: 'category',
        label: 'Category / Social Status',
        required: false,
        type: 'string',
        group: 'Personal',
        aliases: ['category', 'social category', 'reservation', 'reservation category', 'caste category'],
      },
      {
        key: 'religion',
        label: 'Religion',
        required: false,
        type: 'string',
        group: 'Personal',
        aliases: ['religion'],
      },
      {
        key: 'caste',
        label: 'Caste / Sub-Caste',
        required: false,
        type: 'string',
        group: 'Personal',
        aliases: ['caste', 'sub caste', 'subcaste', 'community'],
      },
      {
        key: 'nationality',
        label: 'Nationality',
        required: false,
        type: 'string',
        group: 'Personal',
        aliases: ['nationality', 'country', 'citizen'],
      },
      {
        key: 'photoUrl',
        label: 'Photo URL',
        required: false,
        type: 'string',
        group: 'Media',
        aliases: ['photo', 'photo url', 'image', 'image url', 'picture', 'avatar'],
      },
      {
        key: 'academicStatus',
        label: 'Academic Status',
        required: false,
        type: 'status',
        group: 'Academic',
        aliases: ['status', 'academic status', 'student status', 'enrollment status'],
      },
    ],
  },

  EXAMINATION_RESULT: {
    type: 'EXAMINATION_RESULT',
    label: 'Examination Marks / Results (Tabular)',
    description: 'Import row-by-row subject marks (one row per student and subject). Wide-format sheets also work automatically.',
    supportsExtraData: false,
    requiresExamContext: true,
    fields: [
      { key: 'hallTicketNumber', label: 'Hall Ticket / Roll Number', required: true, uniqueKey: true, type: 'string', group: 'Identity', aliases: STUDENT_ID_ALIASES },
      { key: 'subjectCode', label: 'Subject Code', required: true, uniqueKey: true, type: 'string', group: 'Subject', aliases: ['subject code', 'sub code', 'course code', 'code', 'paper code'] },
      { key: 'subjectName', label: 'Subject Name', required: false, type: 'string', group: 'Subject', aliases: ['subject name', 'subject', 'sub name', 'course name', 'paper name', 'title'] },
      { key: 'internalMarks', label: 'Internal Marks', required: false, type: 'number', group: 'Marks', aliases: ['internal', 'int', 'internal marks', 'int marks', 'mid marks', 'cia', 'sessional'] },
      { key: 'externalMarks', label: 'External Marks', required: false, type: 'number', group: 'Marks', aliases: ['external', 'ext', 'external marks', 'ext marks', 'end sem', 'theory', 'see'] },
      { key: 'totalMarks', label: 'Total Marks', required: false, type: 'number', group: 'Marks', aliases: ['total', 'tot', 'total marks', 'marks', 'score', 'marks obtained', 'obtained marks'] },
      { key: 'grade', label: 'Grade', required: false, type: 'string', group: 'Result', aliases: ['grade', 'gr', 'letter grade'] },
      { key: 'credits', label: 'Credits', required: false, type: 'number', group: 'Result', aliases: ['credits', 'credit', 'cr', 'crs'] },
      { key: 'resultStatus', label: 'Result Status (PASS/FAIL)', required: false, type: 'string', group: 'Result', aliases: ['result', 'result status', 'status', 'pass fail', 'pf'] },
      { key: 'sgpa', label: 'SGPA', required: false, type: 'number', group: 'Summary', aliases: ['sgpa', 'gpa', 'semester gpa'] },
      { key: 'cgpa', label: 'CGPA', required: false, type: 'number', group: 'Summary', aliases: ['cgpa', 'cumulative gpa', 'overall gpa'] },
    ],
  },

  ATTENDANCE: {
    type: 'ATTENDANCE',
    label: 'Attendance Records',
    description: 'Import student attendance sessions and statuses by date and subject code.',
    supportsExtraData: false,
    fields: [
      { key: 'hallTicketNumber', label: 'Hall Ticket / Roll Number', required: true, uniqueKey: true, type: 'string', group: 'Identity', aliases: STUDENT_ID_ALIASES },
      { key: 'subjectCode', label: 'Subject Code', required: true, uniqueKey: true, type: 'string', group: 'Class', aliases: ['subject code', 'sub code', 'course code', 'subject'] },
      { key: 'date', label: 'Session Date', required: true, uniqueKey: true, type: 'date', group: 'Class', aliases: ['date', 'attendance date', 'session date', 'class date'] },
      { key: 'status', label: 'Attendance Status (P/A/L/E)', required: true, type: 'string', group: 'Status', aliases: ['status', 'attendance', 'attendance status', 'present absent', 'p a'] },
    ],
  },

  SUBJECTS: {
    type: 'SUBJECTS',
    label: 'Subjects / Course Catalog',
    description: 'Import or update institutional subjects, credits, semesters, and academic years.',
    supportsExtraData: false,
    fields: [
      { key: 'subjectCode', label: 'Subject Code', required: true, uniqueKey: true, type: 'string', group: 'Core', aliases: ['subject code', 'sub code', 'course code', 'code', 'paper code', 'subj code', 'course no', 'subject id'] },
      { key: 'subjectName', label: 'Subject Name', required: true, type: 'string', group: 'Core', aliases: ['subject name', 'course name', 'title', 'subject', 'sub name', 'name', 'paper name', 'subject title', 'course title', 'course'] },
      { key: 'credits', label: 'Credits', required: false, type: 'number', group: 'Details', aliases: ['credits', 'credit', 'crs', 'cr', 'credit hours', 'subject credits', 'course credits'] },
      { key: 'semester', label: 'Semester', required: false, type: 'string', group: 'Details', aliases: ['semester', 'sem', 'sem no', 'semester number', 'semester name', 'term', 'study sem'] },
      { key: 'academicYear', label: 'Academic Year', required: false, type: 'string', group: 'Details', aliases: ['academic year', 'acad year', 'academic session', 'session', 'ay', 'regulation year', 'school year', 'year'] },
      { key: 'department', label: 'Department', required: false, type: 'string', group: 'Details', aliases: ['department', 'dept', 'branch', 'program', 'discipline'] },
    ],
  },

  FACULTY: {
    type: 'FACULTY',
    label: 'Faculty Master Data',
    description: 'Import or update faculty profiles and safely provision bcrypt-hashed login accounts.',
    supportsExtraData: false,
    fields: [
      { key: 'facultyId', label: 'Faculty ID', required: true, uniqueKey: true, type: 'string', group: 'Identity', aliases: ['faculty id', 'emp id', 'employee id', 'staff id', 'id', 'faculty code'] },
      { key: 'name', label: 'Faculty Name', required: true, type: 'string', group: 'Identity', aliases: ['name', 'full name', 'faculty name', 'staff name', 'employee name'] },
      { key: 'email', label: 'Email', required: false, type: 'email', group: 'Contact', aliases: ['email', 'email id', 'official email', 'mail'] },
      { key: 'phone', label: 'Phone / Mobile', required: false, type: 'phone', group: 'Contact', aliases: ['phone', 'mobile', 'phone number', 'mobile no', 'contact'] },
      { key: 'designation', label: 'Designation', required: false, type: 'string', group: 'Role', aliases: ['designation', 'role', 'title', 'position'] },
      { key: 'department', label: 'Department', required: false, type: 'string', group: 'Role', aliases: ['department', 'dept', 'branch'] },
    ],
  },

  ENROLLMENT: {
    type: 'ENROLLMENT',
    label: 'Academic Enrollment',
    description: 'Assign or update student academic batch, section, and enrollment status.',
    supportsExtraData: false,
    requiresBatchContext: true,
    fields: [
      { key: 'hallTicketNumber', label: 'Hall Ticket / Roll Number', required: true, uniqueKey: true, type: 'string', group: 'Identity', aliases: STUDENT_ID_ALIASES },
      { key: 'batchName', label: 'Batch Name (e.g., 2024-2028)', required: false, type: 'string', group: 'Enrollment', aliases: ['batch', 'batch name', 'academic batch', 'cohort'] },
      { key: 'sectionName', label: 'Section', required: false, type: 'string', group: 'Enrollment', aliases: ['section', 'sec', 'division'] },
      { key: 'enrollmentStatus', label: 'Enrollment Status', required: false, type: 'status', group: 'Enrollment', aliases: ['status', 'enrollment status', 'student status', 'academic status'] },
    ],
  },
};

export const getPublicSchemas = () =>
  Object.values(IMPORT_SCHEMAS).map((schema) => ({
    type: schema.type,
    label: schema.label,
    description: schema.description,
    supportsExtraData: schema.supportsExtraData,
    requiresBatchContext: Boolean(schema.requiresBatchContext),
    requiresExamContext: Boolean(schema.requiresExamContext),
    fields: schema.fields.map((f) => ({
      key: f.key,
      label: f.label,
      required: f.required,
      uniqueKey: Boolean(f.uniqueKey),
      type: f.type,
      group: f.group,
      sensitive: Boolean(f.sensitive),
    })),
  }));

/**
 * Matches a single Excel header against all field aliases for a target schema.
 * Returns field key if matched confidently, or null.
 */
export function matchHeaderToField(
  header: string,
  schema: ImportTypeSchema,
  usedKeys: Set<string>
): string | null {
  const norm = normalizeToken(header);
  const comp = compactToken(header);
  if (!norm || !comp) return null;

  // Pass 1: exact normalized / compact alias match
  for (const field of schema.fields) {
    if (usedKeys.has(field.key)) continue;
    for (const alias of field.aliases) {
      if (norm === normalizeToken(alias) || comp === compactToken(alias)) {
        return field.key;
      }
    }
  }

  // Pass 2: safe contains match for multi-character aliases (>= 4 chars)
  let bestField: string | null = null;
  let bestLen = 0;
  for (const field of schema.fields) {
    if (usedKeys.has(field.key)) continue;
    for (const alias of field.aliases) {
      const aNorm = normalizeToken(alias);
      if (aNorm.length >= 4 && norm.includes(aNorm) && aNorm.length > bestLen) {
        bestLen = aNorm.length;
        bestField = field.key;
      }
    }
  }

  return bestField;
}
