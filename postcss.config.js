import type { Candidate, Job, HiddenPotential } from './types';

export class HiddenPotentialAnalyzer {
  detectPotentials(candidate: Candidate, job: Job): HiddenPotential[] {
    const potentials: HiddenPotential[] = [];

    // Open source contribution
    if ((candidate.summary || '').toLowerCase().includes('open source')) {
      potentials.push({
        type: 'transferable_skill',
        description: 'Open source contributor indicating collaboration and code quality focus',
        evidence: ['Contributes to open source projects'],
        relevance_to_role: 0.85
      });
    }

    // Side projects
    if ((candidate.projects || []).length > 0) {
      potentials.push({
        type: 'side_projects',
        description: 'Demonstrates initiative through personal projects',
        evidence: candidate.projects?.slice(0, 2).map(p => p.name) || [],
        relevance_to_role: 0.75
      });
    }

    // Startup experience
    for (const exp of candidate.work_experience || []) {
      const company = (exp.company || '').toLowerCase();
      if (company.includes('startup') || exp.description?.toLowerCase().includes('founding')) {
        potentials.push({
          type: 'transferable_skill',
          description: 'Startup experience indicating resourcefulness and adaptability',
          evidence: [`Worked at ${exp.company}`],
          relevance_to_role: 0.8
        });
        break;
      }
    }

    // Leadership trajectory
    const titles = (candidate.work_experience || []).map(e => e.title.toLowerCase());
    if (titles.some(t => t.includes('senior') || t.includes('lead') || t.includes('manager'))) {
      potentials.push({
        type: 'growth_trajectory',
        description: 'Strong career progression with increasing responsibilities',
        evidence: titles.slice(0, 3),
        relevance_to_role: 0.9
      });
    }

    // Multiple certifications = continuous learning
    if ((candidate.certifications || []).length >= 2) {
      potentials.push({
        type: 'continuous_learning',
        description: 'Committed to continuous learning and skill development',
        evidence: candidate.certifications?.slice(0, 3) || [],
        relevance_to_role: 0.7
      });
    }

    return potentials.sort((a, b) => b.relevance_to_role - a.relevance_to_role);
  }
}

export const hiddenPotentialAnalyzer = new HiddenPotentialAnalyzer();
