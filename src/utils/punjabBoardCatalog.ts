import type {
  ClassLevel,
  StudyGroup,
  SubjectDifficulty,
  SubjectSyllabus,
  SyllabusUnit,
} from '../types/scheduler';

export const MONARCH_BRAND = {
  name: 'MONARCH ACADEMY',
  campus: 'PATTOKI CAMPUS',
  address: 'Street No. 5, Asif Colony, Hallah Road, Pattoki',
  phones: '0311-6459946 · 0370-4053948',
  programs: 'Juniors, Pre 9th, 9th, 10th, FSc, ICS',
  logoPath: '/assets/aistudio/image_6afe8b61.png',
};

export const ACADEMIC_YEARS = ['2026-2027', '2025-2026', '2024-2025'];

export const CLASS_GROUPS: Record<ClassLevel, StudyGroup[]> = {
  '9th': ['Science', 'Arts'],
  '10th': ['Science', 'Arts'],
  '11th': ['Pre-Medical', 'Pre-Engineering', 'ICS'],
  '12th': ['Pre-Medical', 'Pre-Engineering', 'ICS'],
};

export function getDefaultGroupForClass(classLevel: ClassLevel): StudyGroup {
  return CLASS_GROUPS[classLevel][0];
}

export function isValidGroupForClass(
  classLevel: ClassLevel,
  group: StudyGroup
): boolean {
  return CLASS_GROUPS[classLevel].includes(group);
}

interface SubjectBlueprint {
  subjectName: string;
  difficulty: SubjectDifficulty;
}

