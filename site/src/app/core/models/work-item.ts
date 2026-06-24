export interface WorkItem {
  id: string;
  type: 'concept' | 'client';
  title: string;
  summary: string;
  coverAsset: string;
  services: string[];
  year: number;
  featured: boolean;
  credit?: string;
}

export const WORK_ITEMS: WorkItem[] = [
  {
    id: 'noir-season',
    type: 'concept',
    title: 'Noir Season',
    summary: 'A concept campaign exploring fashion through the lens of classic cinema — shadow, contrast, and quiet tension.',
    coverAsset: '',
    services: ['Direction', 'Art Direction', 'Post Production'],
    year: 2024,
    featured: true,
    credit: 'Internal Concept'
  },
  {
    id: 'amber-editorial',
    type: 'concept',
    title: 'Amber Editorial',
    summary: 'Warm-toned editorial series testing the limits of natural light and minimal intervention.',
    coverAsset: '',
    services: ['Photography', 'Art Direction'],
    year: 2024,
    featured: true,
    credit: 'Internal Concept'
  },
  {
    id: 'the-archive',
    type: 'concept',
    title: 'The Archive',
    summary: 'A study in texture and material: raw surfaces, aged objects, and the stories they carry.',
    coverAsset: '',
    services: ['Film', 'Post Production'],
    year: 2025,
    featured: false,
    credit: 'Internal Concept'
  }
];
