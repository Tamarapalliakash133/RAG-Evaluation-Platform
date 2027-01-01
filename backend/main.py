import json
import math
import os
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent
load_dotenv(ROOT / '.env')
app = FastAPI(title='RAG Evaluation Platform')

class Chunk(BaseModel):
    id: str
    text: str = Field(min_length=1)

class Record(BaseModel):
    id: str = ''
    question: str = Field(min_length=1)
    retrieved_chunks: list[Chunk]
    generated_answer: str
    actual_document: str = Field(min_length=1)
    relevant_chunk_ids: list[str] | None = None
    reference_answer: str | None = None

class Request(BaseModel):
    records: list[Record] = Field(min_length=1, max_length=100)
    judge: bool = False
    k: int = Field(default=2, ge=1, le=1000)
    threshold: float = Field(default=0.7, ge=0, le=1)

@app.get('/api/health')
def health():
    return {'status': 'ok', 'judge_configured': bool(os.getenv('RAPIDROUTER_API_KEY'))}

@app.get('/api/sample')
def sample():
    return json.loads((ROOT / 'sample.json').read_text(encoding='utf-8-sig'))

@app.post('/api/evaluate')
def evaluate(request: Request):
    for index, record in enumerate(request.records):
        if not record.id:
            record.id = f'row-{index + 1}'
    if len({r.id for r in request.records}) != len(request.records):
        raise HTTPException(422, 'Record IDs must be unique.')
    if request.judge and not os.getenv('RAPIDROUTER_API_KEY'):
        raise HTTPException(503, 'Sorry for the interruption. There is an issue on our server while making the API call. Please try again later.')
    rows = []
    for record in request.records:
        ids = [c.id for c in record.retrieved_chunks]
        if len(set(ids)) != len(ids):
            raise HTTPException(422, f'Duplicate retrieved chunk IDs in {record.id}')
        relevant = set(record.relevant_chunk_ids or [])
        hits = [int(i in relevant) for i in ids[:request.k]]
        dcg = sum(hit / math.log2(i + 2) for i, hit in enumerate(hits))
        ideal = sum(1 / math.log2(i + 2) for i in range(min(len(relevant), request.k)))
        scores = {
            'precision': sum(hits) / request.k if record.relevant_chunk_ids is not None else None,
            'recall': sum(hits) / len(relevant) if relevant else None,
            'mrr': next((1 / (i + 1) for i, hit in enumerate(hits) if hit), 0),
            'ndcg': dcg / ideal if ideal else None,
        }
        scores['hit_rate'] = int(any(hits))
        if record.relevant_chunk_ids is None:
            scores = {key: None for key in scores}
        judged = {}
        if request.judge:
            from deepeval.metrics import FaithfulnessMetric, AnswerRelevancyMetric, ContextualPrecisionMetric, ContextualRecallMetric, GEval
            from deepeval.test_case import LLMTestCase, LLMTestCaseParams
            case = LLMTestCase(input=record.question, actual_output=record.generated_answer,
                expected_output=record.reference_answer, retrieval_context=[c.text for c in record.retrieved_chunks], context=[record.actual_document])
            from backend.judge import RapidRouterJudge
            model = RapidRouterJudge()
            metrics = [FaithfulnessMetric, AnswerRelevancyMetric, ContextualPrecisionMetric, ContextualRecallMetric]
            instances = [m(threshold=request.threshold, model=model) for m in metrics]
            instances.append(GEval(name='Answer correctness', criteria='Assess factual correctness of the actual output against the expected output, penalizing contradictions and missing required facts.', evaluation_params=[LLMTestCaseParams.INPUT, LLMTestCaseParams.ACTUAL_OUTPUT, LLMTestCaseParams.EXPECTED_OUTPUT], threshold=request.threshold, model=model))
            labels = ['Faithfulness', 'Answer relevancy', 'Contextual precision', 'Contextual recall', 'Answer correctness']
            for metric_label, metric in zip(labels, instances):
                if not record.reference_answer and isinstance(metric, (ContextualPrecisionMetric, ContextualRecallMetric, GEval)):
                    judged[metric_label] = {'score': None, 'error': 'Reference answer missing'}
                    continue
                try:
                    metric.measure(case)
                    judged[metric_label] = {'score': metric.score, 'reason': metric.reason, 'passed': metric.is_successful()}
                except Exception:
                    judged[metric_label] = {'score': None, 'error': 'Sorry for the interruption. There is an issue on our server while making the API call. Please try again later.'}
        rows.append({'record': record.model_dump(), 'retrieval': scores, 'deepeval': judged})
    averages = {key: sum(values) / len(values) if values else None for key in ['precision', 'recall', 'hit_rate', 'mrr', 'ndcg'] if (values := [row['retrieval'][key] for row in rows if row['retrieval'][key] is not None]) is not None}
    return {'rows': rows, 'averages': averages, 'scored_counts': {key: sum(row['retrieval'][key] is not None for row in rows) for key in averages}, 'k': request.k, 'rubric_version': '1.0', 'judge_model': os.getenv('DEEPEVAL_MODEL', 'openai/gpt-4o-mini'), 'threshold': request.threshold, 'judge_enabled': request.judge}

app.mount('/', StaticFiles(directory=ROOT.parent / 'frontend', html=True), name='frontend')