const SUBJECT_BLUEPRINTS: Record<string, SubjectBlueprint[]> = {
  '9th_Science': [
    { subjectName: 'Mathematics', difficulty: 'high' },
    { subjectName: 'Physics', difficulty: 'high' },
    { subjectName: 'Chemistry', difficulty: 'high' },
    { subjectName: 'Biology', difficulty: 'high' },
    { subjectName: 'English', difficulty: 'medium' },
    { subjectName: 'Urdu', difficulty: 'standard' },
    { subjectName: 'Islamiat', difficulty: 'standard' },
    { subjectName: 'Tarjuma-tul-Quran', difficulty: 'standard' },
  ],
  '9th_Arts': [
    { subjectName: 'General Mathematics', difficulty: 'high' },
    { subjectName: 'General Science', difficulty: 'medium' },
    { subjectName: 'English', difficulty: 'medium' },
    { subjectName: 'Urdu', difficulty: 'standard' },
    { subjectName: 'Islamiat', difficulty: 'standard' },
    { subjectName: 'Civics', difficulty: 'standard' },
    { subjectName: 'Tarjuma-tul-Quran', difficulty: 'standard' },
  ],
  '10th_Science': [
    { subjectName: 'Mathematics', difficulty: 'high' },
    { subjectName: 'Physics', difficulty: 'high' },
    { subjectName: 'Chemistry', difficulty: 'high' },
    { subjectName: 'Biology', difficulty: 'high' },
    { subjectName: 'English', difficulty: 'medium' },
    { subjectName: 'Urdu', difficulty: 'standard' },
    { subjectName: 'Pakistan Studies', difficulty: 'standard' },
    { subjectName: 'Tarjuma-tul-Quran', difficulty: 'standard' },
  ],
  '10th_Arts': [
    { subjectName: 'General Mathematics', difficulty: 'high' },
    { subjectName: 'General Science', difficulty: 'medium' },
    { subjectName: 'English', difficulty: 'medium' },
    { subjectName: 'Urdu', difficulty: 'standard' },
    { subjectName: 'Pakistan Studies', difficulty: 'standard' },
    { subjectName: 'Education', difficulty: 'standard' },
    { subjectName: 'Tarjuma-tul-Quran', difficulty: 'standard' },
  ],
  '11th_Pre-Medical': [
    { subjectName: 'Biology', difficulty: 'high' },
    { subjectName: 'Chemistry', difficulty: 'high' },
    { subjectName: 'Physics', difficulty: 'high' },
    { subjectName: 'English', difficulty: 'medium' },
    { subjectName: 'Urdu', difficulty: 'standard' },
    { subjectName: 'Islamiat', difficulty: 'standard' },
    { subjectName: 'Tarjuma-tul-Quran', difficulty: 'standard' },
  ],
  '11th_Pre-Engineering': [
    { subjectName: 'Mathematics', difficulty: 'high' },
    { subjectName: 'Physics', difficulty: 'high' },
    { subjectName: 'Chemistry', difficulty: 'high' },
    { subjectName: 'English', difficulty: 'medium' },
    { subjectName: 'Urdu', difficulty: 'standard' },
    { subjectName: 'Islamiat', difficulty: 'standard' },
    { subjectName: 'Tarjuma-tul-Quran', difficulty: 'standard' },
  ],
  '11th_ICS': [
    { subjectName: 'Computer Science', difficulty: 'high' },
    { subjectName: 'Mathematics', difficulty: 'high' },
    { subjectName: 'Physics', difficulty: 'high' },
    { subjectName: 'English', difficulty: 'medium' },
    { subjectName: 'Urdu', difficulty: 'standard' },
    { subjectName: 'Islamiat', difficulty: 'standard' },
    { subjectName: 'Tarjuma-tul-Quran', difficulty: 'standard' },
  ],
  '12th_Pre-Medical': [
    { subjectName: 'Biology', difficulty: 'high' },
    { subjectName: 'Chemistry', difficulty: 'high' },
    { subjectName: 'Physics', difficulty: 'high' },
    { subjectName: 'English', difficulty: 'medium' },
    { subjectName: 'Urdu', difficulty: 'standard' },
    { subjectName: 'Pakistan Studies', difficulty: 'standard' },
    { subjectName: 'Tarjuma-tul-Quran', difficulty: 'standard' },
  ],
  '12th_Pre-Engineering': [
    { subjectName: 'Mathematics', difficulty: 'high' },
    { subjectName: 'Physics', difficulty: 'high' },
    { subjectName: 'Chemistry', difficulty: 'high' },
    { subjectName: 'English', difficulty: 'medium' },
    { subjectName: 'Urdu', difficulty: 'standard' },
    { subjectName: 'Pakistan Studies', difficulty: 'standard' },
    { subjectName: 'Tarjuma-tul-Quran', difficulty: 'standard' },
  ],
  '12th_ICS': [
    { subjectName: 'Computer Science', difficulty: 'high' },
    { subjectName: 'Mathematics', difficulty: 'high' },
    { subjectName: 'Physics', difficulty: 'high' },
    { subjectName: 'English', difficulty: 'medium' },
    { subjectName: 'Urdu', difficulty: 'standard' },
    { subjectName: 'Pakistan Studies', difficulty: 'standard' },
    { subjectName: 'Tarjuma-tul-Quran', difficulty: 'standard' },
  ],
};

export function buildEmptySubjectsForClassGroup(
  classLevel: ClassLevel,
  group: StudyGroup,
  academicYear: string
): SubjectSyllabus[] {
  const key = `${classLevel}_${group}`;
  const blueprints = SUBJECT_BLUEPRINTS[key] ?? SUBJECT_BLUEPRINTS['9th_Science'];

  return blueprints.map((bp, idx) => ({
    id: `${key}_${bp.subjectName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${idx}`,
    subjectName: bp.subjectName,
    enabled: idx < 6, // Sensible default: core 6 subjects enabled initially
    difficulty: bp.difficulty,
    units: [],
    sourceLabel: 'Official syllabus not retrieved yet',
    sourceUrls: [],
    academicYear,
    editionNote: 'Click "Fetch Official Syllabus" or upload PCTB/PECTAA PDF',
    smartSyllabusApplied: false,
    excludedSummary: '',
    verifiedStatus: 'unavailable',
    unavailableReason: 'Official syllabus has not been fetched or uploaded yet.',
  }));
}

function makeUnit(
  unitNumber: string,
  title: string,
  topics: string[],
  difficulty: SubjectDifficulty,
  estimatedWeight = 1,
  practicals: string[] = []
): SyllabusUnit {
  return {
    id: `u_${unitNumber}_${title.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24)}`,
    unitNumber,
    title,
    topics,
    practicals,
    difficulty,
    estimatedWeight,
  };
}

