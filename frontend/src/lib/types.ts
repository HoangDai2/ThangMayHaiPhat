export interface DbProject {
  id: string;
  slug: string;
  title: string;
  location: string;
  category: string;
  image: string;
  specs: string;
  description: string;
  floors: number;
  capacity: string;
  speed: string;
  brand: string;
  completion_date: string;
  warranty: string;
  features: string[];
  gallery: string[];
  testimonial: { name: string; role: string; text: string; avatar: string } | null;
  created_at: string;
}

export interface DbProduct {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  image: string;
  short_description: string;
  full_description: string;
  features: string[];
  gallery?: string[];
  specifications: { label: string; value: string }[];
  benefits: string[];
  faqs: { question: string; answer: string }[];
  related_projects: string[];
  sort_order: number;
  is_published: boolean;
  created_at: string;
}





export interface DbArticle {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  cover_image: string;
  author: string;
  category: string;
  tags: string[];
  is_published: boolean;
  published_at: string | null;
  created_at: string;
}

export interface DbReview {
  id: string;
  name: string;
  role: string;
  avatar: string;
  rating: number;
  text: string;
  project: string;
  is_published: boolean;
  sort_order: number;
  created_at: string;
}

export interface StorageImage {
  name: string;
  url: string;
  size: number;
  created_at: string;
}

export interface DbRole {
  id: string;
  name: string;
  description: string;
  permissions?: DbPermission[];
  created_at: string;
  updated_at?: string;
}

export interface DbPermission {
  id: string;
  name: string;
  description: string;
  created_at: string;
}

export interface DbUser {
  id: number | string;
  name: string;
  email: string;
  roles?: DbRole[];
  permissions?: DbPermission[];
  created_at?: string;
}

export interface DbUserRole {
  user_id: string;
  role_id: string;
  created_at: string;
}

export interface DbFaq {
  id: string;
  question: string;
  answer: string;
  category: string;
  sort_order: number;
  is_published: boolean;
  created_at?: string;
  updated_at?: string;
}
