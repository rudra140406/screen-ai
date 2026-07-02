export interface Candidate {
  id: string;
  created_at: string;
  name: string;
  email: string | null;
  location: string | null;
  summary: string | null;
  skills: string[];
  certifications: string[];
  languages: string[];
  work_experience: WorkExperience[];
  education: Education[];
  projects: Project[];
  career_trajectory: string | null;
  job_hop_frequency: number;
  promotion_signals: string[];
  leadership_indicators: string[];
  collaboration_signals: string[];
  hidden_strengths: string[];
  transferable_skills: string[];
  growth_potential: number;
  adaptability_score: number;
  innovation_signals: string[];
  status: string;
}

export interface WorkExperience {
  title: string;
  company: string;
  start_date: string;
  end_date: string | null;
  current: boolean;
  description: string | null;
  achievements: string[];
  technologies: string[];
  level: string;
}

export interface Education {
  degree: string;
  institution: string;
  field: string;
  year: number | null;
  gpa: number | null;
  honors: string[];
}

export interface Project {
  name: string;
  description: string;
  role: string;
  technologies: string[];
  impact: string | null;
  duration_months: number | null;
}

export interface Job {
  id: string;
  created_at: string;
  title: string;
  department: string | null;
  location: string | null;
  employment_type: string | null;
  required_skills: string[];
  preferred_skills: string[];
  min_experience_years: number;
  required_certifications: string[];
  education_requirements: string | null;
  description: string;
  responsibilities: string[];
  cultural_fit_factors: string[];
  behavioral_requirements: string[];
  skill_weight: number;
  experience_weight: number;
  cultural_weight: number;
  potential_weight: number;
  status: string;
}

export interface CandidateAnalysis {
  id: string;
  candidate_id: string;
  job_id: string;
  overall_score: number;
  percentile: number | null;
  skill_match_score: number;
  experience_relevance_score: number;
  cultural_fit_score: number;
  growth_potential_score: number;
  behavioral_alignment_score: number;
  matched_skills: string[];
  missing_skills: string[];
  overlapping_experience: string[];
  strengths: string[];
  concerns: string[];
  hidden_potential_insights: string[];
  behavioral_signals: string[];
  interview_focus_areas: string[];
  recommendation: string;
  recommendation_confidence: number;
  recommendation_reasoning: string;
  semantic_similarity_score: number;
  contextual_fit_score: number;
}

export interface AnalysisResult extends CandidateAnalysis {
  candidate_name: string;
  job_title: string;
  analysis_timestamp: string;
}

export interface BehavioralSignal {
  type: string;
  evidence: string[];
  strength: number;
  source: string;
}

export interface HiddenPotential {
  type: string;
  description: string;
  evidence: string[];
  relevance_to_role: number;
}
