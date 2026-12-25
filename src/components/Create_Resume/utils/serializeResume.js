// ---------------------------------------------------------------------------
// serializeResume.js — closed-loop Re-Audit helper (Resume Builder → Karman).
//
// Converts the live react-hook-form builder state (DataContext `liveData`,
// 19-key schema) into clean, structured plain text ready for POST /analyse
// (`resume_text`), mirroring the readable order of the printed A4 sheet:
// header/contact block, then EDUCATION, PROFESSIONAL EXPERIENCE, PROJECTS,
// TECHNICAL SKILLS, POSITIONS OF RESPONSIBILITY, ACHIEVEMENTS. Any Garud
// [VERIFY] / (VERIFY) markers are stripped so the auditor scores polished
// claims, and multi-line descriptions are flattened to "- " bullet lines.
// ---------------------------------------------------------------------------

const VERIFY_TAG_PATTERN = /[[(]\s*VERIFY\s*[\])]/gi;

const cleanText = (value) => {
  if (typeof value !== 'string') return '';
  return value
    .replace(VERIFY_TAG_PATTERN, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();
};

// Split a multi-line description into clean bullet strings (leading bullet
// glyphs and blank lines removed; [VERIFY] markers stripped).
const cleanBulletLines = (value) => {
  if (typeof value !== 'string') return [];
  return value
    .split(/\r\n|\r|\n/)
    .map((line) => cleanText(line).replace(/^[-–•*+]\s*/, ''))
    .filter((line) => line !== '');
};

const asArray = (value) => (Array.isArray(value) ? value : []);

const joinNonEmpty = (parts, separator = ' · ') =>
  parts.map(cleanText).filter((part) => part !== '').join(separator);

// "startDate – endDate" (values preserved verbatim, e.g. "Present").
const formatRange = (item) => {
  const start = cleanText(item.startDate);
  const end = cleanText(item.endDate);
  if (start && end) return `${start} – ${end}`;
  return start || end;
};

export const serializeResumeToText = (liveData) => {
  const data = liveData && typeof liveData === 'object' ? liveData : {};
  const lines = [];

  // --- Header: name, role · organisation, contact, location, links ---
  const fullName = joinNonEmpty([data.firstname, data.lastname], ' ');
  if (fullName) lines.push(fullName.toUpperCase());

  const roleLine = joinNonEmpty([data.currRole, data.currOrg], ' · ');
  if (roleLine) lines.push(roleLine);

  // Phase 1 — the optional organisationalEmail rides right after the primary
  // email (dropped cleanly when blank).
  const contactLine = [data.phone, data.altphone, data.email, data.organisationalEmail]
    .map(cleanText).filter(Boolean).join(' · ');
  if (contactLine) lines.push(contactLine);

  const locationLine = [data.city, data.state, data.country]
    .map(cleanText).filter(Boolean).join(', ');
  if (locationLine) lines.push(locationLine);

  const linkLine = [data.github, data.linkedin]
    .map(cleanText).filter(Boolean).join(' · ');
  if (linkLine) lines.push(linkLine);

  lines.push('');

  // --- Education ---
  const education = asArray(data.education);
  if (education.length > 0) {
    lines.push('EDUCATION');
    education.forEach((item) => {
      if (!item || typeof item !== 'object') return;
      const title = joinNonEmpty([item.organisation, item.degree], ' — ');
      if (title) lines.push(`• ${title}`);
      const details = [
        cleanText(item.studyboard),
        formatRange(item),
        cleanText(item.cgpa) ? `CGPA: ${cleanText(item.cgpa)}` : '',
      ].filter(Boolean);
      if (details.length > 0) lines.push(`  ${details.join(' · ')}`);
    });
    lines.push('');
  }

  // --- Professional Experience ---
  const experiences = asArray(data.experiences);
  if (experiences.length > 0) {
    lines.push('PROFESSIONAL EXPERIENCE');
    experiences.forEach((item) => {
      if (!item || typeof item !== 'object') return;
      const title = joinNonEmpty([item.jobtitle, item.employer], ' — ');
      if (title) lines.push(`• ${title}`);
      const meta = [
        formatRange(item),
        joinNonEmpty([item.jobcity, item.jobstate], ', '),
      ].filter(Boolean);
      if (meta.length > 0) lines.push(`  ${meta.join(' · ')}`);
      cleanBulletLines(item.jobdescription).forEach((bullet) => lines.push(`  - ${bullet}`));
    });
    lines.push('');
  }

  // --- Projects ---
  const projects = asArray(data.projects);
  if (projects.length > 0) {
    lines.push('PROJECTS');
    projects.forEach((item) => {
      if (!item || typeof item !== 'object') return;
      const title = cleanText(item.projecttitle);
      const range = formatRange(item);
      if (title) lines.push(range ? `• ${title} (${range})` : `• ${title}`);
      cleanBulletLines(item.projectdescription).forEach((bullet) => lines.push(`  - ${bullet}`));
      const skills = asArray(item.skillstack).map(cleanText).filter(Boolean);
      if (skills.length > 0) lines.push(`  Skills: ${skills.join(', ')}`);
    });
    lines.push('');
  }
  // --- Technical Skills ---
  const technicalSkills = asArray(data.technicalskills);
  if (technicalSkills.length > 0) {
    lines.push('TECHNICAL SKILLS');
    technicalSkills.forEach((item) => {
      if (!item || typeof item !== 'object') return;
      const category = cleanText(item.category);
      const skills = asArray(item.skillList).map(cleanText).filter(Boolean);
      if (!category && skills.length === 0) return;
      lines.push(skills.length > 0 ? `• ${category}: ${skills.join(', ')}` : `• ${category}`);
    });
    lines.push('');
  }

  // --- Positions of Responsibility ---
  const responsibilities = asArray(data.responsibilities);
  if (responsibilities.length > 0) {
    lines.push('POSITIONS OF RESPONSIBILITY');
    responsibilities.forEach((item) => {
      if (!item || typeof item !== 'object') return;
      const title = joinNonEmpty([item.position, item.organisation], ' — ');
      if (title) lines.push(`• ${title}`);
      const range = formatRange(item);
      if (range) lines.push(`  ${range}`);
      cleanBulletLines(item.posdescription).forEach((bullet) => lines.push(`  - ${bullet}`));
    });
    lines.push('');
  }

  // --- Achievements and Certifications ---
  const achievements = asArray(data.achievementsandcertifications);
  if (achievements.length > 0) {
    lines.push('ACHIEVEMENTS AND CERTIFICATIONS');
    achievements.forEach((item) => {
      if (!item || typeof item !== 'object') return;
      const title = joinNonEmpty([item.achtitle, item.achdesc], ' — ');
      if (title) lines.push(`• ${title}`);
    });
    lines.push('');
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
};

export default serializeResumeToText;