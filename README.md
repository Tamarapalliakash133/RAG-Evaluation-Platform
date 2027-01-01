# RAG Observatory

Vanilla HTML/CSS/JavaScript frontend and Python FastAPI backend with DeepEval.

## Run locally (PowerShell, from project root)

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --reload
```

Open http://127.0.0.1:8000. Interactive API docs: http://127.0.0.1:8000/docs.

Load the supplied sample or upload a JSON array matching [the sample](backend/sample.json). Required fields: id, question, retrieved_chunks (objects with id and text), generated_answer, actual_document, relevant_chunk_ids, reference_answer.

## Evaluation

Retrieval precision, recall, reciprocal rank and normalized discounted cumulative gain are computed exactly from chunk IDs, respecting retrieval order. Recall and nDCG are undefined (N/A) when no relevant IDs are supplied. Empty retrieval has precision and reciprocal rank zero.

Optional DeepEval metrics: faithfulness, answer relevancy, contextual precision, contextual recall, and G-Eval answer correctness. Copy [the environment template](backend/.env.example) to backend/.env and supply your own API key locally to enable these. Never commit keys. Judge runs send dataset content to the model provider and incur usage charges. No API call is needed for retrieval-only evaluation. Judge failures are reported per metric and are never substituted with synthetic scores.

The UI exports the complete report as JSON. This local development app limits requests to 100 records; before public deployment add authentication, rate limits, body-size enforcement, background job storage, and deployment-specific transport security. Reports are held in browser memory, not persisted on the server.
`n## RapidRouter judge configuration`nSet RAPIDROUTER_API_KEY in backend/.env. The default endpoint is https://rapidrouter.ai/api/v1 and the default model is openai/gpt-4o-mini. All DeepEval judge metrics use the RapidRouter adapter; no direct OpenAI API key is required. Restart the server after changing environment variables. Documentation: https://rapidrouter.ai/docs/reference and https://rapidrouter.ai/docs/integrations.
