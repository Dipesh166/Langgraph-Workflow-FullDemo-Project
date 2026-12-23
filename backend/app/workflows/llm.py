"""Shared model and role-based chat LLMs, loaded once at startup."""
import logging
import threading

import torch
from langchain_huggingface import ChatHuggingFace, HuggingFacePipeline
from transformers import AutoModelForCausalLM, AutoTokenizer, pipeline

from app.core.config import Settings

logger = logging.getLogger(__name__)

_lock = threading.Lock()
_loaded = False
_writer_llm: ChatHuggingFace | None = None
_reviewer_llm: ChatHuggingFace | None = None
_general_llm: ChatHuggingFace | None = None
_short_llm: ChatHuggingFace | None = None


def initialize(settings: Settings) -> None:
    """Loads the HF model once and builds the per-role chat LLMs."""
    global _loaded, _writer_llm, _reviewer_llm, _general_llm, _short_llm
    with _lock:
        if _loaded:
            return

        device = settings.model_device
        dtype = torch.float16 if device.startswith("cuda") else torch.float32
        logger.info("loading %s on %s", settings.model_id, device)

        tokenizer = AutoTokenizer.from_pretrained(settings.model_id)
        model = AutoModelForCausalLM.from_pretrained(
            settings.model_id, dtype=dtype
        ).to(device)

        def chat(
            max_new_tokens: int,
            *,
            do_sample: bool = False,
            temperature: float = 0.7,
        ) -> ChatHuggingFace:
            generation: dict = {
                "max_new_tokens": max_new_tokens,
                "do_sample": do_sample,
                "return_full_text": False,
            }
            if do_sample:
                generation["temperature"] = temperature
            pipe = pipeline(
                "text-generation", model=model, tokenizer=tokenizer, **generation
            )
            return ChatHuggingFace(
                llm=HuggingFacePipeline(pipeline=pipe), tokenizer=tokenizer
            )

        _writer_llm = chat(1024, do_sample=True, temperature=0.7)
        _reviewer_llm = chat(300)
        _general_llm = chat(1024)
        _short_llm = chat(16)
        _loaded = True
        logger.info("LLMs ready: writer, reviewer, general, short")


def is_loaded() -> bool:
    return _loaded


def release() -> None:
    """Drop model references and free GPU cache; called once at shutdown."""
    global _loaded, _writer_llm, _reviewer_llm, _general_llm, _short_llm
    with _lock:
        if not _loaded:
            return
        _writer_llm = _reviewer_llm = _general_llm = _short_llm = None
        _loaded = False
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
        logger.info("model released; GPU memory freed")


def _ready() -> None:
    if not _loaded:
        raise RuntimeError("workflows.llm.initialize(settings) has not been called")


def get_writer_llm() -> ChatHuggingFace:
    _ready()
    return _writer_llm


def get_reviewer_llm() -> ChatHuggingFace:
    _ready()
    return _reviewer_llm


def get_general_llm() -> ChatHuggingFace:
    _ready()
    return _general_llm


def get_short_llm() -> ChatHuggingFace:
    _ready()
    return _short_llm


def message_text(response) -> str:
    """Plain text from an AIMessage, or the string itself."""
    content = getattr(response, "content", response)
    return content if isinstance(content, str) else str(content)
