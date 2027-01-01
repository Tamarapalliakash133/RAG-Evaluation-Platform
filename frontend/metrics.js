// Retrieval measures search quality; generation measures the produced answer.
function isRetrieverMetric(name) {
  return /contextual|chunk relevance/i.test(name);
}
function metricTitle(name) {
  const names = {precision: 'Precision', recall: 'Recall', hit_rate: 'Hit rate', mrr: 'MRR', ndcg: 'nDCG'};
  return names[name] ? `${names[name]}@${report.k}` : name;
}
function metricCard(name, value, count) {
  return `<div class="card"><span>${escapeHTML(metricTitle(name))}</span><strong>${score(value)}</strong><small>${count} scored question${count === 1 ? '' : 's'}</small></div>`;
}
function renderOverview() {
  const retrieval = Object.entries(report.averages).map(([name, value]) => metricCard(name, value, report.scored_counts?.[name] ?? report.rows.filter(r => r.retrieval[name] != null).length));
  const generator = [];
  const names = [...new Set(report.rows.flatMap(row => Object.keys(row.deepeval)))];
  for (const name of names) {
    const values = report.rows.map(row => row.deepeval[name]?.score).filter(value => typeof value === 'number' && Number.isFinite(value));
    const card = metricCard(name, values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null, values.length);
    (isRetrieverMetric(name) ? retrieval : generator).push(card);
  }
  $('cards').innerHTML = `<section class="metric-group retriever-group"><h3>Retriever metrics</h3><p>How well search finds and ranks useful evidence.</p><div class="metric-grid">${retrieval.join('')}</div></section><section class="metric-group generator-group"><h3>Generator metrics</h3><p>How relevant, grounded, and correct the generated answers are.</p><div class="metric-grid">${generator.join('') || '<p class="metric-empty">No generator scores. Enable the LLM judge to assess answers.</p>'}</div></section>`;
}
function judgeMetricCard(name, result) {
  return `<article class="judge-result"><div class="section-head"><b>${escapeHTML(name)}</b><span class="badge">${score(result.score)}${result.score == null ? '' : result.passed ? ' | PASS' : ' | FAIL'}</span></div><p>${escapeHTML(result.reason || result.error || '')}</p></article>`;
}
function renderRows() {
  if (!report) return;
  const query = $('search').value.toLowerCase();
  $('rows').innerHTML = report.rows.filter(row => `${row.record.id} ${row.record.question}`.toLowerCase().includes(query)).map(row => {
    const retrievalJudges = Object.entries(row.deepeval).filter(([name]) => isRetrieverMetric(name));
    const generationJudges = Object.entries(row.deepeval).filter(([name]) => !isRetrieverMetric(name));
    return `<details><summary>${escapeHTML(row.record.id)} | ${escapeHTML(row.record.question)}</summary><div class="question-metric-groups"><section class="metric-group retriever-group"><h3>Retriever metrics</h3><div class="metrics">${Object.entries(row.retrieval).map(([name, value]) => `<span class="badge">${escapeHTML(metricTitle(name))}: ${score(value)}</span>`).join('')}</div>${retrievalJudges.map(([name, result]) => judgeMetricCard(name, result)).join('')}</section><section class="metric-group generator-group"><h3>Generator metrics</h3>${generationJudges.map(([name, result]) => judgeMetricCard(name, result)).join('') || '<p class="metric-empty">Generator assessment was not run.</p>'}</section></div>${renderFailureGuidance(row)}<div class="content"><b>Generated answer</b><br>${escapeHTML(row.record.generated_answer)}<br><br><b>Reference answer</b><br>${escapeHTML(row.record.reference_answer ?? 'Not provided')}<br><br><b>Retrieved chunks, in rank order</b><br>${row.record.retrieved_chunks.map(chunk => `${escapeHTML(chunk.id)}: ${escapeHTML(chunk.text)}`).join('<br>')}<br><br><b>Source document</b><br>${escapeHTML(row.record.actual_document)}</div></details>`;
  }).join('') || '<p>No matching questions.</p>';
}
