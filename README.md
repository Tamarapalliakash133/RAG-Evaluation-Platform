# Evaluator

Evaluate recorded RAG pipeline results, inspect failures, and identify improvement opportunities.

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | HTML, CSS, JavaScript |
| Backend | Python, FastAPI |
| Evaluation | DeepEval and label-based retrieval scoring |
| Judge | GPT-4o-mini through RapidRouter |

## Project folders

- [frontend/](frontend/) - upload interface, dataset guide, results, and failure analysis.
- [backend/](backend/) - API, evaluation logic, RapidRouter adapter, and sample data.

## Setup

Run commands from the project root using Python 3.11 or newer.

### 1. Install dependencies

```powershell
python -m pip install -r backend/requirements.txt
```

### 2. Configure RapidRouter

Copy the [environment template](backend/.env.example):

```powershell
Copy-Item backend/.env.example backend/.env
```

Set your key in the copied file:

```dotenv
RAPIDROUTER_API_KEY=your_rapidrouter_key
RAPIDROUTER_BASE_URL=https://rapidrouter.ai/api/v1
DEEPEVAL_MODEL=openai/gpt-4o-mini
```

No direct OpenAI key is required. Keep your key private. Restart the backend after configuration changes. Retrieval-only evaluation needs no API key; judge runs send dataset content to the provider and may incur charges.

### 3. Start the application

```powershell
python -m uvicorn backend.main:app --reload
```

- Application: http://127.0.0.1:8000
- API documentation: http://127.0.0.1:8000/docs

FastAPI serves the frontend; no separate frontend server is needed.

## How to use

1. Load the sample or upload a JSON dataset.
2. Open **JSON dataset format** in the sidebar for an example.
3. Choose retrieval cutoff **K** and pass threshold.
4. Optionally enable **DeepEval LLM judge**.
5. Select **Run evaluation**.
6. Review separate **Retriever** and **Generator** sections.
7. Expand a question to see evidence, failure analysis, and improvement suggestions.
8. Use **Export JSON** to download the report.

## Dataset format

Upload a JSON array with one object per question. See the [sample dataset](backend/sample.json).

| Field | Required | Description |
| --- | --- | --- |
| `question` | Yes | Non-empty question text |
| `retrieved_chunks` | Yes | Ranked objects with unique string IDs and non-empty text; an empty array is allowed |
| `generated_answer` | Yes | Generated answer string; an empty string is allowed |
| `actual_document` | Yes | Non-empty full source text |
| `id` | No | Unique question ID; assigned from the row if omitted |
| `relevant_chunk_ids` | No | All relevant chunk IDs, including missed chunks |
| `reference_answer` | No | Reviewed expected answer |

Limits: **1-100 records**, up to **5 MB** in the frontend.

## Evaluation metrics

### Retriever metrics

| Metric | Meaning |
| --- | --- |
| Precision@K | Relevant hits divided by K; missing positions count as misses |
| Recall@K | Relevant hits divided by all labeled relevant IDs |
| Hit rate@K | Whether any relevant result appears within K |
| MRR@K | Reciprocal rank of the first relevant result within K |
| nDCG@K | Ranking quality compared with an ideal ranking |
| Contextual precision and recall | DeepEval judge assessments using the reference answer |

Missing relevance labels produce unavailable label-based scores. Recall and nDCG are also unavailable for an empty relevant-label set. Unavailable values are excluded from averages.

### Generator metrics

| Metric | Meaning |
| --- | --- |
| Faithfulness | Whether retrieved chunks support the answer claims |
| Answer relevancy | How directly the answer addresses the question |
| Answer correctness | G-Eval assessment against the reference answer |

K limits ranking metrics only; judge metrics use all logged retrieved chunks. Reference-based metrics require a reference answer.

### Failure analysis and suggestions

Scores below the selected threshold receive targeted findings and suggested improvements. Retrieval findings identify missing labeled chunk IDs or ranking positions where available. Generator findings include available judge explanations.

Suggestions are rule-based checks to try, not confirmed root causes. Unavailable scores are not treated as quality failures.

## Troubleshooting

| Issue | Action |
| --- | --- |
| Server-side API message | Check the RapidRouter key, model access, balance, and connectivity; restart after configuration changes |
| Unavailable reference-based scores | Supply `reference_answer` |
| Unavailable label-based retrieval scores | Supply `relevant_chunk_ids` |
| Old interface | Hard-refresh the browser |

Reports are held in browser memory, not persisted on the server. Export before refreshing.

## Documentation

- [RapidRouter API reference](https://rapidrouter.ai/docs/reference)
- [RapidRouter SDK integrations](https://rapidrouter.ai/docs/integrations)
