import type { CompetitorObservation, TriggeredBy, Keyword } from './types';
import { scoreOpportunity, priorityFromScore } from './scoring';
import { clusterKeywords } from './keyword-clustering';
import { listCompetitors, listObservations } from './competitors';
import { listKeywords } from './keywords';
import { createOpportunity, listOpportunities } from './opportunities';
import { createGoal,listGoals } from './goals';
import {planOpportunityGoals,planCompetitorQueryResearch} from './opportunity-goals';
import { startRun, finishRun } from './runs';
import { getGeoFeedbackIndex, isExcluded, excludesOpportunity } from '../geo-agent-feedback';

const MAX_COMPETITORS_PER_RUN = 50;
const MAX_KEYWORDS_PER_RUN = 200;

export async function runMarketAnalysis(triggeredBy: TriggeredBy = 'manual'): Promise<{
  run_id: string;
  summary: Record<string, unknown>;
}> {
  const run = await startRun('full', triggeredBy);
  try {
    // Triaging must honor the latest explicit reviewer decision, including
    // corrections for records persisted before the feedback feature existed.
    const feedback=await getGeoFeedbackIndex();
    const competitors = (await listCompetitors({ status: 'active' }))
      .filter(c=>!isExcluded(feedback,'competitor',c.domain))
      .slice(0, MAX_COMPETITORS_PER_RUN);
    const storedKeywords = (await listKeywords()).filter(k=>!isExcluded(feedback,'keyword',k.term,k.language));
    const keywords = storedKeywords.slice(0, MAX_KEYWORDS_PER_RUN);

    let opportunitiesCreated = 0;
    let goalsCreated = 0;
    const opportunityTitles:string[]=[];
    const goalTitles:string[]=[];

    // Reuse the already bounded competitor observation reads. Historical
    // weakness labels remain in the inventory but are not autonomous proof.
    const observations:CompetitorObservation[]=[];
    for(const c of competitors)observations.push(...await listObservations(c.id,20));
    const MAX_NEW_OPPORTUNITIES = 10;
    const allExisting=await listOpportunities();
    const existingOpps=allExisting.filter(o=>!excludesOpportunity(feedback,o));
    const competitorPlans=planCompetitorQueryResearch(competitors,observations,storedKeywords,allExisting,new Date(),3);
    let competitorCreated=0;
    for(const plan of competitorPlans){
      if(isExcluded(feedback,'opportunity',plan.title,plan.languages?.[0]))continue;
      const opp=await createOpportunity(plan);
      if(!opp?.id)throw Error('Competitor research persistence unconfirmed');
      if(allExisting.some(o=>o.id===opp.id))continue;
      allExisting.push(opp);existingOpps.push(opp);
      competitorCreated++;opportunitiesCreated++;opportunityTitles.push(opp.title);
    }
    const txKeywords = keywords.filter((k) => k.intent === 'transactional' || k.intent === 'commercial');
    const clusters = clusterKeywords(txKeywords);
    let newOppsThisRun = competitorCreated;
    for (const cluster of clusters) {
      if (newOppsThisRun >= MAX_NEW_OPPORTUNITIES) break;
      const rep = cluster.representative;
      const clusterTitle = `Target cluster: ${cluster.core} (${cluster.language})`;
      const already = allExisting.some((o) => o.title === clusterTitle || (o.type==='content_gap'&&o.evidence?.every(e=>e.source==='competitor_query_repeated')&&cluster.members.every(k=>o.related_keywords?.includes(k.id))));
      if (already) continue;
      const score = scoreOpportunity({
        evidenceCount: cluster.members.length,
        languages: [cluster.language as 'ar' | 'en' | 'zh'],
        confidence: cluster.members.some((m) => (m as Keyword).volume_confidence === 'high') ? 'high' : 'low',
        type: 'keyword_gap',
      });
      const opp = await createOpportunity({
        title: clusterTitle,
        type: 'keyword_gap',
        priority: priorityFromScore(score),
        score,
        evidence: cluster.members.map((m) => ({
          source: (m as Keyword).source,
          observed_at: (m as Keyword).last_seen_at,
          origin: 'keyword',
        })),
        languages: [cluster.language as 'ar' | 'en' | 'zh'],
        related_keywords: cluster.members.map((m) => m.id),
        confidence: cluster.members.some((m) => (m as Keyword).volume_confidence === 'high') ? 'high' : 'low',
        estimated_impact: `Cluster of ${cluster.members.length} related search terms`,
      });
      if(!opp?.id)throw Error('Keyword opportunity persistence unconfirmed');
      if(allExisting.some(o=>o.id===opp.id))continue;
      allExisting.push(opp);
      opportunitiesCreated += 1;
      opportunityTitles.push(opp.title);
      newOppsThisRun += 1;
    }
    const allOpportunities=(await listOpportunities()).filter(o=>!excludesOpportunity(feedback,o));
    const priorGoals=await listGoals();
    const handoff=planOpportunityGoals(allOpportunities,storedKeywords,priorGoals,3);
    for(const planned of handoff.plans){
      const saved=await createGoal(planned.goal);
      if(!saved?.id||saved.related_opportunity_id!==planned.opportunity_id)throw Error('Opportunity goal persistence unconfirmed');
      if(!priorGoals.some(g=>g.id===saved.id)){goalsCreated++;goalTitles.push(saved.title);}
    }

    const summary = {
      competitors_analyzed: competitors.length,
      competitor_research:{observations:observations.length,explicit_weakness_observations:observations.filter(o=>o.weaknesses?.length).length,candidates:competitorPlans.length,created:competitorCreated,rank_claims:false},
      keywords_analyzed: keywords.length,
      opportunities_created: opportunitiesCreated,
      goals_created: goalsCreated,
      measurable_handoff:{eligible:handoff.eligible,selected:handoff.plans.length,remaining:Math.max(0,handoff.eligible-handoff.plans.length)},
      competitor_names_analyzed: competitors.map(c=>c.domain),
      keyword_terms_analyzed: keywords.map(k=>k.term),
      opportunity_titles_created: opportunityTitles,
      goal_titles_created: goalTitles,
      limits: { max_competitors: MAX_COMPETITORS_PER_RUN, max_keywords: MAX_KEYWORDS_PER_RUN },
    };
    await finishRun(run.id, 'success', summary);
    return { run_id: run.id, summary };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await finishRun(run.id, 'failed', undefined, msg);
    throw e;
  }
}
