// Additional run controls are inserted before the evaluation action.
const cutoffLabel = document.createElement('label');
cutoffLabel.textContent = 'Retrieval cutoff K ';
const cutoff = document.createElement('input');
cutoff.type = 'number'; cutoff.min = '1'; cutoff.max = '1000'; cutoff.value = '2'; cutoff.id = 'cutoff';
cutoffLabel.append(cutoff);
document.querySelector('.controls').insertBefore(cutoffLabel, document.getElementById('run'));

const guideButton = document.createElement('button');
guideButton.type = 'button';
guideButton.className = 'dataset-guide-button';
guideButton.textContent = 'JSON dataset format';
guideButton.setAttribute('aria-haspopup', 'dialog');
document.querySelector('aside .active').after(guideButton);

const guide = document.createElement('dialog');
guide.className = 'dataset-guide';
guide.setAttribute('aria-labelledby', 'dataset-guide-title');
guide.innerHTML = `
  <div class="section-head"><h2 id="dataset-guide-title">JSON dataset format</h2><button type="button" class="secondary" autofocus>Close</button></div>
  <p>Upload a JSON array containing one object per question. Keep retrieved chunks in the order returned by your retriever.</p>
  <h3>Example dataset</h3><pre><code></code></pre>
  <h3>Required fields</h3>
  <ul>
    <li><b>question</b>: non-empty question text.</li>
    <li><b>retrieved_chunks</b>: an array of objects with unique string <b>id</b> values and non-empty <b>text</b>. An empty array is allowed.</li>
    <li><b>generated_answer</b>: the generated answer string; an empty string is allowed.</li>
    <li><b>actual_document</b>: non-empty full source text, separate from retrieved chunks.</li>
  </ul>
  <h3>Optional fields</h3>
  <ul>
    <li><b>id</b>: unique question identifier. A row ID is assigned if omitted.</li>
    <li><b>relevant_chunk_ids</b>: all relevant chunk IDs, including chunks the retriever missed. Needed for label-based retrieval scores.</li>
    <li><b>reference_answer</b>: reviewed expected answer. Needed for reference-based judge metrics.</li>
  </ul>
  <p>Limits: 1-100 records and a maximum upload size of 5 MB. Use double quotes and no trailing commas.</p>`;
guide.querySelector('code').textContent = JSON.stringify([{
  id: 'q1',
  question: 'How long do I have to return an item?',
  retrieved_chunks: [{id: 'c1', text: 'Returns are accepted within 30 days.'}],
  generated_answer: 'You can return an item within 30 days.',
  actual_document: 'Returns are accepted within 30 days. The buyer pays return postage.',
  relevant_chunk_ids: ['c1'],
  reference_answer: 'Returns are accepted within 30 days.'
}], null, 2);
document.body.append(guide);
guideButton.onclick = () => guide.showModal();
guide.querySelector('button').onclick = () => guide.close();
guide.addEventListener('click', event => {
  if (event.target === guide) {
    const rect = guide.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) guide.close();
  }
});
// Keep the guide accessible when the sidebar is hidden on smaller screens.
const mobileGuideButton = guideButton.cloneNode(true);
mobileGuideButton.className = 'secondary mobile-dataset-guide';
mobileGuideButton.onclick = () => guide.showModal();
document.querySelector('.intro').append(mobileGuideButton);
