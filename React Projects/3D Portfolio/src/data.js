// Everything the page says. Edit this file to update the portfolio.

export const PROFILE = {
  name: 'Mrunesh Babar',
  role: 'Software Developer · Zoho · Salesforce',
  tagline: 'Building business tools that make work flow.',
  intro: 'Business applications, finance automation, reporting and integrations, shaped around real business needs.',
  email: 'mruneshbabar7@gmail.com',
  linkedin: 'https://www.linkedin.com/in/mrunesh-babar',
  github: 'https://github.com/MruneshB',
}

export const ABOUT = {
  text: [
    'I turn business requirements into reliable applications and automations across Zoho and Salesforce.',
    'I start with how a process works end to end, then build tools that make it clearer and easier to manage. My work covers Deluge, Apex, Analytics SQL, CRM development and REST API integrations.',
  ],
  focus: ['Zoho Creator and Analytics', 'Salesforce Apex and LWC', 'Finance automation', 'REST API integrations'],
}

export const EXPERIENCE = [
  {
    role: 'Software Developer',
    place: 'Tech Magify',
    dates: 'Oct 2025 to present',
    points: [
      'Build Zoho Creator applications with Deluge, workflows, blueprints and multi-level approvals',
      'Write Zoho Analytics query tables and SQL reports for profit and loss, project costing and provisions',
      'Automate month-end finance processing, including Zoho Books journal entries and reversals',
      'Connect Zoho with external systems through REST APIs and OAuth, including Microsoft Graph',
    ],
  },
  {
    role: 'Salesforce Developer Intern',
    place: 'Intellipaat',
    dates: 'Apr to Sep 2025',
    points: [
      'Built features with Apex, Lightning Web Components, Visualforce, Flows and Process Builder',
      'Worked on REST and SOAP integrations, data migration, reports and dashboards',
    ],
  },
  {
    role: 'Project Engineer',
    place: 'APJ Engineers',
    dates: 'Jan 2022 to Mar 2025',
    points: [
      'Defined project specifications and tracked project finances in Zoho Books',
      'Planned schedules and led on-site client coordination, with a 95% on-time delivery rate',
    ],
  },
]

/** The first group also orbits the 3D shape in the skills section. */
export const SKILLS = [
  { group: 'Languages and tools', items: ['Deluge', 'Apex', 'SQL', 'Python', 'React', 'Flutter', 'JavaScript', 'HTML', 'CSS', 'Canva', 'Git', 'GitHub'] },
  { group: 'Zoho', items: ['Creator', 'Analytics', 'Books', 'CRM', 'People', 'Projects', 'Recruit', 'Cliq', 'Flow'] },
  { group: 'Integrations', items: ['REST APIs', 'OAuth', 'JSON', 'Microsoft Graph', 'Postman'] },
]

const REPO = 'https://github.com/MruneshB/Projects/tree/main'

export const PROJECTS = [
  {
    title: 'Wayfare',
    kind: 'Front end',
    text: 'A travel booking website built with plain HTML, CSS and JavaScript.',
    tags: ['HTML', 'CSS', 'JavaScript'],
    link: `${REPO}/Front%20End%20Projects/Wayfare`,
  },
  {
    title: 'Expense Desk',
    kind: 'Python, full stack',
    text: 'An expense and approval tracker written entirely in Python, front end and back end.',
    tags: ['FastAPI', 'NiceGUI', 'Python'],
    link: `${REPO}/Python%20Projects/Expense%20Desk`,
  },
  {
    title: 'Stockroom',
    kind: 'Database',
    text: 'An inventory and order database with reports, checks and an index benchmark.',
    tags: ['PostgreSQL', 'SQL'],
    link: `${REPO}/SQL%20Projects/Stockroom`,
  },
  {
    title: 'Keyboard store',
    kind: '3D product page',
    text: 'A keyboard that takes itself apart as you scroll, with a live colour picker.',
    tags: ['React', 'Three.js', 'Blender'],
    link: `${REPO}/React%20Projects/Keyline%20K60`,
  },
  {
    title: 'Lumen House',
    kind: '3D property tour',
    text: 'Scroll into a two-storey villa rendered in Blender, by day or by night.',
    tags: ['React', 'Blender', 'Canvas'],
    link: `${REPO}/React%20Projects/Lumen%20House`,
  },
]

export const AT_WORK = [
  { title: 'Project costing', text: 'Tracks four cost layers with three-level approvals and record versioning.' },
  { title: 'Month-end provisions', text: 'Compares order settlements, then posts and reverses journals in Zoho Books.' },
  { title: 'Directory sync', text: 'Keeps users and reporting managers in step across two systems.' },
]

export const CERTIFICATIONS = [
  { name: 'Salesforce Certified Platform Administrator', detail: 'January 2025' },
  { name: 'Salesforce Certified Platform Developer I', detail: 'March 2025' },
  { name: 'Salesforce Master Certification', detail: 'Intellipaat' },
  { name: 'SQL and Relational Databases', detail: 'Coursera' },
  { name: 'HTML, CSS & JavaScript', detail: 'Coursera' },
]

export const EDUCATION = {
  degree: 'Bachelor of Engineering, Mechanical',
  dates: '2017 to 2021',
  place: "Anjuman-I-Islam's Kalsekar Technical Campus, Panvel, India",
}

/** Page sections, in scroll order. The 3D scene has one pose per section (see Scene.jsx). */
export const SECTIONS = [
  { id: 'top', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'experience', label: 'Experience' },
  { id: 'skills', label: 'Skills' },
  { id: 'projects', label: 'Projects' },
  { id: 'credentials', label: 'Credentials' },
  { id: 'contact', label: 'Contact' },
]
