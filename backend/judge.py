"""DeepEval adapter for RapidRouter's OpenAI-compatible chat API."""
import os
from openai import OpenAI, AsyncOpenAI
from deepeval.models import DeepEvalBaseLLM


class RapidRouterJudge(DeepEvalBaseLLM):
    def __init__(self):
        self.model_name = os.getenv('DEEPEVAL_MODEL', 'openai/gpt-4o-mini')
        options = {
            'api_key': os.environ['RAPIDROUTER_API_KEY'],
            'base_url': os.getenv('RAPIDROUTER_BASE_URL', 'https://rapidrouter.ai/api/v1'),
            'timeout': 90.0,
            'max_retries': 2,
        }
        self.client = OpenAI(**options)
        self.async_client = AsyncOpenAI(**options)
        super().__init__(self.model_name)

    def load_model(self):
        return self.client

    def _arguments(self, prompt, schema):
        return dict(model=self.model_name, messages=[{'role': 'user', 'content': prompt}],
                    temperature=0, response_format={'type': 'json_schema', 'json_schema': {
                        'name': schema.__name__, 'schema': schema.model_json_schema()}}
                    if schema else {'type': 'json_object'})

    def generate(self, prompt, schema=None):
        response = self.client.chat.completions.create(**self._arguments(prompt, schema))
        text = response.choices[0].message.content
        if not text:
            raise ValueError('RapidRouter returned no judge output')
        return schema.model_validate_json(text) if schema else text

    async def a_generate(self, prompt, schema=None):
        response = await self.async_client.chat.completions.create(**self._arguments(prompt, schema))
        text = response.choices[0].message.content
        if not text:
            raise ValueError('RapidRouter returned no judge output')
        return schema.model_validate_json(text) if schema else text

    def get_model_name(self):
        return self.model_name
