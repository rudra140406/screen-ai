import type { Candidate, Job, AnalysisResult } from './types';
import { skillAnalyzer } from './skillAnalyzer';
import { behavioralDetector } from './behavioralDetector';
import { hiddenPotentialAnalyzer } from './hiddenPotentialAnalyzer';

export class CandidateAnalyzer {
  async analyzeCandidate(candidate: Candidate, job: Job): Promise<AnalysisResult> {
    // Skill analysis
    const skillResult = skillAnalyzer.assessSkills(candidate, job);

    // Behavioral analysis
    const leadership = behavioralDetector.detectLeadership(candidate);
    const collaboration = behavioralDetector.detectCollaboration(candidate);
    const innovation = behavioralDetector.detectInnovation(candidate);
    const growth = behavioralDetector.detectGrowthMindset(candidate);
    const tenure = behavioralDetector.analyzeTenure(candidate);
    const intent = behavioralDetector.analyzeIntent(candidate);

    // Experience analysis
    let totalYears = 0;
    for (const exp of candidate.work_experience || []) {
      const start = new Date(exp.start_date);
      const end = exp.current ? new Date() : new Date(exp.end_date || start);
      totalYears += (end.getTime() - start.getTime()) / (365 * 24 * 60 * 60 * 1000);
    }
    const experienceScore = Math.min(totalYears / Math.max(job.min_experience_years || 1, 1), 1);

    // Hidden potential
    const potentials = hiddenPotentialAnalyzer.detectPotentials(candidate, job);
    const potentialScore = potentials.length > 0
      ? potentials.reduce((sum, p) => sum + p.relevance_to_role, 0) / potentials.length
      : 0.5;

    // Behavioral score
    const behavioralScore = (leadership.score + collaboration.score + innovation.score + growth.score) / 4;

    // Overall score with weights
    const weights = { skills: 0.35, experience: 0.25, behavioral: 0.2, potential: 0.2 };
    const overallScore = skillResult.matchScore * weights.skills +
                        experienceScore * weights.experience +
                        behavioralScore * weights.behavioral +
                        potentialScore * weights.potential;

    // Determine recommendation
    let recommendation: string;
    let confidence: number;
    if (overallScore >= 0.8) { recommendation = 'strong_match'; confidence = 0.9; }
    else if (overallScore >= 0.65) { recommendation = 'good_match'; confidence = 0.8; }
    else if (overallScore >= 0.5) { recommendation = 'potential'; confidence = 0.65; }
    else if (overallScore >= 0.35) { recommendation = 'weak_match'; confidence = 0.5; }
    else { recommendation = 'not_recommended'; confidence = 0.35; }

    // Generate reasoning
    const reasoningParts: string[] = [];
    reasoningParts.push(`${Math.round(overallScore * 100)}% overall match.`);
    if (potentials.length > 0) reasoningParts.push(`Hidden potential: ${potentials[0].description}.`);
    if (skillResult.missing.length > 2) reasoningParts.push(`Gap: missing ${skillResult.missing.slice(0, 2).join(', ')}.`);
    if (tenure.risk === 'high') reasoningParts.push('Retention risk: frequent job changes.');

    const concerns: string[] = [];
    if (skillResult.missing.length > 2) concerns.push(`Missing skills: ${skillResult.missing.slice(0, 3).join(', ')}`);
    if (tenure.risk !== 'low') concerns.push(`${tenure.risk.charAt(0).toUpperCase() + tenure.risk.slice(1)} tenure pattern`);
    if (intent === 'passive') concerns.push('Passive job seeker');

    const signals: string[] = [];
    if (leadership.score > 0.3) signals.push('leadership');
    if (collaboration.score > 0.3) signals.push('collaboration');
    if (innovation.score > 0.3) signals.push('innovation');
    if (growth.score > 0.3) signals.push('growth_mindset');

    return {
      id: `analysis-${candidate.id}-${job.id}`,
      candidate_id: candidate.id,
      job_id: job.id,
      overall_score: Math.round(overallScore * 1000) / 1000,
      percentile: null,
      skill_match_score: skillResult.matchScore,
      experience_relevance_score: experienceScore,
      cultural_fit_score: behavioralScore,
      growth_potential_score: potentialScore,
      behavioral_alignment_score: behavioralScore,
      matched_skills: skillResult.matched,
      missing_skills: skillResult.missing,
      overlapping_experience: (candidate.work_experience || []).slice(0, 3).map(e => e.company),
      strengths: potentials.filter(p => p.relevance_to_role > 0.7).map(p => p.description).slice(0, 3),
      concerns,
      hidden_potential_insights: potentials.map(p => p.description).slice(0, 4),
      behavioral_signals: signals,
      interview_focus_areas: potentials.slice(0, 2).map(p => `Explore ${p.type.replace(/_/g, ' ')}`),
      recommendation,
      recommendation_confidence: confidence,
      recommendation_reasoning: reasoningParts.join(' '),
      semantic_similarity_score: skillResult.matchScore,
      contextual_fit_score: (behavioralScore + potentialScore) / 2,
      candidate_name: candidate.name,
      job_title: job.title,
      analysis_timestamp: new Date().toISOString()
    };
  }

  async rankCandidates(candidates: Candidate[], job: Job): Promise<AnalysisResult[]> {
    const results = await Promise.all(candidates.map(c => this.analyzeCandidate(c, job)));
    return results.sort((a, b) => b.overall_score - a.overall_score).map((r, i) => ({
      ...r,
      percentile: Math.round((1 - i / results.length) * 100)
    }));
  }
}

export const candidateAnalyzer = new CandidateAnalyzer();
