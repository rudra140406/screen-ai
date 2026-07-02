import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from './lib/supabase';
import { CandidateAnalyzer } from './lib/ai/candidateAnalyzer';
import type { Candidate, Job, AnalysisResult } from './lib/ai/types';
import ResumeUploadView from './components/ResumeUploadView';

type View = 'jobs' | 'candidates' | 'analysis' | 'training' | 'upload';

export default function App() {
  const [view, setView] = useState<View>('jobs');
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [analyses, setAnalyses] = useState<AnalysisResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [jobsRes, candidatesRes] = await Promise.all([
        supabase.from('jobs').select('*').eq('status', 'open'),
        supabase.from('candidates').select('*').eq('status', 'active').order('created_at', { ascending: false }),
      ]);
      setJobs(jobsRes.data || []);
      setCandidates(candidatesRes.data || []);
    } catch (e) { console.error('Load error', e); }
    setLoading(false);
  };

  // Called by ResumeUploadView when a batch finishes — re-fetch candidates then navigate
  const handleUploadComplete = useCallback(async () => {
    await loadData();
    setView('candidates');
  }, []);

  const runAnalysis = async (job: Job) => {
    setAnalyzing(true);
    setSelectedJob(job);
    // Always re-fetch the latest candidates from DB so uploaded profiles are included
    const { data: freshCandidates } = await supabase
      .from('candidates')
      .select('*')
      .eq('status', 'active');
    const pool = (freshCandidates as Candidate[]) || [];
    setCandidates(pool);
    const analyzer = new CandidateAnalyzer();
    const results = await analyzer.rankCandidates(pool, job);
    setAnalyses(results);
    setView('analysis');
    setAnalyzing(false);
  };

  const addSampleData = async () => {
    const sampleCandidates: any[] = [
      {
        name: 'Sarah Chen', email: 'sarah@email.com', location: 'SF', status: 'active',
        summary: 'Senior Full-Stack Engineer with 7+ years. Led team of 5. Open source contributor.',
        skills: ['JavaScript', 'TypeScript', 'React', 'Node.js', 'AWS', 'Docker'],
        certifications: ['AWS Solutions Architect'],
        work_experience: [
          { title: 'Senior Software Engineer', company: 'TechFlow', start_date: '2021-03-01', end_date: null, current: true, description: 'Led platform development', technologies: ['React', 'Node.js', 'AWS'], achievements: ['Reduced load time 40%', 'Led team of 5'], level: 'senior' },
          { title: 'Software Engineer', company: 'DataSync', start_date: '2018-06-01', end_date: '2021-02-28', current: false, description: 'Built ETL pipelines', technologies: ['Python', 'Kubernetes'], achievements: ['Won hackathon'], level: 'mid' }
        ],
        education: [{ degree: 'MS', institution: 'Stanford', field: 'CS', year: 2018, gpa: 3.9, honors: [] }],
        projects: [{ name: 'React Performance Toolkit', description: 'Open source library', technologies: ['React', 'TypeScript'], role: 'Maintainer', impact: '5000 stars', duration_months: 36 }],
        growth_potential: 0.92, adaptability_score: 0.88,
      },
      {
        name: 'Marcus Rodriguez', email: 'marcus@email.com', location: 'Austin', status: 'active',
        summary: 'Engineering Manager. 10 years experience. Built teams at startups.',
        skills: ['Python', 'React', 'AWS', 'Team Leadership', 'Agile'],
        certifications: [],
        work_experience: [
          { title: 'Engineering Manager', company: 'CloudScale', start_date: '2022-01-01', end_date: null, current: true, description: 'Managing 12 engineers', technologies: ['Python', 'AWS'], achievements: ['Scaled team 2x', 'Zero P1 incidents'], level: 'manager' },
          { title: 'Founding Engineer', company: 'FinTech Startup', start_date: '2019-06-01', end_date: '2021-12-31', current: false, description: 'Built payment system from scratch', technologies: ['Python', 'Django'], achievements: ['First hire', '$50M/month processed'], level: 'senior' }
        ],
        education: [{ degree: 'BS', institution: 'UT Austin', field: 'CS', year: 2014, gpa: 3.5, honors: [] }],
        projects: [],
        growth_potential: 0.88, adaptability_score: 0.85,
      },
      {
        name: 'Emily Watson', email: 'emily@email.com', location: 'Seattle', status: 'active',
        summary: 'ML Engineer passionate about AI/ML. Self-taught programmer.',
        skills: ['Python', 'TensorFlow', 'PyTorch', 'LangChain', 'React'],
        certifications: ['TensorFlow Developer'],
        work_experience: [
          { title: 'ML Engineer', company: 'AIStartup', start_date: '2023-01-01', end_date: null, current: true, description: 'Building RAG applications', technologies: ['Python', 'LangChain', 'OpenAI'], achievements: ['Shipped 3 AI products'], level: 'mid' }
        ],
        education: [{ degree: 'BS', institution: 'UCLA', field: 'Math', year: 2019, gpa: 3.8, honors: [] }],
        projects: [{ name: 'Personal AI Assistant', description: 'Open source LLM assistant', technologies: ['Python', 'LangChain'], role: 'Creator', impact: '2000 users', duration_months: 12 }],
        growth_potential: 0.95, adaptability_score: 0.92,
      },
      {
        name: 'Alex Patel', email: 'alex@email.com', location: 'Remote', status: 'active',
        summary: 'Junior developer from coding bootcamp. Building portfolio.',
        skills: ['JavaScript', 'React', 'Node.js', 'MongoDB'],
        certifications: ['Full Stack Bootcamp'],
        work_experience: [
          { title: 'Bootcamp Student', company: 'CodeAcademy', start_date: '2023-06-01', end_date: '2023-12-31', current: false, description: 'Intensive training', technologies: ['JavaScript', 'React'], achievements: ['Capstone project'], level: 'junior' }
        ],
        education: [{ degree: 'BS', institution: 'State U', field: 'Business', year: 2022, gpa: 3.2, honors: [] }],
        projects: [{ name: 'E-commerce Platform', description: 'Full-stack marketplace', technologies: ['React', 'Node.js', 'Stripe'], role: 'Developer', impact: 'Capstone', duration_months: 3 }],
        growth_potential: 0.85, adaptability_score: 0.9,
      },
    ];

    const sampleJobs: any[] = [
      {
        title: 'Senior Full-Stack Engineer', department: 'Engineering', location: 'SF', status: 'open',
        required_skills: ['React', 'Node.js', 'TypeScript'], preferred_skills: ['AWS', 'Docker'],
        min_experience_years: 5, description: 'Build platform features', responsibilities: [],
        cultural_fit_factors: ['collaborative'], behavioral_requirements: ['self-starter', 'mentor'],
        skill_weight: 0.35, experience_weight: 0.25, cultural_weight: 0.2, potential_weight: 0.2,
      },
      {
        title: 'Engineering Manager', department: 'Engineering', location: 'Remote', status: 'open',
        required_skills: ['Team Leadership', 'Python', 'AWS'], preferred_skills: ['React'],
        min_experience_years: 8, description: 'Lead engineering team', responsibilities: [],
        cultural_fit_factors: ['leadership'], behavioral_requirements: ['leader', 'communication'],
        skill_weight: 0.25, experience_weight: 0.25, cultural_weight: 0.3, potential_weight: 0.2,
      },
      {
        title: 'ML Engineer', department: 'AI', location: 'Seattle', status: 'open',
        required_skills: ['Python', 'TensorFlow', 'PyTorch'], preferred_skills: ['LangChain'],
        min_experience_years: 3, description: 'Build AI products', responsibilities: [],
        cultural_fit_factors: ['innovation'], behavioral_requirements: ['innovative', 'problem-solver'],
        skill_weight: 0.4, experience_weight: 0.2, cultural_weight: 0.2, potential_weight: 0.2,
      },
    ];

    for (const c of sampleCandidates) await supabase.from('candidates').insert(c);
    for (const j of sampleJobs) await supabase.from('jobs').insert(j);
    await loadData();
  };

  const NAV_ITEMS: { id: View; label: string }[] = [
    { id: 'upload', label: 'Upload Resumes' },
    { id: 'jobs', label: 'Jobs' },
    { id: 'candidates', label: `Candidates${candidates.length > 0 ? ` (${candidates.length})` : ''}` },
    { id: 'analysis', label: 'Analysis' },
    { id: 'training', label: 'Training' },
  ];

  return (
    <div className="min-h-screen bg-slate-900">
      <header className="bg-slate-800 border-b border-slate-700">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-teal-500 to-cyan-600 rounded-xl flex items-center justify-center">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">AI Recruitment Intelligence</h1>
              <p className="text-xs text-slate-400">Deep candidate analysis beyond keywords</p>
            </div>
          </div>
          <nav className="flex gap-1 flex-wrap justify-end">
            {NAV_ITEMS.map(({ id, label }) => (
              <button
                key={id}
                onClick={() => { setView(id); if (id === 'candidates') loadData(); }}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  view === id ? 'bg-teal-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-700'
                }`}
              >
                {id === 'upload' ? (
                  <span className="flex items-center gap-1.5">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                    {label}
                  </span>
                ) : label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {view === 'upload' && <ResumeUploadView onUploadComplete={handleUploadComplete} />}
        {view !== 'upload' && (
          loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-500" />
            </div>
          ) : (
            <>
              {view === 'jobs' && <JobsView jobs={jobs} onAnalyze={runAnalysis} onAddSample={addSampleData} analyzing={analyzing} candidateCount={candidates.length} />}
              {view === 'candidates' && <CandidatesView candidates={candidates} onRefresh={loadData} loading={loading} />}
              {view === 'analysis' && <AnalysisView analyses={analyses} selectedJob={selectedJob} />}
              {view === 'training' && <TrainingView />}
            </>
          )
        )}
      </main>
    </div>
  );
}

// ── Jobs ─────────────────────────────────────────────────────────────────────

function JobsView({ jobs, onAnalyze, onAddSample, analyzing, candidateCount }: {
  jobs: Job[];
  onAnalyze: (j: Job) => void;
  onAddSample: () => void;
  analyzing: boolean;
  candidateCount: number;
}) {
  if (jobs.length === 0) {
    return (
      <div className="text-center py-16">
        <div className="w-16 h-16 bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        </div>
        <h3 className="text-lg font-medium text-white mb-2">No jobs yet</h3>
        <p className="text-slate-400 mb-6">Add sample data to see the AI in action</p>
        <button onClick={onAddSample} className="btn-primary">Load Sample Data</button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-white">Open Positions</h2>
        {candidateCount > 0 && (
          <span className="text-sm text-slate-400">
            <span className="text-white font-medium">{candidateCount}</span> candidate{candidateCount !== 1 ? 's' : ''} in pool
          </span>
        )}
      </div>
      {candidateCount === 0 && (
        <div className="flex items-center gap-2 bg-amber-900/20 border border-amber-700/40 rounded-lg px-4 py-3 text-sm text-amber-300">
          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          No candidates yet. Upload resumes or load sample data before running analysis.
        </div>
      )}
      <div className="grid gap-4">
        {jobs.map(job => (
          <div key={job.id} className="card hover:border-slate-600 transition-colors">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <h3 className="text-lg font-semibold text-white">{job.title}</h3>
                <div className="flex items-center gap-3 mt-1 text-sm text-slate-400">
                  <span>{job.department}</span><span>·</span><span>{job.location}</span><span>·</span><span>{job.min_experience_years}+ yrs</span>
                </div>
                <div className="flex flex-wrap gap-2 mt-3">
                  {job.required_skills.slice(0, 5).map(s => <span key={s} className="badge badge-info">{s}</span>)}
                </div>
              </div>
              <button
                onClick={() => onAnalyze(job)}
                disabled={analyzing || candidateCount === 0}
                className="btn-primary flex items-center gap-2 flex-shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                title={candidateCount === 0 ? 'Upload resumes first' : ''}
              >
                {analyzing
                  ? <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />Analyzing...</>
                  : <><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" /></svg>Run AI Analysis</>
                }
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Candidates ────────────────────────────────────────────────────────────────

function CandidatesView({ candidates, onRefresh, loading }: {
  candidates: Candidate[];
  onRefresh: () => void;
  loading: boolean;
}) {
  const [search, setSearch] = useState('');

  const filtered = search.trim()
    ? candidates.filter(c =>
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.skills?.some(s => s.toLowerCase().includes(search.toLowerCase())) ||
        c.work_experience?.[0]?.title?.toLowerCase().includes(search.toLowerCase())
      )
    : candidates;

  // Detect which candidates came from resume upload (have no certifications = likely parsed)
  const fromUpload = (c: Candidate) =>
    Array.isArray(c.certifications) && c.certifications.length === 0 &&
    Array.isArray(c.skills) && c.skills.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-2xl font-bold text-white">
          Candidate Pool <span className="text-slate-500 font-normal text-lg">({candidates.length})</span>
        </h2>
        <div className="flex items-center gap-2">
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by name, skill, title..."
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-500 w-56"
          />
          <button
            onClick={onRefresh}
            disabled={loading}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
            title="Refresh"
          >
            <svg className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
        </div>
      </div>

      {candidates.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <svg className="w-12 h-12 mx-auto mb-3 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          <p className="font-medium text-white mb-1">No candidates yet</p>
          <p className="text-sm">Upload resumes to populate the candidate pool</p>
        </div>
      ) : (
        <>
          {filtered.length === 0 && search && (
            <p className="text-slate-400 text-sm">No candidates match "{search}"</p>
          )}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map(c => (
              <CandidateCard key={c.id} candidate={c} isFromUpload={fromUpload(c)} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function CandidateCard({ candidate: c, isFromUpload }: { candidate: Candidate; isFromUpload: boolean }) {
  const initials = c.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  const currentRole = c.work_experience?.[0];

  return (
    <div className="card flex flex-col gap-3 hover:border-slate-600 transition-colors">
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 bg-gradient-to-br from-teal-500 to-cyan-600 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
          {initials}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-white truncate">{c.name}</h3>
            {isFromUpload && (
              <span className="badge bg-teal-900/50 text-teal-400 border border-teal-700/50 text-xs">
                via resume
              </span>
            )}
          </div>
          {currentRole && (
            <p className="text-sm text-slate-400 truncate">{currentRole.title} · {currentRole.company}</p>
          )}
          {c.location && (
            <p className="text-xs text-slate-500 mt-0.5">{c.location}</p>
          )}
        </div>
      </div>

      {c.summary && (
        <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">{c.summary}</p>
      )}

      {c.skills && c.skills.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {c.skills.slice(0, 5).map(s => (
            <span key={s} className="badge bg-slate-700 text-slate-300 text-xs">{s}</span>
          ))}
          {c.skills.length > 5 && (
            <span className="text-xs text-slate-500">+{c.skills.length - 5} more</span>
          )}
        </div>
      )}

      <div className="flex items-center gap-4 pt-1 border-t border-slate-700/50 text-xs text-slate-500">
        {c.work_experience?.length > 0 && (
          <span>{c.work_experience.length} role{c.work_experience.length !== 1 ? 's' : ''}</span>
        )}
        {c.education?.length > 0 && (
          <span>{c.education[0].degree} · {c.education[0].institution}</span>
        )}
        {typeof c.growth_potential === 'number' && (
          <span className="ml-auto text-teal-400">{Math.round(c.growth_potential * 100)}% potential</span>
        )}
      </div>
    </div>
  );
}

// ── Analysis ──────────────────────────────────────────────────────────────────

function AnalysisView({ analyses, selectedJob }: { analyses: AnalysisResult[]; selectedJob: Job | null }) {
  const [expanded, setExpanded] = useState<string | null>(null);

  if (analyses.length === 0) {
    return (
      <div className="text-center py-16">
        <h3 className="text-lg font-medium text-white mb-2">No analysis yet</h3>
        <p className="text-slate-400">Go to Jobs and click "Run AI Analysis" on a position</p>
      </div>
    );
  }

  const recColors: Record<string, string> = {
    strong_match: 'bg-emerald-500',
    good_match: 'bg-teal-500',
    potential: 'bg-amber-500',
    weak_match: 'bg-orange-500',
    not_recommended: 'bg-red-500',
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">AI Analysis Results</h2>
        {selectedJob && (
          <p className="text-slate-400 mt-1">
            {analyses.length} candidate{analyses.length !== 1 ? 's' : ''} ranked for <span className="text-white">{selectedJob.title}</span>
          </p>
        )}
      </div>

      <div className="grid gap-4">
        {analyses.map((r, i) => (
          <div
            key={r.candidate_id}
            className={`card cursor-pointer transition-all hover:border-slate-600 ${expanded === r.candidate_id ? 'ring-2 ring-teal-500' : ''}`}
            onClick={() => setExpanded(expanded === r.candidate_id ? null : r.candidate_id)}
          >
            <div className="flex items-start gap-4">
              <div className={`flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold text-white ${i === 0 ? 'bg-amber-400' : i === 1 ? 'bg-slate-400' : i === 2 ? 'bg-amber-700' : 'bg-slate-600'}`}>
                {i + 1}
              </div>
              <div className="w-16 h-16 rounded-full bg-slate-700 flex items-center justify-center flex-shrink-0">
                <div className="text-center">
                  <div className="text-xl font-bold text-white">{Math.round(r.overall_score * 100)}</div>
                  <div className="text-xs text-slate-400">score</div>
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-semibold text-white">{r.candidate_name}</h3>
                  <span className={`badge text-white text-xs ${recColors[r.recommendation] || 'bg-slate-600'}`}>
                    {r.recommendation.replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="text-sm text-slate-400 mt-1">{r.recommendation_reasoning}</p>
                <div className="flex flex-wrap gap-4 mt-2 text-xs">
                  <span className="text-slate-500">Skills <span className="text-white">{Math.round(r.skill_match_score * 100)}%</span></span>
                  <span className="text-slate-500">Experience <span className="text-white">{Math.round(r.experience_relevance_score * 100)}%</span></span>
                  <span className="text-slate-500">Potential <span className="text-white">{Math.round(r.growth_potential_score * 100)}%</span></span>
                  <span className="text-slate-500">Culture <span className="text-white">{Math.round(r.cultural_fit_score * 100)}%</span></span>
                </div>
              </div>
              <div className="text-right flex-shrink-0">
                <div className="text-xl font-bold text-white">{r.percentile}th</div>
                <div className="text-xs text-slate-400">percentile</div>
              </div>
            </div>

            {expanded === r.candidate_id && (
              <div className="mt-6 pt-6 border-t border-slate-700 grid md:grid-cols-2 gap-6">
                <div>
                  <h4 className="text-sm font-medium text-slate-300 mb-2">Matched Skills</h4>
                  <div className="flex flex-wrap gap-1">
                    {r.matched_skills.length > 0
                      ? r.matched_skills.map(s => <span key={s} className="badge badge-success">{s}</span>)
                      : <span className="text-slate-500 text-sm">None directly matched</span>}
                  </div>
                </div>
                <div>
                  <h4 className="text-sm font-medium text-slate-300 mb-2">Skill Gaps</h4>
                  <div className="flex flex-wrap gap-1">
                    {r.missing_skills.length > 0
                      ? r.missing_skills.slice(0, 4).map(s => <span key={s} className="badge badge-error">{s}</span>)
                      : <span className="text-emerald-400 text-sm">Fully qualified</span>}
                  </div>
                </div>
                {r.hidden_potential_insights.length > 0 && (
                  <div className="md:col-span-2">
                    <h4 className="text-sm font-medium text-slate-300 mb-2">Hidden Potential Detected</h4>
                    <div className="space-y-1">
                      {r.hidden_potential_insights.map((h, idx) => (
                        <div key={idx} className="flex items-start gap-2 text-sm">
                          <svg className="w-4 h-4 text-teal-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                          </svg>
                          <span className="text-slate-300">{h}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {r.concerns.length > 0 && (
                  <div className="md:col-span-2">
                    <h4 className="text-sm font-medium text-amber-400 mb-2">Concerns</h4>
                    <ul className="text-sm text-slate-400 space-y-1">
                      {r.concerns.map((c, idx) => <li key={idx}>{c}</li>)}
                    </ul>
                  </div>
                )}
                {r.interview_focus_areas.length > 0 && (
                  <div className="md:col-span-2">
                    <h4 className="text-sm font-medium text-slate-300 mb-2">Interview Focus Areas</h4>
                    <div className="flex flex-wrap gap-2">
                      {r.interview_focus_areas.map((a, idx) => (
                        <span key={idx} className="badge badge-warning">{a}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Training ──────────────────────────────────────────────────────────────────

function TrainingView() {
  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-white">Model Training</h2>
      <div className="card">
        <h3 className="text-lg font-medium text-white mb-4">How the AI Model Works</h3>
        <div className="grid md:grid-cols-2 gap-6">
          {[
            { label: 'Skill Analysis', desc: 'Goes beyond keyword matching. Understands skill relationships, transferability, and proficiency levels.' },
            { label: 'Behavioral Signals', desc: 'Analyzes career trajectory, leadership indicators, and collaboration patterns from work history.' },
            { label: 'Hidden Potential', desc: 'Detects talents not explicitly stated: side projects, continuous learning, startup resourcefulness.' },
            { label: 'Holistic Scoring', desc: 'Combines skill match, experience relevance, behavioral alignment, and growth potential with configurable weights.' },
          ].map(item => (
            <div key={item.label}>
              <h4 className="font-medium text-teal-400 mb-2">{item.label}</h4>
              <p className="text-sm text-slate-400">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
