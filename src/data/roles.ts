// CareerCratly.AI is focused on Data Science & AI/ML students.
export const TARGET_ROLES = [
  'Data Analyst',
  'Data Scientist',
  'Machine Learning Engineer',
  'AI Engineer',
  'Generative AI Engineer',
  'MLOps Engineer',
] as const

export const DEFAULT_ROLE = 'Data Scientist'

export const INTERVIEW_ROLES = TARGET_ROLES

export const WORK_MODES = [
  { label: 'Remote', value: 'remote' },
  { label: 'Hybrid', value: 'hybrid' },
  { label: 'On-site', value: 'onsite' },
] as const

export const EMPLOYMENT_TYPES = [
  { label: 'Internship', value: 'internship' },
  { label: 'Full-time', value: 'full_time' },
  { label: 'Part-time', value: 'part_time' },
] as const

export const LOCATIONS = [
  'Bengaluru',
  'Hyderabad',
  'Pune',
  'Mumbai',
  'Delhi NCR',
  'Gurugram',
  'Noida',
  'Chennai',
  'Kolkata',
  'Ahmedabad',
  'Jaipur',
  'Kochi',
  'Remote',
] as const

export const LEARNING_PROVIDERS = [
  'Udemy',
  'Great Learning',
  'Coursera',
  'NPTEL / SWAYAM',
  'Kaggle Learn',
  'DeepLearning.AI',
  'Hugging Face',
  'Analytics Vidhya',
  'Simplilearn',
  'upGrad',
  'fast.ai',
  'CampusX (Hindi)',
] as const