/**
 * Built-in verified PCTB Class 9th Science reference syllabus (explicitly marked as
 * sample_reference for offline evaluation/testing only — NEVER disguised as a live web search).
 */
export function buildSampleReferenceSyllabus(
  classLevel: ClassLevel,
  group: StudyGroup,
  academicYear: string
): SubjectSyllabus[] {
  const base = buildEmptySubjectsForClassGroup(classLevel, group, academicYear);
  if (classLevel !== '9th' || group !== 'Science') {
    return base;
  }

  const catalog: Record<string, SyllabusUnit[]> = {
    Mathematics: [
      makeUnit('Chapter 1', 'Real Numbers', ['Ex 1.1 Rational & Irrational', 'Ex 1.2 Properties', 'Ex 1.3 Radicals & Surds'], 'high', 2),
      makeUnit('Chapter 2', 'Logarithms', ['Scientific Notation', 'Common & Natural Logs', 'Laws of Logarithms'], 'high', 1),
      makeUnit('Chapter 3', 'Set and Functions', ['Operations on Sets', 'Venn Diagrams', 'Binary Relations & Functions'], 'high', 2),
      makeUnit('Chapter 4', 'Factorization & Algebraic Manipulation', ['Factorization Types', 'HCF & LCM', 'Square Root'], 'high', 2),
      makeUnit('Chapter 5', 'Linear Equations & Inequalities', ['Linear Equations', 'Absolute Value Equations', 'Linear Inequalities'], 'high', 1),
      makeUnit('Chapter 6', 'Trigonometry', ['Measurement of Angles', 'Trigonometric Ratios', 'Identities'], 'high', 2),
      makeUnit('Chapter 7', 'Coordinate Geometry', ['Distance Formula', 'Midpoint Formula', 'Collinear Points'], 'high', 1),
      makeUnit('Chapter 8', 'Logic', ['Propositions', 'Truth Tables', 'Logical Equivalence'], 'medium', 1),
      makeUnit('Chapter 9', 'Similar Figures', ['Ratio & Proportion', 'Similar Triangles', 'Theorems'], 'high', 2),
      makeUnit('Chapter 10', 'Graphs of Functions', ['Linear Graphs', 'Quadratic Graphs', 'Conversion Graphs'], 'medium', 1),
    ],
    Physics: [
      makeUnit('Chapter 1', 'Physical Quantities & Measurement', ['Base & Derived Quantities', 'Vernier Callipers', 'Screw Gauge', 'Significant Figures'], 'high', 2, ['Vernier Callipers diameter measurement']),
      makeUnit('Chapter 2', 'Kinematics', ['Scalars & Vectors', 'Distance-Time & Speed-Time Graphs', 'Equations of Motion'], 'high', 2),
      makeUnit('Chapter 3', 'Dynamics', ['Newton Laws of Motion', 'Momentum', 'Friction & Centripetal Force'], 'high', 2, ['Verification of law of inertia']),
      makeUnit('Chapter 4', 'Turning Effect of Forces', ['Resolution of Forces', 'Torque & Moment', 'Equilibrium & Centre of Mass'], 'high', 1),
      makeUnit('Chapter 5', 'Work, Energy and Power', ['Kinetic & Potential Energy', 'Conservation of Energy', 'Efficiency & Power'], 'high', 1),
      makeUnit('Chapter 6', 'Mechanical Properties of Matter', ['Density & Pressure', 'Pascal Law', 'Hooke Law & Elasticity'], 'high', 1),
      makeUnit('Chapter 7', 'Thermal Properties of Matter', ['Temperature & Thermometers', 'Specific Heat Capacity', 'Thermal Expansion'], 'high', 2),
      makeUnit('Chapter 8', 'Magnetism', ['Magnetic Fields', 'Electromagnets', 'Earth Magnetic Field'], 'medium', 1),
      makeUnit('Chapter 9', 'Nature of Science', ['Scientific Method', 'Branches of Physics', 'Physics & Technology'], 'standard', 1),
    ],
    Chemistry: [
      makeUnit('Chapter 1', 'States of Matter & Phase Changes', ['Matter Classification', 'Gases, Liquids, Solids', 'Allotropy & Plasma'], 'high', 1),
      makeUnit('Chapter 2', 'Atomic Structure', ['Bohr Atomic Model', 'Subatomic Particles', 'Electronic Configuration', 'Isotopes'], 'high', 2),
      makeUnit('Chapter 3', 'Chemical Bonding', ['Octet & Duplet Rule', 'Ionic, Covalent & Coordinate Bonds', 'Intermolecular Forces'], 'high', 2),
      makeUnit('Chapter 4', 'Stoichiometry', ['Mole & Avogadro Number', 'Chemical Equations', 'Molar Mass Calculations'], 'high', 2),
      makeUnit('Chapter 5', 'Energetics', ['Exothermic & Endothermic', 'Enthalpy Changes', 'Activation Energy'], 'high', 1),
      makeUnit('Chapter 6', 'Equilibria', ['Reversible Reactions', 'Dynamic Equilibrium', 'Le Chatelier Principle'], 'high', 1),
      makeUnit('Chapter 7', 'Acid-Base Chemistry', ['Arrhenius & Bronsted-Lowry', 'pH Scale', 'Salts & Neutralization'], 'high', 2, ['Standardization of acid/base']),
      makeUnit('Chapter 8', 'Periodic Table & Periodicity', ['Modern Periodic Law', 'Atomic Radius & Ionization Energy', 'Group Trends'], 'high', 1),
      makeUnit('Chapter 9', 'Environmental Chemistry', ['Air Pollutants', 'Water Hardness', 'Acid Rain & Ozone'], 'standard', 1),
    ],
    Biology: [
      makeUnit('Chapter 1', 'The Science of Biology', ['Divisions & Branches', 'Biological Method', 'Hypothesis & Theory'], 'medium', 1),
      makeUnit('Chapter 2', 'Biodiversity', ['Five Kingdom Classification', 'Binomial Nomenclature', 'Conservation'], 'high', 1),
      makeUnit('Chapter 3', 'The Cell', ['Microscopy', 'Cell Organelles', 'Prokaryote vs Eukaryote'], 'high', 2, ['Onion peel slide observation']),
      makeUnit('Chapter 4', 'Cell Cycle', ['Mitosis', 'Meiosis', 'Apoptosis & Necrosis'], 'high', 1),
      makeUnit('Chapter 5', 'Tissues, Organs & Organ Systems', ['Plant Tissues', 'Animal Tissues', 'Homeostasis'], 'high', 2),
      makeUnit('Chapter 6', 'Biomolecules', ['Carbohydrates & Proteins', 'Lipids & Nucleic Acids', 'Enzymes'], 'high', 2),
      makeUnit('Chapter 7', 'Bioenergetics', ['ATP & Redox', 'Photosynthesis', 'Cellular Respiration'], 'high', 2),
      makeUnit('Chapter 8', 'Plant Physiology', ['Mineral Nutrition', 'Transpiration', 'Transport of Water & Food'], 'high', 1),
    ],
    English: [
      makeUnit('Unit 1', 'The Saviour of Mankind', ['Translation & Comprehension', 'Vocabulary', 'Parts of Speech'], 'medium', 1),
      makeUnit('Unit 2', 'Patriotism', ['Translation & Summary', 'Modal Verbs', 'Paragraph Writing'], 'medium', 1),
      makeUnit('Unit 3', 'Media and Its Impact', ['Reading Comprehension', 'Active & Passive Voice', 'Dialogue'], 'medium', 1),
      makeUnit('Unit 4', 'Hazrat Asma (R.A.)', ['Translation', 'Punctuation', 'Letter Writing'], 'medium', 1),
      makeUnit('Unit 5', 'Daffodils (Poem)', ['Paraphrasing & Stanza', 'Summary', 'Simile & Metaphor'], 'medium', 1),
      makeUnit('Unit 6', 'Quaid’s Vision and Pakistan', ['Translation', 'Conditional Sentences', 'Comprehension'], 'medium', 1),
      makeUnit('Unit 7', 'Sultan Ahmad Masjid', ['Translation', 'Adverbs & Degrees', 'Letter Writing'], 'medium', 1),
      makeUnit('Unit 8', 'Stopping by Woods (Poem)', ['Stanza Explanation', 'Summary', 'Conjunctions'], 'medium', 1),
      makeUnit('Unit 9', 'All is Not Lost', ['Translation', 'Direct & Indirect Narration', 'Comprehension'], 'medium', 1),
    ],
    Urdu: [
      makeUnit('سبق 1', 'ہجرتِ نبوی ﷺ', ['خلاصہ و تشریح', 'سوالات و جوابات', 'گرامر: اسمِ معرفہ و نکرہ'], 'standard', 1),
      makeUnit('سبق 2', 'مرزا غالب کے عادات و خصائل', ['خلاصہ', 'پیراگراف تشریح', 'محاورات'], 'standard', 1),
      makeUnit('سبق 3', 'کاہلی', ['خلاصہ و مرکزی خیال', 'خط نویسی', 'متضاد الفاظ'], 'standard', 1),
      makeUnit('سبق 4', 'شاعروں کے لطیفے', ['تشریح', 'درخواست نویسی', 'واحد جمع'], 'standard', 1),
      makeUnit('نظم 1', 'حمد', ['اشعار کی تشریح', 'مرکزی خیال', 'ردیف و قافیہ'], 'standard', 1),
      makeUnit('نظم 2', 'نعت', ['اشعار کی تشریح', 'مکالمہ نویسی'], 'standard', 1),
      makeUnit('غزل 1', 'ہستی اپنی حباب کی سی ہے (میر تقی میر)', ['اشعار کی تشریح', 'ضرب الامثال'], 'standard', 1),
      makeUnit('سبق 5', 'نصوح اور سلیم کی گفتگو', ['خلاصہ و تشریح', 'کہانی نویسی'], 'standard', 1),
    ],
    Islamiat: [
      makeUnit('باب اول', 'قرآنِ مجید و حدیثِ نبوی ﷺ', ['حفظ و ترجمہ', 'منتخب احادیث'], 'standard', 1),
      makeUnit('باب دوم', 'ایمانیات و عبادات', ['عقیدہ توحید و رسالت', 'نماز، روزہ، زکوٰۃ'], 'standard', 1),
      makeUnit('باب سوم', 'سیرتِ نبوی ﷺ', ['فتح مکہ', 'غزوہ حنین', 'عام الوفود'], 'standard', 1),
      makeUnit('باب چہارم', 'اخلاق و آداب', ['شکر و قناعت', 'امانت و دیانت', 'تکبر و حسد سے اجتناب'], 'standard', 1),
    ],
    'Tarjuma-tul-Quran': [
      makeUnit('حصہ اول', 'سورۃ مریم و سورۃ طہٰ', ['تعارف، مرکزی مضامین، آیات کا ترجمہ'], 'standard', 1),
      makeUnit('حصہ دوم', 'سورۃ الانبیاء و سورۃ الحج', ['تعارف، مرکزی مضامین، مشقی سوالات'], 'standard', 1),
      makeUnit('حصہ سوم', 'سورۃ الفرقان و سورۃ الشعراء', ['منتخب آیات و بامحاورہ ترجمہ'], 'standard', 1),
    ],
  };

  return base.map((subj) => {
    const units = catalog[subj.subjectName];
    if (!units) return subj;
    return {
      ...subj,
      units,
      sourceLabel: 'Local PCTB New Edition Reference (Class 9th Science)',
      sourceUrls: [
        { title: 'PCTB Official Textbooks Portal', url: 'https://pctb.punjab.gov.pk/download_books' },
        { title: 'BISE Lahore Official Portal', url: 'https://www.biselahore.com' },
      ],
      academicYear,
      editionNote: 'Loaded local PCTB 9th Science reference for offline testing — click "Fetch Official Syllabus" to verify live via PCTB/PECTAA.',
      smartSyllabusApplied: false,
      excludedSummary: 'None (Full textbook chapters loaded in reference sample)',
      verifiedStatus: 'sample_reference',
      unavailableReason: undefined,
    };
  });
}
