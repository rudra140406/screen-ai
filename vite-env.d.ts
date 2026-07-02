import type { Candidate, Job } from './types';

const LEADERSHIP_KEYWORDS = ['led', 'lead', 'director', 'manager', 'head', 'vp', 'chief', 'founder', 'managed', 'mentored'];
const COLLAB_KEYWORDS = ['collaborated', 'partnered', 'cross-functional', 'team', 'together'];
const INNOVATION_KEYWORDS = ['patent', 'invented', 'pioneered', 'innovated', 'from scratch', '0 to 1'];
const GROWTH_KEYWORDS = ['self-taught', 'learned', 'certified', 'bootcamp', 'upskilled'];

export class BehavioralDetector {
  analyzeText(text: string, keywords: string[]): string[] {
    const found: string[] = [];
    const lower = text.toLowerCase();
    for (const kw of keywords) {
      if (lower.includes(kw)) found.push(kw);
    }
    return found;
  }

  detectLeadership(candidate: Candidate): { score: number; evidence: string[] } {
    const evidence: string[] = [];
    for (const exp of candidate.work_experience || []) {
      evidence.push(...this.analyzeText(exp.description || '', LEADERSHIP_KEYWORDS));
      evidence.push(...this.analyzeText(exp.title, LEADERSHIP_KEYWORDS));
    }
    return { score: Math.min(evidence.length * 0.2, 1), evidence: evidence.slice(0, 5) };
  }

  detectCollaboration(candidate: Candidate): { score: number; evidence: string[] } {
    const evidence: string[] = [];
    for (const exp of candidate.work_experience || []) {
      evidence.push(...this.analyzeText(exp.description || '', COLLAB_KEYWORDS));
    }
    return { score: Math.min(evidence.length * 0.15, 1), evidence: evidence.slice(0, 5) };
  }

  detectInnovation(candidate: Candidate): { score: number; evidence: string[] } {
    const evidence: string[] = [];
    for (const exp of candidate.work_experience || []) {
      evidence.push(...this.analyzeText(exp.description || '', INNOVATION_KEYWORDS));
      for (const a of exp.achievements || []) {
        evidence.push(...this.analyzeText(a, INNOVATION_KEYWORDS));
      }
    }
    return { score: Math.min(evidence.length * 0.25, 1), evidence: evidence.slice(0, 5) };
  }

  detectGrowthMindset(candidate: Candidate): { score: number; evidence: string[] } {
    const evidence: string[] = [];
    const text = (candidate.summary || '') + ' ' + (candidate.work_experience || []).map(e => e.description || '').join(' ');
    evidence.push(...this.analyzeText(text, GROWTH_KEYWORDS));
    if ((candidate.certifications || []).length > 2) evidence.push('multiple certifications');
    return { score: Math.min(evidence.length * 0.2, 1), evidence: evidence.slice(0, 5) };
  }

  analyzeTenure(candidate: Candidate): { avgTenure: number; risk: 'low' | 'medium' | 'high' } {
    const tenures: number[] = [];
    for (const exp of candidate.work_experience || []) {
      const start = new Date(exp.start_date);
      const end = exp.current ? new Date() : new Date(exp.end_date || start);
      tenures.push((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24 * 365));
    }
    const avg = tenures.length > 0 ? tenures.reduce((a, b) => a + b, 0) / tenures.length : 3;
    return {
      avgTenure: avg,
      risk: avg >= 2 ? 'low' : avg >= 1 ? 'medium' : 'high'
    };
  }

  analyzeIntent(candidate: Candidate): string {
    const summary = (candidate.summary || '').toLowerCase();
    if (summary.includes('passion') || summary.includes('excited')) return 'passion_driven';
    if (summary.includes('growth') || summary.includes('challenge')) return 'career_growth';
    if (summary.includes('actively') || summary.includes('seeking')) return 'active_seeker';
    return 'passive';
  }
}

export const behavioralDetector = new BehavioralDetector();
