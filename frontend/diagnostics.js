// Rule-based recommendations grounded in observed metrics, not inferred root causes.
function failureGuidance(row) {
  const threshold = report.threshold ?? 0.7;
  const findings = [];
  const rules = {
    precision: ['Too few top-ranked passages are labeled relevant.', 'Try a reranker or relevance filter to remove unrelated passages before generation.'],
    recall: ['The top results miss some labeled evidence.', 'Check indexing and chunk boundaries; try hybrid search or query expansion, then compare recall at a larger K.'],
    hit_rate: ['No labeled relevant passage was found within the cutoff.', 'Verify that relevant documents are indexed and that query terms match them; inspect retrieval filters.'],
    mrr: ['The first relevant passage appears late or is absent.', 'Try reranking retrieved candidates so the most useful evidence appears first.'],
    ndcg: ['Relevant evidence is not concentrated near the top of the ranking.', 'Evaluate a reranker against labeled queries and compare ranking quality before and after.'],
  };
  const ids = row.record.retrieved_chunks.slice(0, report.k).map(chunk => chunk.id);
  const relevant = row.record.relevant_chunk_ids;
  for (const [name, value] of Object.entries(row.retrieval)) {
    if (typeof value !== 'number' || value >= threshold || !rules[name]) continue;
    let evidence = '';
    if (Array.isArray(relevant)) {
      const missing = relevant.filter(id => !ids.includes(id));
      const unrelated = ids.filter(id => !relevant.includes(id));
      if (name === 'recall' || name === 'hit_rate') evidence = missing.length ? `Relevant IDs missing from top ${report.k}: ${missing.join(', ')}.` : '';
      if (name === 'precision') evidence = unrelated.length ? `Top-ranked IDs not labeled relevant: ${unrelated.join(', ')}.` : 'Missing result positions count as misses at the selected K.';
      if (name === 'mrr' || name === 'ndcg') evidence = `Relevant positions in top ${report.k}: ${ids.map((id, index) => relevant.includes(id) ? index + 1 : null).filter(Boolean).join(', ') || 'none'}.`;
    }
    findings.push({group: 'Retriever', name: metricTitle(name), score: value, problem: rules[name][0], evidence, suggestion: rules[name][1]});
  }
  for (const [name, result] of Object.entries(row.deepeval)) {
    if (typeof result.score !== 'number' || result.score >= threshold) continue;
    const key = name.toLowerCase();
    let problem, suggestion;
    if (key.includes('faithfulness')) {
      problem = 'The answer includes claims that the retrieved evidence does not support.';
      suggestion = 'Require answers to use only retrieved evidence, cite supporting passages, and abstain when evidence is missing. Inspect the judge explanation for unsupported claims.';
    } else if (key.includes('contextual recall')) {
      problem = 'The retrieved context does not cover enough expected answer facts.';
      suggestion = 'Retrieve passages for each part of the question; inspect chunk coverage and try query decomposition or hybrid retrieval.';
    } else if (isRetrieverMetric(name)) {
      problem = 'Retrieved evidence contains irrelevant content or is poorly ranked.';
      suggestion = 'Inspect the judge explanation, remove irrelevant passages, and compare a reranked retrieval run.';
    } else if (key.includes('relevan')) {
      problem = 'The generated answer does not directly address enough of the question.';
      suggestion = 'Prompt the generator to address each question part explicitly and omit unrelated information.';
    } else {
      problem = 'The answer does not sufficiently agree with the expected facts.';
      suggestion = 'Compare the answer with the reference and judge explanation; correct contradicted facts and add missing required information.';
    }
    findings.push({group: isRetrieverMetric(name) ? 'Retriever' : 'Generator', name, score: result.score, problem, evidence: result.reason || 'No judge explanation was returned.', suggestion});
  }
  return findings;
}
function renderFailureGuidance(row) {
  const findings = failureGuidance(row);
  const unavailable = Object.values(row.deepeval).filter(result => result.score == null).length;
  return `<section class="diagnostics"><h3>Failure analysis & improvement suggestions</h3><p>Flags use the run threshold of ${score(report.threshold ?? 0.7)}. Suggestions are checks to try, not confirmed root causes.</p>${findings.map(item => `<article class="finding"><div class="section-head"><b>${escapeHTML(item.group)} / ${escapeHTML(item.name)}</b><span class="badge">${score(item.score)} | Needs attention</span></div><p><b>Where it's failing:</b> ${escapeHTML(item.problem)}</p>${item.evidence ? `<p><b>Evidence:</b> ${escapeHTML(item.evidence)}</p>` : ''}<p><b>How to improve:</b> ${escapeHTML(item.suggestion)}</p></article>`).join('') || '<p>No available metric is below the selected threshold.</p>'}${unavailable ? `<p>${unavailable} judge metric(s) unavailable; these are not treated as quality failures.</p>` : ''}</section>`;
}
